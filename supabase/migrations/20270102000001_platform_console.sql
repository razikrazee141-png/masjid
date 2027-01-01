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
