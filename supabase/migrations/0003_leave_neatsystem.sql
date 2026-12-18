-- =============================================================================
-- One-time move off NeatSystem. The first version of the inventory used
-- NeatSystem's hub (people, teams, permissions) in the same Supabase project.
-- This copies those people, teams and inventory permission settings into the
-- inventory's own tables, points the team columns at inventory.teams, and
-- takes the inventory.* permissions out of hub's permission page.
-- hub's own data is otherwise left as it is. Does nothing where no hub exists.
-- Re-runnable.
-- =============================================================================
do $$
begin
  if to_regclass('hub.profiles') is null then
    return;
  end if;

  execute $q$
    insert into inventory.teams (id, name, kind, sort)
    select id, name, kind, sort from hub.teams where kind = 'team'
    on conflict (id) do nothing
  $q$;

  -- Everyone as they are now: same id (login), name, team, role, admin flag, status.
  execute $q$
    insert into inventory.profiles (id, email, full_name, team, position, is_admin, status, invited,
                                    requested_team, join_note, decided_by, decided_at, created_at)
    select p.id, coalesce(p.email, ''), p.full_name,
           case when exists (select 1 from inventory.teams t where t.id = p.team) then p.team end,
           case when p.position is null then null
                when p.position::text in ('member', 'team_lead', 'captain', 'mentor') then p.position::text
                else 'member' end,
           p.is_admin,
           case when p.status::text in ('pending', 'active', 'rejected', 'archived') then p.status::text else 'archived' end,
           coalesce((to_jsonb(p) ->> 'invited')::boolean, false),
           case when exists (select 1 from inventory.teams t where t.id = p.requested_team) then p.requested_team end, p.join_note, p.decided_by, p.decided_at, p.created_at
    from hub.profiles p
    on conflict (id) do nothing
  $q$;

  -- Inventory permission settings as they were in hub's matrix.
  if exists (select 1 from inventory.permissions where key like 'inventory.%')
     and not exists (select 1 from inventory.audit_log where action = 'moved_off_neatsystem') then
    execute $q$
      delete from inventory.role_permissions where perm like 'inventory.%';
      insert into inventory.role_permissions (role, perm)
      select rp.role, rp.perm from hub.role_permissions rp
      where rp.perm like 'inventory.%' and rp.role in ('member', 'team_lead', 'captain', 'mentor', 'admin')
        and exists (select 1 from inventory.permissions k where k.key = rp.perm)
      on conflict do nothing
    $q$;
  end if;

  if to_regclass('hub.permissions') is not null then
    execute $q$ delete from hub.permissions where key like 'inventory.%' $q$;
  end if;

  if not exists (select 1 from inventory.audit_log where action = 'moved_off_neatsystem') then
    insert into inventory.audit_log (action, details) values ('moved_off_neatsystem', '{}'::jsonb);
  end if;
end $$;

-- Team columns point at inventory.teams (they pointed at hub.teams before).
do $$
declare r record;
begin
  for r in
    select c.conrelid::regclass as tbl, c.conname, a.attname
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.confrelid = to_regclass('hub.teams')
      and c.connamespace = 'inventory'::regnamespace
  loop
    execute format('alter table %s drop constraint %I', r.tbl, r.conname);
    execute format('alter table %s add constraint %I foreign key (%I) references inventory.teams (id) on update cascade%s',
                   r.tbl, r.conname, r.attname,
                   case when r.tbl::text = 'inventory.item_teams' then ' on delete cascade' else '' end);
  end loop;
end $$;
