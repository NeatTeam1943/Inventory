-- =============================================================================
-- People, teams and permissions for the inventory. Standalone: nothing here
-- reads or writes NeatSystem's hub schema. (0003 copies the existing people
-- over once, if a hub schema happens to exist in the same project.)
--   inventory.teams / profiles / permissions / role_permissions / audit_log
--   inventory.is_active / has_perm / require_perm / my_permissions / audit
--   inventory_api.people, join + approve + edit functions
-- Login is Supabase Auth (Google). A profile's id = the person's auth user id.
-- A profile made ahead of time (invited) gets the real id when the person
-- with the same email first signs in (inventory_api.claim_my_profile).
-- Re-runnable.
-- =============================================================================
create schema if not exists inventory;
create schema if not exists inventory_api;
revoke all on schema inventory from public, anon;
grant usage on schema inventory to authenticated;
grant usage on schema inventory_api to authenticated;

-- -----------------------------------------------------------------------------
-- Teams
-- -----------------------------------------------------------------------------
create table if not exists inventory.teams (
  id     text primary key check (id ~ '^[a-z0-9_]{1,24}$'),
  name   text not null check (char_length(btrim(name)) between 1 and 40),
  kind   text not null default 'team' check (kind in ('team', 'subteam')),
  sort   int  not null default 0,
  active boolean not null default true
);
insert into inventory.teams (id, name, kind, sort)
select * from (values
  ('cad',       'שרטוט',            'team',    1),
  ('build',     'בנייה',            'team',    2),
  ('software',  'תוכנה',            'team',    3),
  ('media',     'מדיה',             'subteam', 10),
  ('finance',   'פיננסי',           'subteam', 11),
  ('community', 'קהילה והתנדבויות', 'subteam', 12),
  ('awards',    'פרסים ושופטים',    'subteam', 13)
) v(id, name, kind, sort)
where not exists (select 1 from inventory.teams);

-- -----------------------------------------------------------------------------
-- People
-- -----------------------------------------------------------------------------
create table if not exists inventory.profiles (
  id             uuid primary key,
  email          text not null default '',
  full_name      text not null check (char_length(btrim(full_name)) between 2 and 80),
  team           text references inventory.teams (id) on update cascade on delete set null,
  position       text check (position in ('member', 'team_lead', 'captain', 'mentor')),
  is_admin       boolean not null default false,
  status         text not null default 'pending' check (status in ('pending', 'active', 'rejected', 'archived')),
  invited        boolean not null default false,
  requested_team text references inventory.teams (id) on update cascade on delete set null,
  join_note      text check (join_note is null or char_length(join_note) <= 300),
  decided_by     uuid,
  decided_at     timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint active_needs_position check (status <> 'active' or position is not null)
);
create index if not exists profiles_email_idx on inventory.profiles (lower(email)) where email <> '';

create or replace function inventory.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists profiles_touch on inventory.profiles;
create trigger profiles_touch before update on inventory.profiles for each row execute function inventory.touch_updated_at();

-- -----------------------------------------------------------------------------
-- Permissions: a matrix of role x permission. 'admin' = anyone with is_admin.
-- -----------------------------------------------------------------------------
create table if not exists inventory.permissions (
  key   text primary key check (key ~ '^[a-z_]+(\.[a-z_]+)+$'),
  label text not null,
  grp   text not null,
  sort  int  not null default 0
);
create table if not exists inventory.role_permissions (
  role text not null check (role in ('member', 'team_lead', 'captain', 'mentor', 'admin')),
  perm text not null references inventory.permissions (key) on delete cascade,
  primary key (role, perm)
);

-- Append-only; written only by inventory.audit().
create table if not exists inventory.audit_log (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  actor       uuid,
  action      text not null,
  target_type text,
  target_id   text,
  details     jsonb not null default '{}'::jsonb
);

alter table inventory.teams enable row level security;
alter table inventory.profiles enable row level security;
alter table inventory.permissions enable row level security;
alter table inventory.role_permissions enable row level security;
alter table inventory.audit_log enable row level security;

-- -----------------------------------------------------------------------------
-- Core functions
-- -----------------------------------------------------------------------------
create or replace function inventory.is_active(p_uid uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from inventory.profiles p where p.id = p_uid and p.status = 'active');
$$;

create or replace function inventory.has_perm(p_perm text, p_uid uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from inventory.profiles p
    join inventory.role_permissions rp on rp.perm = p_perm and (rp.role = p.position or (p.is_admin and rp.role = 'admin'))
    where p.id = p_uid and p.status = 'active');
