-- The unpacking round of a competition list, and return checklists of temporary places.
set role authenticated;
select t.login(t.id('mentor'));
create or replace function pg_temp.loc(p text) returns bigint language sql as $$ select id from inventory_api.location_list where name = p $$;
create or replace function pg_temp.itm(p text) returns bigint language sql as $$ select id from inventory_api.items where name = p $$;
create or replace function pg_temp.at(p_item text, p_loc text) returns numeric language sql as
$$ select coalesce(sum(quantity), 0) from inventory_api.stock where item_name = p_item and location_name = p_loc $$;
create or replace function pg_temp.lst(p text) returns bigint language sql as $$ select max(id) from inventory_api.packing_lists where name = p $$;
create or replace function pg_temp.line(p_list text, p_item text, p_from text default null) returns bigint language sql as
$$ select id from inventory_api.packing_items where list_id = pg_temp.lst(p_list) and item_name = p_item
     and (p_from is null or source_location_id = pg_temp.loc(p_from)) $$;
select inventory_api.save_location(null, '', n, null, k, null, null, true, null)
from (values ('ארון ק1', 'storage'), ('ארון ק2', 'storage'), ('רובוט ק', 'temporary')) v(n, k);
select inventory_api.save_location(null, '', 'זרוע ק', null, 'temporary', pg_temp.loc('רובוט ק'), null, true, null);
select inventory_api.save_item(null, n, null, (select id from inventory_api.item_types where name = 'חלק מתכלה'), null, null, null, null, null, null, '{}', true)
from (values ('מנוע ק'), ('בורג ק')) v(n);
select inventory_api.set_item_home(pg_temp.itm('מנוע ק'), pg_temp.loc('ארון ק1'), null, null, null);
select inventory_api.set_item_home(pg_temp.itm('מנוע ק'), pg_temp.loc('ארון ק2'), null, null, null);
select inventory_api.set_item_home(pg_temp.itm('בורג ק'), pg_temp.loc('ארון ק2'), null, null, null);
select inventory_api.add_stock(pg_temp.itm('מנוע ק'), pg_temp.loc('ארון ק1'), 6);
select inventory_api.add_stock(pg_temp.itm('מנוע ק'), pg_temp.loc('ארון ק2'), 2);
select inventory_api.add_stock(pg_temp.itm('בורג ק'), pg_temp.loc('ארון ק2'), 50);

-- competition: out, home, then the third round
select inventory_api.save_packing_list(null, 'תחרות ק', null, null, false);
select inventory_api.add_packing_container(pg_temp.lst('תחרות ק'), null, null, 'טוט ק');
select inventory_api.save_packing_item(null, pg_temp.lst('תחרות ק'), pg_temp.itm('מנוע ק'), 4, pg_temp.loc('ארון ק1'), pg_temp.loc('טוט ק'), null);
select inventory_api.save_packing_item(null, pg_temp.lst('תחרות ק'), pg_temp.itm('בורג ק'), 20, null, pg_temp.loc('טוט ק'), null);
select inventory_api.set_packing_check(pg_temp.line('תחרות ק', 'מנוע ק'), true);
select inventory_api.set_packing_check(pg_temp.line('תחרות ק', 'בורג ק'), true);
select inventory_api.set_container_check(pg_temp.lst('תחרות ק'), pg_temp.loc('טוט ק'), true);
select inventory_api.set_packing_status(pg_temp.lst('תחרות ק'), 'packed_out');
select t.eq(t.err(format('select inventory_api.set_packing_status(%s, ''unpacking'')', pg_temp.lst('תחרות ק'))), '22023', 'no unpacking before the way home');
select inventory_api.set_packing_status(pg_temp.lst('תחרות ק'), 'packing_home');
select inventory_api.set_packing_check(id, true) from inventory_api.packing_items where list_id = pg_temp.lst('תחרות ק');
select inventory_api.set_container_check(pg_temp.lst('תחרות ק'), pg_temp.loc('טוט ק'), true);
select inventory_api.set_packing_status(pg_temp.lst('תחרות ק'), 'packed_home');
select inventory_api.set_packing_status(pg_temp.lst('תחרות ק'), 'unpacking');
select t.eq((select checked_count from inventory_api.packing_lists where name = 'תחרות ק')::int, 0, 'checklist reset for unpacking');
select t.eq(pg_temp.at('מנוע ק', 'טוט ק'), 4.000, 'starting to unpack moves nothing');
select t.login(t.id('member'));
select inventory_api.set_packing_check(pg_temp.line('תחרות ק', 'מנוע ק'), true);
select t.eq(pg_temp.at('מנוע ק', 'ארון ק1'), 6.000, 'a tick sends the part home');
select t.eq(pg_temp.at('בורג ק', 'טוט ק'), 20.000, 'and only that part');
select inventory_api.set_packing_check(pg_temp.line('תחרות ק', 'מנוע ק'), false);
select t.eq(pg_temp.at('מנוע ק', 'טוט ק'), 4.000, 'untick puts the same units back in the box');
select t.eq(pg_temp.at('מנוע ק', 'ארון ק1'), 2.000, 'and takes only them from the cabinet');
select inventory_api.set_packing_check(pg_temp.line('תחרות ק', 'מנוע ק'), true);
select t.login(t.id('mentor'));
select t.eq(t.err(format('select inventory_api.set_packing_status(%s, ''unpacked'')', pg_temp.lst('תחרות ק'))), '23514', 'not done while something is unticked');
select inventory_api.set_packing_check(pg_temp.line('תחרות ק', 'בורג ק'), true);
select inventory_api.set_container_check(pg_temp.lst('תחרות ק'), pg_temp.loc('טוט ק'), true);
select inventory_api.set_packing_status(pg_temp.lst('תחרות ק'), 'unpacked');
select t.eq(pg_temp.at('בורג ק', 'ארון ק2'), 50.000, 'everything is home');
select t.eq((select active from inventory_api.location_list where name = 'טוט ק'), false, 'the empty box goes');

