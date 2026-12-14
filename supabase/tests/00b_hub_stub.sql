-- =============================================================================
-- TEST ONLY: a stand-in for NeatSystem's hub core, so the inventory migration can
-- be tested on plain Postgres. The real project (teamlay) already has the real
-- hub from NeatTeam1943/NeatSystem. NOT applied to Supabase.
-- =============================================================================
create schema if not exists hub;
grant usage on schema hub to anon, authenticated, service_role;

do $$ begin
  create type hub.position as enum ('rookie', 'member', 'team_lead', 'captain', 'mentor');  -- 'rookie' unused, kept for NeatSystem parity
exception when duplicate_object then null; end $$;
do $$ begin
  create type hub.profile_status as enum ('pending', 'active', 'rejected', 'archived');
exception when duplicate_object then null; end $$;

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------
create table if not exists hub.teams (
  id   text primary key,
  name text not null,
  kind text not null check (kind in ('team', 'subteam')),
  sort int  not null default 0
);
-- Same ids as NeatSystem. Mechanics is part of Build (default chosen for the
-- open question in the design doc).
insert into hub.teams (id, name, kind, sort) values
  ('cad',       'שרטוט',            'team',    1),
  ('build',     'בנייה',            'team',    2),
  ('software',  'תוכנה',            'team',    3),
  ('media',     'מדיה',             'subteam', 10),
  ('finance',   'פיננסי',           'subteam', 11),
  ('community', 'קהילה והתנדבויות', 'subteam', 12),
  ('awards',    'פרסים ושופטים',    'subteam', 13)
on conflict (id) do update set name = excluded.name, kind = excluded.kind, sort = excluded.sort;

-- A person. id = their login (auth.users.id).
create table if not exists hub.profiles (
  id             uuid primary key,
  email          text not null default '',
  full_name      text not null check (char_length(btrim(full_name)) between 2 and 80),
  team           text references hub.teams (id),
  position       hub.position,
  is_admin       boolean not null default false,
  status         hub.profile_status not null default 'pending',
  requested_team text references hub.teams (id),
  join_note      text check (join_note is null or char_length(join_note) <= 300),
  decided_by     uuid,
  decided_at     timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint active_needs_position check (status <> 'active' or position is not null)
);

create table if not exists hub.permissions (
  key    text primary key check (key ~ '^[a-z_]+(\.[a-z_]+)+$'),
  label  text not null,
  grp    text not null,
  module text not null,
  sort   int  not null default 0
);
create table if not exists hub.role_permissions (
  role text not null check (role in ('rookie', 'member', 'team_lead', 'captain', 'mentor', 'admin')),
  perm text not null references hub.permissions (key) on delete cascade,
  primary key (role, perm)
);
create table if not exists hub.user_permissions (
  user_id    uuid not null references hub.profiles (id) on delete cascade on update cascade,
  perm       text not null references hub.permissions (key) on delete cascade,
  granted_by uuid references hub.profiles (id) on delete set null on update cascade,
  granted_at timestamptz not null default now(),
  primary key (user_id, perm)
);

-- Append-only; written only by hub.audit().
create table if not exists hub.audit_log (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  actor       uuid,
  action      text not null,
  target_type text,
  target_id   text,
  details     jsonb not null default '{}'::jsonb
);

-- -----------------------------------------------------------------------------
-- Core functions (same signatures as NeatSystem)
-- -----------------------------------------------------------------------------
create or replace function hub.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists profiles_touch on hub.profiles;
create trigger profiles_touch before update on hub.profiles for each row execute function hub.touch_updated_at();

create or replace function hub.is_active(p_uid uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from hub.profiles p where p.id = p_uid and p.status = 'active');
$$;

