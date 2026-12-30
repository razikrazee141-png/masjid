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