-- return checklist of a robot, with an area and two homes of the same part
select t.login(t.id('member'));
select t.eq(t.err(format('select inventory_api.create_return_list(%s)', pg_temp.loc('רובוט ק'))), '22023', 'nothing to return yet');
select t.eq(t.err(format('select inventory_api.create_return_list(%s)', pg_temp.loc('ארון ק1'))), '22023', 'not for a cabinet');
select inventory_api.move_stock((select id from inventory_api.stock where item_name = 'מנוע ק' and location_name = 'ארון ק1'), 3, pg_temp.loc('רובוט ק'));
select inventory_api.move_stock((select id from inventory_api.stock where item_name = 'מנוע ק' and location_name = 'ארון ק2'), 1, pg_temp.loc('רובוט ק'));
select inventory_api.move_stock((select id from inventory_api.stock where item_name = 'בורג ק' and location_name = 'ארון ק2'), 10, pg_temp.loc('זרוע ק'));
select inventory_api.create_return_list(pg_temp.loc('רובוט ק'));
select t.eq((select item_count::int || '/' || kind || '/' || status from inventory_api.packing_lists where name = 'החזרה: רובוט ק'), '3/return/unpacking', 'a line per part and home, areas included');
select t.eq(inventory_api.create_return_list(pg_temp.loc('רובוט ק')), pg_temp.lst('החזרה: רובוט ק'), 'asking again opens the same checklist');
select inventory_api.set_packing_check(pg_temp.line('החזרה: רובוט ק', 'מנוע ק', 'ארון ק2'), true);
select t.eq(pg_temp.at('מנוע ק', 'ארון ק2'), 2.000, 'a line returns to its own home');
select t.eq(pg_temp.at('מנוע ק', 'רובוט ק'), 3.000, 'units of the other home stay');
select inventory_api.set_packing_check(pg_temp.line('החזרה: רובוט ק', 'מנוע ק', 'ארון ק1'), true);
select inventory_api.set_packing_check(pg_temp.line('החזרה: רובוט ק', 'בורג ק'), true);
select t.eq((select bool_and(active) from inventory_api.location_list where name in ('רובוט ק', 'זרוע ק')), true, 'the emptied robot stays while its checklist is open');
-- put on the robot after the checklist was made
select inventory_api.move_stock((select id from inventory_api.stock where item_name = 'בורג ק' and location_name = 'ארון ק2'), 5, pg_temp.loc('רובוט ק'));
select inventory_api.set_packing_status(pg_temp.lst('החזרה: רובוט ק'), 'unpacked');
select t.eq(pg_temp.at('בורג ק', 'רובוט ק'), 5.000, 'finishing leaves later parts on the robot');
select t.eq((select active from inventory_api.location_list where name = 'זרוע ק'), false, 'the empty area goes');
select t.eq((select sum(quantity) from inventory_api.stock where item_name in ('מנוע ק', 'בורג ק')), 58.000, 'no unit was made or lost');
-- a second one, dropped halfway by a member
select inventory_api.create_return_list(pg_temp.loc('רובוט ק'));
select inventory_api.set_packing_check(pg_temp.line('החזרה: רובוט ק', 'בורג ק'), true);
select t.eq(t.err(format('select inventory_api.delete_packing_list(%s)', pg_temp.lst('תחרות ק'))), '42501', 'member cannot delete a competition list');
select inventory_api.delete_packing_list(pg_temp.lst('החזרה: רובוט ק'));
select t.eq(pg_temp.at('בורג ק', 'ארון ק2'), 50.000, 'what was ticked stays home');
select t.eq((select active from inventory_api.location_list where name = 'רובוט ק'), false, 'and the empty robot goes');
reset role;