create or replace function hub.has_perm(p_perm text, p_uid uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from hub.profiles p
    where p.id = p_uid and p.status = 'active' and (
      exists (select 1 from hub.role_permissions rp
              where rp.perm = p_perm and (rp.role = p.position::text or (p.is_admin and rp.role = 'admin')))
      or exists (select 1 from hub.user_permissions up where up.user_id = p.id and up.perm = p_perm)));
$$;

create or replace function hub.require_perm(p_perm text) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not hub.has_perm(p_perm) then
    raise exception 'אין הרשאה: %', p_perm using errcode = '42501';
  end if;
end $$;

create or replace function hub.audit(p_action text, p_target_type text, p_target_id text, p_details jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into hub.audit_log (actor, action, target_type, target_id, details)
  values (auth.uid(), p_action, p_target_type, p_target_id, coalesce(p_details, '{}'::jsonb));
$$;

-- p_perms: [{ "key": "inventory.move", "label": "...", "grp": "מלאי", "sort": 1, "roles": ["member", ...] }]
-- A role's default applies only the first time a key appears.
create or replace function hub.register_permissions(p_module text, p_perms jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v jsonb;
  v_new boolean;
begin
  for v in select * from jsonb_array_elements(p_perms) loop
    if split_part(v ->> 'key', '.', 1) <> p_module then
      raise exception 'permission % must start with %.', v ->> 'key', p_module;
    end if;
    v_new := not exists (select 1 from hub.permissions where key = v ->> 'key');
    insert into hub.permissions (key, label, grp, module, sort)
    values (v ->> 'key', v ->> 'label', coalesce(v ->> 'grp', p_module), p_module, coalesce((v ->> 'sort')::int, 0))
    on conflict (key) do update set label = excluded.label, grp = excluded.grp, module = excluded.module, sort = excluded.sort;
    if v_new then
      insert into hub.role_permissions (role, perm)
      select r, v ->> 'key' from jsonb_array_elements_text(coalesce(v -> 'roles', '[]'::jsonb)) r
      on conflict do nothing;
    end if;
  end loop;
end $$;

create or replace function hub.my_permissions() returns setof text
language sql stable security definer set search_path = '' as $$
  select p.key from hub.permissions p where hub.has_perm(p.key) order by p.key;
$$;

select hub.register_permissions('users', '[
  {"key": "users.approve",           "label": "אישור בקשות הצטרפות",       "grp": "משתמשים", "sort": 1, "roles": ["mentor", "admin"]},
  {"key": "users.edit_membership",   "label": "עריכת צוות ותפקיד",         "grp": "משתמשים", "sort": 2, "roles": ["mentor", "admin"]},
  {"key": "users.grant_permissions", "label": "חלוקת הרשאות",              "grp": "משתמשים", "sort": 3, "roles": ["mentor", "admin"]}
]'::jsonb);

-- Who people are, for anyone active. Email only for yourself and approvers.
drop view if exists hub.people;
create view hub.people with (security_barrier = true) as
select
  p.id, p.full_name, p.team, p.position, p.is_admin, p.status, p.requested_team,
  case when p.id = auth.uid() or hub.has_perm('users.approve') then p.join_note end as join_note,
  case when p.id = auth.uid() or hub.has_perm('users.approve') then p.email end as email,
  p.decided_at, p.created_at
from hub.profiles p
where p.id = auth.uid()
   or (hub.is_active() and (p.status = 'active' or hub.has_perm('users.approve')));

-- -----------------------------------------------------------------------------
-- Joining (simplified; NeatSystem has its own richer flow)
-- -----------------------------------------------------------------------------
create or replace function hub.request_join(p_full_name text, p_team text default null, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid   uuid := auth.uid();
  v_email text;
  v_cur   hub.profile_status;
begin
  if v_uid is null then
    raise exception 'צריך להתחבר' using errcode = '28000';
  end if;
  select u.email into v_email from auth.users u where u.id = v_uid;
  select p.status into v_cur from hub.profiles p where p.id = v_uid;
  if v_cur in ('active', 'archived') then
    raise exception 'כבר יש לך חשבון' using errcode = '23505';
  end if;
  if p_team is not null and not exists (select 1 from hub.teams t where t.id = p_team) then
    raise exception 'צוות לא קיים' using errcode = '22023';
  end if;
  insert into hub.profiles (id, email, full_name, requested_team, join_note, status)
  values (v_uid, coalesce(v_email, ''), btrim(p_full_name), p_team, nullif(btrim(coalesce(p_note, '')), ''), 'pending')
  on conflict (id) do update set
    full_name = excluded.full_name, requested_team = excluded.requested_team, join_note = excluded.join_note,
    status = 'pending', decided_by = null, decided_at = null;
  perform hub.audit('user.join_requested', 'user', v_uid::text, jsonb_build_object('team', p_team));
end $$;

create or replace function hub.decide_join(
  p_user     uuid,
  p_approve  boolean,
  p_team     text default null,
  p_position hub.position default 'member'
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_p hub.profiles;
  v_pos hub.position := coalesce(nullif(p_position, 'rookie'), 'member');
begin
  perform hub.require_perm('users.approve');
  select * into v_p from hub.profiles where id = p_user for update;
  if not found or v_p.status <> 'pending' then
    raise exception 'הבקשה כבר טופלה או לא קיימת' using errcode = 'P0002';
  end if;
  if not p_approve then
    update hub.profiles set status = 'rejected', decided_by = auth.uid(), decided_at = now() where id = p_user;
    perform hub.audit('user.rejected', 'user', p_user::text, '{}'::jsonb);
    return;
  end if;
  if v_pos <> 'member' and not hub.has_perm('users.edit_membership') then
    raise exception 'אין הרשאה לקבוע תפקיד' using errcode = '42501';
  end if;
  if v_pos = 'mentor' and not hub.has_perm('users.grant_permissions') then
    raise exception 'רק מי שמחלק הרשאות יכול לצרף מנטור' using errcode = '42501';
  end if;
  update hub.profiles set
    status = 'active', team = coalesce(p_team, v_p.requested_team), position = v_pos,
    decided_by = auth.uid(), decided_at = now()
  where id = p_user;
  perform hub.audit('user.approved', 'user', p_user::text, jsonb_build_object('team', coalesce(p_team, v_p.requested_team), 'position', v_pos));
end $$;

create or replace function hub.update_membership(
  p_user     uuid,
  p_team     text,
  p_position hub.position,
  p_is_admin boolean,
  p_status   hub.profile_status
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_p hub.profiles;
begin
  perform hub.require_perm('users.edit_membership');
  if p_user = auth.uid() then
    raise exception 'אי אפשר לשנות לעצמך תפקיד' using errcode = '42501';
  end if;
  select * into v_p from hub.profiles where id = p_user for update;
  if not found then
    raise exception 'המשתמש לא נמצא' using errcode = 'P0002';
  end if;
  if (p_position = 'mentor' or v_p.position = 'mentor' or p_is_admin <> v_p.is_admin)
     and not hub.has_perm('users.grant_permissions') then
    raise exception 'אין הרשאה לשנות מנטורים או מנהלים' using errcode = '42501';
  end if;
  if p_team is not null and not exists (select 1 from hub.teams where id = p_team) then
    raise exception 'צוות לא קיים' using errcode = '22023';
  end if;
  update hub.profiles set team = p_team, position = coalesce(p_position, position), is_admin = p_is_admin,
    status = coalesce(p_status, status)
  where id = p_user;
  perform hub.audit('user.membership', 'user', p_user::text,
    jsonb_build_object('team', p_team, 'position', p_position, 'is_admin', p_is_admin, 'status', p_status));
end $$;

create or replace function hub.set_role_permission(p_role text, p_perm text, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform hub.require_perm('users.grant_permissions');
  if p_role = 'mentor' and p_perm = 'users.grant_permissions' and not p_on then
    raise exception 'אי אפשר להוריד ממנטורים את ההרשאה לחלק הרשאות' using errcode = '42501';
  end if;
  if p_on then
    insert into hub.role_permissions (role, perm) values (p_role, p_perm) on conflict do nothing;
  else
    delete from hub.role_permissions where role = p_role and perm = p_perm;
  end if;
  perform hub.audit(case when p_on then 'perm.role_granted' else 'perm.role_revoked' end, 'role', p_role, jsonb_build_object('perm', p_perm));
end $$;

create or replace function hub.set_user_permission(p_user uuid, p_perm text, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform hub.require_perm('users.grant_permissions');
  if not exists (select 1 from hub.profiles where id = p_user and status = 'active') then
    raise exception 'המשתמש לא נמצא' using errcode = 'P0002';
  end if;
  if p_on then
    insert into hub.user_permissions (user_id, perm, granted_by) values (p_user, p_perm, auth.uid()) on conflict do nothing;
  else
    delete from hub.user_permissions where user_id = p_user and perm = p_perm;
  end if;
  perform hub.audit(case when p_on then 'perm.user_granted' else 'perm.user_revoked' end, 'user', p_user::text, jsonb_build_object('perm', p_perm));
end $$;

-- First mentor, once, from the SQL editor after they signed in with Google one time:
--   select hub.bootstrap_mentor('name@gmail.com', 'שם מלא');
create or replace function hub.bootstrap_mentor(p_email text, p_full_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid;
begin
  select u.id into v_uid from auth.users u where lower(u.email) = lower(p_email);
  if v_uid is null then
    raise exception 'המשתמש עוד לא התחבר אף פעם עם %', p_email;
  end if;
  insert into hub.profiles (id, email, full_name, position, is_admin, status)
  values (v_uid, p_email, p_full_name, 'mentor', true, 'active')
  on conflict (id) do update set position = 'mentor', is_admin = true, status = 'active';
  perform hub.audit('user.bootstrap_mentor', 'user', v_uid::text, '{}'::jsonb);
  return v_uid;
end $$;

-- -----------------------------------------------------------------------------
-- Access
-- -----------------------------------------------------------------------------
alter table hub.profiles enable row level security;          -- no policies: only through hub.people and functions
alter table hub.audit_log enable row level security;
alter table hub.teams enable row level security;
alter table hub.permissions enable row level security;
alter table hub.role_permissions enable row level security;
alter table hub.user_permissions enable row level security;

drop policy if exists teams_read on hub.teams;
create policy teams_read on hub.teams for select to authenticated using (true);
drop policy if exists permissions_read on hub.permissions;
create policy permissions_read on hub.permissions for select to authenticated using (hub.is_active());
drop policy if exists role_permissions_read on hub.role_permissions;
create policy role_permissions_read on hub.role_permissions for select to authenticated using (hub.is_active());
drop policy if exists user_permissions_read on hub.user_permissions;
create policy user_permissions_read on hub.user_permissions for select to authenticated
  using (user_id = auth.uid() or hub.has_perm('users.grant_permissions'));

revoke all on hub.profiles, hub.audit_log from anon, authenticated;
revoke all on hub.teams, hub.permissions, hub.role_permissions, hub.user_permissions from anon, authenticated;
grant select on hub.teams, hub.permissions, hub.role_permissions, hub.user_permissions to authenticated;
grant select on hub.people to authenticated;

revoke all on all functions in schema hub from public, anon, authenticated;
grant execute on function
  hub.is_active(uuid),
  hub.has_perm(text, uuid),
  hub.my_permissions(),
  hub.request_join(text, text, text),
  hub.decide_join(uuid, boolean, text, hub.position),
  hub.update_membership(uuid, text, hub.position, boolean, hub.profile_status),
  hub.set_role_permission(text, text, boolean),
  hub.set_user_permission(uuid, text, boolean)
to authenticated;
