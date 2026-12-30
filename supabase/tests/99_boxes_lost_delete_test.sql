-- Boxes that are taken off or stay home, lost parts, deleting a list (issues 123-126).
set role authenticated;
select t.login(t.id('mentor'));
create or replace function pg_temp.loc(p text) returns bigint language sql as $$ select id from inventory_api.location_list where name = p $$;
create or replace function pg_temp.itm(p text) returns bigint language sql as $$ select id from inventory_api.items where name = p $$;
create or replace function pg_temp.at(p_item text, p_loc text) returns numeric language sql as
$$ select coalesce(sum(quantity), 0) from inventory_api.stock where item_name = p_item and location_name = p_loc $$;
create or replace function pg_temp.lst(p text default 'תחרות ז') returns bigint language sql as $$ select id from inventory_api.packing_lists where name = p $$;
create or replace function pg_temp.line(p text) returns bigint language sql as
$$ select id from inventory_api.packing_items where list_id = pg_temp.lst() and item_name = p $$;
create or replace function pg_temp.stayed(p text) returns boolean language sql as
$$ select stayed from inventory_api.packing_containers where list_id = pg_temp.lst() and name = p $$;
create or replace function pg_temp.lost(p text) returns numeric language sql as $$ select lost from inventory_api.packing_items where id = pg_temp.line(p) $$;
create or replace function pg_temp.loss() returns bigint language sql as $$ select max(id) from inventory_api.losses where found_at is null $$;
select inventory_api.save_location(null, '', 'ארון ז', null, 'storage', null, null, true, null);
select inventory_api.save_item(null, n, null, (select id from inventory_api.item_types where name = 'חלק מתכלה'), null, null, null, null, null, null, '{}', true)
from unnest(array['ז אחד', 'ז שניים', 'ז חופשי']) n;
select inventory_api.set_item_home(pg_temp.itm(n), pg_temp.loc('ארון ז'), null, null, null) from unnest(array['ז אחד', 'ז שניים', 'ז חופשי']) n;
select inventory_api.add_stock(pg_temp.itm(n), pg_temp.loc('ארון ז'), 5) from unnest(array['ז אחד', 'ז שניים', 'ז חופשי']) n;
select inventory_api.save_packing_list(null, 'תחרות ז', null, null, false);
select inventory_api.add_packing_container(pg_temp.lst(), null, null, n) from unnest(array['טוט ז1', 'טוט ז2', 'טוט ז3']) n;
select inventory_api.save_packing_item(null, pg_temp.lst(), pg_temp.itm('ז אחד'), 3, pg_temp.loc('ארון ז'), pg_temp.loc('טוט ז1'), null);
select inventory_api.save_packing_item(null, pg_temp.lst(), pg_temp.itm('ז שניים'), 2, pg_temp.loc('ארון ז'), pg_temp.loc('טוט ז3'), '4');
select inventory_api.save_packing_item(null, pg_temp.lst(), pg_temp.itm('ז חופשי'), 1, null, null, null);

-- a box off the list, with something packed in it
select inventory_api.set_packing_check(pg_temp.line('ז שניים'), true);
select t.eq(pg_temp.at('ז שניים', 'טוט ז3'), 2.000, 'packed in the box');
select t.login(t.id('member'));
select t.eq(t.err(format('select inventory_api.remove_packing_container(%s, %s)', pg_temp.lst(), pg_temp.loc('טוט ז3'))), '42501', 'a member cannot take a box off');
select t.login(t.id('mentor'));
select inventory_api.remove_packing_container(pg_temp.lst(), pg_temp.loc('טוט ז3'));
select t.eq(pg_temp.at('ז שניים', 'ארון ז'), 5.000, 'what was packed in it went back');
select t.eq((select checked or container_location_id is not null from inventory_api.packing_items where id = pg_temp.line('ז שניים')), false, 'its line stays, in no box');
select t.eq((select active from inventory_api.location_list where name = 'טוט ז3'), false, 'an empty box no list uses is switched off');

