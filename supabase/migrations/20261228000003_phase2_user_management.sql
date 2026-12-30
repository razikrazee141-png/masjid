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
