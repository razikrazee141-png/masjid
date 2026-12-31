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
