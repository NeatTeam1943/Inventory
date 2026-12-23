-- Projects stay when empty; a whole place moves with its areas; loans move the units.
set role authenticated;
select t.login(t.id('mentor'));
create or replace function pg_temp.loc(p text) returns bigint language sql as $$ select id from inventory_api.location_list where name = p $$;
create or replace function pg_temp.itm(p text) returns bigint language sql as $$ select id from inventory_api.items where name = p $$;
create or replace function pg_temp.at(p_item text, p_loc text) returns numeric language sql as
$$ select coalesce(sum(quantity), 0) from inventory_api.stock where item_name = p_item and location_name = p_loc $$;
select inventory_api.save_location(null, '', 'ארון פ', null, 'storage', null, null, true, null);
select inventory_api.save_location(null, '', 'מדף פ', null, 'storage', pg_temp.loc('ארון פ'), null, true, null);
select inventory_api.save_location(null, '', 'פרויקט פ', null, 'temporary', null, null, true, null);
select inventory_api.save_location(null, '', 'זרוע פ', null, 'temporary', pg_temp.loc('פרויקט פ'), null, true, null);
select inventory_api.save_location(null, '', 'זמני פ', null, 'temporary', null, null, true, null);
select inventory_api.save_location(null, '', 'אזור זמני פ', null, 'temporary', pg_temp.loc('זמני פ'), null, true, null);
select inventory_api.save_item(null, 'חיישן פ', null, (select id from inventory_api.item_types order by sort limit 1), null, null, null, null, null, null, '{}', true);
select inventory_api.set_item_home(pg_temp.itm('חיישן פ'), pg_temp.loc('ארון פ'), null, null, null);
select inventory_api.add_stock(pg_temp.itm('חיישן פ'), pg_temp.loc('ארון פ'), 10);
select inventory_api.add_stock(pg_temp.itm('חיישן פ'), pg_temp.loc('מדף פ'), 5);

-- project flag
select t.eq((select is_project from inventory_api.location_list where name = 'פרויקט פ'), false, 'not a project by default');
select t.eq(t.err(format('select inventory_api.set_location_project(%s, true)', pg_temp.loc('ארון פ'))), '23514', 'a cabinet cannot be a project');
select inventory_api.set_location_project(pg_temp.loc('פרויקט פ'), true);
select t.login(t.id('member'));
select t.eq(t.err(format('select inventory_api.set_location_project(%s, false)', pg_temp.loc('פרויקט פ'))), '42501', 'member cannot change the project flag');

-- the whole cabinet, shelf included, into an area of the project
select t.eq(inventory_api.move_location(pg_temp.loc('ארון פ'), pg_temp.loc('זרוע פ')), 2, 'cabinet and shelf rows moved');
select t.eq(pg_temp.at('חיישן פ', 'זרוע פ'), 15.000, 'nothing left behind on the shelf');
select t.eq(inventory_api.return_location_home(pg_temp.loc('זרוע פ')), 2, 'both rows return');
select t.eq(pg_temp.at('חיישן פ', 'מדף פ'), 5.000, 'shelf units came back to the shelf');
select t.eq((select bool_and(active) from inventory_api.location_list where name in ('פרויקט פ', 'זרוע פ')), true, 'an empty project and its area stay');
-- cabinet into its own shelf: only what lies loose in the cabinet
select inventory_api.move_location(pg_temp.loc('ארון פ'), pg_temp.loc('מדף פ'));
select t.eq(pg_temp.at('חיישן פ', 'מדף פ'), 15.000, 'cabinet into its own shelf');
select inventory_api.return_location_home(pg_temp.loc('מדף פ'));
-- a plain temporary place with an area: both go once emptied
select inventory_api.move_location(pg_temp.loc('ארון פ'), pg_temp.loc('אזור זמני פ'));
select inventory_api.move_location(pg_temp.loc('זמני פ'), pg_temp.loc('ארון פ'));
select t.eq((select bool_or(active) from inventory_api.location_list where name in ('זמני פ', 'אזור זמני פ')), false, 'an empty plain temporary place and its area go');
select t.eq(pg_temp.at('חיישן פ', 'ארון פ'), 15.000, 'an outer place is emptied with its area');

