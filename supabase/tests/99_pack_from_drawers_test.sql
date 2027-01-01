-- 0025: a line taken from a cabinet also takes from the drawers inside it (issue 157).
set role authenticated;
select t.login(t.id('mentor'));
create temp table pd (name text, id bigint);
create function pg_temp.pd(p text) returns bigint language sql as $$ select id from pd where name = p $$;
create function pg_temp.at(p_loc text) returns numeric language sql as
$$ select coalesce(sum(quantity), 0) from inventory_api.stock where item_id = pg_temp.pd('part') and location_id = pg_temp.pd(p_loc) $$;
insert into pd select 'cabinet', inventory_api.save_location(null, '', 'ארון מגירות', null, 'storage', null, null, true, null);
insert into pd select 'drawer', inventory_api.save_location(null, '', 'מגירה', null, 'storage', pg_temp.pd('cabinet'), null, true, null);
insert into pd select 'deep', inventory_api.save_location(null, '', 'תא במגירה', null, 'storage', pg_temp.pd('drawer'), null, true, null);
insert into pd select 'other', inventory_api.save_location(null, '', 'ארון אחר', null, 'storage', null, null, true, null);
insert into pd select 'part', inventory_api.save_item(null, 'חלק במגירה', null, (select id from inventory_api.item_types order by sort limit 1), null, null, null, null, null, null, '{}', true);
select inventory_api.set_item_home(pg_temp.pd('part'), pg_temp.pd('cabinet'), null, null, null);
select inventory_api.add_stock(pg_temp.pd('part'), pg_temp.pd('cabinet'), 10);
select inventory_api.move_stock((select id from inventory_api.stock where item_id = pg_temp.pd('part')), 4, pg_temp.pd('drawer'));
select inventory_api.move_stock((select id from inventory_api.stock where item_id = pg_temp.pd('part') and location_id = pg_temp.pd('cabinet')), 3, pg_temp.pd('deep'));
select inventory_api.add_stock(pg_temp.pd('part'), pg_temp.pd('other'), 5);
insert into pd select 'list', inventory_api.save_packing_list(null, 'תחרות מגירות', null, null, false);
insert into pd select 'box', inventory_api.add_packing_container(pg_temp.pd('list'), null, null, 'טוט מגירות');
insert into pd select 'line', inventory_api.save_packing_item(null, pg_temp.pd('list'), pg_temp.pd('part'), 8, pg_temp.pd('cabinet'), pg_temp.pd('box'), null);

select inventory_api.set_packing_check(pg_temp.pd('line'), true);
select t.eq(pg_temp.at('box'), 8::numeric, 'the tick moves the parts to the box');
select t.eq(pg_temp.at('cabinet'), 0::numeric, 'first what is in the cabinet itself');
select t.eq(pg_temp.at('drawer') + pg_temp.at('deep'), 2::numeric, 'then from its drawers, at any depth');
select t.eq(pg_temp.at('other'), 5::numeric, 'nothing from another cabinet');
select inventory_api.set_packing_check(pg_temp.pd('line'), false);
select t.eq(pg_temp.at('cabinet') || '/' || pg_temp.at('drawer') || '/' || pg_temp.at('deep') || '/' || pg_temp.at('box'), '3.000/4.000/3.000/0', 'unticking puts each one back where it was');

-- 10 in the cabinet, and the line wants 12
select inventory_api.save_packing_item(pg_temp.pd('line'), pg_temp.pd('list'), pg_temp.pd('part'), 12, pg_temp.pd('cabinet'), pg_temp.pd('box'), null);
select t.eq(t.err(format('select inventory_api.set_packing_check(%s, true)', pg_temp.pd('line'))), '22023', 'still warns when there is not enough in all of it');
select inventory_api.set_packing_check(pg_temp.pd('line'), true, true);
select t.eq(pg_temp.at('box'), 10::numeric, 'and takes all there is');
-- one is lent from the box, and the rest is unticked
select inventory_api.lend_line(pg_temp.pd('line'), 1, '254', null);
select inventory_api.set_packing_check(pg_temp.pd('line'), false);
select t.eq(pg_temp.at('box'), 0::numeric, 'the box is empty after a loan too');
select t.eq(pg_temp.at('cabinet') + pg_temp.at('drawer') + pg_temp.at('deep'), 9::numeric, 'nothing lost, nothing invented');
reset role;
