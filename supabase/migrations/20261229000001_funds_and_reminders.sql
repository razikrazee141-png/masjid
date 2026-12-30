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