$$;

create or replace function inventory.require_perm(p_perm text) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not inventory.has_perm(p_perm) then
    raise exception 'אין הרשאה: %', p_perm using errcode = '42501';
  end if;
end $$;

create or replace function inventory.my_permissions() returns setof text
language sql stable security definer set search_path = '' as $$
  select k.key from inventory.permissions k where inventory.has_perm(k.key) order by k.key;
$$;

create or replace function inventory.audit(p_action text, p_target_type text, p_target_id text, p_details jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into inventory.audit_log (actor, action, target_type, target_id, details)
  values (auth.uid(), p_action, p_target_type, p_target_id, coalesce(p_details, '{}'::jsonb));
$$;

-- p_perms: [{ "key": "inventory.move", "label": "...", "grp": "...", "sort": 1, "roles": ["member", ...] }]
-- A key's default roles apply only the first time the key appears, so edits made in the app stay.
create or replace function inventory.register_permissions(p_perms jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v jsonb;
  v_new boolean;
begin
  for v in select * from jsonb_array_elements(p_perms) loop
    v_new := not exists (select 1 from inventory.permissions where key = v ->> 'key');
    insert into inventory.permissions (key, label, grp, sort)
    values (v ->> 'key', v ->> 'label', coalesce(v ->> 'grp', ''), coalesce((v ->> 'sort')::int, 0))
    on conflict (key) do update set label = excluded.label, grp = excluded.grp, sort = excluded.sort;
    if v_new then
      insert into inventory.role_permissions (role, perm)
      select r, v ->> 'key' from jsonb_array_elements_text(coalesce(v -> 'roles', '[]'::jsonb)) r
      on conflict do nothing;
    end if;
  end loop;
end $$;

select inventory.register_permissions('[
  {"key": "users.approve",           "label": "אישור בקשות הצטרפות",           "grp": "משתמשים", "sort": 101, "roles": ["mentor", "admin"]},
  {"key": "users.edit_membership",   "label": "עריכת צוות, תפקיד וסטטוס",      "grp": "משתמשים", "sort": 102, "roles": ["mentor", "admin"]},
  {"key": "users.grant_permissions", "label": "עריכת טבלת ההרשאות",            "grp": "משתמשים", "sort": 103, "roles": ["admin"]}
]'::jsonb);

-- -----------------------------------------------------------------------------
-- inventory_api: people
-- -----------------------------------------------------------------------------
drop view if exists inventory_api.people, inventory_api.permissions cascade;

-- Anyone active sees active people; approvers also see requests. Email only for yourself and approvers.
create view inventory_api.people with (security_barrier = true) as
select p.id, p.full_name, p.team, p.position, p.is_admin, p.status, p.invited, p.requested_team,
  case when p.id = auth.uid() or inventory.has_perm('users.approve') then p.join_note end as join_note,
  case when p.id = auth.uid() or inventory.has_perm('users.approve') then p.email end as email,
  p.decided_at, p.created_at
from inventory.profiles p
where p.id = auth.uid()
   or (inventory.is_active() and (p.status = 'active' or inventory.has_perm('users.approve')));

-- The permission matrix: one row per permission with the roles that have it.
create view inventory_api.permissions with (security_barrier = true) as
select k.key, k.label, k.grp, k.sort,
  array(select rp.role from inventory.role_permissions rp where rp.perm = k.key order by rp.role) as roles
from inventory.permissions k
where inventory.is_active();

-- A profile made ahead of time with my email becomes mine.
create or replace function inventory_api.claim_my_profile() returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_uid   uuid := auth.uid();
  v_email text;
  v       uuid;
begin
  if v_uid is null then return false; end if;
  if exists (select 1 from inventory.profiles where id = v_uid and status in ('active', 'archived')) then return false; end if;
  select lower(u.email) into v_email from auth.users u where u.id = v_uid;
  if coalesce(v_email, '') = '' then return false; end if;
  select id into v from inventory.profiles where invited and email <> '' and lower(email) = v_email order by created_at limit 1;
  if v is null then return false; end if;
  delete from inventory.profiles where id = v_uid;   -- a join request made meanwhile gives way
  update inventory.profiles set id = v_uid, invited = false where id = v;
  perform inventory.audit('user.claimed', 'user', v_uid::text, jsonb_build_object('from', v));
  return true;
end $$;

-- Ask to join. The very first person in an empty system becomes an active admin mentor.
create or replace function inventory_api.request_join(p_full_name text, p_team text default null, p_note text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_uid   uuid := auth.uid();
  v_email text;
  v_cur   text;
begin
  if v_uid is null then
    raise exception 'צריך להתחבר' using errcode = '28000';
  end if;
  if inventory_api.claim_my_profile() then return 'active'; end if;
  select p.status into v_cur from inventory.profiles p where p.id = v_uid;
  if v_cur in ('active', 'archived') then
    raise exception 'כבר יש לך חשבון' using errcode = '23505';
  end if;
  if p_team is not null and not exists (select 1 from inventory.teams t where t.id = p_team) then
    raise exception 'צוות לא קיים' using errcode = '22023';
  end if;
  select u.email into v_email from auth.users u where u.id = v_uid;
  if not exists (select 1 from inventory.profiles where status = 'active' and is_admin) then
    insert into inventory.profiles (id, email, full_name, team, position, is_admin, status, decided_at)
    values (v_uid, coalesce(v_email, ''), btrim(p_full_name), p_team, 'mentor', true, 'active', now())
    on conflict (id) do update set full_name = excluded.full_name, team = excluded.team, position = 'mentor',
      is_admin = true, status = 'active', decided_at = now();
    perform inventory.audit('user.first_admin', 'user', v_uid::text, '{}'::jsonb);
    return 'active';
  end if;
  insert into inventory.profiles (id, email, full_name, requested_team, join_note, status)
  values (v_uid, coalesce(v_email, ''), btrim(p_full_name), p_team, nullif(btrim(coalesce(p_note, '')), ''), 'pending')
  on conflict (id) do update set
    full_name = excluded.full_name, requested_team = excluded.requested_team, join_note = excluded.join_note,
    status = 'pending', decided_by = null, decided_at = null;
  perform inventory.audit('user.join_requested', 'user', v_uid::text, jsonb_build_object('team', p_team));
  return 'pending';
end $$;

-- Approve or reject a request. p_link: an invited profile that is this person;
-- it takes the request's login and keeps its own team / position.
create or replace function inventory_api.decide_user(
  p_user uuid, p_approve boolean, p_team text default null, p_position text default 'member', p_link uuid default null
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_p inventory.profiles;
begin
  perform inventory.require_perm('users.approve');
  select * into v_p from inventory.profiles where id = p_user for update;
  if not found or v_p.status <> 'pending' then
    raise exception 'הבקשה כבר טופלה או לא קיימת' using errcode = 'P0002';
  end if;
  if not p_approve then
    update inventory.profiles set status = 'rejected', decided_by = auth.uid(), decided_at = now() where id = p_user;
    perform inventory.audit('user.rejected', 'user', p_user::text, '{}'::jsonb);
    return;
  end if;
  if p_link is not null then
    if not exists (select 1 from inventory.profiles where id = p_link and invited) then
      raise exception 'אפשר לקשר רק לפרופיל שהוכן מראש' using errcode = '22023';
    end if;
    delete from inventory.profiles where id = p_user;
    update inventory.profiles set id = p_user, invited = false,
      email = case when email = '' then v_p.email else email end,
      team = coalesce(team, p_team, v_p.requested_team),
      status = 'active', decided_by = auth.uid(), decided_at = now()
    where id = p_link;
    perform inventory.audit('user.approved', 'user', p_user::text, jsonb_build_object('linked', p_link));
    return;
  end if;
  if p_position is null or p_position not in ('member', 'team_lead', 'captain', 'mentor') then
    raise exception 'תפקיד לא תקין' using errcode = '22023';
  end if;
  if p_position = 'mentor' and not inventory.has_perm('users.grant_permissions') then
    perform inventory.require_perm('users.grant_permissions');
  end if;
  update inventory.profiles set status = 'active', team = coalesce(p_team, v_p.requested_team), position = p_position,
    decided_by = auth.uid(), decided_at = now()
  where id = p_user;
  perform inventory.audit('user.approved', 'user', p_user::text, jsonb_build_object('team', p_team, 'position', p_position));
end $$;

-- Edit someone's team / role / status. Only admins change is_admin or make mentors.
create or replace function inventory_api.save_user(
  p_user uuid, p_full_name text, p_team text, p_position text, p_is_admin boolean, p_status text
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_p inventory.profiles;
  v_admin boolean := coalesce((select is_admin from inventory.profiles where id = auth.uid() and status = 'active'), false);
begin
  perform inventory.require_perm('users.edit_membership');
  select * into v_p from inventory.profiles where id = p_user for update;
  if not found then raise exception 'משתמש לא קיים' using errcode = 'P0002'; end if;
  if p_status not in ('active', 'archived') then
    raise exception 'סטטוס לא תקין' using errcode = '22023';
  end if;
  if p_position not in ('member', 'team_lead', 'captain', 'mentor') then
    raise exception 'תפקיד לא תקין' using errcode = '22023';
  end if;
  if not v_admin and (p_is_admin is distinct from v_p.is_admin or v_p.is_admin
                      or (p_position = 'mentor') <> (v_p.position = 'mentor')) then
    raise exception 'רק מנהל/ת יכול/ה לשנות מנהלים ומנטורים' using errcode = '42501';
  end if;
  if p_user = auth.uid() and (p_status <> 'active' or p_is_admin is distinct from v_p.is_admin) then
    raise exception 'אי אפשר להוריד לעצמך הרשאות' using errcode = '42501';
  end if;
  update inventory.profiles set full_name = btrim(p_full_name), team = p_team, position = p_position,
    is_admin = coalesce(p_is_admin, false), status = p_status
  where id = p_user;
  perform inventory.audit('user.saved', 'user', p_user::text,
    jsonb_build_object('team', p_team, 'position', p_position, 'is_admin', p_is_admin, 'status', p_status));
end $$;

-- Make a profile ahead of time; it becomes theirs when they sign in with this email.
create or replace function inventory_api.invite_user(p_full_name text, p_email text, p_team text, p_position text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid := gen_random_uuid();
begin
  perform inventory.require_perm('users.edit_membership');
  if p_position not in ('member', 'team_lead', 'captain') and not inventory.has_perm('users.grant_permissions') then
    raise exception 'רק מנהל/ת יכול/ה להוסיף מנטורים' using errcode = '42501';
  end if;
  if coalesce(btrim(p_email), '') !~ '^[^@\s]+@[^@\s]+$' then
    raise exception 'מייל לא תקין' using errcode = '22023';
  end if;
  if exists (select 1 from inventory.profiles where lower(email) = lower(btrim(p_email))) then
    raise exception 'כבר יש משתמש עם המייל הזה' using errcode = '23505';
  end if;
  insert into inventory.profiles (id, email, full_name, team, position, status, invited, decided_by, decided_at)
  values (v, lower(btrim(p_email)), btrim(p_full_name), p_team, p_position, 'active', true, auth.uid(), now());
  perform inventory.audit('user.invited', 'user', v::text, jsonb_build_object('team', p_team, 'position', p_position));
  return v;
end $$;

create or replace function inventory_api.set_role_permission(p_role text, p_perm text, p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform inventory.require_perm('users.grant_permissions');
  if p_on then
    insert into inventory.role_permissions (role, perm) values (p_role, p_perm) on conflict do nothing;
  else
    if p_role = 'admin' and p_perm = 'users.grant_permissions' then
      raise exception 'מנהלים תמיד יכולים לערוך הרשאות' using errcode = '42501';
    end if;
    delete from inventory.role_permissions where role = p_role and perm = p_perm;
  end if;
  perform inventory.audit('perm.' || case when p_on then 'granted' else 'revoked' end, 'role', p_role, jsonb_build_object('perm', p_perm));
end $$;

create or replace function inventory_api.save_team(p_id text, p_name text, p_kind text, p_sort int, p_active boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform inventory.require_perm('users.edit_membership');
  insert into inventory.teams (id, name, kind, sort, active)
  values (lower(btrim(p_id)), btrim(p_name), coalesce(p_kind, 'team'), coalesce(p_sort, 0), coalesce(p_active, true))
  on conflict (id) do update set name = excluded.name, kind = excluded.kind, sort = excluded.sort, active = excluded.active;
  perform inventory.audit('team.saved', 'team', p_id, jsonb_build_object('name', p_name));
end $$;

-- -----------------------------------------------------------------------------
-- Grants (functions in inventory are internal; views call a few of them)
-- -----------------------------------------------------------------------------
revoke all on all functions in schema inventory from public, anon, authenticated;
grant execute on function inventory.is_active(uuid), inventory.has_perm(text, uuid), inventory.my_permissions() to authenticated;
revoke all on all functions in schema inventory_api from public, anon;
grant execute on all functions in schema inventory_api to authenticated;
revoke all on all tables in schema inventory_api from anon;
grant select on all tables in schema inventory_api to authenticated;
