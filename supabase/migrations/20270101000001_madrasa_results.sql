-- =============================================================================
-- Migration 20270101000001: Madrasa results
--   Only the Imam or the Sadar Muallim (head teacher) may add, change or delete
--   a result. That goes by role, not by permission, so no switch on the committee
--   page and no other role, the super admin included, opens it.
--   Families see the results of their own children.
-- =============================================================================

insert into public.permissions (code, category, description)
values ('madrasa.view', 'education', 'See the madrasa results of every student')
on conflict (code) do nothing;

insert into public.roles (code, name, description, masjid_id, is_system)
values ('sadar_muallim', 'Sadar Muallim', 'Head teacher of the madrasa. Enters exam results.', null, true)
on conflict (masjid_id, code) do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
cross join public.permissions p
where r.is_system
  and (
    (p.code = 'madrasa.view' and r.code in
      ('masjid_super_admin', 'president', 'education_coordinator', 'imam', 'sadar_muallim'))
    or (p.code = 'records.view' and r.code = 'sadar_muallim')
  )
on conflict (role_id, permission_id) do nothing;

create table public.madrasa_results (
  id uuid primary key default gen_random_uuid(),
  masjid_id uuid not null references public.masjids(id) on delete cascade,
  -- Null when the student's family is not registered.
  member_id uuid references public.household_members(id) on delete set null,
  student_name text not null check (char_length(trim(student_name)) between 2 and 120),
  class_name text not null check (char_length(trim(class_name)) between 1 and 60),
  exam_name text not null check (char_length(trim(exam_name)) between 2 and 100),
  exam_date date not null,
  -- [{"name": "Qur'an", "marks": 80, "max": 100}, ...]
  subjects jsonb not null,
  remarks text check (char_length(remarks) <= 500),
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_madrasa_results_masjid on public.madrasa_results(masjid_id, exam_date desc);
create unique index idx_madrasa_results_once
  on public.madrasa_results(member_id, lower(exam_name), exam_date) where member_id is not null;

create trigger trg_madrasa_results_updated_at
  before update on public.madrasa_results
  for each row execute function private.set_updated_at();

create or replace function private.can_edit_results(p_masjid_id uuid)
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
      and r.is_system
      and r.code in ('imam', 'sadar_muallim')
      and private.role_access(u.id) = 'open'
  );
$$;

create or replace function private.check_madrasa_result()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_subject jsonb;
begin
  if tg_op = 'UPDATE' and new.masjid_id <> old.masjid_id then
    raise exception 'A result cannot move to another masjid.';
  end if;

  if new.member_id is not null then
    select m.full_name into new.student_name
    from public.household_members m
    where m.id = new.member_id and m.masjid_id = new.masjid_id;
    if not found then
      raise exception 'This student was not found in your masjid.';
    end if;
  end if;

  if jsonb_typeof(new.subjects) is distinct from 'array'
    or jsonb_array_length(new.subjects) not between 1 and 20 then
    raise exception 'Enter marks for 1 to 20 subjects.';
  end if;
  for v_subject in select value from jsonb_array_elements(new.subjects) loop
    if jsonb_typeof(v_subject -> 'name') is distinct from 'string'
      or char_length(trim(v_subject ->> 'name')) not between 1 and 60
      or jsonb_typeof(v_subject -> 'marks') is distinct from 'number'
      or jsonb_typeof(v_subject -> 'max') is distinct from 'number' then
      raise exception 'Every subject needs a name, marks and total marks.';
    end if;
    if (v_subject ->> 'max')::numeric not between 1 and 1000
      or (v_subject ->> 'marks')::numeric not between 0 and (v_subject ->> 'max')::numeric then
      raise exception 'Marks must be between 0 and the total for the subject.';
    end if;
  end loop;

  new.updated_by := (select auth.uid());
  return new;
end;
$$;

create trigger trg_check_madrasa_result
  before insert or update of masjid_id, member_id, student_name, class_name, exam_name, exam_date, subjects, remarks
  on public.madrasa_results
  for each row execute function private.check_madrasa_result();

-- Who changed which result, and when.
create or replace function private.audit_madrasa_result()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.madrasa_results%rowtype;
begin
  if tg_op = 'DELETE' then v_row := old; else v_row := new; end if;
  -- Nothing to record while the whole masjid is being deleted.
  if exists (select 1 from public.masjids m where m.id = v_row.masjid_id) then
    insert into public.audit_logs (masjid_id, actor_user_id, action, entity_type, entity_id)
    values (v_row.masjid_id, (select auth.uid()), 'madrasa_result.' || lower(tg_op),
      'madrasa_results', v_row.id::text);
  end if;
  return null;
end;
$$;

create trigger trg_audit_madrasa_result
  after insert or update or delete on public.madrasa_results
  for each row execute function private.audit_madrasa_result();

-- The Imam and Sadar Muallim cannot open family records, so they get names only.
create or replace function private.list_madrasa_students(p_masjid_id uuid)
returns table (id uuid, full_name text, family text)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.full_name, h.head_of_family
  from public.household_members m
  join public.households h on h.id = m.household_id
  where m.masjid_id = p_masjid_id
    and private.can_edit_results(p_masjid_id)
    and h.status = 'active'
    and not m.is_head
    and lower(m.relationship) not in ('head', 'spouse', 'parent')
    and (m.date_of_birth is null or m.date_of_birth > current_date - interval '25 years')
  order by m.full_name, h.head_of_family, m.id;
$$;

create or replace function public.can_edit_results(p_masjid_id uuid)
returns boolean language sql stable security invoker set search_path = ''
as $$ select private.can_edit_results(p_masjid_id); $$;

create or replace function public.list_madrasa_students(p_masjid_id uuid)
returns table (id uuid, full_name text, family text)
language sql stable security invoker set search_path = ''
as $$ select * from private.list_madrasa_students(p_masjid_id); $$;

alter table public.madrasa_results enable row level security;
revoke all on public.madrasa_results from public, anon;
grant select, insert, update, delete on public.madrasa_results to authenticated;

create policy "Madrasa staff and own family view results"
  on public.madrasa_results for select to authenticated
  using (
    private.has_masjid_permission(masjid_id, 'madrasa.view')
    or private.can_edit_results(masjid_id)
    or member_id in (
      select m.id from public.household_members m
      where m.household_id in (select private.my_household_ids())
    )
  );
create policy "Imam and Sadar Muallim add results"
  on public.madrasa_results for insert to authenticated
  with check (private.can_edit_results(masjid_id));
create policy "Imam and Sadar Muallim change results"
  on public.madrasa_results for update to authenticated
  using (private.can_edit_results(masjid_id))
  with check (private.can_edit_results(masjid_id));
create policy "Imam and Sadar Muallim delete results"
  on public.madrasa_results for delete to authenticated
  using (private.can_edit_results(masjid_id));

revoke execute on function
  private.can_edit_results(uuid),
  private.check_madrasa_result(),
  private.audit_madrasa_result(),
  private.list_madrasa_students(uuid),
  public.can_edit_results(uuid),
  public.list_madrasa_students(uuid)
from public, anon, authenticated;
grant execute on function
  private.can_edit_results(uuid),
  private.list_madrasa_students(uuid),
  public.can_edit_results(uuid),
  public.list_madrasa_students(uuid)
to authenticated;
