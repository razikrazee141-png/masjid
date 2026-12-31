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
