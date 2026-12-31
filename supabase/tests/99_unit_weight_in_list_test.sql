-- A quarter of a roll: the list has the part of a unit, and what a whole one weighs.
set role authenticated;
select t.login(t.id('mentor'));
create or replace function pg_temp.roll() returns inventory_api.item_summary language sql as $$ select * from inventory_api.item_summary where name = 'פילמנט ש' $$;
select inventory_api.save_location(null, '', 'ארון ש', null, 'storage', null, null, true, null);
select inventory_api.save_item(null, 'פילמנט ש', null, (select id from inventory_api.item_types where name = 'חלק מתכלה'), 1000, null, null, null, null, null, '{}', true);
select t.eq((pg_temp.roll()).available, 0::numeric, 'a weight alone is not stock');
select inventory_api.add_stock((pg_temp.roll()).id, (select id from inventory_api.location_list where name = 'ארון ש'), 0.255);
select t.eq((pg_temp.roll()).available, 0.255, 'part of a unit is kept as it is');
select t.eq((pg_temp.roll()).unit_weight_g, 1000::numeric, 'the list knows the weight of a unit');
reset role;
