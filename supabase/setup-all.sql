begin;

-- 20261228000001_phase1_foundation.sql
-- =============================================================================
-- NextGen Masjid Management Platform
-- Migration 000001: Phase 1 Multi-Tenant Foundation & Strict RLS
-- =============================================================================
-- Security principles applied:
-- 1. Every tenant-specific table includes masjid_id with foreign key + index.
-- 2. Strict PostgreSQL RLS enabled on every table in public schema.
-- 3. No user_metadata / raw_user_meta_data used in authorization checks.
-- 4. No deprecated auth.role() calls; uses TO authenticated / TO anon + predicates.
-- 5. All UPDATE policies define both USING and WITH CHECK clauses.
-- 6. Internal RLS helper functions live in non-exposed `private` schema.
-- 7. No SECURITY DEFINER functions exposed in `public`.
-- 8. Platform Super Admins see tenant metadata only unless explicitly granted
--    time-boxed support access in `support_access_grants` (always audited).
-- =============================================================================

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- -----------------------------------------------------------------------------
-- Enums
-- -----------------------------------------------------------------------------
create type public.masjid_status as enum ('pending', 'active', 'suspended', 'archived');
create type public.subscription_status as enum ('trialing', 'active', 'past_due', 'canceled', 'expired');
create type public.language_code as enum ('en', 'ar', 'kn', 'ml');
create type public.invitation_status as enum ('pending', 'accepted', 'expired', 'revoked');

-- -----------------------------------------------------------------------------
-- Shared updated_at trigger function (in private schema)
-- -----------------------------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := timezone('utc', now());
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Profiles (separated from auth.users so non-login Jamaat members can exist)
-- -----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete set null,
  full_name text not null check (char_length(trim(full_name)) >= 1),
  phone text,
  email text,
  avatar_url text,
  designation text,
  address text,
  preferred_language public.language_code not null default 'en',
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index idx_profiles_auth_user_id on public.profiles(auth_user_id) where auth_user_id is not null;
create index idx_profiles_phone on public.profiles(phone) where phone is not null;

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Platform Admins (managed exclusively by platform operations / service role)
-- -----------------------------------------------------------------------------
create table public.platform_admins (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null unique references auth.users(id) on delete cascade,
  role text not null default 'platform_super_admin'
    check (role in ('platform_super_admin', 'platform_support')),
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now())
);

-- -----------------------------------------------------------------------------
-- Subscription Plans (global SaaS plans)
-- -----------------------------------------------------------------------------
create table public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  monthly_price_inr integer not null default 0 check (monthly_price_inr >= 0),
  annual_price_inr integer not null default 0 check (annual_price_inr >= 0),
  max_households integer,
  max_committee_members integer,
  features jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now())
);

-- -----------------------------------------------------------------------------
-- Masjids (Tenants)
-- -----------------------------------------------------------------------------
create table public.masjids (
  id uuid primary key default gen_random_uuid(),
  masjid_code text not null unique,
  name text not null check (char_length(trim(name)) >= 2),
  slug text not null unique,
  registration_number text,
  registration_details text,
  logo_url text,
  address text not null,
  village_town text not null,
  district text not null,
  state text not null,
  pin_code text not null,
  country text not null default 'India',
  contact_number text not null,
  email text,
  default_language public.language_code not null default 'en',
  status public.masjid_status not null default 'pending',
  created_by uuid references auth.users(id) on delete set null,
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index idx_masjids_status on public.masjids(status);
create index idx_masjids_district_state on public.masjids(state, district);
create index idx_masjids_created_by on public.masjids(created_by);

create trigger trg_masjids_updated_at
  before update on public.masjids
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Masjid Settings (1:1 per tenant)
-- -----------------------------------------------------------------------------
create table public.masjid_settings (
  masjid_id uuid primary key references public.masjids(id) on delete cascade,
  timezone text not null default 'Asia/Kolkata',
  currency text not null default 'INR',
  prayer_calculation_method text not null default 'Karachi',
  hijri_offset_days smallint not null default 0 check (hijri_offset_days between -2 and 2),
  enabled_languages public.language_code[] not null default array['en', 'ar', 'kn', 'ml']::public.language_code[],
  allow_public_prayer_times boolean not null default true,
  allow_public_announcements boolean not null default true,
  receipt_prefix text not null default 'RCP',
  household_id_prefix text not null default 'HH',
  notification_preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger trg_masjid_settings_updated_at
  before update on public.masjid_settings
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Subscriptions (per tenant)
-- -----------------------------------------------------------------------------
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  masjid_id uuid not null unique references public.masjids(id) on delete cascade,
  plan_id uuid not null references public.subscription_plans(id),
  status public.subscription_status not null default 'trialing',
  trial_ends_at timestamptz,
  current_period_start timestamptz not null default timezone('utc', now()),
  current_period_end timestamptz not null default (timezone('utc', now()) + interval '30 days'),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index idx_subscriptions_plan_id on public.subscriptions(plan_id);
create index idx_subscriptions_status on public.subscriptions(status);

create trigger trg_subscriptions_updated_at
  before update on public.subscriptions
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- RBAC: Roles, Permissions, Role Permissions
-- -----------------------------------------------------------------------------
create table public.roles (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  name text not null,
  description text,
  masjid_id uuid references public.masjids(id) on delete cascade, -- null = system role
  is_system boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  unique nulls not distinct (masjid_id, code)
);

create index idx_roles_masjid_id on public.roles(masjid_id) where masjid_id is not null;

create table public.permissions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  category text not null,
  description text
);

create table public.role_permissions (
  role_id uuid not null references public.roles(id) on delete cascade,
  permission_id uuid not null references public.permissions(id) on delete cascade,
  primary key (role_id, permission_id)
);

create index idx_role_permissions_permission_id on public.role_permissions(permission_id);

-- -----------------------------------------------------------------------------
-- User Masjid Roles (multi-tenant membership & flexible RBAC)
-- -----------------------------------------------------------------------------
create table public.user_masjid_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete set null,
  masjid_id uuid not null references public.masjids(id) on delete cascade,
  role_id uuid not null references public.roles(id) on delete restrict,
  designation text,
  responsibilities text,
  custom_grant_permissions text[] not null default '{}',
  custom_deny_permissions text[] not null default '{}',
  is_active boolean not null default true,
  assigned_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, masjid_id, role_id)
);

create index idx_umr_user_id on public.user_masjid_roles(user_id);
create index idx_umr_masjid_id on public.user_masjid_roles(masjid_id);
create index idx_umr_profile_id on public.user_masjid_roles(profile_id);
create index idx_umr_role_id on public.user_masjid_roles(role_id);
create index idx_umr_user_masjid_active on public.user_masjid_roles(user_id, masjid_id) where is_active = true;

