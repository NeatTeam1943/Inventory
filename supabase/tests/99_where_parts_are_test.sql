-- A part with two homes, one of them empty: only the place that has it counts as where it is.
set role authenticated;
select t.login(t.id('mentor'));
create or replace function pg_temp.loc(p text) returns bigint language sql as $$ select id from inventory_api.location_list where name = p $$;
create or replace function pg_temp.places() returns bigint[] language sql as $$ select stock_location_ids from inventory_api.item_summary where name = 'חלק מ' $$;
select inventory_api.save_location(null, '', n, null, k, null, null, true, null) from (values ('ארון מ1', 'storage'), ('ארון מ2', 'storage'), ('רובוט מ', 'temporary')) v(n, k);
select inventory_api.save_item(null, 'חלק מ', null, (select id from inventory_api.item_types where name = 'חלק מתכלה'), null, null, null, null, null, null, '{}', true);
select inventory_api.set_item_home((select id from inventory_api.items where name = 'חלק מ'), pg_temp.loc(n), null, null, null) from (values ('ארון מ1'), ('ארון מ2')) v(n);
select t.eq(pg_temp.places(), '{}'::bigint[], 'homes without stock are not places that have the part');
select inventory_api.add_stock((select id from inventory_api.items where name = 'חלק מ'), pg_temp.loc('ארון מ1'), 5);
select t.eq(pg_temp.places(), array[pg_temp.loc('ארון מ1')], 'only the home that has stock');
select inventory_api.move_stock((select id from inventory_api.stock where item_name = 'חלק מ'), 5, pg_temp.loc('רובוט מ'));
select t.eq(pg_temp.places(), array[pg_temp.loc('רובוט מ')], 'all of it on a robot: the robot');
reset role;
