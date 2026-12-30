-- The site goes to production: the fake demo parts, places, checklists and BOMs go away.
-- What people already turned into a real thing stays: a demo part whose stock now lives in a
-- real permanent place, and a demo place that got a photo of its own (the seed only had drawings).
-- Everything that is deleted is first copied to inventory.data_backups.
-- Re-runnable; does nothing where there is no demo data.
create table if not exists inventory.data_backups (
  id     bigint generated always as identity primary key,
  at     timestamptz not null default now(),
  reason text not null,
  data   jsonb not null
);
alter table inventory.data_backups enable row level security;
revoke all on inventory.data_backups from public, anon, authenticated;

do $$
declare
  t text;
  x jsonb;
  j jsonb := '{}';
  v_lists bigint[];
  v_places bigint[];
  v_real_items int;
  v_real_places int;
begin
  if not exists (select 1 from inventory.demo_data) then return; end if;

  foreach t in array array['demo_data', 'items', 'item_homes', 'item_photos', 'item_teams', 'stock', 'stock_movements',
                           'packing_lists', 'packing_items', 'packing_containers', 'loans', 'borrowed', 'boms', 'bom_lines', 'audit_log'] loop
    execute format('select coalesce(jsonb_agg(to_jsonb(r)), ''[]'') from inventory.%I r', t) into x;
    j := j || jsonb_build_object(t, x);
  end loop;
  select coalesce(jsonb_agg(to_jsonb(l)), '[]') into x from inventory.locations l
  where not l.active or exists (select 1 from inventory.demo_data d where d.kind = 'location' and d.id = l.id);
  insert into inventory.data_backups (reason, data) values ('before removing the demo data (0022)', j || jsonb_build_object('locations', x));

  -- real by now: no longer demo
  delete from inventory.demo_data d where d.kind = 'item' and exists (
    select 1 from inventory.stock s join inventory.locations l on l.id = s.home_location_id
    where s.item_id = d.id and s.location_id = s.home_location_id and l.kind = 'storage' and l.active
      and not exists (select 1 from inventory.demo_data p where p.kind = 'location' and p.id = l.id));
  delete from inventory.demo_data d using inventory.locations l
  where d.kind = 'location' and l.id = d.id and l.image is not null and l.image not like 'data:image/svg%';
  update inventory.locations l set code = 'L' || l.id, description = null
  where l.code like 'DEMO-%' and not exists (select 1 from inventory.demo_data d where d.kind = 'location' and d.id = l.id);

  -- checklists people made only out of demo parts, and switched-off places only demo parts went through
  select array_agg(p.id) into v_lists from inventory.packing_lists p
  where exists (select 1 from inventory.packing_items i where i.list_id = p.id)
    and not exists (select 1 from inventory.packing_items i where i.list_id = p.id
                    and i.item_id not in (select id from inventory.demo_data where kind = 'item'))
    and not exists (select 1 from inventory.borrowed b where b.list_id = p.id)
    and not exists (select 1 from inventory.demo_data d where d.kind = 'packing_list' and d.id = p.id);
  select array_agg(l.id) into v_places from inventory.locations l
  where not l.active
    and exists (select 1 from inventory.stock_movements m where l.id in (m.from_location_id, m.to_location_id))
    and not exists (select 1 from inventory.stock_movements m where l.id in (m.from_location_id, m.to_location_id, m.home_location_id)
                    and m.item_id not in (select id from inventory.demo_data where kind = 'item'))
    and not exists (select 1 from inventory.locations c where c.parent_id = l.id)
    and not exists (select 1 from inventory.demo_data d where d.kind = 'location' and d.id = l.id);

  select count(*) into v_real_items from inventory.items i where not exists (select 1 from inventory.demo_data d where d.kind = 'item' and d.id = i.id);
  select count(*) into v_real_places from inventory.locations l where l.id <> all (coalesce(v_places, '{}'))
    and not exists (select 1 from inventory.demo_data d where d.kind = 'location' and d.id = l.id);

  raise notice '%', inventory.clear_demo();
  delete from inventory.packing_lists where id = any (v_lists);
  delete from inventory.locations l where l.id = any (v_places)
    and not exists (select 1 from inventory.stock s where l.id in (s.location_id, s.home_location_id));

  -- nothing real may be missing; otherwise all of this is undone
  if (select count(*) from inventory.items) <> v_real_items or (select count(*) from inventory.locations) < v_real_places then
    raise exception 'removing the demo data touched real data';
  end if;
end $$;
