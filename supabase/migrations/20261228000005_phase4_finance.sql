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