create trigger trg_user_masjid_roles_updated_at
  before update on public.user_masjid_roles
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Committee Invitations (invited via phone OTP before account linkage)
-- -----------------------------------------------------------------------------
create table public.committee_invitations (
  id uuid primary key default gen_random_uuid(),
  masjid_id uuid not null references public.masjids(id) on delete cascade,
  full_name text not null,
  phone text not null,
  role_id uuid not null references public.roles(id) on delete restrict,
  designation text,
  address text,
  responsibilities text,
  custom_grant_permissions text[] not null default '{}',
  status public.invitation_status not null default 'pending',
  invited_by uuid references auth.users(id) on delete set null,
  accepted_by uuid references auth.users(id) on delete set null,
  expires_at timestamptz not null default (timezone('utc', now()) + interval '14 days'),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index idx_committee_invitations_masjid_id on public.committee_invitations(masjid_id);
create index idx_committee_invitations_phone on public.committee_invitations(phone, status);

create trigger trg_committee_invitations_updated_at
  before update on public.committee_invitations
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Explicit, time-boxed Platform Support Access Grants (audited)
-- -----------------------------------------------------------------------------
create table public.support_access_grants (
  id uuid primary key default gen_random_uuid(),
  masjid_id uuid not null references public.masjids(id) on delete cascade,
  granted_by uuid not null references auth.users(id) on delete restrict,
  platform_admin_user_id uuid not null references auth.users(id) on delete cascade,
  reason text not null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

create index idx_support_grants_masjid on public.support_access_grants(masjid_id, platform_admin_user_id);

-- -----------------------------------------------------------------------------
-- Audit Logs (append-only)
-- -----------------------------------------------------------------------------
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  masjid_id uuid references public.masjids(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index idx_audit_logs_masjid_created on public.audit_logs(masjid_id, created_at desc);
create index idx_audit_logs_actor on public.audit_logs(actor_user_id, created_at desc);

-- =============================================================================
-- Private RLS Helper Functions (SECURITY DEFINER in non-exposed `private` schema)
-- =============================================================================

create or replace function private.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.platform_admins pa
    where pa.auth_user_id = (select auth.uid())
      and pa.is_active = true
  );
$$;

create or replace function private.is_masjid_member(p_masjid_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_masjid_roles umr
    where umr.masjid_id = p_masjid_id
      and umr.user_id = (select auth.uid())
      and umr.is_active = true
  );
$$;

create or replace function private.is_masjid_super_admin(p_masjid_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_masjid_roles umr
    join public.roles r on r.id = umr.role_id
    where umr.masjid_id = p_masjid_id
      and umr.user_id = (select auth.uid())
      and umr.is_active = true
      and r.code = 'masjid_super_admin'
  );
$$;

create or replace function private.has_masjid_permission(p_masjid_id uuid, p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_masjid_roles umr
    join public.roles r on r.id = umr.role_id
    where umr.masjid_id = p_masjid_id
      and umr.user_id = (select auth.uid())
      and umr.is_active = true
      and not (p_permission = any(umr.custom_deny_permissions))
      and (
        r.code = 'masjid_super_admin'
        or p_permission = any(umr.custom_grant_permissions)
        or exists (
          select 1
          from public.role_permissions rp
          join public.permissions p on p.id = rp.permission_id
          where rp.role_id = umr.role_id
            and p.code = p_permission
        )
      )
  );
$$;

create or replace function private.has_support_access(p_masjid_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.support_access_grants g
    join public.platform_admins pa on pa.auth_user_id = g.platform_admin_user_id
    where g.masjid_id = p_masjid_id
      and g.platform_admin_user_id = (select auth.uid())
      and pa.is_active = true
      and g.revoked_at is null
      and g.expires_at > timezone('utc', now())
  );
$$;

grant execute on function private.is_platform_admin() to authenticated;
grant execute on function private.is_masjid_member(uuid) to authenticated;
grant execute on function private.is_masjid_super_admin(uuid) to authenticated;
grant execute on function private.has_masjid_permission(uuid, text) to authenticated;
grant execute on function private.has_support_access(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Atomic Masjid Onboarding Trigger (no public SECURITY DEFINER RPC required)
-- -----------------------------------------------------------------------------
create or replace function private.handle_new_masjid()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_super_admin_role_id uuid;
  v_trial_plan_id uuid;
  v_profile_id uuid;
begin
  -- 1. Create default masjid_settings
  insert into public.masjid_settings (masjid_id)
  values (new.id)
  on conflict (masjid_id) do nothing;

  -- 2. Attach default free_trial subscription if plan exists
  select id into v_trial_plan_id
  from public.subscription_plans
  where code = 'free_trial'
  limit 1;

  if v_trial_plan_id is not null then
    insert into public.subscriptions (masjid_id, plan_id, status, trial_ends_at, current_period_end)
    values (
      new.id,
      v_trial_plan_id,
      'trialing',
      timezone('utc', now()) + interval '30 days',
      timezone('utc', now()) + interval '30 days'
    )
    on conflict (masjid_id) do nothing;
  end if;

  -- 3. Assign the creator as masjid_super_admin
  if new.created_by is not null then
    select id into v_profile_id
    from public.profiles
    where auth_user_id = new.created_by
    limit 1;

    select id into v_super_admin_role_id
    from public.roles
    where code = 'masjid_super_admin' and is_system = true
    limit 1;

    if v_super_admin_role_id is not null then
      insert into public.user_masjid_roles (user_id, profile_id, masjid_id, role_id, designation, assigned_by)
      values (new.created_by, v_profile_id, new.id, v_super_admin_role_id, 'Masjid Super Admin', new.created_by)
      on conflict (user_id, masjid_id, role_id) do nothing;
    end if;
  end if;

  -- 4. Write audit log entry
  insert into public.audit_logs (masjid_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (
    new.id,
    new.created_by,
    'masjid.created',
    'masjids',
    new.id::text,
    jsonb_build_object('masjid_code', new.masjid_code, 'name', new.name, 'status', new.status)
  );

  return new;
end;
$$;

create trigger trg_after_masjid_insert
  after insert on public.masjids
  for each row execute function private.handle_new_masjid();

-- =============================================================================
-- Enable Row Level Security on ALL public tables
-- =============================================================================
alter table public.profiles enable row level security;
alter table public.platform_admins enable row level security;
alter table public.subscription_plans enable row level security;
alter table public.masjids enable row level security;
alter table public.masjid_settings enable row level security;
alter table public.subscriptions enable row level security;
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.user_masjid_roles enable row level security;
alter table public.committee_invitations enable row level security;
alter table public.support_access_grants enable row level security;
alter table public.audit_logs enable row level security;

-- -----------------------------------------------------------------------------
-- RLS Policies: profiles
-- -----------------------------------------------------------------------------
create policy "Users can view own profile"
  on public.profiles for select
  to authenticated
  using (auth_user_id = (select auth.uid()));

create policy "Masjid admins can view profiles of members in same masjid"
  on public.profiles for select
  to authenticated
  using (
    exists (
      select 1
      from public.user_masjid_roles umr
      where umr.profile_id = public.profiles.id
        and umr.is_active = true
        and private.has_masjid_permission(umr.masjid_id, 'users.manage')
    )
  );

create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check (auth_user_id = (select auth.uid()));

create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using (auth_user_id = (select auth.uid()))
  with check (auth_user_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- RLS Policies: platform_admins
-- -----------------------------------------------------------------------------
create policy "Platform admins can view own admin record"
  on public.platform_admins for select
  to authenticated
  using (auth_user_id = (select auth.uid()) or private.is_platform_admin());

-- -----------------------------------------------------------------------------
-- RLS Policies: subscription_plans (readable by authenticated users)
-- -----------------------------------------------------------------------------
create policy "Authenticated users can read active subscription plans"
  on public.subscription_plans for select
  to authenticated
  using (is_active = true or private.is_platform_admin());

create policy "Platform admins manage subscription plans"
  on public.subscription_plans for all
  to authenticated
  using (private.is_platform_admin())
  with check (private.is_platform_admin());

-- -----------------------------------------------------------------------------
-- RLS Policies: masjids
-- -----------------------------------------------------------------------------
create policy "Members and platform admins can view masjids"
  on public.masjids for select
  to authenticated
  using (
    private.is_masjid_member(id)
    or created_by = (select auth.uid())
    or private.is_platform_admin()
  );

create policy "Authenticated users can register a new masjid"
  on public.masjids for insert
  to authenticated
  with check (
    created_by = (select auth.uid())
    and status = 'pending'
  );

create policy "Masjid super admins and platform admins can update masjid"
  on public.masjids for update
  to authenticated
  using (
    private.is_masjid_super_admin(id)
    or private.has_masjid_permission(id, 'masjid.settings')
    or private.is_platform_admin()
  )
  with check (
    private.is_masjid_super_admin(id)
    or private.has_masjid_permission(id, 'masjid.settings')
    or private.is_platform_admin()
  );

-- -----------------------------------------------------------------------------
-- RLS Policies: masjid_settings
-- -----------------------------------------------------------------------------
create policy "Members can view own masjid settings"
  on public.masjid_settings for select
  to authenticated
  using (private.is_masjid_member(masjid_id) or private.has_support_access(masjid_id));

create policy "Masjid admins can update own masjid settings"
  on public.masjid_settings for update
  to authenticated
  using (
    private.is_masjid_super_admin(masjid_id)
    or private.has_masjid_permission(masjid_id, 'masjid.settings')
  )
  with check (
    private.is_masjid_super_admin(masjid_id)
    or private.has_masjid_permission(masjid_id, 'masjid.settings')
  );

-- -----------------------------------------------------------------------------
-- RLS Policies: subscriptions
-- -----------------------------------------------------------------------------
create policy "Masjid admins and platform admins can view subscription"
  on public.subscriptions for select
  to authenticated
  using (
    private.is_masjid_super_admin(masjid_id)
    or private.has_masjid_permission(masjid_id, 'masjid.settings')
    or private.is_platform_admin()
  );

create policy "Platform admins can update subscriptions"
  on public.subscriptions for update
  to authenticated
  using (private.is_platform_admin())
  with check (private.is_platform_admin());

-- -----------------------------------------------------------------------------
-- RLS Policies: roles, permissions, role_permissions
-- -----------------------------------------------------------------------------
create policy "Authenticated users can view system and own masjid roles"
  on public.roles for select
  to authenticated
  using (is_system = true or private.is_masjid_member(masjid_id));

create policy "Masjid super admins manage custom roles"
  on public.roles for insert
  to authenticated
  with check (
    is_system = false
    and masjid_id is not null
    and private.is_masjid_super_admin(masjid_id)
  );

create policy "Authenticated users can read permissions catalog"
  on public.permissions for select
  to authenticated
  using (true);

create policy "Authenticated users can read role permissions"
  on public.role_permissions for select
  to authenticated
  using (
    exists (
      select 1 from public.roles r
      where r.id = role_id
        and (r.is_system = true or private.is_masjid_member(r.masjid_id))
    )
  );

-- -----------------------------------------------------------------------------
-- RLS Policies: user_masjid_roles
-- -----------------------------------------------------------------------------
create policy "Users view own roles and masjid managers view tenant roles"
  on public.user_masjid_roles for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or private.has_masjid_permission(masjid_id, 'users.manage')
    or private.is_masjid_super_admin(masjid_id)
  );

create policy "Masjid user managers can assign roles in their masjid"
  on public.user_masjid_roles for insert
  to authenticated
  with check (
    private.is_masjid_super_admin(masjid_id)
    or private.has_masjid_permission(masjid_id, 'users.manage')
  );

create policy "Masjid user managers can update roles in their masjid"
  on public.user_masjid_roles for update
  to authenticated
  using (
    private.is_masjid_super_admin(masjid_id)
    or private.has_masjid_permission(masjid_id, 'users.manage')
  )
  with check (
    private.is_masjid_super_admin(masjid_id)
    or private.has_masjid_permission(masjid_id, 'users.manage')
  );

-- -----------------------------------------------------------------------------
-- RLS Policies: committee_invitations
-- -----------------------------------------------------------------------------
create policy "Masjid user managers can view invitations"
  on public.committee_invitations for select
  to authenticated
  using (
    private.is_masjid_super_admin(masjid_id)
    or private.has_masjid_permission(masjid_id, 'users.manage')
  );

create policy "Masjid user managers can create invitations"
  on public.committee_invitations for insert
  to authenticated
  with check (
    invited_by = (select auth.uid())
    and (
      private.is_masjid_super_admin(masjid_id)
      or private.has_masjid_permission(masjid_id, 'users.manage')
    )
  );

create policy "Masjid user managers can update invitations"
  on public.committee_invitations for update
  to authenticated
  using (
    private.is_masjid_super_admin(masjid_id)
    or private.has_masjid_permission(masjid_id, 'users.manage')
  )
  with check (
    private.is_masjid_super_admin(masjid_id)
    or private.has_masjid_permission(masjid_id, 'users.manage')
  );

-- -----------------------------------------------------------------------------
-- RLS Policies: support_access_grants
-- -----------------------------------------------------------------------------
create policy "Masjid super admins and granted platform admins can view support grants"
  on public.support_access_grants for select
  to authenticated
  using (
    private.is_masjid_super_admin(masjid_id)
    or platform_admin_user_id = (select auth.uid())
  );

create policy "Only masjid super admins can grant support access"
  on public.support_access_grants for insert
  to authenticated
  with check (
    granted_by = (select auth.uid())
    and private.is_masjid_super_admin(masjid_id)
  );

create policy "Only masjid super admins can revoke support access"
  on public.support_access_grants for update
  to authenticated
  using (private.is_masjid_super_admin(masjid_id))
  with check (private.is_masjid_super_admin(masjid_id));

-- -----------------------------------------------------------------------------
-- RLS Policies: audit_logs (append-only)
-- -----------------------------------------------------------------------------
create policy "Masjid super admins and platform admins view allowed audit logs"
  on public.audit_logs for select
  to authenticated
  using (
    (masjid_id is not null and private.is_masjid_super_admin(masjid_id))
    or (masjid_id is null and private.is_platform_admin())
    or (masjid_id is not null and private.has_support_access(masjid_id))
  );

create policy "Authenticated users can append audit logs for their actions"
  on public.audit_logs for insert
  to authenticated
  with check (
    actor_user_id = (select auth.uid())
    and (
      masjid_id is null
      or private.is_masjid_member(masjid_id)
      or private.is_platform_admin()
    )
  );

-- 20261228000002_phase1_seed_rbac.sql
-- =============================================================================
-- NextGen Masjid Management Platform
-- Migration 000002: Seed System Roles, Permissions & Subscription Plans
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Default Subscription Plans
-- -----------------------------------------------------------------------------
insert into public.subscription_plans (code, name, description, monthly_price_inr, annual_price_inr, max_households, max_committee_members, features)
values
  (
    'free_trial',
    '30-Day Free Trial',
    'Full access to core Masjid management features for 30 days.',
    0,
    0,
    200,
    15,
    '{"mobile_app": true, "digital_id": true, "reports": true, "ai_assistant": false, "whatsapp": false}'::jsonb
  ),
  (
    'community',
    'Community Plan',
    'Designed for growing Masjids and Jamaats with full finance and welfare modules.',
    999,
    9990,
    1000,
    40,
    '{"mobile_app": true, "digital_id": true, "reports": true, "ai_assistant": true, "whatsapp": true}'::jsonb
  ),
  (
    'enterprise',
    'Enterprise Plan',
    'Unlimited households, custom roles, priority support, and advanced analytics.',
    2499,
    24990,
    null,
    null,
    '{"mobile_app": true, "digital_id": true, "reports": true, "ai_assistant": true, "whatsapp": true, "custom_roles": true}'::jsonb
  )
on conflict (code) do nothing;

-- -----------------------------------------------------------------------------
-- Granular Permissions Catalog
-- -----------------------------------------------------------------------------
insert into public.permissions (code, category, description)
values
  ('records.view', 'core', 'View standard Masjid records'),
  ('records.create', 'core', 'Add new records'),
  ('records.edit', 'core', 'Edit existing records'),
  ('records.delete', 'core', 'Delete records'),
  ('requests.approve', 'workflow', 'Approve welfare, scholarship, and community requests'),
  ('reports.generate', 'reports', 'Generate and export PDF/Excel reports'),
  ('finance.access', 'finance', 'View and manage donations, contributions, expenses, and salaries'),
  ('users.manage', 'admin', 'Invite committee members and manage roles and permissions'),
  ('announcements.manage', 'communication', 'Create and publish announcements and alerts'),
  ('committee.manage', 'committee', 'Manage committee meetings, minutes, resolutions, and tasks'),
  ('households.manage', 'jamaat', 'Register and manage Jamaat households and family members'),
  ('education.manage', 'education', 'Manage students and scholarship records'),
  ('welfare.view_sensitive', 'welfare', 'Access sensitive beneficiary and welfare assistance records'),
  ('prayer.manage', 'activities', 'Manage daily prayer timings, Jumuah, Ramadan, and Eid schedules'),
  ('masjid.settings', 'admin', 'Update Masjid profile, language, and configuration')
on conflict (code) do nothing;

-- -----------------------------------------------------------------------------
-- Canonical System Roles
-- -----------------------------------------------------------------------------
insert into public.roles (code, name, description, masjid_id, is_system)
values
  ('masjid_super_admin', 'Masjid Super Admin', 'Complete control of their Masjid tenant.', null, true),
  ('president', 'Masjid President / Mutawalli', 'Overall Masjid management and approvals.', null, true),
  ('secretary', 'Secretary', 'Administration, committee records, and household registry.', null, true),
  ('treasurer', 'Treasurer', 'Accounts, donations, contributions, expenses, and salaries.', null, true),
  ('imam', 'Imam', 'Prayer schedules, Jumuah, Ramadan, Eid, and religious programs.', null, true),
  ('education_coordinator', 'Education Coordinator', 'Students, academic records, and scholarships.', null, true),
  ('welfare_coordinator', 'Welfare Coordinator', 'Charity, assistance requests, and beneficiary records.', null, true),
  ('committee_member', 'Committee Member', 'Assigned responsibilities and tasks.', null, true),
  ('jamaat_member', 'Jamaat Member', 'Own family profile, receipts, and public Masjid updates.', null, true)
on conflict (masjid_id, code) do nothing;

-- -----------------------------------------------------------------------------
-- Default Role -> Permission Mappings
-- -----------------------------------------------------------------------------
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on true
where r.is_system = true
  and (
    (r.code = 'masjid_super_admin')
    or (r.code = 'president' and p.code in (
      'records.view', 'records.create', 'records.edit', 'requests.approve',
      'reports.generate', 'finance.access', 'users.manage', 'announcements.manage',
      'committee.manage', 'households.manage', 'education.manage',
      'welfare.view_sensitive', 'prayer.manage', 'masjid.settings'
    ))
    or (r.code = 'secretary' and p.code in (
      'records.view', 'records.create', 'records.edit', 'reports.generate',
      'announcements.manage', 'committee.manage', 'households.manage', 'prayer.manage'
    ))
    or (r.code = 'treasurer' and p.code in (
      'records.view', 'records.create', 'records.edit', 'reports.generate', 'finance.access'
    ))
    or (r.code = 'imam' and p.code in (
      'records.view', 'announcements.manage', 'prayer.manage'
    ))
    or (r.code = 'education_coordinator' and p.code in (
      'records.view', 'records.create', 'records.edit', 'reports.generate', 'education.manage'
    ))
    or (r.code = 'welfare_coordinator' and p.code in (
      'records.view', 'records.create', 'records.edit', 'reports.generate',
      'welfare.view_sensitive', 'requests.approve'
    ))
    or (r.code = 'committee_member' and p.code in (
      'records.view'
    ))
    or (r.code = 'jamaat_member' and p.code in (
      'records.view'
    ))
  )
on conflict (role_id, permission_id) do nothing;

-- 20261228000003_phase2_user_management.sql
-- =============================================================================
-- NextGen Masjid Management Platform
-- Migration 000003: Phase 2 User Management
--   - households
--   - household_members
--   - committee_members
--   - digital_ids
-- =============================================================================
-- Strict tenant isolation (masjid_id + RLS + indexes + WITH CHECK on UPDATE).
-- Separated profiles allow household members without an app login account.
-- =============================================================================

create type public.household_status as enum ('active', 'inactive', 'transferred', 'pending');
create type public.employment_status as enum ('employed', 'self_employed', 'unemployed', 'student', 'retired', 'homemaker', 'other');
create type public.digital_id_status as enum ('active', 'revoked', 'expired');

-- -----------------------------------------------------------------------------
-- Households
-- -----------------------------------------------------------------------------
create table public.households (
  id uuid primary key default gen_random_uuid(),
  masjid_id uuid not null references public.masjids(id) on delete cascade,
  household_code text not null,
  head_of_family text not null check (char_length(trim(head_of_family)) >= 2),
  head_profile_id uuid references public.profiles(id) on delete set null,
  phone text not null,
  address text not null,
  ward_area text not null,
  occupation text,
  education_summary text,
  employment_summary text,
  status public.household_status not null default 'active',
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (masjid_id, household_code)
);

create index idx_households_masjid_id on public.households(masjid_id);
create index idx_households_masjid_ward on public.households(masjid_id, ward_area);
create index idx_households_masjid_status on public.households(masjid_id, status);
create index idx_households_phone on public.households(masjid_id, phone);

create trigger trg_households_updated_at
  before update on public.households
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Household Members (each person can exist without an auth login)
-- -----------------------------------------------------------------------------
create table public.household_members (
  id uuid primary key default gen_random_uuid(),
  masjid_id uuid not null references public.masjids(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete set null,
  member_code text not null,
  full_name text not null check (char_length(trim(full_name)) >= 2),
  relationship text not null, -- Head, Spouse, Son, Daughter, Parent, Other
  gender text check (gender in ('male', 'female', 'other')),
  date_of_birth date,
  phone text,
  education_level text,
  school_or_college text,
  is_student boolean not null default false,
  occupation text,
  employment_status public.employment_status not null default 'other',
  is_head boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (masjid_id, member_code)
);

create index idx_household_members_masjid_id on public.household_members(masjid_id);
create index idx_household_members_household_id on public.household_members(household_id);
create index idx_household_members_profile_id on public.household_members(profile_id) where profile_id is not null;
create index idx_household_members_employment on public.household_members(masjid_id, employment_status);

create trigger trg_household_members_updated_at
  before update on public.household_members
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Committee Members (term & responsibilities tracking linked to roles)
-- -----------------------------------------------------------------------------
create table public.committee_members (
  id uuid primary key default gen_random_uuid(),
  masjid_id uuid not null references public.masjids(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete set null,
  user_masjid_role_id uuid references public.user_masjid_roles(id) on delete set null,
  full_name text not null,
  phone text not null,
  designation text not null,
  role_code text not null,
  responsibilities text,
  term_start date,
  term_end date,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index idx_committee_members_masjid_id on public.committee_members(masjid_id);
create index idx_committee_members_role_code on public.committee_members(masjid_id, role_code);

create trigger trg_committee_members_updated_at
  before update on public.committee_members
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Digital Jamaat IDs (private QR token — never exposes sensitive data in URL)
-- -----------------------------------------------------------------------------
create table public.digital_ids (
  id uuid primary key default gen_random_uuid(),
  masjid_id uuid not null references public.masjids(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  member_id uuid not null references public.household_members(id) on delete cascade,
  card_number text not null,
  qr_token text not null unique,
  status public.digital_id_status not null default 'active',
  issued_at timestamptz not null default timezone('utc', now()),
  expires_at timestamptz,
  issued_by uuid references auth.users(id) on delete set null,
  unique (masjid_id, card_number)
);

create index idx_digital_ids_masjid_id on public.digital_ids(masjid_id);
create index idx_digital_ids_member_id on public.digital_ids(member_id);
create index idx_digital_ids_qr_token on public.digital_ids(qr_token);

-- =============================================================================
-- Row Level Security Policies
-- =============================================================================
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.committee_members enable row level security;
alter table public.digital_ids enable row level security;

-- households
create policy "Authorized masjid staff view households"
  on public.households for select
  to authenticated
  using (
    private.has_masjid_permission(masjid_id, 'households.manage')
    or private.is_masjid_super_admin(masjid_id)
    or private.has_support_access(masjid_id)
    or head_profile_id in (select p.id from public.profiles p where p.auth_user_id = (select auth.uid()))
  );

create policy "Household managers create households"
  on public.households for insert
  to authenticated
  with check (
    private.has_masjid_permission(masjid_id, 'households.manage')
    or private.is_masjid_super_admin(masjid_id)
  );

create policy "Household managers update households"
  on public.households for update
  to authenticated
  using (
    private.has_masjid_permission(masjid_id, 'households.manage')
    or private.is_masjid_super_admin(masjid_id)
  )
  with check (
    private.has_masjid_permission(masjid_id, 'households.manage')
    or private.is_masjid_super_admin(masjid_id)
  );

-- household_members
create policy "Authorized staff and own household view members"
  on public.household_members for select
  to authenticated
  using (
    private.has_masjid_permission(masjid_id, 'households.manage')
    or private.is_masjid_super_admin(masjid_id)
    or private.has_support_access(masjid_id)
    or profile_id in (select p.id from public.profiles p where p.auth_user_id = (select auth.uid()))
  );

create policy "Household managers insert members"
  on public.household_members for insert
  to authenticated
  with check (
    private.has_masjid_permission(masjid_id, 'households.manage')
    or private.is_masjid_super_admin(masjid_id)
  );

create policy "Household managers update members"
  on public.household_members for update
  to authenticated
  using (
    private.has_masjid_permission(masjid_id, 'households.manage')
    or private.is_masjid_super_admin(masjid_id)
  )
  with check (
    private.has_masjid_permission(masjid_id, 'households.manage')
    or private.is_masjid_super_admin(masjid_id)
  );

-- committee_members
create policy "Masjid members view committee directory"
  on public.committee_members for select
  to authenticated
  using (private.is_masjid_member(masjid_id) or private.has_support_access(masjid_id));

create policy "Committee managers insert committee members"
  on public.committee_members for insert
  to authenticated
  with check (
    private.has_masjid_permission(masjid_id, 'committee.manage')
    or private.has_masjid_permission(masjid_id, 'users.manage')
    or private.is_masjid_super_admin(masjid_id)
  );

create policy "Committee managers update committee members"
  on public.committee_members for update
  to authenticated
  using (
    private.has_masjid_permission(masjid_id, 'committee.manage')
    or private.has_masjid_permission(masjid_id, 'users.manage')
    or private.is_masjid_super_admin(masjid_id)
  )
  with check (
    private.has_masjid_permission(masjid_id, 'committee.manage')
    or private.has_masjid_permission(masjid_id, 'users.manage')
    or private.is_masjid_super_admin(masjid_id)
  );

-- digital_ids
create policy "Staff and card owner view digital IDs"
  on public.digital_ids for select
  to authenticated
  using (
    private.has_masjid_permission(masjid_id, 'households.manage')
    or private.is_masjid_super_admin(masjid_id)
    or member_id in (
      select hm.id
      from public.household_members hm
      join public.profiles p on p.id = hm.profile_id
      where p.auth_user_id = (select auth.uid())
    )
  );

create policy "Household managers issue digital IDs"
  on public.digital_ids for insert
  to authenticated
  with check (
    private.has_masjid_permission(masjid_id, 'households.manage')
    or private.is_masjid_super_admin(masjid_id)
  );

create policy "Household managers update digital IDs"
  on public.digital_ids for update
  to authenticated
  using (
    private.has_masjid_permission(masjid_id, 'households.manage')
    or private.is_masjid_super_admin(masjid_id)
  )
  with check (
    private.has_masjid_permission(masjid_id, 'households.manage')
    or private.is_masjid_super_admin(masjid_id)
  );

-- 20261228000004_phase3_core_management.sql
-- =============================================================================
-- NextGen Masjid Management Platform
-- Migration 000004: Phase 3 Core Management
--   - prayer_timings
--   - events
--   - announcements
--   - committee_meetings
--   - tasks
-- =============================================================================

create type public.event_category as enum ('religious', 'education', 'community', 'ramadan', 'eid', 'youth', 'other');
create type public.announcement_priority as enum ('normal', 'important', 'emergency');
create type public.task_status as enum ('pending', 'in_progress', 'completed');

-- -----------------------------------------------------------------------------
-- Prayer Timings (1 active schedule row per masjid, plus date-specific overrides)
-- -----------------------------------------------------------------------------
create table public.prayer_timings (
  id uuid primary key default gen_random_uuid(),
  masjid_id uuid not null references public.masjids(id) on delete cascade,
  effective_date date not null default current_date,
  fajr_adhan text not null,
  fajr_iqamah text not null,
  dhuhr_adhan text not null,
  dhuhr_iqamah text not null,
  asr_adhan text not null,
  asr_iqamah text not null,
  maghrib_adhan text not null,
  maghrib_iqamah text not null,
  isha_adhan text not null,
  isha_iqamah text not null,
  jumuah_adhan text,
  jumuah_khutbah text,
  jumuah_salah text,
  imam_name text,
  muazzin_name text,
  notes text,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (masjid_id, effective_date)
);

create index idx_prayer_timings_masjid_date on public.prayer_timings(masjid_id, effective_date desc);

create trigger trg_prayer_timings_updated_at
  before update on public.prayer_timings
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Events
-- -----------------------------------------------------------------------------
create table public.events (
  id uuid primary key default gen_random_uuid(),
  masjid_id uuid not null references public.masjids(id) on delete cascade,
  title text not null,
  description text,
  category public.event_category not null default 'religious',
  speaker text,
  venue text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  is_public boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index idx_events_masjid_starts on public.events(masjid_id, starts_at desc);

create trigger trg_events_updated_at
  before update on public.events
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Announcements & Circulars
-- -----------------------------------------------------------------------------
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  masjid_id uuid not null references public.masjids(id) on delete cascade,
  title text not null,
  body text not null,
  priority public.announcement_priority not null default 'normal',
  target_audience text not null default 'all_jamaat',
  channels text[] not null default array['app'],
  published_at timestamptz not null default timezone('utc', now()),
  expires_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

create index idx_announcements_masjid_published on public.announcements(masjid_id, published_at desc);

-- -----------------------------------------------------------------------------
-- Committee Meetings (minutes & resolutions)
-- -----------------------------------------------------------------------------
create table public.committee_meetings (
  id uuid primary key default gen_random_uuid(),
  masjid_id uuid not null references public.masjids(id) on delete cascade,
  title text not null,
  agenda text,
  venue text,
  scheduled_at timestamptz not null,
  minutes text,
  resolutions text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index idx_committee_meetings_masjid on public.committee_meetings(masjid_id, scheduled_at desc);

create trigger trg_committee_meetings_updated_at
  before update on public.committee_meetings
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Committee Tasks
-- -----------------------------------------------------------------------------
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  masjid_id uuid not null references public.masjids(id) on delete cascade,
  title text not null,
  description text,
  assigned_to_name text,
  due_date date,
  status public.task_status not null default 'pending',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index idx_tasks_masjid_status on public.tasks(masjid_id, status);

create trigger trg_tasks_updated_at
  before update on public.tasks
  for each row execute function private.set_updated_at();

-- =============================================================================
-- Row Level Security Policies
-- =============================================================================
alter table public.prayer_timings enable row level security;
alter table public.events enable row level security;
alter table public.announcements enable row level security;
alter table public.committee_meetings enable row level security;
alter table public.tasks enable row level security;

-- prayer_timings
create policy "Members view own masjid prayer timings"
  on public.prayer_timings for select
  to authenticated
  using (private.is_masjid_member(masjid_id) or private.has_support_access(masjid_id));

create policy "Prayer managers insert prayer timings"
  on public.prayer_timings for insert
  to authenticated
  with check (
    private.has_masjid_permission(masjid_id, 'prayer.manage')
    or private.is_masjid_super_admin(masjid_id)
  );

create policy "Prayer managers update prayer timings"
  on public.prayer_timings for update
  to authenticated
  using (
    private.has_masjid_permission(masjid_id, 'prayer.manage')
    or private.is_masjid_super_admin(masjid_id)
  )
  with check (
    private.has_masjid_permission(masjid_id, 'prayer.manage')
    or private.is_masjid_super_admin(masjid_id)
  );

-- events
create policy "Members view own masjid events"
  on public.events for select
  to authenticated
  using (private.is_masjid_member(masjid_id) or private.has_support_access(masjid_id));

create policy "Authorized staff manage events"
  on public.events for insert
  to authenticated
  with check (
    private.has_masjid_permission(masjid_id, 'prayer.manage')
    or private.has_masjid_permission(masjid_id, 'announcements.manage')
    or private.is_masjid_super_admin(masjid_id)
  );

create policy "Authorized staff update events"
  on public.events for update
  to authenticated
  using (
    private.has_masjid_permission(masjid_id, 'prayer.manage')
    or private.has_masjid_permission(masjid_id, 'announcements.manage')
    or private.is_masjid_super_admin(masjid_id)
  )
  with check (
    private.has_masjid_permission(masjid_id, 'prayer.manage')
    or private.has_masjid_permission(masjid_id, 'announcements.manage')
    or private.is_masjid_super_admin(masjid_id)
  );

-- announcements
create policy "Members view own masjid announcements"
  on public.announcements for select
  to authenticated
  using (private.is_masjid_member(masjid_id) or private.has_support_access(masjid_id));

create policy "Announcement managers create announcements"
  on public.announcements for insert
  to authenticated
  with check (
    private.has_masjid_permission(masjid_id, 'announcements.manage')
    or private.is_masjid_super_admin(masjid_id)
  );

-- committee_meetings
create policy "Committee managers view meetings"
  on public.committee_meetings for select
  to authenticated
  using (
    private.has_masjid_permission(masjid_id, 'committee.manage')
    or private.is_masjid_super_admin(masjid_id)
    or private.has_support_access(masjid_id)
  );

create policy "Committee managers create meetings"
  on public.committee_meetings for insert
  to authenticated
  with check (
    private.has_masjid_permission(masjid_id, 'committee.manage')
    or private.is_masjid_super_admin(masjid_id)
  );

-- tasks
create policy "Committee managers view tasks"
  on public.tasks for select
  to authenticated
  using (
    private.has_masjid_permission(masjid_id, 'committee.manage')
    or private.is_masjid_super_admin(masjid_id)
  );

create policy "Committee managers insert tasks"
  on public.tasks for insert
  to authenticated
  with check (
    private.has_masjid_permission(masjid_id, 'committee.manage')
    or private.is_masjid_super_admin(masjid_id)
  );

create policy "Committee managers update tasks"
  on public.tasks for update
  to authenticated
  using (
    private.has_masjid_permission(masjid_id, 'committee.manage')
    or private.is_masjid_super_admin(masjid_id)
  )
  with check (
    private.has_masjid_permission(masjid_id, 'committee.manage')
    or private.is_masjid_super_admin(masjid_id)
  );

-- 20261228000005_phase4_finance.sql
-- =============================================================================
-- NextGen Masjid Management Platform
-- Migration 000005: Phase 4 Accounts & Finance
--   - donations
--   - contributions
--   - expenses
--   - salaries
--   - receipts
-- =============================================================================
-- Strict financial isolation: requires `finance.access` permission or
-- `masjid_super_admin` role. Platform admins do NOT have automatic access.
-- =============================================================================

create type public.donation_category as enum ('general', 'zakat', 'sadaqah', 'ramadan', 'building', 'education', 'welfare');
create type public.payment_method as enum ('cash', 'upi', 'bank_transfer', 'cheque', 'online');
create type public.payment_status as enum ('paid', 'pending', 'partial', 'overdue');

create table public.donations (
  id uuid primary key default gen_random_uuid(),
  masjid_id uuid not null references public.masjids(id) on delete cascade,
  household_id uuid references public.households(id) on delete set null,
  donor_name text not null,
  donor_phone text,
  category public.donation_category not null default 'general',
  amount_inr numeric(12,2) not null check (amount_inr > 0),
  payment_method public.payment_method not null default 'cash',
  donated_on date not null default current_date,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

create index idx_donations_masjid_date on public.donations(masjid_id, donated_on desc);
create index idx_donations_category on public.donations(masjid_id, category);

create table public.contributions (
  id uuid primary key default gen_random_uuid(),
  masjid_id uuid not null references public.masjids(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  month_label text not null, -- e.g. '2026-12'
  amount_inr numeric(12,2) not null check (amount_inr >= 0),
  status public.payment_status not null default 'pending',
  payment_method public.payment_method,
  paid_on date,
  created_at timestamptz not null default timezone('utc', now()),
  unique (masjid_id, household_id, month_label)
);

create index idx_contributions_masjid_status on public.contributions(masjid_id, status);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  masjid_id uuid not null references public.masjids(id) on delete cascade,
  title text not null,
  category text not null, -- Electricity, Water, Maintenance, Event, Cleaning, etc.
  vendor text,
  amount_inr numeric(12,2) not null check (amount_inr > 0),
  payment_method public.payment_method not null default 'cash',
  spent_on date not null default current_date,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

create index idx_expenses_masjid_date on public.expenses(masjid_id, spent_on desc);

create table public.salaries (
  id uuid primary key default gen_random_uuid(),
  masjid_id uuid not null references public.masjids(id) on delete cascade,
  staff_name text not null,
  designation text not null, -- Imam, Muazzin, Caretaker, etc.
  month_label text not null,
  amount_inr numeric(12,2) not null check (amount_inr > 0),
  status public.payment_status not null default 'pending',
  paid_on date,
  payment_method public.payment_method,
  created_at timestamptz not null default timezone('utc', now())
);

create index idx_salaries_masjid_month on public.salaries(masjid_id, month_label desc);

create table public.receipts (
  id uuid primary key default gen_random_uuid(),
  masjid_id uuid not null references public.masjids(id) on delete cascade,
  receipt_number text not null,
  source_type text not null check (source_type in ('donation', 'contribution')),
  source_id uuid not null,
  issued_to text not null,
  amount_inr numeric(12,2) not null check (amount_inr > 0),
  issued_at timestamptz not null default timezone('utc', now()),
  unique (masjid_id, receipt_number)
);

create index idx_receipts_masjid_issued on public.receipts(masjid_id, issued_at desc);

-- =============================================================================
-- Strict RLS (finance.access or masjid_super_admin)
-- =============================================================================
alter table public.donations enable row level security;
alter table public.contributions enable row level security;
alter table public.expenses enable row level security;
alter table public.salaries enable row level security;
alter table public.receipts enable row level security;

create policy "Finance users view donations"
  on public.donations for select to authenticated
  using (private.has_masjid_permission(masjid_id, 'finance.access') or private.is_masjid_super_admin(masjid_id));
create policy "Finance users insert donations"
  on public.donations for insert to authenticated
  with check (private.has_masjid_permission(masjid_id, 'finance.access') or private.is_masjid_super_admin(masjid_id));

create policy "Finance users view contributions"
  on public.contributions for select to authenticated
  using (private.has_masjid_permission(masjid_id, 'finance.access') or private.is_masjid_super_admin(masjid_id));
create policy "Finance users insert contributions"
  on public.contributions for insert to authenticated
  with check (private.has_masjid_permission(masjid_id, 'finance.access') or private.is_masjid_super_admin(masjid_id));
create policy "Finance users update contributions"
  on public.contributions for update to authenticated
  using (private.has_masjid_permission(masjid_id, 'finance.access') or private.is_masjid_super_admin(masjid_id))
  with check (private.has_masjid_permission(masjid_id, 'finance.access') or private.is_masjid_super_admin(masjid_id));

create policy "Finance users view expenses"
  on public.expenses for select to authenticated
  using (private.has_masjid_permission(masjid_id, 'finance.access') or private.is_masjid_super_admin(masjid_id));
create policy "Finance users insert expenses"
  on public.expenses for insert to authenticated
  with check (private.has_masjid_permission(masjid_id, 'finance.access') or private.is_masjid_super_admin(masjid_id));

create policy "Finance users view salaries"
  on public.salaries for select to authenticated
  using (private.has_masjid_permission(masjid_id, 'finance.access') or private.is_masjid_super_admin(masjid_id));
create policy "Finance users insert salaries"
  on public.salaries for insert to authenticated
  with check (private.has_masjid_permission(masjid_id, 'finance.access') or private.is_masjid_super_admin(masjid_id));
create policy "Finance users update salaries"
  on public.salaries for update to authenticated
  using (private.has_masjid_permission(masjid_id, 'finance.access') or private.is_masjid_super_admin(masjid_id))
  with check (private.has_masjid_permission(masjid_id, 'finance.access') or private.is_masjid_super_admin(masjid_id));

create policy "Finance users view receipts"
  on public.receipts for select to authenticated
  using (private.has_masjid_permission(masjid_id, 'finance.access') or private.is_masjid_super_admin(masjid_id));
create policy "Finance users insert receipts"
  on public.receipts for insert to authenticated
  with check (private.has_masjid_permission(masjid_id, 'finance.access') or private.is_masjid_super_admin(masjid_id));

-- 20261228000006_phase5_community_services.sql
-- =============================================================================
-- NextGen Masjid Management Platform
-- Migration 000006: Phase 5 Community Services
--   - students & scholarship_applications
--   - welfare_applications (restricted to welfare.view_sensitive)
--   - marriage_applications
--   - employment_records
--   - properties & maintenance_requests
-- =============================================================================

create type public.approval_status as enum ('pending', 'approved', 'rejected', 'disbursed', 'completed');

create table public.scholarship_applications (
  id uuid primary key default gen_random_uuid(),
  masjid_id uuid not null references public.masjids(id) on delete cascade,
  student_name text not null,
  institution text not null,
  course_level text not null,
  requested_amount_inr numeric(12,2) not null check (requested_amount_inr > 0),
  academic_score text,
  status public.approval_status not null default 'pending',
  created_at timestamptz not null default timezone('utc', now())
);
create index idx_scholarship_masjid on public.scholarship_applications(masjid_id, status);

create table public.welfare_applications (
  id uuid primary key default gen_random_uuid(),
  masjid_id uuid not null references public.masjids(id) on delete cascade,
  beneficiary_name text not null,
  category text not null, -- Medical, Emergency, Food Kit, Marriage Aid, Financial
  requested_amount_inr numeric(12,2) not null default 0 check (requested_amount_inr >= 0),
  summary text not null,
  status public.approval_status not null default 'pending',
  created_at timestamptz not null default timezone('utc', now())
);
create index idx_welfare_masjid on public.welfare_applications(masjid_id, status);

create table public.marriage_applications (
  id uuid primary key default gen_random_uuid(),
  masjid_id uuid not null references public.masjids(id) on delete cascade,
  groom_name text not null,
  bride_name text not null,
  nikah_date date,
  venue text,
  contact_phone text not null,
  status public.approval_status not null default 'pending',
  created_at timestamptz not null default timezone('utc', now())
);
create index idx_marriage_masjid on public.marriage_applications(masjid_id, status);

create table public.employment_records (
  id uuid primary key default gen_random_uuid(),
  masjid_id uuid not null references public.masjids(id) on delete cascade,
  candidate_name text not null,
  qualification text not null,
  skills text not null,
  phone text not null,
  employment_status text not null default 'seeking',
  created_at timestamptz not null default timezone('utc', now())
);
create index idx_employment_masjid on public.employment_records(masjid_id);

create table public.properties (
  id uuid primary key default gen_random_uuid(),
  masjid_id uuid not null references public.masjids(id) on delete cascade,
  name text not null,
  property_type text not null, -- Land, Building, Commercial Shop, Equipment
  location text,
  valuation_inr numeric(14,2),
  notes text,
  created_at timestamptz not null default timezone('utc', now())
);
create index idx_properties_masjid on public.properties(masjid_id);

create table public.maintenance_requests (
  id uuid primary key default gen_random_uuid(),
  masjid_id uuid not null references public.masjids(id) on delete cascade,
  property_name text not null,
  issue text not null,
  estimated_cost_inr numeric(12,2),
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved')),
  created_at timestamptz not null default timezone('utc', now())
);
create index idx_maintenance_masjid on public.maintenance_requests(masjid_id, status);

-- =============================================================================
-- Enable RLS & Strict Policies
-- =============================================================================
alter table public.scholarship_applications enable row level security;
alter table public.welfare_applications enable row level security;
alter table public.marriage_applications enable row level security;
alter table public.employment_records enable row level security;
alter table public.properties enable row level security;
alter table public.maintenance_requests enable row level security;

create policy "Education managers access scholarships"
  on public.scholarship_applications for all to authenticated
  using (private.has_masjid_permission(masjid_id, 'education.manage') or private.is_masjid_super_admin(masjid_id))
  with check (private.has_masjid_permission(masjid_id, 'education.manage') or private.is_masjid_super_admin(masjid_id));

-- Strictly restricted sensitive welfare policy
create policy "Authorized welfare officers only"
  on public.welfare_applications for all to authenticated
  using (private.has_masjid_permission(masjid_id, 'welfare.view_sensitive') or private.is_masjid_super_admin(masjid_id))
  with check (private.has_masjid_permission(masjid_id, 'welfare.view_sensitive') or private.is_masjid_super_admin(masjid_id));

create policy "Masjid admins manage marriage applications"
  on public.marriage_applications for all to authenticated
  using (private.has_masjid_permission(masjid_id, 'committee.manage') or private.is_masjid_super_admin(masjid_id))
  with check (private.has_masjid_permission(masjid_id, 'committee.manage') or private.is_masjid_super_admin(masjid_id));

create policy "Members view employment records"
  on public.employment_records for select to authenticated
  using (private.is_masjid_member(masjid_id));
create policy "Admins manage employment records"
  on public.employment_records for insert to authenticated
  with check (private.has_masjid_permission(masjid_id, 'households.manage') or private.is_masjid_super_admin(masjid_id));

create policy "Members view masjid properties"
  on public.properties for select to authenticated
  using (private.is_masjid_member(masjid_id));
create policy "Committee manages properties"
  on public.properties for all to authenticated
  using (private.has_masjid_permission(masjid_id, 'committee.manage') or private.is_masjid_super_admin(masjid_id))
  with check (private.has_masjid_permission(masjid_id, 'committee.manage') or private.is_masjid_super_admin(masjid_id));

create policy "Members view maintenance requests"
  on public.maintenance_requests for select to authenticated
  using (private.is_masjid_member(masjid_id));
create policy "Committee manages maintenance"
  on public.maintenance_requests for all to authenticated
  using (private.has_masjid_permission(masjid_id, 'committee.manage') or private.is_masjid_super_admin(masjid_id))
  with check (private.has_masjid_permission(masjid_id, 'committee.manage') or private.is_masjid_super_admin(masjid_id));

-- 20261229000001_funds_and_reminders.sql
-- =============================================================================
-- NextGen Masjid Management Platform
-- Migration 20261229000001: Funds Hierarchy & WhatsApp Reminders
--   - public.funds (Main fund = Monthly Fund; other funds added by Super Admin)
--   - Link donations and contributions to funds
--   - Track WhatsApp reminder timestamps & counts on contributions
-- =============================================================================

create table if not exists public.funds (
  id uuid primary key default gen_random_uuid(),
  masjid_id uuid not null references public.masjids(id) on delete cascade,
  code text not null,
  name text not null,
  description text,
  category text not null default 'general',
  is_main boolean not null default false,
  is_mandatory boolean not null default false,
  default_amount_inr numeric(12,2) check (default_amount_inr is null or default_amount_inr > 0),
  target_amount_inr numeric(12,2) check (target_amount_inr is null or target_amount_inr >= 0),
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  unique (masjid_id, code)
);

-- Ensure at most one main fund (Monthly Fund) per Masjid
create unique index if not exists idx_funds_one_main_per_masjid
  on public.funds(masjid_id)
  where is_main = true;

create index if not exists idx_funds_masjid_active on public.funds(masjid_id, is_active);

alter table public.donations
  add column if not exists fund_id uuid references public.funds(id) on delete set null;

alter table public.contributions
  add column if not exists fund_id uuid references public.funds(id) on delete set null,
  add column if not exists last_reminded_at timestamptz,
  add column if not exists reminder_count integer not null default 0;

create index if not exists idx_donations_fund on public.donations(fund_id);
create index if not exists idx_contributions_fund_month on public.contributions(masjid_id, month_label, status);

-- =============================================================================
-- Strict RLS on public.funds
--   - Finance users & Super Admin can view active funds
--   - Only Masjid Super Admin can create, update, or remove funds
-- =============================================================================
alter table public.funds enable row level security;

create policy "Finance users view funds"
  on public.funds for select to authenticated
  using (
    private.has_masjid_permission(masjid_id, 'finance.access')
    or private.is_masjid_super_admin(masjid_id)
  );

create policy "Super admin insert funds"
  on public.funds for insert to authenticated
  with check (private.is_masjid_super_admin(masjid_id));

create policy "Super admin update funds"
  on public.funds for update to authenticated
  using (private.is_masjid_super_admin(masjid_id))
  with check (private.is_masjid_super_admin(masjid_id));

create policy "Super admin delete non-main funds"
  on public.funds for delete to authenticated
  using (private.is_masjid_super_admin(masjid_id) and is_main = false);

-- 20261230000001_backend_integration.sql
-- =============================================================================
-- NextGen Masjid Management Platform
-- Migration 20261230000001: Backend integration
--   1. Closes privilege and tenant-isolation gaps in the earlier policies
--   2. Accepts committee invitations and links families by verified phone
--   3. Lets families read their own records
--   4. Issues household, member, card and receipt numbers in the database
--   5. Monthly dues, reminders and default funds
-- SECURITY DEFINER code stays in the non-exposed `private` schema. Functions in
-- `public` are SECURITY INVOKER wrappers.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1a. A masjid cannot approve itself
-- -----------------------------------------------------------------------------
create or replace function private.guard_masjid_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- No auth.uid(): SQL editor or service role.
  if (select auth.uid()) is null then
    return new;
  end if;
  if private.is_platform_admin() then
    return new;
  end if;
  if new.status is distinct from old.status
    or new.approved_by is distinct from old.approved_by
    or new.approved_at is distinct from old.approved_at
    or new.created_by is distinct from old.created_by
    or new.masjid_code is distinct from old.masjid_code
  then
    raise exception 'Only a platform administrator can change approval details.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger trg_guard_masjid_update
  before update on public.masjids
  for each row execute function private.guard_masjid_update();

drop policy "Authenticated users can register a new masjid" on public.masjids;
create policy "Authenticated users can register a new masjid"
  on public.masjids for insert
  to authenticated
  with check (
    created_by = (select auth.uid())
    and status = 'pending'
    and approved_by is null
    and approved_at is null
  );

-- -----------------------------------------------------------------------------
-- 1b. Nobody can hand out more access than they hold, or raise their own
-- -----------------------------------------------------------------------------
create or replace function private.can_assign_role(
  p_masjid_id uuid,
  p_role_id uuid,
  p_grants text[]
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.roles r
    where r.id = p_role_id
      and (r.masjid_id is null or r.masjid_id = p_masjid_id)
      and (
        private.is_masjid_super_admin(p_masjid_id)
        or (
          r.code <> 'masjid_super_admin'
          and private.has_masjid_permission(p_masjid_id, 'users.manage')
          and not exists (
            select 1
            from (
              select p.code
              from public.role_permissions rp
              join public.permissions p on p.id = rp.permission_id
              where rp.role_id = r.id
              union
              select unnest(coalesce(p_grants, '{}'::text[]))
            ) wanted
            where not private.has_masjid_permission(p_masjid_id, wanted.code)
          )
        )
      )
  );
$$;

drop policy "Masjid user managers can assign roles in their masjid" on public.user_masjid_roles;
create policy "Masjid user managers can assign roles in their masjid"
  on public.user_masjid_roles for insert
  to authenticated
  with check (
    private.can_assign_role(masjid_id, role_id, custom_grant_permissions)
    and (user_id <> (select auth.uid()) or private.is_masjid_super_admin(masjid_id))
  );

drop policy "Masjid user managers can update roles in their masjid" on public.user_masjid_roles;
create policy "Masjid user managers can update roles in their masjid"
  on public.user_masjid_roles for update
  to authenticated
  using (
    private.can_assign_role(masjid_id, role_id, custom_grant_permissions)
    and (user_id <> (select auth.uid()) or private.is_masjid_super_admin(masjid_id))
  )
  with check (
    private.can_assign_role(masjid_id, role_id, custom_grant_permissions)
    and (user_id <> (select auth.uid()) or private.is_masjid_super_admin(masjid_id))
  );

-- The committee page shows each office holder's permissions.
drop policy "Users view own roles and masjid managers view tenant roles" on public.user_masjid_roles;
create policy "Users view own roles and masjid managers view tenant roles"
  on public.user_masjid_roles for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or private.has_masjid_permission(masjid_id, 'users.manage')
    or private.has_masjid_permission(masjid_id, 'committee.manage')
    or private.is_masjid_super_admin(masjid_id)
  );

alter table public.committee_invitations
  add column custom_deny_permissions text[] not null default '{}',
  add column committee_member_id uuid references public.committee_members(id) on delete cascade;

create index idx_committee_invitations_member on public.committee_invitations(committee_member_id);

drop policy "Masjid user managers can view invitations" on public.committee_invitations;
create policy "Masjid user managers can view invitations"
  on public.committee_invitations for select
  to authenticated
  using (
    private.is_masjid_super_admin(masjid_id)
    or private.has_masjid_permission(masjid_id, 'users.manage')
    or private.has_masjid_permission(masjid_id, 'committee.manage')
  );

drop policy "Masjid user managers can create invitations" on public.committee_invitations;
create policy "Masjid user managers can create invitations"
  on public.committee_invitations for insert
  to authenticated
  with check (
    invited_by = (select auth.uid())
    and private.can_assign_role(masjid_id, role_id, custom_grant_permissions)
  );

drop policy "Masjid user managers can update invitations" on public.committee_invitations;
create policy "Masjid user managers can update invitations"
  on public.committee_invitations for update
  to authenticated
  using (private.can_assign_role(masjid_id, role_id, custom_grant_permissions))
  with check (private.can_assign_role(masjid_id, role_id, custom_grant_permissions));

-- -----------------------------------------------------------------------------
-- 1c. Records can only point at rows of the same masjid
-- -----------------------------------------------------------------------------
alter table public.households add constraint households_id_masjid_key unique (id, masjid_id);
alter table public.household_members add constraint household_members_id_masjid_key unique (id, masjid_id);
alter table public.funds add constraint funds_id_masjid_key unique (id, masjid_id);

alter table public.household_members
  add constraint household_members_same_masjid_fk
  foreign key (household_id, masjid_id) references public.households(id, masjid_id) on delete cascade;
alter table public.digital_ids
  add constraint digital_ids_household_same_masjid_fk
  foreign key (household_id, masjid_id) references public.households(id, masjid_id) on delete cascade,
  add constraint digital_ids_member_same_masjid_fk
  foreign key (member_id, masjid_id) references public.household_members(id, masjid_id) on delete cascade;
alter table public.contributions
  add constraint contributions_household_same_masjid_fk
  foreign key (household_id, masjid_id) references public.households(id, masjid_id) on delete cascade,
  add constraint contributions_fund_same_masjid_fk
  foreign key (fund_id, masjid_id) references public.funds(id, masjid_id) on delete set null (fund_id),
  add constraint contributions_month_format check (month_label ~ '^\d{4}-(0[1-9]|1[0-2])$');
alter table public.donations
  add constraint donations_household_same_masjid_fk
  foreign key (household_id, masjid_id) references public.households(id, masjid_id) on delete set null (household_id),
  add constraint donations_fund_same_masjid_fk
  foreign key (fund_id, masjid_id) references public.funds(id, masjid_id) on delete set null (fund_id);

create index idx_donations_household on public.donations(household_id) where household_id is not null;
create index idx_contributions_household on public.contributions(household_id);

-- -----------------------------------------------------------------------------
-- 2. Sign-in by verified phone: accept invitations and link families
-- -----------------------------------------------------------------------------
create or replace function private.phone_digits(p_phone text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), '');
$$;

create index idx_invitations_phone_digits
  on public.committee_invitations (private.phone_digits(phone)) where status = 'pending';
create index idx_household_members_phone_digits
  on public.household_members (private.phone_digits(phone)) where profile_id is null;
create index idx_households_phone_digits
  on public.households (private.phone_digits(phone)) where head_profile_id is null;

create or replace function private.claim_memberships()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_phone text;
  v_name text;
  v_profile_id uuid;
  v_member_role_id uuid;
  v_umr_id uuid;
  v_count integer := 0;
  v_rows integer;
  v_inv public.committee_invitations%rowtype;
begin
  if v_uid is null then
    return 0;
  end if;

  -- Only a phone number the person has proved they hold counts.
  select private.phone_digits(u.phone) into v_phone
  from auth.users u
  where u.id = v_uid and u.phone_confirmed_at is not null;
  if v_phone is null then
    return 0;
  end if;

  select p.id into v_profile_id from public.profiles p where p.auth_user_id = v_uid;

  if v_profile_id is null then
    select coalesce(
      (select i.full_name from public.committee_invitations i
        where i.status = 'pending' and i.expires_at > now()
          and private.phone_digits(i.phone) = v_phone
        order by i.created_at desc limit 1),
      (select m.full_name from public.household_members m
        where m.profile_id is null and private.phone_digits(m.phone) = v_phone
        order by m.is_head desc, m.created_at limit 1),
      (select h.head_of_family from public.households h
        where h.head_profile_id is null and private.phone_digits(h.phone) = v_phone
        order by h.created_at limit 1)
    ) into v_name;

    if v_name is null then
      return 0;
    end if;

    insert into public.profiles (auth_user_id, full_name, phone)
    values (v_uid, v_name, '+' || v_phone)
    on conflict (auth_user_id) do update set updated_at = excluded.updated_at
    returning id into v_profile_id;
  end if;

  -- Committee invitations
  for v_inv in
    select * from public.committee_invitations i
    where i.status = 'pending' and i.expires_at > now()
      and private.phone_digits(i.phone) = v_phone
    order by i.created_at
    for update
  loop
    insert into public.user_masjid_roles (
      user_id, profile_id, masjid_id, role_id, designation, responsibilities,
      custom_grant_permissions, custom_deny_permissions, assigned_by
    )
    values (
      v_uid, v_profile_id, v_inv.masjid_id, v_inv.role_id, v_inv.designation, v_inv.responsibilities,
      v_inv.custom_grant_permissions, v_inv.custom_deny_permissions, v_inv.invited_by
    )
    on conflict (user_id, masjid_id, role_id) do update set
      profile_id = excluded.profile_id,
      designation = excluded.designation,
      responsibilities = excluded.responsibilities,
      custom_grant_permissions = excluded.custom_grant_permissions,
      custom_deny_permissions = excluded.custom_deny_permissions,
      is_active = true
    returning id into v_umr_id;

    if v_inv.committee_member_id is not null then
      update public.committee_members
      set profile_id = v_profile_id, user_masjid_role_id = v_umr_id
      where id = v_inv.committee_member_id;
    else
      insert into public.committee_members (
        masjid_id, profile_id, user_masjid_role_id, full_name, phone,
        designation, role_code, responsibilities, term_start
      )
      select v_inv.masjid_id, v_profile_id, v_umr_id, v_inv.full_name, v_inv.phone,
        coalesce(v_inv.designation, r.name), r.code, v_inv.responsibilities, current_date
      from public.roles r where r.id = v_inv.role_id;
    end if;

    update public.committee_invitations
    set status = 'accepted', accepted_by = v_uid
    where id = v_inv.id;

    insert into public.audit_logs (masjid_id, actor_user_id, action, entity_type, entity_id)
    values (v_inv.masjid_id, v_uid, 'committee.invitation_accepted', 'committee_invitations', v_inv.id::text);

    v_count := v_count + 1;
  end loop;

  -- Families. A shared number links to one person per household, the head first.
  update public.household_members m
  set profile_id = v_profile_id
  where m.id in (
    select distinct on (c.household_id) c.id
    from public.household_members c
    join public.households h on h.id = c.household_id
    where c.profile_id is null
      and h.status in ('active', 'pending')
      and private.phone_digits(c.phone) = v_phone
      and not exists (
        select 1 from public.household_members x
        where x.household_id = c.household_id and x.profile_id = v_profile_id
      )
    order by c.household_id, c.is_head desc, c.created_at
  );
  get diagnostics v_rows = row_count;
  v_count := v_count + v_rows;

  update public.households h
  set head_profile_id = v_profile_id
  where h.head_profile_id is null
    and h.status in ('active', 'pending')
    and private.phone_digits(h.phone) = v_phone;
  get diagnostics v_rows = row_count;
  v_count := v_count + v_rows;

  select r.id into v_member_role_id
  from public.roles r where r.code = 'jamaat_member' and r.is_system;

  insert into public.user_masjid_roles (user_id, profile_id, masjid_id, role_id, designation)
  select distinct v_uid, v_profile_id, f.masjid_id, v_member_role_id, 'Jamaat Member'
  from (
    select m.masjid_id from public.household_members m where m.profile_id = v_profile_id
    union
    select h.masjid_id from public.households h where h.head_profile_id = v_profile_id
  ) f
  on conflict (user_id, masjid_id, role_id) do nothing;

  return v_count;
end;
$$;

create or replace function public.claim_memberships()
returns integer
language sql
security invoker
set search_path = ''
as $$ select private.claim_memberships(); $$;

-- The registering admin creates their profile after the masjid.
create or replace function private.link_profile_to_roles()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.auth_user_id is not null then
    update public.user_masjid_roles
    set profile_id = new.id
    where user_id = new.auth_user_id and profile_id is null;
  end if;
  return new;
end;
$$;

create trigger trg_link_profile_to_roles
  after insert on public.profiles
  for each row execute function private.link_profile_to_roles();

-- Roster entry and invitation are created together or not at all.
create or replace function public.add_committee_member(
  p_masjid_id uuid,
  p_full_name text,
  p_phone text,
  p_role_code text,
  p_designation text,
  p_responsibilities text default null,
  p_term_start date default null,
  p_term_end date default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_role_id uuid;
  v_member_id uuid := gen_random_uuid();
begin
  select r.id into v_role_id from public.roles r where r.code = p_role_code and r.is_system;
  if v_role_id is null then
    raise exception 'Selected role was not found.';
  end if;

  insert into public.committee_members (
    id, masjid_id, full_name, phone, designation, role_code, responsibilities, term_start, term_end
  ) values (
    v_member_id, p_masjid_id, p_full_name, p_phone, p_designation, p_role_code,
    p_responsibilities, p_term_start, p_term_end
  );

  insert into public.committee_invitations (
    masjid_id, full_name, phone, role_id, designation, responsibilities,
    invited_by, committee_member_id, expires_at
  ) values (
    p_masjid_id, p_full_name, p_phone, v_role_id, p_designation, p_responsibilities,
    (select auth.uid()), v_member_id, now() + interval '60 days'
  );

  return v_member_id;
end;
$$;

-- Turns one permission on or off, before or after the person first signs in.
create or replace function public.toggle_committee_permission(
  p_committee_member_id uuid,
  p_permission text
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_umr_id uuid;
  v_inv_id uuid;
  v_role_id uuid;
  v_grants text[];
  v_denies text[];
  v_by_role boolean;
  v_has boolean;
  v_rows integer;
begin
  if not exists (select 1 from public.permissions p where p.code = p_permission) then
    raise exception 'Unknown permission.';
  end if;

  select u.id, u.role_id, u.custom_grant_permissions, u.custom_deny_permissions
  into v_umr_id, v_role_id, v_grants, v_denies
  from public.committee_members cm
  join public.user_masjid_roles u on u.id = cm.user_masjid_role_id
  where cm.id = p_committee_member_id;

  if v_umr_id is null then
    select i.id, i.role_id, i.custom_grant_permissions, i.custom_deny_permissions
    into v_inv_id, v_role_id, v_grants, v_denies
    from public.committee_invitations i
    where i.committee_member_id = p_committee_member_id and i.status = 'pending'
    order by i.created_at desc limit 1;
  end if;

  if v_role_id is null then
    raise exception 'Committee member not found.';
  end if;
  if exists (select 1 from public.roles r where r.id = v_role_id and r.code = 'masjid_super_admin') then
    raise exception 'A Masjid Super Admin always has every permission.';
  end if;

  v_by_role := exists (
    select 1 from public.role_permissions rp
    join public.permissions p on p.id = rp.permission_id
    where rp.role_id = v_role_id and p.code = p_permission
  );
  v_has := (v_by_role or p_permission = any(v_grants)) and not (p_permission = any(v_denies));

  v_grants := array_remove(v_grants, p_permission);
  v_denies := array_remove(v_denies, p_permission);
  if v_has and v_by_role then
    v_denies := array_append(v_denies, p_permission);
  elsif not v_has and not v_by_role then
    v_grants := array_append(v_grants, p_permission);
  end if;

  if v_umr_id is not null then
    update public.user_masjid_roles
    set custom_grant_permissions = v_grants, custom_deny_permissions = v_denies
    where id = v_umr_id;
  else
    update public.committee_invitations
    set custom_grant_permissions = v_grants, custom_deny_permissions = v_denies
    where id = v_inv_id;
  end if;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    raise exception 'Your role does not allow this.' using errcode = '42501';
  end if;

  return not v_has;
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. What families, office holders and staff may read
-- -----------------------------------------------------------------------------
create or replace function private.my_household_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.household_id
  from public.household_members m
  join public.profiles p on p.id = m.profile_id
  where p.auth_user_id = (select auth.uid())
  union
  select h.id
  from public.households h
  join public.profiles p on p.id = h.head_profile_id
  where p.auth_user_id = (select auth.uid());
$$;

create or replace function private.is_office_holder(p_masjid_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_masjid_roles u
    join public.roles r on r.id = u.role_id
    where u.masjid_id = p_masjid_id
      and u.user_id = (select auth.uid())
      and u.is_active
      and r.code <> 'jamaat_member'
  );
$$;

drop policy "Authorized masjid staff view households" on public.households;
create policy "Staff and own family view households"
  on public.households for select
  to authenticated
  using (
    private.has_masjid_permission(masjid_id, 'households.manage')
    or private.is_masjid_super_admin(masjid_id)
    or private.has_support_access(masjid_id)
    or id in (select private.my_household_ids())
  );

drop policy "Authorized staff and own household view members" on public.household_members;
create policy "Staff and own family view members"
  on public.household_members for select
  to authenticated
  using (
    private.has_masjid_permission(masjid_id, 'households.manage')
    or private.is_masjid_super_admin(masjid_id)
    or private.has_support_access(masjid_id)
    or household_id in (select private.my_household_ids())
  );

drop policy "Staff and card owner view digital IDs" on public.digital_ids;
create policy "Staff and own family view digital IDs"
  on public.digital_ids for select
  to authenticated
  using (
    private.has_masjid_permission(masjid_id, 'households.manage')
    or private.is_masjid_super_admin(masjid_id)
    or household_id in (select private.my_household_ids())
  );

create policy "Families view own contributions"
  on public.contributions for select to authenticated
  using (household_id in (select private.my_household_ids()));

create policy "Families view own donations"
  on public.donations for select to authenticated
  using (household_id in (select private.my_household_ids()));

-- Circulars addressed to the committee stay with the committee.
drop policy "Members view own masjid announcements" on public.announcements;
create policy "Members view own masjid announcements"
  on public.announcements for select
  to authenticated
  using (
    private.has_support_access(masjid_id)
    or private.is_office_holder(masjid_id)
    or (target_audience <> 'committee' and private.is_masjid_member(masjid_id))
  );

-- Office holders see tasks given to them.
drop policy "Committee managers view tasks" on public.tasks;
create policy "Committee managers and assignees view tasks"
  on public.tasks for select
  to authenticated
  using (
    private.has_masjid_permission(masjid_id, 'committee.manage')
    or private.is_masjid_super_admin(masjid_id)
    or exists (
      select 1
      from public.committee_members cm
      join public.user_masjid_roles u on u.id = cm.user_masjid_role_id
      where cm.masjid_id = tasks.masjid_id
        and cm.full_name = tasks.assigned_to_name
        and u.user_id = (select auth.uid())
        and u.is_active
    )
  );

-- These showed job seekers' phone numbers and property values to every member.
drop policy "Members view employment records" on public.employment_records;
create policy "Household managers view employment records"
  on public.employment_records for select to authenticated
  using (
    private.has_masjid_permission(masjid_id, 'households.manage')
    or private.is_masjid_super_admin(masjid_id)
  );
drop policy "Members view masjid properties" on public.properties;
drop policy "Members view maintenance requests" on public.maintenance_requests;

-- Deletes the app offers
create policy "Household managers delete members"
  on public.household_members for delete to authenticated
  using (
    private.has_masjid_permission(masjid_id, 'households.manage')
    or private.is_masjid_super_admin(masjid_id)
  );
create policy "Authorized staff delete events"
  on public.events for delete to authenticated
  using (
    private.has_masjid_permission(masjid_id, 'prayer.manage')
    or private.has_masjid_permission(masjid_id, 'announcements.manage')
    or private.is_masjid_super_admin(masjid_id)
  );
create policy "Announcement managers delete announcements"
  on public.announcements for delete to authenticated
  using (
    private.has_masjid_permission(masjid_id, 'announcements.manage')
    or private.is_masjid_super_admin(masjid_id)
  );

-- -----------------------------------------------------------------------------
-- 4. Numbering. One counter row per masjid and series, so numbers never repeat,
--    even with several people saving at once or after a deletion.
-- -----------------------------------------------------------------------------
create table public.masjid_counters (
  masjid_id uuid not null references public.masjids(id) on delete cascade,
  series text not null,
  last_value integer not null,
  primary key (masjid_id, series)
);
alter table public.masjid_counters enable row level security; -- no policies: triggers only

create or replace function private.next_number(p_masjid_id uuid, p_series text, p_start integer)
returns integer
language sql
security definer
set search_path = ''
as $$
  insert into public.masjid_counters (masjid_id, series, last_value)
  values (p_masjid_id, p_series, p_start)
  on conflict (masjid_id, series)
  do update set last_value = public.masjid_counters.last_value + 1
  returning last_value;
$$;

create or replace function private.masjid_today(p_masjid_id uuid)
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select (now() at time zone coalesce(
    (select s.timezone from public.masjid_settings s where s.masjid_id = p_masjid_id),
    'Asia/Kolkata'
  ))::date;
$$;

create or replace function private.number_household()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.household_code := coalesce(
    (select s.household_id_prefix from public.masjid_settings s where s.masjid_id = new.masjid_id), 'HH'
  ) || '-' || private.next_number(new.masjid_id, 'household', 1001);
  return new;
end;
$$;

create trigger trg_number_household
  before insert on public.households
  for each row execute function private.number_household();

create or replace function private.add_head_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.household_members (
    masjid_id, household_id, member_code, full_name, relationship, phone, occupation, is_head
  ) values (
    new.masjid_id, new.id, '', new.head_of_family, 'Head', new.phone, new.occupation, true
  );
  return new;
end;
$$;

create trigger trg_add_head_member
  after insert on public.households
  for each row execute function private.add_head_member();

create or replace function private.number_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
  v_number integer;
begin
  select h.household_code into v_code
  from public.households h where h.id = new.household_id and h.masjid_id = new.masjid_id;
  if v_code is null then
    raise exception 'Household not found.';
  end if;
  v_number := private.next_number(new.masjid_id, 'member:' || new.household_id, 1);
  new.member_code := 'JM-' || regexp_replace(v_code, '^.*-', '') || '-'
    || case when v_number < 10 then '0' else '' end || v_number;
  return new;
end;
$$;

create trigger trg_number_member
  before insert on public.household_members
  for each row execute function private.number_member();

create unique index idx_digital_ids_one_active
  on public.digital_ids(member_id) where status = 'active';

create or replace function private.number_digital_id()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select m.household_id into new.household_id
  from public.household_members m where m.id = new.member_id and m.masjid_id = new.masjid_id;
  if new.household_id is null then
    raise exception 'Member not found.';
  end if;
  new.card_number := 'ID-'
    || (select left(m.masjid_code, 3) from public.masjids m where m.id = new.masjid_id)
    || '-' || private.next_number(new.masjid_id, 'card', 1001);
  new.qr_token := 'NGM-' || replace(gen_random_uuid()::text, '-', '');
  return new;
end;
$$;

create trigger trg_number_digital_id
  before insert on public.digital_ids
  for each row execute function private.number_digital_id();

-- Receipts are written only by the triggers below.
drop policy "Finance users insert receipts" on public.receipts;
alter table public.donations add column receipt_number text;
alter table public.contributions add column receipt_number text;

create or replace function private.issue_receipt(
  p_masjid_id uuid, p_source_type text, p_source_id uuid, p_issued_to text, p_amount numeric
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_number text;
begin
  v_number := coalesce(
    (select s.receipt_prefix from public.masjid_settings s where s.masjid_id = p_masjid_id), 'RCP'
  ) || '-' || private.next_number(p_masjid_id, 'receipt', 1001);
  insert into public.receipts (masjid_id, receipt_number, source_type, source_id, issued_to, amount_inr)
  values (p_masjid_id, v_number, p_source_type, p_source_id, p_issued_to, p_amount);
  return v_number;
end;
$$;

create or replace function private.receipt_donation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.receipt_number := private.issue_receipt(
    new.masjid_id, 'donation', new.id, new.donor_name, new.amount_inr
  );
  return new;
end;
$$;

create trigger trg_receipt_donation
  before insert on public.donations
  for each row execute function private.receipt_donation();

create or replace function private.receipt_contribution()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_was_paid boolean := false;
begin
  if tg_op = 'UPDATE' then
    v_was_paid := old.status = 'paid';
    new.receipt_number := old.receipt_number;
  else
    new.receipt_number := null;
  end if;

  if new.status = 'paid' and not v_was_paid then
    new.paid_on := coalesce(new.paid_on, private.masjid_today(new.masjid_id));
    if new.amount_inr > 0 then
      new.receipt_number := private.issue_receipt(
        new.masjid_id, 'contribution', new.id,
        (select h.head_of_family from public.households h where h.id = new.household_id),
        new.amount_inr
      );
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_receipt_contribution
  before insert or update on public.contributions
  for each row execute function private.receipt_contribution();

-- -----------------------------------------------------------------------------
-- 5. Funds, monthly dues and summaries
-- -----------------------------------------------------------------------------
create or replace function private.seed_default_funds()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.funds
    (masjid_id, code, name, description, category, is_main, is_mandatory, default_amount_inr, created_by)
  values
    (new.id, 'monthly_fund', 'Monthly Fund', 'Monthly contribution from every registered household.', 'monthly', true, true, 500, new.created_by),
    (new.id, 'zakat', 'Zakat Fund', 'Obligatory charity reserved for eligible beneficiaries.', 'zakat', false, false, null, new.created_by),
    (new.id, 'sadaqah', 'Sadaqah & General Fund', 'Voluntary donations and general masjid upkeep.', 'sadaqah', false, false, null, new.created_by),
    (new.id, 'building', 'Building & Renovation Fund', 'Construction and repair work.', 'building', false, false, null, new.created_by),
    (new.id, 'education', 'Education & Madrasa Fund', 'Scholarships and madrasa support.', 'education', false, false, null, new.created_by)
  on conflict (masjid_id, code) do nothing;
  return new;
end;
$$;

create trigger trg_seed_default_funds
  after insert on public.masjids
  for each row execute function private.seed_default_funds();

insert into public.funds
  (masjid_id, code, name, description, category, is_main, is_mandatory, default_amount_inr, created_by)
select m.id, 'monthly_fund', 'Monthly Fund', 'Monthly contribution from every registered household.',
  'monthly', true, true, 500, m.created_by
from public.masjids m
where not exists (select 1 from public.funds f where f.masjid_id = m.id and f.is_main);

-- Finance staff need the family name and phone beside each due, but not the
-- rest of the household register, so these run as definer behind a check.
create or replace function private.require_finance(p_masjid_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (
    private.has_masjid_permission(p_masjid_id, 'finance.access')
    or private.is_masjid_super_admin(p_masjid_id)
  ) then
    raise exception 'Your role does not allow this.' using errcode = '42501';
  end if;
end;
$$;

create or replace function private.sync_monthly_contributions(p_masjid_id uuid, p_month text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rows integer;
begin
  perform private.require_finance(p_masjid_id);
  insert into public.contributions (masjid_id, household_id, fund_id, month_label, amount_inr)
  select h.masjid_id, h.id, f.id, p_month, coalesce(f.default_amount_inr, 500)
  from public.households h
  join public.funds f on f.masjid_id = h.masjid_id and f.is_main
  where h.masjid_id = p_masjid_id
    and h.status = 'active'
    and not exists (
      select 1 from public.contributions c
      where c.household_id = h.id and c.month_label = p_month
    )
  on conflict (masjid_id, household_id, month_label) do nothing;
  get diagnostics v_rows = row_count;
  return v_rows;
end;
$$;

create or replace function public.sync_monthly_contributions(p_masjid_id uuid, p_month text)
returns integer
language sql
security invoker
set search_path = ''
as $$ select private.sync_monthly_contributions(p_masjid_id, p_month); $$;

create or replace function private.list_contributions(p_masjid_id uuid)
returns table (
  id uuid, masjid_id uuid, fund_id uuid, household_id uuid, household_code text,
  head_of_family text, phone text, month_label text, amount_inr numeric,
  status public.payment_status, paid_on date, receipt_number text,
  last_reminded_at timestamptz, reminder_count integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_finance(p_masjid_id);
  return query
    select c.id, c.masjid_id, c.fund_id, c.household_id, h.household_code,
      h.head_of_family, h.phone, c.month_label, c.amount_inr,
      c.status, c.paid_on, c.receipt_number, c.last_reminded_at, c.reminder_count
    from public.contributions c
    join public.households h on h.id = c.household_id
    where c.masjid_id = p_masjid_id
    order by c.month_label desc, h.household_code, c.id;
end;
$$;

create or replace function public.list_contributions(p_masjid_id uuid)
returns table (
  id uuid, masjid_id uuid, fund_id uuid, household_id uuid, household_code text,
  head_of_family text, phone text, month_label text, amount_inr numeric,
  status public.payment_status, paid_on date, receipt_number text,
  last_reminded_at timestamptz, reminder_count integer
)
language sql
stable
security invoker
set search_path = ''
as $$ select * from private.list_contributions(p_masjid_id); $$;

create or replace function public.record_reminders(p_contribution_ids uuid[])
returns table (id uuid, last_reminded_at timestamptz, reminder_count integer)
language sql
security invoker
set search_path = ''
as $$
  update public.contributions c
  set last_reminded_at = now(), reminder_count = c.reminder_count + 1
  where c.id = any(p_contribution_ids) and c.status <> 'paid'
  returning c.id, c.last_reminded_at, c.reminder_count;
$$;

-- Counts only, so any office holder may see them.
create or replace function private.community_counts(p_masjid_id uuid)
returns table (
  households bigint, members bigint, students bigint, employed bigint, job_seekers bigint,
  open_tasks bigint, pending_scholarships bigint, pending_welfare bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_office_holder(p_masjid_id) then
    raise exception 'Your role does not allow this.' using errcode = '42501';
  end if;
  return query
    select
      (select count(*) from public.households h where h.masjid_id = p_masjid_id),
      count(*),
      count(*) filter (where m.is_student),
      count(*) filter (where m.employment_status in ('employed', 'self_employed')),
      count(*) filter (where m.employment_status = 'unemployed'),
      (select count(*) from public.tasks t where t.masjid_id = p_masjid_id and t.status <> 'completed'),
      (select count(*) from public.scholarship_applications s where s.masjid_id = p_masjid_id and s.status = 'pending'),
      (select count(*) from public.welfare_applications w where w.masjid_id = p_masjid_id and w.status = 'pending')
    from public.household_members m
    where m.masjid_id = p_masjid_id;
end;
$$;

create or replace function public.community_counts(p_masjid_id uuid)
returns table (
  households bigint, members bigint, students bigint, employed bigint, job_seekers bigint,
  open_tasks bigint, pending_scholarships bigint, pending_welfare bigint
)
language sql
stable
security invoker
set search_path = ''
as $$ select * from private.community_counts(p_masjid_id); $$;

-- -----------------------------------------------------------------------------
-- API grants. Stated outright, so they do not depend on project defaults.
-- RLS above still decides which rows each person can touch.
-- -----------------------------------------------------------------------------
grant usage on schema public to authenticated, service_role;
grant usage on schema private to service_role;
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on public.masjid_counters from authenticated;
grant all on all tables in schema public to service_role;

revoke execute on all functions in schema private from public;
grant execute on function
  private.phone_digits(text),
  private.is_platform_admin(),
  private.is_masjid_member(uuid),
  private.is_masjid_super_admin(uuid),
  private.has_masjid_permission(uuid, text),
  private.has_support_access(uuid),
  private.is_office_holder(uuid),
  private.can_assign_role(uuid, uuid, text[]),
  private.my_household_ids(),
  private.claim_memberships(),
  private.sync_monthly_contributions(uuid, text),
  private.list_contributions(uuid),
  private.community_counts(uuid)
to authenticated, service_role;

revoke execute on function
  public.claim_memberships(),
  public.add_committee_member(uuid, text, text, text, text, text, date, date),
  public.toggle_committee_permission(uuid, text),
  public.sync_monthly_contributions(uuid, text),
  public.list_contributions(uuid),
  public.record_reminders(uuid[]),
  public.community_counts(uuid)
from public, anon;
grant execute on function
  public.claim_memberships(),
  public.add_committee_member(uuid, text, text, text, text, text, date, date),
  public.toggle_committee_permission(uuid, text),
  public.sync_monthly_contributions(uuid, text),
  public.list_contributions(uuid),
  public.record_reminders(uuid[]),
  public.community_counts(uuid)
to authenticated;

-- 20261231000001_access_ends.sql
-- =============================================================================
-- Migration 20261231000001: Access that ends
--   1. A role opens a masjid's records only while the masjid is approved, the
--      term has not ended and the person has not been removed
--   2. Committee members can be removed, restored and given a new end date
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. One answer to "is this role in use right now?"
--    'open', 'removed', 'term_ended', 'suspended' or 'awaiting_approval'
-- -----------------------------------------------------------------------------
create index if not exists idx_committee_members_role
  on public.committee_members(user_masjid_role_id) where user_masjid_role_id is not null;

create or replace function private.role_access(p_role_row_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select case
      when not u.is_active then 'removed'
      when m.status in ('suspended', 'archived') then 'suspended'
      -- Before approval only the person who registered the masjid sets it up.
      when m.status <> 'active' and r.code <> 'masjid_super_admin' then 'awaiting_approval'
      -- A super admin's term is information only, so a masjid is never left without one.
      when r.code not in ('masjid_super_admin', 'jamaat_member')
        and exists (select 1 from public.committee_members c where c.user_masjid_role_id = u.id)
        and not exists (
          select 1 from public.committee_members c
          where c.user_masjid_role_id = u.id
            and c.is_active
            and (c.term_end is null or c.term_end >= private.masjid_today(u.masjid_id))
        ) then 'term_ended'
      else 'open'
    end
    from public.user_masjid_roles u
    join public.masjids m on m.id = u.masjid_id
    join public.roles r on r.id = u.role_id
    where u.id = p_role_row_id
  ), 'removed');
$$;

create or replace function private.is_masjid_member(p_masjid_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_masjid_roles umr
    where umr.masjid_id = p_masjid_id
      and umr.user_id = (select auth.uid())
      and private.role_access(umr.id) = 'open'
  );
$$;

create or replace function private.is_masjid_super_admin(p_masjid_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_masjid_roles umr
    join public.roles r on r.id = umr.role_id
    where umr.masjid_id = p_masjid_id
      and umr.user_id = (select auth.uid())
      and r.code = 'masjid_super_admin'
      and private.role_access(umr.id) = 'open'
  );
$$;

create or replace function private.has_masjid_permission(p_masjid_id uuid, p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_masjid_roles umr
    join public.roles r on r.id = umr.role_id
    where umr.masjid_id = p_masjid_id
      and umr.user_id = (select auth.uid())
      and not (p_permission = any(umr.custom_deny_permissions))
      and (
        r.code = 'masjid_super_admin'
        or p_permission = any(umr.custom_grant_permissions)
        or exists (
          select 1
          from public.role_permissions rp
          join public.permissions p on p.id = rp.permission_id
          where rp.role_id = umr.role_id
            and p.code = p_permission
        )
      )
      and private.role_access(umr.id) = 'open'
  );
$$;

create or replace function private.is_office_holder(p_masjid_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_masjid_roles u
    join public.roles r on r.id = u.role_id
    where u.masjid_id = p_masjid_id
      and u.user_id = (select auth.uid())
      and r.code <> 'jamaat_member'
      and private.role_access(u.id) = 'open'
  );
$$;

-- A family's own records follow the masjid too.
create or replace function private.my_household_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select h.id
  from public.households h
  join public.masjids mj on mj.id = h.masjid_id and mj.status = 'active'
  where exists (
      select 1 from public.profiles p
      where p.id = h.head_profile_id and p.auth_user_id = (select auth.uid())
    )
    or exists (
      select 1
      from public.household_members m
      join public.profiles p on p.id = m.profile_id
      where m.household_id = h.id and p.auth_user_id = (select auth.uid())
    );
$$;

drop policy "Committee managers and assignees view tasks" on public.tasks;
create policy "Committee managers and assignees view tasks"
  on public.tasks for select
  to authenticated
  using (
    private.has_masjid_permission(masjid_id, 'committee.manage')
    or private.is_masjid_super_admin(masjid_id)
    or exists (
      select 1
      from public.committee_members cm
      join public.user_masjid_roles u on u.id = cm.user_masjid_role_id
      where cm.masjid_id = tasks.masjid_id
        and cm.full_name = tasks.assigned_to_name
        and u.user_id = (select auth.uid())
        and private.role_access(u.id) = 'open'
    )
  );

-- Lets the app tell people why they are kept out.
create or replace function private.my_role_access()
returns table (role_row_id uuid, access text, masjid_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id, private.role_access(u.id), m.name
  from public.user_masjid_roles u
  join public.masjids m on m.id = u.masjid_id
  where u.user_id = (select auth.uid()) and u.is_active;
$$;

create or replace function public.my_role_access()
returns table (role_row_id uuid, access text, masjid_name text)
language sql
stable
security invoker
set search_path = ''
as $$ select * from private.my_role_access(); $$;

-- -----------------------------------------------------------------------------
-- 2. Removing, restoring and end dates
-- -----------------------------------------------------------------------------
-- Committee managers may edit the list, but these columns now decide access, so
-- they change only through set_committee_access() and accepting an invitation.
create or replace function private.guard_committee_member()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.user_masjid_role_id is not null or new.profile_id is not null then
      raise exception 'Your role does not allow this.' using errcode = '42501';
    end if;
  elsif new.is_active is distinct from old.is_active
    or new.term_end is distinct from old.term_end
    or new.user_masjid_role_id is distinct from old.user_masjid_role_id
    or new.profile_id is distinct from old.profile_id
    or new.role_code is distinct from old.role_code
    or new.masjid_id is distinct from old.masjid_id
  then
    raise exception 'Your role does not allow this.' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger trg_guard_committee_member
  before insert or update on public.committee_members
  for each row execute function private.guard_committee_member();

create or replace function private.set_committee_access(
  p_committee_member_id uuid,
  p_active boolean,
  p_term_end date
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_member public.committee_members%rowtype;
  v_role public.user_masjid_roles%rowtype;
  v_inv public.committee_invitations%rowtype;
begin
  select * into v_member
  from public.committee_members c where c.id = p_committee_member_id for update;
  if v_uid is null or v_member.id is null then
    raise exception 'Committee member not found.';
  end if;

  select * into v_role
  from public.user_masjid_roles u where u.id = v_member.user_masjid_role_id;
  select * into v_inv
  from public.committee_invitations i
  where i.committee_member_id = v_member.id
  order by i.created_at desc limit 1;

  if not private.can_assign_role(
    v_member.masjid_id,
    coalesce(
      v_role.role_id,
      v_inv.role_id,
      (select r.id from public.roles r where r.code = v_member.role_code and r.is_system)
    ),
    coalesce(v_role.custom_grant_permissions, v_inv.custom_grant_permissions)
  ) then
    raise exception 'Your role does not allow this.' using errcode = '42501';
  end if;
  if v_role.user_id = v_uid then
    raise exception 'You cannot change your own access. Ask another admin.';
  end if;

  update public.committee_members
  set is_active = p_active, term_end = p_term_end
  where id = v_member.id;

  if v_role.id is not null then
    -- Someone may be listed twice for one office.
    update public.user_masjid_roles
    set is_active = exists (
      select 1 from public.committee_members c
      where c.user_masjid_role_id = v_role.id and c.is_active
    )
    where id = v_role.id;
  elsif p_active and not v_member.is_active then
    update public.committee_invitations
    set status = 'pending', expires_at = now() + interval '60 days'
    where id = v_inv.id;
  end if;
  if not p_active then
    update public.committee_invitations
    set status = 'revoked'
    where committee_member_id = v_member.id and status = 'pending';
  end if;

  insert into public.audit_logs (masjid_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (
    v_member.masjid_id, v_uid,
    case
      when v_member.is_active and not p_active then 'committee.member_removed'
      when p_active and not v_member.is_active then 'committee.member_restored'
      else 'committee.term_changed'
    end,
    'committee_members', v_member.id::text,
    jsonb_build_object('term_end', p_term_end, 'previous_term_end', v_member.term_end)
  );
end;
$$;

create or replace function public.set_committee_access(
  p_committee_member_id uuid,
  p_active boolean,
  p_term_end date default null
)
returns void
language sql
security invoker
set search_path = ''
as $$ select private.set_committee_access(p_committee_member_id, p_active, p_term_end); $$;

-- -----------------------------------------------------------------------------
-- 3. Grants
-- -----------------------------------------------------------------------------
revoke execute on function
  private.role_access(uuid),
  private.my_role_access(),
  private.guard_committee_member(),
  private.set_committee_access(uuid, boolean, date),
  public.my_role_access(),
  public.set_committee_access(uuid, boolean, date)
from public, anon;
grant execute on function
  private.my_role_access(),
  private.set_committee_access(uuid, boolean, date),
  public.my_role_access(),
  public.set_committee_access(uuid, boolean, date)
to authenticated;
-- Used directly by the tasks policy. It returns only a status word.
grant execute on function private.role_access(uuid) to authenticated;

-- 20261231000002_password_logins.sql
-- =============================================================================
-- Migration 20261231000002: Phone number and password logins
--   No code is texted, so typing a number proves nothing. An account therefore
--   counts at a masjid only when that masjid's office, or the platform admin,
--   issued its login. The first password is replaced by the person themself.
-- =============================================================================

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- -----------------------------------------------------------------------------
-- 1. Who vouched for an account, and where
-- -----------------------------------------------------------------------------
create table private.login_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  -- null: issued by the platform admin, good at every masjid
  masjid_id uuid references public.masjids(id) on delete cascade,
  -- false: issued by someone who may only manage families, so it opens no office
  office boolean not null,
  issued_by uuid,
  issued_at timestamptz not null default now(),
  unique nulls not distinct (user_id, masjid_id)
);
alter table private.login_links enable row level security;

-- The hash of a password somebody else chose. While it is still in use, it must be changed.
create table private.issued_passwords (
  user_id uuid primary key references auth.users(id) on delete cascade,
  hash text not null
);
alter table private.issued_passwords enable row level security;
revoke all on private.login_links, private.issued_passwords from public, anon, authenticated;

-- Numbers confirmed by a texted code before this change stay good where they are used.
insert into private.login_links (user_id, masjid_id, office)
select distinct u.id, r.masjid_id, true
from auth.users u
join public.user_masjid_roles r on r.user_id = u.id
where u.phone_confirmed_at is not null
  and not exists (select 1 from public.platform_admins a where a.auth_user_id = u.id)
union all
select u.id, null, true
from auth.users u
where u.phone_confirmed_at is not null
  and (
    exists (select 1 from public.platform_admins a where a.auth_user_id = u.id)
    or not exists (select 1 from public.user_masjid_roles r where r.user_id = u.id)
  );

create or replace function private.login_trusted(p_user_id uuid, p_masjid_id uuid, p_office boolean)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from private.login_links l
    where l.user_id = p_user_id
      and (l.masjid_id is null or l.masjid_id = p_masjid_id)
      and (l.office or not p_office)
  );
$$;

create or replace function private.claim_memberships()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_phone text;
  v_name text;
  v_profile_id uuid;
  v_member_role_id uuid;
  v_umr_id uuid;
  v_count integer := 0;
  v_rows integer;
  v_inv public.committee_invitations%rowtype;
begin
  if v_uid is null then
    return 0;
  end if;

  -- A number counts only at a masjid whose office issued this login (see login_trusted).
  select private.phone_digits(u.phone) into v_phone
  from auth.users u
  where u.id = v_uid and u.phone_confirmed_at is not null;
  if v_phone is null then
    return 0;
  end if;

  select p.id into v_profile_id from public.profiles p where p.auth_user_id = v_uid;

  if v_profile_id is null then
    select coalesce(
      (select i.full_name from public.committee_invitations i
        where i.status = 'pending' and i.expires_at > now()
          and private.phone_digits(i.phone) = v_phone
          and private.login_trusted(v_uid, i.masjid_id, true)
        order by i.created_at desc limit 1),
      (select m.full_name from public.household_members m
        where m.profile_id is null and private.phone_digits(m.phone) = v_phone
          and private.login_trusted(v_uid, m.masjid_id, false)
        order by m.is_head desc, m.created_at limit 1),
      (select h.head_of_family from public.households h
        where h.head_profile_id is null and private.phone_digits(h.phone) = v_phone
          and private.login_trusted(v_uid, h.masjid_id, false)
        order by h.created_at limit 1)
    ) into v_name;

    if v_name is null then
      return 0;
    end if;

    insert into public.profiles (auth_user_id, full_name, phone)
    values (v_uid, v_name, '+' || v_phone)
    on conflict (auth_user_id) do update set updated_at = excluded.updated_at
    returning id into v_profile_id;
  end if;

  -- Committee invitations
  for v_inv in
    select * from public.committee_invitations i
    where i.status = 'pending' and i.expires_at > now()
      and private.phone_digits(i.phone) = v_phone
      and private.login_trusted(v_uid, i.masjid_id, true)
    order by i.created_at
    for update
  loop
    insert into public.user_masjid_roles (
      user_id, profile_id, masjid_id, role_id, designation, responsibilities,
      custom_grant_permissions, custom_deny_permissions, assigned_by
    )
    values (
      v_uid, v_profile_id, v_inv.masjid_id, v_inv.role_id, v_inv.designation, v_inv.responsibilities,
      v_inv.custom_grant_permissions, v_inv.custom_deny_permissions, v_inv.invited_by
    )
    on conflict (user_id, masjid_id, role_id) do update set
      profile_id = excluded.profile_id,
      designation = excluded.designation,
      responsibilities = excluded.responsibilities,
      custom_grant_permissions = excluded.custom_grant_permissions,
      custom_deny_permissions = excluded.custom_deny_permissions,
      is_active = true
    returning id into v_umr_id;

    if v_inv.committee_member_id is not null then
      update public.committee_members
      set profile_id = v_profile_id, user_masjid_role_id = v_umr_id
      where id = v_inv.committee_member_id;
    else
      insert into public.committee_members (
        masjid_id, profile_id, user_masjid_role_id, full_name, phone,
        designation, role_code, responsibilities, term_start
      )
      select v_inv.masjid_id, v_profile_id, v_umr_id, v_inv.full_name, v_inv.phone,
        coalesce(v_inv.designation, r.name), r.code, v_inv.responsibilities, current_date
      from public.roles r where r.id = v_inv.role_id;
    end if;

    update public.committee_invitations
    set status = 'accepted', accepted_by = v_uid
    where id = v_inv.id;

    insert into public.audit_logs (masjid_id, actor_user_id, action, entity_type, entity_id)
    values (v_inv.masjid_id, v_uid, 'committee.invitation_accepted', 'committee_invitations', v_inv.id::text);

    v_count := v_count + 1;
  end loop;

  -- Families. A shared number links to one person per household, the head first.
  update public.household_members m
  set profile_id = v_profile_id
  where m.id in (
    select distinct on (c.household_id) c.id
    from public.household_members c
    join public.households h on h.id = c.household_id
    where c.profile_id is null
      and h.status in ('active', 'pending')
      and private.phone_digits(c.phone) = v_phone
      and private.login_trusted(v_uid, c.masjid_id, false)
      and not exists (
        select 1 from public.household_members x
        where x.household_id = c.household_id and x.profile_id = v_profile_id
      )
    order by c.household_id, c.is_head desc, c.created_at
  );
  get diagnostics v_rows = row_count;
  v_count := v_count + v_rows;

  update public.households h
  set head_profile_id = v_profile_id
  where h.head_profile_id is null
    and h.status in ('active', 'pending')
    and private.phone_digits(h.phone) = v_phone
    and private.login_trusted(v_uid, h.masjid_id, false);
  get diagnostics v_rows = row_count;
  v_count := v_count + v_rows;

  select r.id into v_member_role_id
  from public.roles r where r.code = 'jamaat_member' and r.is_system;

  insert into public.user_masjid_roles (user_id, profile_id, masjid_id, role_id, designation)
  select distinct v_uid, v_profile_id, f.masjid_id, v_member_role_id, 'Jamaat Member'
  from (
    select m.masjid_id from public.household_members m where m.profile_id = v_profile_id
    union
    select h.masjid_id from public.households h where h.head_profile_id = v_profile_id
  ) f
  on conflict (user_id, masjid_id, role_id) do nothing;

  return v_count;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. Creating a login, or giving a new first password
-- -----------------------------------------------------------------------------
-- Not callable from the app. The callers below decide who may do this.
create or replace function private.write_password(p_user_id uuid, p_phone text, p_password text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := p_user_id;
  v_phone text := p_phone;
  v_hash text;
begin
  if length(coalesce(p_password, '')) < 8 or octet_length(p_password) > 72 then
    raise exception 'The password needs 8 to 72 characters.';
  end if;
  v_hash := extensions.crypt(p_password, extensions.gen_salt('bf', 10));

  if v_user is null then
    v_user := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, phone, phone_confirmed_at, encrypted_password,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    )
    values (
      '00000000-0000-0000-0000-000000000000', v_user, 'authenticated', 'authenticated',
      v_phone, now(), v_hash,
      '{"provider": "phone", "providers": ["phone"]}', '{}', now(), now(), '', '', '', ''
    );
  else
    -- Whoever used the account until now, or prepared it in advance, is shut out.
    delete from auth.sessions s where s.user_id = v_user;
    delete from auth.one_time_tokens t where t.user_id = v_user;
    delete from auth.mfa_factors f where f.user_id = v_user;
    delete from auth.identities i where i.user_id = v_user and i.provider <> 'phone';
    update auth.users
    set encrypted_password = v_hash,
      phone_confirmed_at = coalesce(phone_confirmed_at, now()),
      email = null, email_confirmed_at = null,
      confirmation_token = '', recovery_token = '', email_change_token_new = '', email_change = '',
      updated_at = now()
    where id = v_user;
  end if;

  insert into auth.identities (
    provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  )
  select v_user::text, v_user,
    jsonb_build_object('sub', v_user::text, 'phone', v_phone, 'phone_verified', true),
    'phone', now(), now(), now()
  where not exists (
    select 1 from auth.identities i where i.user_id = v_user and i.provider = 'phone'
  );

  insert into private.issued_passwords (user_id, hash) values (v_user, v_hash)
  on conflict (user_id) do update set hash = excluded.hash;
  return v_user;
end;
$$;

-- Only for the SQL Editor: makes the first platform admin, or lets one back in.
create or replace function private.set_platform_admin(p_phone text, p_password text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_phone text := private.phone_digits(p_phone);
  v_user uuid;
begin
  select u.id into v_user from auth.users u where u.phone = v_phone;
  v_user := private.write_password(v_user, v_phone, p_password);
  insert into private.login_links (user_id, masjid_id, office) values (v_user, null, true)
  on conflict (user_id, masjid_id) do nothing;
  if not exists (select 1 from public.platform_admins a where a.auth_user_id = v_user) then
    insert into public.platform_admins (auth_user_id) values (v_user);
  end if;
end;
$$;

create or replace function private.issue_login(p_masjid_id uuid, p_phone text, p_password text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_phone text := private.phone_digits(p_phone);
  v_user uuid;
  v_office boolean := true;
begin
  if v_uid is null then
    raise exception 'Your role does not allow this.' using errcode = '42501';
  end if;
  if v_phone is null or length(v_phone) not between 10 and 15 then
    raise exception 'Enter a valid mobile number.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('issue_login:' || v_phone, 0));
  select u.id into v_user from auth.users u where u.phone = v_phone;
  if v_user = v_uid then
    raise exception 'This is your own number. Change your password on your profile page.';
  end if;

  if p_masjid_id is null then
    if not private.is_platform_admin() then
      raise exception 'Your role does not allow this.' using errcode = '42501';
    end if;
    if exists (select 1 from public.platform_admins a where a.auth_user_id = v_user) then
      raise exception 'Your role does not allow this.' using errcode = '42501';
    end if;
  else
    v_office := exists (
      select 1 from public.committee_invitations i
      where i.masjid_id = p_masjid_id and i.status = 'pending' and i.expires_at > now()
        and private.phone_digits(i.phone) = v_phone
    ) or exists (
      select 1 from public.user_masjid_roles r
      join public.roles ro on ro.id = r.role_id
      where r.masjid_id = p_masjid_id and r.user_id = v_user and ro.code <> 'jamaat_member'
    );

    if v_office then
      -- Every office the person holds, once held or is invited to must be one the caller may assign.
      if exists (
        select 1 from public.committee_invitations i
        where i.masjid_id = p_masjid_id and i.status = 'pending' and i.expires_at > now()
          and private.phone_digits(i.phone) = v_phone
          and not private.can_assign_role(p_masjid_id, i.role_id, i.custom_grant_permissions)
      ) or exists (
        select 1 from public.user_masjid_roles r
        join public.roles ro on ro.id = r.role_id
        where r.masjid_id = p_masjid_id and r.user_id = v_user and ro.code <> 'jamaat_member'
          and not private.can_assign_role(p_masjid_id, r.role_id, r.custom_grant_permissions)
      ) then
        raise exception 'Your role does not allow this.' using errcode = '42501';
      end if;
    else
      if not (
        private.has_masjid_permission(p_masjid_id, 'households.manage')
        or private.is_masjid_super_admin(p_masjid_id)
      ) then
        raise exception 'Your role does not allow this.' using errcode = '42501';
      end if;
      if not exists (
        select 1 from public.households h
        where h.masjid_id = p_masjid_id and private.phone_digits(h.phone) = v_phone
      ) and not exists (
        select 1 from public.household_members m
        where m.masjid_id = p_masjid_id and private.phone_digits(m.phone) = v_phone
      ) then
        raise exception 'Add this number to a family or the committee first.';
      end if;
    end if;

    -- One masjid must never take over an account that also opens another.
    if exists (select 1 from public.platform_admins a where a.auth_user_id = v_user)
      or exists (select 1 from public.masjids m where m.created_by = v_user)
      or exists (
        select 1 from public.user_masjid_roles r
        where r.user_id = v_user and r.masjid_id <> p_masjid_id
      )
      or exists (
        select 1 from private.login_links l
        where l.user_id = v_user and l.masjid_id is distinct from p_masjid_id
      )
    then
      raise exception 'This number already has a login from elsewhere. Ask the platform administrator to reset it.';
    end if;
  end if;

  v_user := private.write_password(v_user, v_phone, p_password);

  insert into private.login_links (user_id, masjid_id, office, issued_by)
  values (v_user, p_masjid_id, v_office, v_uid)
  on conflict (user_id, masjid_id) do update
  set office = excluded.office, issued_by = excluded.issued_by, issued_at = now();

  insert into public.audit_logs (masjid_id, actor_user_id, action, entity_type, entity_id)
  values (p_masjid_id, v_uid, 'login.password_issued', 'auth_users', v_user::text);
end;
$$;

-- True while the signed-in person still uses a password somebody else chose.
create or replace function private.must_change_password()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    join private.issued_passwords p on p.user_id = u.id and p.hash = u.encrypted_password
    where u.id = (select auth.uid())
  );
$$;

-- Which numbers of a masjid can sign in, for the people who hand out logins.
create or replace function private.list_logins(p_masjid_id uuid)
returns table (phone text, office boolean, first_password boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select '+' || u.phone, l.office, p.hash is not null
  from private.login_links l
  join auth.users u on u.id = l.user_id
  left join private.issued_passwords p on p.user_id = u.id and p.hash = u.encrypted_password
  where u.phone is not null
    and u.encrypted_password is not null and u.encrypted_password <> ''
    and (
      l.masjid_id = p_masjid_id
      or (l.masjid_id is null and exists (
        select 1 from public.user_masjid_roles r
        where r.user_id = u.id and r.masjid_id = p_masjid_id
      ))
    )
    and (
      private.has_masjid_permission(p_masjid_id, 'users.manage')
      or private.has_masjid_permission(p_masjid_id, 'households.manage')
      or private.is_masjid_super_admin(p_masjid_id)
    );
$$;

create or replace function public.issue_login(p_masjid_id uuid, p_phone text, p_password text)
returns void language sql security invoker set search_path = ''
as $$ select private.issue_login(p_masjid_id, p_phone, p_password); $$;

create or replace function public.must_change_password()
returns boolean language sql stable security invoker set search_path = ''
as $$ select private.must_change_password(); $$;

create or replace function public.list_logins(p_masjid_id uuid)
returns table (phone text, office boolean, first_password boolean)
language sql stable security invoker set search_path = ''
as $$ select * from private.list_logins(p_masjid_id); $$;

-- -----------------------------------------------------------------------------
-- 3. Grants
-- -----------------------------------------------------------------------------
revoke execute on function
  private.login_trusted(uuid, uuid, boolean),
  private.write_password(uuid, text, text),
  private.set_platform_admin(text, text),
  private.issue_login(uuid, text, text),
  private.must_change_password(),
  private.list_logins(uuid),
  public.issue_login(uuid, text, text),
  public.must_change_password(),
  public.list_logins(uuid)
from public, anon, authenticated;
grant execute on function
  private.issue_login(uuid, text, text),
  private.must_change_password(),
  private.list_logins(uuid),
  public.issue_login(uuid, text, text),
  public.must_change_password(),
  public.list_logins(uuid)
to authenticated;

-- 20270101000001_madrasa_results.sql
-- =============================================================================
-- Migration 20270101000001: Madrasa results
--   Only the Imam or the Sadar Muallim (head teacher) may add, change or delete
--   a result. That goes by role, not by permission, so no switch on the committee
--   page and no other role, the super admin included, opens it.
--   Families see the results of their own children.
-- =============================================================================

insert into public.permissions (code, category, description)
values ('madrasa.view', 'education', 'See the madrasa results of every student')
on conflict (code) do nothing;

insert into public.roles (code, name, description, masjid_id, is_system)
values ('sadar_muallim', 'Sadar Muallim', 'Head teacher of the madrasa. Enters exam results.', null, true)
on conflict (masjid_id, code) do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
cross join public.permissions p
where r.is_system
  and (
    (p.code = 'madrasa.view' and r.code in
      ('masjid_super_admin', 'president', 'education_coordinator', 'imam', 'sadar_muallim'))
    or (p.code = 'records.view' and r.code = 'sadar_muallim')
  )
on conflict (role_id, permission_id) do nothing;

create table public.madrasa_results (
  id uuid primary key default gen_random_uuid(),
  masjid_id uuid not null references public.masjids(id) on delete cascade,
  -- Null when the student's family is not registered.
  member_id uuid references public.household_members(id) on delete set null,
  student_name text not null check (char_length(trim(student_name)) between 2 and 120),
  class_name text not null check (char_length(trim(class_name)) between 1 and 60),
  exam_name text not null check (char_length(trim(exam_name)) between 2 and 100),
  exam_date date not null,
  -- [{"name": "Qur'an", "marks": 80, "max": 100}, ...]
  subjects jsonb not null,
  remarks text check (char_length(remarks) <= 500),
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_madrasa_results_masjid on public.madrasa_results(masjid_id, exam_date desc);
create unique index idx_madrasa_results_once
  on public.madrasa_results(member_id, lower(exam_name), exam_date) where member_id is not null;

create trigger trg_madrasa_results_updated_at
  before update on public.madrasa_results
  for each row execute function private.set_updated_at();

create or replace function private.can_edit_results(p_masjid_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_masjid_roles u
    join public.roles r on r.id = u.role_id
    where u.masjid_id = p_masjid_id
      and u.user_id = (select auth.uid())
      and r.is_system
      and r.code in ('imam', 'sadar_muallim')
      and private.role_access(u.id) = 'open'
  );
$$;

create or replace function private.check_madrasa_result()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_subject jsonb;
begin
  if tg_op = 'UPDATE' and new.masjid_id <> old.masjid_id then
    raise exception 'A result cannot move to another masjid.';
  end if;

  if new.member_id is not null then
    select m.full_name into new.student_name
    from public.household_members m
    where m.id = new.member_id and m.masjid_id = new.masjid_id;
    if not found then
      raise exception 'This student was not found in your masjid.';
    end if;
  end if;

  if jsonb_typeof(new.subjects) is distinct from 'array'
    or jsonb_array_length(new.subjects) not between 1 and 20 then
    raise exception 'Enter marks for 1 to 20 subjects.';
  end if;
  for v_subject in select value from jsonb_array_elements(new.subjects) loop
    if jsonb_typeof(v_subject -> 'name') is distinct from 'string'
      or char_length(trim(v_subject ->> 'name')) not between 1 and 60
      or jsonb_typeof(v_subject -> 'marks') is distinct from 'number'
      or jsonb_typeof(v_subject -> 'max') is distinct from 'number' then
      raise exception 'Every subject needs a name, marks and total marks.';
    end if;
    if (v_subject ->> 'max')::numeric not between 1 and 1000
      or (v_subject ->> 'marks')::numeric not between 0 and (v_subject ->> 'max')::numeric then
      raise exception 'Marks must be between 0 and the total for the subject.';
    end if;
  end loop;

  new.updated_by := (select auth.uid());
  return new;
end;
$$;

create trigger trg_check_madrasa_result
  before insert or update of masjid_id, member_id, student_name, class_name, exam_name, exam_date, subjects, remarks
  on public.madrasa_results
  for each row execute function private.check_madrasa_result();

-- Who changed which result, and when.
create or replace function private.audit_madrasa_result()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.madrasa_results%rowtype;
begin
  if tg_op = 'DELETE' then v_row := old; else v_row := new; end if;
  -- Nothing to record while the whole masjid is being deleted.
  if exists (select 1 from public.masjids m where m.id = v_row.masjid_id) then
    insert into public.audit_logs (masjid_id, actor_user_id, action, entity_type, entity_id)
    values (v_row.masjid_id, (select auth.uid()), 'madrasa_result.' || lower(tg_op),
      'madrasa_results', v_row.id::text);
  end if;
  return null;
end;
$$;

create trigger trg_audit_madrasa_result
  after insert or update or delete on public.madrasa_results
  for each row execute function private.audit_madrasa_result();

-- The Imam and Sadar Muallim cannot open family records, so they get names only.
create or replace function private.list_madrasa_students(p_masjid_id uuid)
returns table (id uuid, full_name text, family text)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.full_name, h.head_of_family
  from public.household_members m
  join public.households h on h.id = m.household_id
  where m.masjid_id = p_masjid_id
    and private.can_edit_results(p_masjid_id)
    and h.status = 'active'
    and not m.is_head
    and lower(m.relationship) not in ('head', 'spouse', 'parent')
    and (m.date_of_birth is null or m.date_of_birth > current_date - interval '25 years')
  order by m.full_name, h.head_of_family, m.id;
$$;

create or replace function public.can_edit_results(p_masjid_id uuid)
returns boolean language sql stable security invoker set search_path = ''
as $$ select private.can_edit_results(p_masjid_id); $$;

create or replace function public.list_madrasa_students(p_masjid_id uuid)
returns table (id uuid, full_name text, family text)
language sql stable security invoker set search_path = ''
as $$ select * from private.list_madrasa_students(p_masjid_id); $$;

alter table public.madrasa_results enable row level security;
revoke all on public.madrasa_results from public, anon;
grant select, insert, update, delete on public.madrasa_results to authenticated;

create policy "Madrasa staff and own family view results"
  on public.madrasa_results for select to authenticated
  using (
    private.has_masjid_permission(masjid_id, 'madrasa.view')
    or private.can_edit_results(masjid_id)
    or member_id in (
      select m.id from public.household_members m
      where m.household_id in (select private.my_household_ids())
    )
  );
create policy "Imam and Sadar Muallim add results"
  on public.madrasa_results for insert to authenticated
  with check (private.can_edit_results(masjid_id));
create policy "Imam and Sadar Muallim change results"
  on public.madrasa_results for update to authenticated
  using (private.can_edit_results(masjid_id))
  with check (private.can_edit_results(masjid_id));
create policy "Imam and Sadar Muallim delete results"
  on public.madrasa_results for delete to authenticated
  using (private.can_edit_results(masjid_id));

revoke execute on function
  private.can_edit_results(uuid),
  private.check_madrasa_result(),
  private.audit_madrasa_result(),
  private.list_madrasa_students(uuid),
  public.can_edit_results(uuid),
  public.list_madrasa_students(uuid)
from public, anon, authenticated;
grant execute on function
  private.can_edit_results(uuid),
  private.list_madrasa_students(uuid),
  public.can_edit_results(uuid),
  public.list_madrasa_students(uuid)
to authenticated;

-- 20270102000001_platform_console.sql
-- =============================================================================
-- Migration 20270102000001: Platform console
--   The platform admin follows every masjid, records subscription payments that
--   were taken by hand, and answers "forgot password" requests. Nothing here
--   closes a masjid by itself: an ended subscription is only shown.
--   Registering a masjid is a request: it opens to nobody until it is approved.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0. A registration waits for approval ('archived' means it was declined)
-- -----------------------------------------------------------------------------
create or replace function private.role_access(p_role_row_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select case
      when not u.is_active then 'removed'
      when m.status = 'archived' then 'declined'
      when m.status = 'suspended' then 'suspended'
      when m.status <> 'active' then 'awaiting_approval'
      -- A super admin's term is information only, so a masjid is never left without one.
      when r.code not in ('masjid_super_admin', 'jamaat_member')
        and exists (select 1 from public.committee_members c where c.user_masjid_role_id = u.id)
        and not exists (
          select 1 from public.committee_members c
          where c.user_masjid_role_id = u.id
            and c.is_active
            and (c.term_end is null or c.term_end >= private.masjid_today(u.masjid_id))
        ) then 'term_ended'
      else 'open'
    end
    from public.user_masjid_roles u
    join public.masjids m on m.id = u.masjid_id
    join public.roles r on r.id = u.role_id
    where u.id = p_role_row_id
  ), 'removed');
$$;

-- One open request per person.
create unique index idx_masjids_one_request on public.masjids(created_by) where status = 'pending';

-- The free trial runs from the first approval, not from the request.
create or replace function private.start_trial()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.subscriptions
  set trial_ends_at = now() + interval '30 days',
    current_period_start = now(),
    current_period_end = now() + interval '30 days'
  where masjid_id = new.id and status = 'trialing';
  return new;
end;
$$;
create trigger trg_start_trial
  after update of status on public.masjids
  for each row
  when (new.status = 'active' and old.status <> 'active' and old.approved_at is null)
  execute function private.start_trial();

-- Only the free trial and the Community Plan are offered. Anyone on the old
-- Enterprise Plan moves to Community and keeps their end date.
update public.subscriptions s
set plan_id = c.id
from public.subscription_plans c, public.subscription_plans e
where c.code = 'community' and e.code = 'enterprise' and s.plan_id = e.id;

delete from public.subscription_plans where code = 'enterprise';

-- -----------------------------------------------------------------------------
-- 1. Payments taken by hand
-- -----------------------------------------------------------------------------
create table public.subscription_payments (
  id uuid primary key default gen_random_uuid(),
  masjid_id uuid not null references public.masjids(id) on delete cascade,
  plan_id uuid not null references public.subscription_plans(id),
  amount_inr numeric(10, 2) not null check (amount_inr >= 0),
  paid_on date not null,
  method text not null check (method in ('upi', 'cash', 'bank_transfer', 'cheque', 'other')),
  reference text check (char_length(reference) <= 200),
  paid_until date not null,
  -- What to go back to if the payment was entered by mistake
  previous_plan_id uuid references public.subscription_plans(id),
  previous_status public.subscription_status,
  previous_period_start timestamptz,
  previous_period_end timestamptz,
  recorded_by uuid references auth.users(id) on delete set null,
  cancelled_at timestamptz,
  created_at timestamptz not null default clock_timestamp()
);
create index idx_subscription_payments_masjid
  on public.subscription_payments(masjid_id, created_at desc);
create index idx_subscription_payments_paid_on
  on public.subscription_payments(paid_on) where cancelled_at is null;

alter table public.subscription_payments enable row level security;
create policy "Platform admins view subscription payments"
  on public.subscription_payments for select
  to authenticated
  using (private.is_platform_admin());
-- Written only by the functions below, so the dates and the record always agree.
revoke all on public.subscription_payments from public, anon, authenticated;
grant select on public.subscription_payments to authenticated;
grant all on public.subscription_payments to service_role;

-- The last moment of a day in India.
create or replace function private.end_of_day(p_day date)
returns timestamptz
language sql
immutable
set search_path = ''
as $$ select ((p_day + 1)::timestamp at time zone 'Asia/Kolkata') - interval '1 second'; $$;

create or replace function private.write_subscription(p_masjid_id uuid, p_plan_id uuid, p_until date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_trial boolean;
begin
  select p.code = 'free_trial' into v_trial
  from public.subscription_plans p where p.id = p_plan_id;
  if v_trial is null then
    raise exception 'Plan not found.';
  end if;
  if p_until is null or p_until not between date '2020-01-01' and date '2100-01-01' then
    raise exception 'Enter a valid end date.';
  end if;

  insert into public.subscriptions as s (
    masjid_id, plan_id, status, trial_ends_at, current_period_start, current_period_end
  )
  values (
    p_masjid_id, p_plan_id,
    case when v_trial then 'trialing' else 'active' end::public.subscription_status,
    case when v_trial then private.end_of_day(p_until) end,
    now(), private.end_of_day(p_until)
  )
  on conflict (masjid_id) do update set
    plan_id = excluded.plan_id,
    status = excluded.status,
    trial_ends_at = coalesce(excluded.trial_ends_at, s.trial_ends_at),
    current_period_start = excluded.current_period_start,
    current_period_end = excluded.current_period_end;
end;
$$;

create or replace function private.record_subscription_payment(
  p_masjid_id uuid, p_plan_id uuid, p_amount numeric, p_paid_on date,
  p_method text, p_reference text, p_until date
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_old public.subscriptions%rowtype;
  v_id uuid;
begin
  if not private.is_platform_admin() then
    raise exception 'Your role does not allow this.' using errcode = '42501';
  end if;
  -- Two payments saved at once must not both start from the same date.
  perform 1 from public.masjids m where m.id = p_masjid_id for update;
  if not found then
    raise exception 'Masjid not found.';
  end if;
  if p_paid_on is null or p_paid_on > (now() at time zone 'Asia/Kolkata')::date then
    raise exception 'The payment date cannot be in the future.';
  end if;

  select * into v_old from public.subscriptions s where s.masjid_id = p_masjid_id;
  if p_until is null or p_until < p_paid_on
    or private.end_of_day(p_until) < date_trunc('second', v_old.current_period_end) then
    raise exception 'A payment cannot shorten the time a masjid already has.';
  end if;

  perform private.write_subscription(p_masjid_id, p_plan_id, p_until);
  insert into public.subscription_payments (
    masjid_id, plan_id, amount_inr, paid_on, method, reference, paid_until,
    previous_plan_id, previous_status, previous_period_start, previous_period_end, recorded_by
  )
  values (
    p_masjid_id, p_plan_id, p_amount, p_paid_on, p_method, nullif(trim(p_reference), ''), p_until,
    v_old.plan_id, v_old.status, v_old.current_period_start, v_old.current_period_end, v_uid
  )
  returning id into v_id;

  insert into public.audit_logs (masjid_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (p_masjid_id, v_uid, 'subscription.payment_recorded', 'subscription_payments', v_id::text,
    jsonb_build_object('amount_inr', p_amount, 'paid_until', p_until));
end;
$$;

-- Only the newest payment, so each one gives back exactly what it changed.
create or replace function private.cancel_subscription_payment(p_payment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pay public.subscription_payments%rowtype;
begin
  if not private.is_platform_admin() then
    raise exception 'Your role does not allow this.' using errcode = '42501';
  end if;
  perform 1 from public.masjids m
  where m.id = (select p.masjid_id from public.subscription_payments p where p.id = p_payment_id)
  for update;
  select * into v_pay from public.subscription_payments p where p.id = p_payment_id;
  if v_pay.id is null or v_pay.cancelled_at is not null then
    raise exception 'This payment was not found, or is already cancelled.';
  end if;
  if exists (
    select 1 from public.subscription_payments p
    where p.masjid_id = v_pay.masjid_id and p.cancelled_at is null and p.created_at > v_pay.created_at
  ) then
    raise exception 'Cancel the newest payment first.';
  end if;

  update public.subscription_payments set cancelled_at = now() where id = v_pay.id;
  -- If the end date was changed by hand since, that change stands.
  if v_pay.previous_period_end is not null then
    update public.subscriptions
    set plan_id = v_pay.previous_plan_id,
      status = v_pay.previous_status,
      current_period_start = v_pay.previous_period_start,
      current_period_end = v_pay.previous_period_end
    where masjid_id = v_pay.masjid_id
      and plan_id = v_pay.plan_id
      and current_period_end = private.end_of_day(v_pay.paid_until);
  else
    delete from public.subscriptions
    where masjid_id = v_pay.masjid_id
      and plan_id = v_pay.plan_id
      and current_period_end = private.end_of_day(v_pay.paid_until);
  end if;

  insert into public.audit_logs (masjid_id, actor_user_id, action, entity_type, entity_id)
  values (v_pay.masjid_id, (select auth.uid()), 'subscription.payment_cancelled',
    'subscription_payments', v_pay.id::text);
end;
$$;

-- Changes a plan or end date without a payment: free months, or a correction.
create or replace function private.set_subscription(p_masjid_id uuid, p_plan_id uuid, p_until date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'Your role does not allow this.' using errcode = '42501';
  end if;
  perform 1 from public.masjids m where m.id = p_masjid_id for update;
  if not found then
    raise exception 'Masjid not found.';
  end if;
  perform private.write_subscription(p_masjid_id, p_plan_id, p_until);
  insert into public.audit_logs (masjid_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (p_masjid_id, (select auth.uid()), 'subscription.changed', 'subscriptions', p_masjid_id::text,
    jsonb_build_object('plan_id', p_plan_id, 'until', p_until));
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. Forgotten passwords
-- -----------------------------------------------------------------------------
create table private.password_requests (
  user_id uuid primary key references auth.users(id) on delete cascade,
  requested_at timestamptz not null default now()
);
alter table private.password_requests enable row level security;
revoke all on private.password_requests from public, anon, authenticated;

-- Called before sign-in, so it is the one SECURITY DEFINER function in `public`:
-- `anon` has no entry to `private`. It never says whether a number is known, and
-- keeps at most one row per account.
create or replace function public.request_password(p_phone text)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  insert into private.password_requests (user_id)
  select u.id from auth.users u
  where u.phone = private.phone_digits(p_phone)
    and not exists (select 1 from public.platform_admins a where a.auth_user_id = u.id)
  on conflict (user_id) do update set requested_at = now();
$$;

-- Any new first password answers the request, whoever gave it.
create or replace function private.clear_password_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from private.password_requests r where r.user_id = new.user_id;
  return new;
end;
$$;
create trigger trg_clear_password_request
  after insert or update on private.issued_passwords
  for each row execute function private.clear_password_request();

create or replace function private.dismiss_password_request(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'Your role does not allow this.' using errcode = '42501';
  end if;
  delete from private.password_requests r where r.user_id = p_user_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. What the platform admin may see: people with a login, and counts.
--    Never a masjid's families, money or welfare records.
-- -----------------------------------------------------------------------------
-- With a masjid: its office holders. With a number: that login. With neither: open requests.
create or replace function private.platform_people(p_masjid_id uuid, p_phone text)
returns table (
  user_id uuid, full_name text, phone text, roles text,
  last_sign_in_at timestamptz, first_password boolean, platform_admin boolean, requested_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id, p.full_name, '+' || u.phone,
    (
      select string_agg(
        coalesce(nullif(trim(r.designation), ''), ro.name)
          || case when p_masjid_id is null then ', ' || m.name else '' end,
        '; ' order by ro.code = 'jamaat_member', r.created_at
      )
      from public.user_masjid_roles r
      join public.roles ro on ro.id = r.role_id
      join public.masjids m on m.id = r.masjid_id
      where r.user_id = u.id and r.is_active
        and (p_masjid_id is null or (r.masjid_id = p_masjid_id and ro.code <> 'jamaat_member'))
    ),
    u.last_sign_in_at,
    exists (select 1 from private.issued_passwords i where i.user_id = u.id and i.hash = u.encrypted_password),
    exists (select 1 from public.platform_admins a where a.auth_user_id = u.id),
    q.requested_at
  from auth.users u
  left join public.profiles p on p.auth_user_id = u.id
  left join private.password_requests q on q.user_id = u.id
    and q.requested_at > coalesce(u.last_sign_in_at, '-infinity')
  where private.is_platform_admin()
    and u.phone is not null
    and case
      when p_masjid_id is not null then exists (
        select 1 from public.user_masjid_roles r
        join public.roles ro on ro.id = r.role_id
        where r.user_id = u.id and r.masjid_id = p_masjid_id and r.is_active and ro.code <> 'jamaat_member'
      )
      when p_phone is not null then u.phone = private.phone_digits(p_phone)
      else q.user_id is not null
    end
  order by q.requested_at nulls last, p.full_name;
$$;

-- 'none', 'ended', 'ending' (14 days or less), 'trial' or 'paid'. Matches src/lib/subscription.ts.
create or replace function private.subscription_state(p_status public.subscription_status, p_end timestamptz)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when p_end is null then 'none'
    when d.days_left < 0 then 'ended'
    when d.days_left <= 14 then 'ending'
    when p_status = 'trialing' then 'trial'
    else 'paid'
  end
  from (
    select (p_end at time zone 'Asia/Kolkata')::date - (now() at time zone 'Asia/Kolkata')::date as days_left
  ) d;
$$;

-- One page of masjids. Families and people are counted only for the rows on that page.
create or replace function private.platform_masjids(
  p_id uuid, p_search text, p_show text, p_limit integer, p_offset integer
)
returns table (
  masjid jsonb, plan_id uuid, plan_name text, ends_on date, trial boolean,
  families integer, office_holders integer,
  admin_name text, admin_phone text, last_sign_in_at timestamptz, total integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with wanted as (
    select lower(trim(coalesce(p_search, ''))) as words,
      case when length(private.phone_digits(p_search)) >= 4 then private.phone_digits(p_search) end as digits
  ),
  matched as (
    select m.id, m.created_at, s.current_period_end, count(*) over ()::integer as total
    from public.masjids m
    cross join wanted w
    left join public.subscriptions s on s.masjid_id = m.id
    where private.is_platform_admin()
      and (p_id is null or m.id = p_id)
      and case coalesce(p_show, 'all')
        -- A request is not a registered masjid, but a search still finds it.
        when 'all' then m.status in ('active', 'suspended') or p_id is not null or w.words <> ''
        when 'pending' then m.status = 'pending'
        when 'suspended' then m.status = 'suspended'
        when 'declined' then m.status = 'archived'
        when 'ended' then m.status in ('active', 'suspended')
          and private.subscription_state(s.status, s.current_period_end) in ('ended', 'none')
        else m.status in ('active', 'suspended')
          and private.subscription_state(s.status, s.current_period_end) = p_show
      end
      and (
        w.words = ''
        or position(w.words in lower(concat_ws(' ', m.name, m.masjid_code, m.village_town, m.district, m.state, m.pin_code))) > 0
        or position(w.digits in private.phone_digits(m.contact_number)) > 0
        or exists (
          select 1
          from public.user_masjid_roles r
          join public.roles ro on ro.id = r.role_id and ro.code = 'masjid_super_admin'
          join auth.users u on u.id = r.user_id
          left join public.profiles p on p.auth_user_id = u.id
          where r.masjid_id = m.id and r.is_active
            and (position(w.words in lower(p.full_name)) > 0 or position(w.digits in u.phone) > 0)
        )
      )
    -- Subscriptions that need attention come in order of their end date, the rest newest first.
    order by case when p_show in ('ending', 'ended') then s.current_period_end end nulls last,
      m.created_at desc, m.id
    limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0)
  )
  select to_jsonb(m), s.plan_id, pl.name,
    (s.current_period_end at time zone 'Asia/Kolkata')::date, s.status = 'trialing',
    (select count(*)::integer from public.households h where h.masjid_id = m.id),
    o.people, a.full_name, a.phone, o.last_in, x.total
  from matched x
  join public.masjids m on m.id = x.id
  left join public.subscriptions s on s.masjid_id = m.id
  left join public.subscription_plans pl on pl.id = s.plan_id
  left join lateral (
    select count(distinct r.user_id)::integer people, max(u.last_sign_in_at) last_in
    from public.user_masjid_roles r
    join public.roles ro on ro.id = r.role_id and ro.code <> 'jamaat_member'
    join auth.users u on u.id = r.user_id
    where r.masjid_id = m.id and r.is_active
  ) o on true
  left join lateral (
    select p.full_name, '+' || u.phone phone
    from public.user_masjid_roles r
    join public.roles ro on ro.id = r.role_id and ro.code = 'masjid_super_admin'
    join auth.users u on u.id = r.user_id
    left join public.profiles p on p.auth_user_id = u.id
    where r.masjid_id = m.id and r.is_active
    order by (r.user_id = m.created_by) desc nulls last, r.created_at
    limit 1
  ) a on true
  order by case when p_show in ('ending', 'ended') then x.current_period_end end nulls last,
    x.created_at desc, x.id;
$$;

create or replace function private.platform_totals()
returns table (
  registered integer, pending integer, suspended integer, declined integer,
  trial integer, paid integer, ending integer, ended integer,
  received_month numeric, received_year numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.*, r.*
  from (
    select (count(*) filter (where x.status in ('active', 'suspended')))::integer,
      (count(*) filter (where x.status = 'pending'))::integer,
      (count(*) filter (where x.status = 'suspended'))::integer,
      (count(*) filter (where x.status = 'archived'))::integer,
      (count(*) filter (where x.state = 'trial'))::integer,
      (count(*) filter (where x.state = 'paid'))::integer,
      (count(*) filter (where x.state = 'ending'))::integer,
      (count(*) filter (where x.state in ('ended', 'none')))::integer
    from (
      select m.status,
        case when m.status in ('active', 'suspended')
          then private.subscription_state(s.status, s.current_period_end) end as state
      from public.masjids m
      left join public.subscriptions s on s.masjid_id = m.id
    ) x
  ) c
  cross join (
    select
      coalesce(sum(p.amount_inr) filter (where p.paid_on >= date_trunc('month', now() at time zone 'Asia/Kolkata')::date), 0),
      coalesce(sum(p.amount_inr), 0)
    from public.subscription_payments p
    where p.cancelled_at is null
      and p.paid_on >= date_trunc('year', now() at time zone 'Asia/Kolkata')::date
  ) r
  where private.is_platform_admin();
$$;

-- -----------------------------------------------------------------------------
-- 4. Entry points and grants
-- -----------------------------------------------------------------------------
create or replace function public.record_subscription_payment(
  p_masjid_id uuid, p_plan_id uuid, p_amount numeric, p_paid_on date,
  p_method text, p_reference text, p_until date
)
returns void language sql security invoker set search_path = ''
as $$ select private.record_subscription_payment(p_masjid_id, p_plan_id, p_amount, p_paid_on, p_method, p_reference, p_until); $$;

create or replace function public.cancel_subscription_payment(p_payment_id uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.cancel_subscription_payment(p_payment_id); $$;

create or replace function public.set_subscription(p_masjid_id uuid, p_plan_id uuid, p_until date)
returns void language sql security invoker set search_path = ''
as $$ select private.set_subscription(p_masjid_id, p_plan_id, p_until); $$;

create or replace function public.dismiss_password_request(p_user_id uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.dismiss_password_request(p_user_id); $$;

create or replace function public.platform_people(p_masjid_id uuid, p_phone text)
returns table (
  user_id uuid, full_name text, phone text, roles text,
  last_sign_in_at timestamptz, first_password boolean, platform_admin boolean, requested_at timestamptz
)
language sql stable security invoker set search_path = ''
as $$ select * from private.platform_people(p_masjid_id, p_phone); $$;

create or replace function public.platform_masjids(
  p_id uuid, p_search text, p_show text, p_limit integer, p_offset integer
)
returns table (
  masjid jsonb, plan_id uuid, plan_name text, ends_on date, trial boolean,
  families integer, office_holders integer,
  admin_name text, admin_phone text, last_sign_in_at timestamptz, total integer
)
language sql stable security invoker set search_path = ''
as $$ select * from private.platform_masjids(p_id, p_search, p_show, p_limit, p_offset); $$;

create or replace function public.platform_totals()
returns table (
  registered integer, pending integer, suspended integer, declined integer,
  trial integer, paid integer, ending integer, ended integer,
  received_month numeric, received_year numeric
)
language sql stable security invoker set search_path = ''
as $$ select * from private.platform_totals(); $$;

revoke execute on function
  private.end_of_day(date),
  private.start_trial(),
  private.subscription_state(public.subscription_status, timestamptz),
  private.write_subscription(uuid, uuid, date),
  private.record_subscription_payment(uuid, uuid, numeric, date, text, text, date),
  private.cancel_subscription_payment(uuid),
  private.set_subscription(uuid, uuid, date),
  private.clear_password_request(),
  private.dismiss_password_request(uuid),
  private.platform_people(uuid, text),
  private.platform_masjids(uuid, text, text, integer, integer),
  private.platform_totals(),
  public.record_subscription_payment(uuid, uuid, numeric, date, text, text, date),
  public.cancel_subscription_payment(uuid),
  public.set_subscription(uuid, uuid, date),
  public.request_password(text),
  public.dismiss_password_request(uuid),
  public.platform_people(uuid, text),
  public.platform_masjids(uuid, text, text, integer, integer),
  public.platform_totals()
from public, anon, authenticated;
grant execute on function
  private.record_subscription_payment(uuid, uuid, numeric, date, text, text, date),
  private.cancel_subscription_payment(uuid),
  private.set_subscription(uuid, uuid, date),
  private.dismiss_password_request(uuid),
  private.platform_people(uuid, text),
  private.platform_masjids(uuid, text, text, integer, integer),
  private.platform_totals(),
  public.record_subscription_payment(uuid, uuid, numeric, date, text, text, date),
  public.cancel_subscription_payment(uuid),
  public.set_subscription(uuid, uuid, date),
  public.dismiss_password_request(uuid),
  public.platform_people(uuid, text),
  public.platform_masjids(uuid, text, text, integer, integer),
  public.platform_totals()
to authenticated;
grant execute on function public.request_password(text) to anon, authenticated;

commit;
