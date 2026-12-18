-- =============================================================================
-- Demo data support. scripts/demo-seed.sql fills the inventory with fake data
-- and lists every row it made in inventory.demo_data. inventory.clear_demo()
-- deletes exactly those rows (and everything hanging off them) and nothing else.
--   select inventory.clear_demo();      -- Supabase SQL editor, as postgres
-- Re-runnable.
-- =============================================================================
create table if not exists inventory.demo_data (
  kind text   not null check (kind in ('item', 'location', 'bom', 'packing_list')),
  id   bigint not null,
  primary key (kind, id)
);
alter table inventory.demo_data enable row level security;

create or replace function inventory.clear_demo() returns text
language plpgsql security definer set search_path = '' as $$
declare
  n_items int; n_locs int; n_boms int; n_lists int;
begin
  delete from inventory.audit_log a using inventory.demo_data d
  where a.target_type = 'inventory_' || d.kind and a.target_id = d.id::text;
  delete from inventory.boms where id in (select id from inventory.demo_data where kind = 'bom');
  get diagnostics n_boms = row_count;
  -- stock, movements, homes, packing lines, loans and BOM lines of these items go with them (cascade)
  delete from inventory.items where id in (select id from inventory.demo_data where kind = 'item');
  get diagnostics n_items = row_count;
  delete from inventory.packing_lists where id in (select id from inventory.demo_data where kind = 'packing_list');
  get diagnostics n_lists = row_count;
  -- a demo location that real stock was put into stays
  delete from inventory.locations l
  where l.id in (select id from inventory.demo_data where kind = 'location')
    and not exists (select 1 from inventory.stock s where s.location_id = l.id or s.home_location_id = l.id);
  get diagnostics n_locs = row_count;
  delete from inventory.demo_data;
  return format('deleted demo data: %s items, %s locations, %s competitions, %s BOMs', n_items, n_locs, n_lists, n_boms);
end $$;
revoke all on function inventory.clear_demo() from public, anon, authenticated;