-- leaving with one box out of two
select inventory_api.set_packing_check(pg_temp.line(n), true) from unnest(array['ז אחד', 'ז חופשי']) n;
select t.eq(pg_temp.at('ז חופשי', 'ארון ז'), 4.000, 'packed in no box: it still leaves the cabinet');
select t.eq(pg_temp.at('ז חופשי', 'תחרות ז (בלי ארגז)'), 1.000, 'and is with the list');
select t.eq((select count(*)::int from inventory_api.packing_containers where list_id = pg_temp.lst()), 2, 'that place is not shown as a box');
select inventory_api.set_packing_check(pg_temp.line('ז חופשי'), false);
select t.eq(pg_temp.at('ז חופשי', 'ארון ז'), 5.000, 'unticking puts it back');
select t.eq((select active from inventory_api.location_list where name = 'תחרות ז (בלי ארגז)'), false, 'and the empty place is switched off');
select inventory_api.set_packing_check(pg_temp.line('ז חופשי'), true);
select inventory_api.lend_line(pg_temp.line('ז חופשי'), 1, '1690', null);
select inventory_api.return_loan((select id from inventory_api.loans where list_id = pg_temp.lst() and returned_at is null));
select t.eq(pg_temp.at('ז חופשי', 'תחרות ז (בלי ארגז)'), 1.000, 'back from a loan: with the list again');
select t.eq(t.err(format('select inventory_api.mark_lost(%s, 1)', pg_temp.line('ז אחד'))), '22023', 'nothing is lost before leaving');
select inventory_api.set_packing_status(pg_temp.lst(), 'packed_out', true);
select t.eq(pg_temp.stayed('טוט ז2'), true, 'the empty box stayed');
select t.eq(pg_temp.stayed('טוט ז1'), false, 'a box with parts went, also when it was not ticked');
select inventory_api.set_packing_status(pg_temp.lst(), 'packing_out');
select t.eq(pg_temp.stayed('טוט ז2'), false, 'reopened: it is wanted again');
select inventory_api.set_packing_status(pg_temp.lst(), 'packed_out', true);
select inventory_api.set_packing_status(pg_temp.lst(), 'packing_home');
select t.eq(t.err(format('select inventory_api.remove_packing_container(%s, %s)', pg_temp.lst(), pg_temp.loc('טוט ז1'))), '55000', 'no taking off a box on the way');

-- lost
select t.eq(t.err(format('select inventory_api.mark_lost(%s, 4)', pg_temp.line('ז אחד'))), '22023', 'cannot lose more than went out');
select inventory_api.mark_lost(pg_temp.line('ז אחד'), 1, 'נפל');
select t.eq(pg_temp.at('ז אחד', 'טוט ז1'), 2.000, 'a lost part leaves the box');
select t.eq(pg_temp.at('ז אחד', 'ארון ז'), 2.000, 'and not the cabinet');
select t.eq(pg_temp.lost('ז אחד'), 1.000, 'the line knows');
select inventory_api.mark_found(pg_temp.loss());
select t.eq(pg_temp.at('ז אחד', 'טוט ז1'), 3.000, 'found: back in the box');
select t.eq(pg_temp.lost('ז אחד'), 0.000, 'and expected again');
select inventory_api.mark_lost(pg_temp.line('ז אחד'), 3);
select inventory_api.mark_lost(pg_temp.line('ז חופשי'), 1);
select t.eq(pg_temp.at('ז חופשי', 'ארון ז'), 4.000, 'a lost part that was in no box');
select inventory_api.mark_found(pg_temp.loss());
select t.eq(pg_temp.at('ז חופשי', 'תחרות ז (בלי ארגז)'), 1.000, 'found: back with the list');
select inventory_api.set_packing_check(pg_temp.line('ז חופשי'), true);
select inventory_api.set_container_check(pg_temp.lst(), pg_temp.loc('טוט ז1'), true);
select inventory_api.set_packing_status(pg_temp.lst(), 'packed_home');
select t.eq((select status from inventory_api.packing_lists where id = pg_temp.lst()), 'packed_home', 'nobody waits for what is lost or stayed');
select t.eq(pg_temp.stayed('טוט ז1'), false, 'a box whose parts were all lost still has to come home');
select inventory_api.set_packing_status(pg_temp.lst(), 'unpacking');
select inventory_api.set_packing_check(pg_temp.line('ז חופשי'), true);
select t.eq(pg_temp.at('ז חופשי', 'ארון ז'), 5.000, 'unpacked: home again');
select inventory_api.set_packing_check(pg_temp.line('ז חופשי'), false);
select t.eq(pg_temp.at('ז חופשי', 'תחרות ז (בלי ארגז)'), 1.000, 'unticking undoes it');
select inventory_api.copy_packing_list(pg_temp.lst(), 'תחרות ז-ג', null, null);
select inventory_api.set_packing_status(pg_temp.lst(), 'unpacked', true);
select t.eq(pg_temp.at('ז חופשי', 'ארון ז'), 5.000, 'finishing sends it home');
select inventory_api.set_packing_check((select id from inventory_api.packing_items where list_id = pg_temp.lst('תחרות ז-ג') and item_name = 'ז חופשי'), true);
select t.eq(pg_temp.at('ז חופשי', 'תחרות ז-ג (בלי ארגז)'), 1.000, 'a copied list has a place of its own');
select inventory_api.delete_packing_list(pg_temp.lst('תחרות ז-ג'));
select t.eq(pg_temp.at('ז חופשי', 'ארון ז'), 5.000, 'deleting it puts the part back');
select inventory_api.mark_found((select id from inventory_api.losses where item_name = 'ז אחד' and found_at is null));
select t.eq(pg_temp.at('ז אחד', 'ארון ז'), 5.000, 'found after unpacking: straight home');
select t.eq(t.err('select inventory_api.mark_found(-1)'), 'P0002', 'only once');

