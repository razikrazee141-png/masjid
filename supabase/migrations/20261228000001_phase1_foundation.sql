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
