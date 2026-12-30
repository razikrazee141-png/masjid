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
