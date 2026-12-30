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