-- fewer in the box than the list thinks: warns, then goes on
select inventory_api.save_packing_list(null, 'תחרות ז-ב', null, null, false);
select inventory_api.add_packing_container(pg_temp.lst('תחרות ז-ב'), pg_temp.loc('טוט ז1'));
select inventory_api.save_packing_item(null, pg_temp.lst('תחרות ז-ב'), pg_temp.itm('ז אחד'), 3, pg_temp.loc('ארון ז'), pg_temp.loc('טוט ז1'), null);
create or replace function pg_temp.line2() returns bigint language sql as $$ select id from inventory_api.packing_items where list_id = pg_temp.lst('תחרות ז-ב') $$;
select inventory_api.set_packing_check(pg_temp.line2(), true);
select t.eq(t.err(format('select inventory_api.delete_packing_list(%s)', pg_temp.lst('תחרות ז-ב'))), '', 'a list with packed parts can be deleted');
select t.eq(pg_temp.at('ז אחד', 'ארון ז'), 5.000, 'and they are back in the cabinet');

select inventory_api.save_packing_list(null, 'תחרות ז-ב', null, null, false);
select inventory_api.add_packing_container(pg_temp.lst('תחרות ז-ב'), pg_temp.loc('טוט ז1'));
select inventory_api.save_packing_item(null, pg_temp.lst('תחרות ז-ב'), pg_temp.itm('ז אחד'), 3, pg_temp.loc('ארון ז'), pg_temp.loc('טוט ז1'), null);
select inventory_api.set_packing_check(pg_temp.line2(), true);
select inventory_api.set_packing_status(pg_temp.lst('תחרות ז-ב'), 'packed_out', true);
select inventory_api.move_stock((select id from inventory_api.stock where item_name = 'ז אחד' and location_name = 'טוט ז1'), 2, pg_temp.loc('ארון ז'));
select t.eq(t.err(format('select inventory_api.mark_lost(%s, 2)', pg_temp.line2())), '22023', 'fewer there: warns first');
select inventory_api.mark_lost(pg_temp.line2(), 2, null, true);
select t.eq(pg_temp.at('ז אחד', 'טוט ז1') + pg_temp.at('ז אחד', 'ארון ז'), 4.000, 'only what was there left the stock');
select inventory_api.mark_found(pg_temp.loss());
select t.eq(pg_temp.at('ז אחד', 'טוט ז1'), 1.000, 'found: nothing is invented');
select inventory_api.delete_packing_list(pg_temp.lst('תחרות ז-ב'));
select t.eq(pg_temp.at('ז אחד', 'ארון ז'), 5.000, 'deleting on the way sends its parts home');
select t.login(t.id('member'));
select t.eq(t.err(format('select inventory_api.delete_packing_list(%s)', pg_temp.lst())), '42501', 'a member cannot delete a list');
reset role;