-- loans
select t.login(t.id('mentor'));
select inventory_api.save_packing_list(null, 'תחרות פ', null, null, false);
create or replace function pg_temp.lst() returns bigint language sql as $$ select id from inventory_api.packing_lists where name = 'תחרות פ' $$;
select inventory_api.add_packing_container(pg_temp.lst(), null, null, 'טוט פ');
select t.eq(pg_temp.loc('טוט פ') is not null, true, 'a box needs only a name');
select inventory_api.save_packing_item(null, pg_temp.lst(), pg_temp.itm('חיישן פ'), 4, pg_temp.loc('ארון פ'), pg_temp.loc('טוט פ'), null);
select inventory_api.set_packing_check((select id from inventory_api.packing_items where list_id = pg_temp.lst()), true);
select inventory_api.lend(pg_temp.lst(), pg_temp.itm('חיישן פ'), 1, '5951', null);
select inventory_api.lend(pg_temp.lst(), pg_temp.itm('חיישן פ'), 2, '5951', null);
select t.eq(pg_temp.at('חיישן פ', 'טוט פ'), 1.000, 'lent units left the box');
select t.eq(pg_temp.at('חיישן פ', 'השאלה: 5951'), 3.000, 'and are listed under the borrower');
select t.eq((select total from inventory_api.item_summary where name = 'חיישן פ'), 15.000, 'the total does not change');
select t.eq(t.err(format('select inventory_api.lend(%s, %s, 100, ''1'', null)', pg_temp.lst(), pg_temp.itm('חיישן פ'))), '22023', 'cannot lend more than there is');
select t.eq(pg_temp.loc('השאלה: 1') is null, true, 'a refused loan leaves nothing behind');
select inventory_api.return_loan((select id from inventory_api.loans where list_id = pg_temp.lst() and quantity = 1));
select t.eq(pg_temp.at('חיישן פ', 'טוט פ'), 2.000, 'during the competition a loan returns to its box');
select t.eq(pg_temp.at('חיישן פ', 'השאלה: 5951'), 2.000, 'the other loan is still out');
do $$ declare l bigint := pg_temp.lst(); b bigint := pg_temp.loc('טוט פ'); i bigint := (select id from inventory_api.packing_items where list_id = l); begin
  perform inventory_api.set_container_check(l, b, true);
  perform inventory_api.set_packing_status(l, 'packed_out');
  perform inventory_api.set_packing_status(l, 'packing_home');
  perform inventory_api.set_packing_check(i, true);
  perform inventory_api.set_container_check(l, b, true);
  perform inventory_api.set_packing_status(l, 'packed_home');
  perform inventory_api.set_packing_status(l, 'unpacked');
end $$;
select t.eq((select available from inventory_api.item_summary where name = 'חיישן פ'), 13.000, 'lent units are not available after unpacking');
select inventory_api.return_loan((select id from inventory_api.loans where list_id = pg_temp.lst() and quantity = 2));
select t.eq((select available from inventory_api.item_summary where name = 'חיישן פ'), 15.000, 'returned later: back home');
select t.eq((select active from inventory_api.location_list where name = 'השאלה: 5951'), false, 'the borrower place goes when empty');
-- a loan recorded before 0013 only closes
reset role;
insert into inventory.loans (list_id, item_id, quantity, borrower) values (pg_temp.lst(), pg_temp.itm('חיישן פ'), 1, 'ישן');
set role authenticated;
select inventory_api.return_loan((select id from inventory_api.loans where borrower = 'ישן'));
select t.eq((select total from inventory_api.item_summary where name = 'חיישן פ'), 15.000, 'an old loan changes no stock');
reset role;
