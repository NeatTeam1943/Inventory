-- 0018: deleting a place also deletes the areas inside it (issue 92).
set role authenticated;
select t.login(t.id('mentor'));
create temp table dp (name text, id bigint);
insert into dp select 'cab', inventory_api.save_location(null, 'DP-C', 'ארון למחיקה', null, 'storage', null, null, true, null);
insert into dp select 'a1', inventory_api.save_location(null, 'DP-A1', 'אזור 1', null, 'storage', (select id from dp where name = 'cab'), null, true, null);
insert into dp select 'a2', inventory_api.save_location(null, 'DP-A2', 'אזור 2', null, 'storage', (select id from dp where name = 'cab'), null, true, null);
insert into dp select 'in', inventory_api.save_location(null, 'DP-IN', 'תא', null, 'storage', (select id from dp where name = 'a1'), null, true, null);
insert into dp select 'other', inventory_api.save_location(null, 'DP-O', 'ארון אחר', null, 'storage', null, null, true, null);
create temp table di as select inventory_api.save_item(null, 'חלק בתא', null, (select min(id) from inventory_api.item_types), null, null, null, null, null, null, '{build}', true) as id;
reset role;
insert into inventory.stock (item_id, state_id, location_id, quantity)
  select (select id from di), (select min(id) from inventory.states), (select id from dp where name = 'in'), 3;
set role authenticated;
select t.eq(t.err($$select inventory_api.delete_location((select id from dp where name = 'cab'))$$), '23503', 'stock in an inner area stops the delete');
select t.eq((select count(*) from inventory_api.location_list where code like 'DP-%' and active), 5::bigint, 'and nothing was deleted');
select t.login(t.id('member'));
select t.eq(t.err($$select inventory_api.delete_location((select id from dp where name = 'cab'))$$), '42501', 'members cannot delete');

-- the inner area has history: it and the places around it are switched off, the empty one goes
reset role;
delete from inventory.stock where item_id = (select id from di);
delete from inventory.stock_movements where item_id = (select id from di);
insert into inventory.stock_movements (item_id, to_location_id, quantity, to_state_id, action)
  select (select id from di), (select id from dp where name = 'in'), 3, (select min(id) from inventory.states), 'add';
set role authenticated;
select t.login(t.id('mentor'));
select inventory_api.delete_location((select id from dp where name = 'cab'));
select t.eq((select string_agg(code || ':' || active, ' ' order by code) from inventory_api.location_list where code like 'DP-%'),
  'DP-A1:false DP-C:false DP-IN:false DP-O:true', 'places with history are kept, switched off, the rest are deleted');
select t.eq((select parent_id from inventory_api.location_list where code = 'DP-IN'), (select id from dp where name = 'a1'), 'and stay inside their cabinet');

-- without history the whole cabinet goes, and no area becomes a main place
reset role;
delete from inventory.stock_movements where item_id = (select id from di);
set role authenticated;
select inventory_api.delete_location((select id from dp where name = 'cab'));
select t.eq((select string_agg(code, ' ') from inventory_api.location_list where code like 'DP-%'), 'DP-O', 'the areas are deleted with their cabinet');
select inventory_api.delete_location((select id from dp where name = 'other'));
reset role;
