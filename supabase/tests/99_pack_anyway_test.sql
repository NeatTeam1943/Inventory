-- Going on although something ran out or stays home (issue 110).
set role authenticated;
select t.login(t.id('mentor'));
create or replace function pg_temp.loc(p text) returns bigint language sql as $$ select id from inventory_api.location_list where name = p $$;
create or replace function pg_temp.itm(p text) returns bigint language sql as $$ select id from inventory_api.items where name = p $$;
create or replace function pg_temp.at(p_item text, p_loc text) returns numeric language sql as
$$ select coalesce(sum(quantity), 0) from inventory_api.stock where item_name = p_item and location_name = p_loc $$;
create or replace function pg_temp.lst() returns bigint language sql as $$ select id from inventory_api.packing_lists where name = 'תחרות ו' $$;
create or replace function pg_temp.line(p text) returns bigint language sql as
$$ select id from inventory_api.packing_items where list_id = pg_temp.lst() and item_name = p $$;
create or replace function pg_temp.missing(p text) returns numeric language sql as
$$ select missing from inventory_api.packing_items where id = pg_temp.line(p) $$;
create or replace function pg_temp.done() returns int language sql as
$$ select checked_count::int from inventory_api.packing_lists where id = pg_temp.lst() $$;
select inventory_api.save_location(null, '', 'ארון ו', null, 'storage', null, null, true, null);
select inventory_api.save_item(null, n, null, (select id from inventory_api.item_types where name = 'חלק מתכלה'), null, null, null, null, null, null, '{}', true)
from unnest(array['ו מלא', 'ו חלקי', 'ו נגמר', 'ו מיותר']) n;
select inventory_api.set_item_home(pg_temp.itm(n), pg_temp.loc('ארון ו'), null, null, null) from unnest(array['ו מלא', 'ו חלקי', 'ו נגמר', 'ו מיותר']) n;
select inventory_api.add_stock(pg_temp.itm('ו מלא'), pg_temp.loc('ארון ו'), 2);
select inventory_api.add_stock(pg_temp.itm('ו חלקי'), pg_temp.loc('ארון ו'), 1);
select inventory_api.add_stock(pg_temp.itm('ו מיותר'), pg_temp.loc('ארון ו'), 5);
select inventory_api.save_packing_list(null, 'תחרות ו', null, null, false);
select inventory_api.add_packing_container(pg_temp.lst(), null, null, 'טוט ו');
select inventory_api.save_packing_item(null, pg_temp.lst(), pg_temp.itm(n), 2, pg_temp.loc('ארון ו'), pg_temp.loc('טוט ו'), null)
from unnest(array['ו מלא', 'ו חלקי', 'ו נגמר', 'ו מיותר']) n;

-- one line
select inventory_api.set_packing_check(pg_temp.line('ו מלא'), true);
select t.eq(t.err(format('select inventory_api.set_packing_check(%s, true)', pg_temp.line('ו חלקי'))), '22023', 'not enough: warns first');
select inventory_api.set_packing_check(pg_temp.line('ו חלקי'), true, true);
select t.eq(pg_temp.at('ו חלקי', 'טוט ו'), 1.000, 'packs what there is');
select t.eq(pg_temp.missing('ו חלקי'), 1.000, 'and remembers what is missing');
select inventory_api.set_packing_check(pg_temp.line('ו חלקי'), false);
select t.eq(pg_temp.at('ו חלקי', 'ארון ו'), 1.000, 'unticking puts it back');
select t.eq(pg_temp.missing('ו חלקי'), 0.000, 'and forgets the shortage');
select inventory_api.set_packing_check(pg_temp.line('ו חלקי'), true, true);
select inventory_api.set_packing_check(pg_temp.line('ו נגמר'), true, true);
select t.eq((select checked from inventory_api.packing_items where id = pg_temp.line('ו נגמר')), false, 'nothing left: skipped, not packed');
select t.eq(pg_temp.done(), 3, 'a skipped line counts as done');
select t.eq(t.err(format('select inventory_api.lend_line(%s, 1, ''1'', null)', pg_temp.line('ו נגמר'))), '22023', 'cannot lend what was not taken');

-- the box, with a part we decided to leave
select t.eq(t.err(format('select inventory_api.set_container_check(%s, %s, true)', pg_temp.lst(), pg_temp.loc('טוט ו'))), '23514', 'the box warns');
select inventory_api.set_container_check(pg_temp.lst(), pg_temp.loc('טוט ו'), true, true);
select t.eq(pg_temp.at('ו מיותר', 'ארון ו'), 5.000, 'what we left never moved');
select t.eq(pg_temp.done(), 4, 'everything is accounted for');
select inventory_api.set_container_check(pg_temp.lst(), pg_temp.loc('טוט ו'), false);
select t.eq(pg_temp.done(), 2, 'opening the box asks for the skipped lines again');

-- the whole list at once
select t.eq(t.err(format('select inventory_api.set_packing_status(%s, ''packed_out'')', pg_temp.lst())), '23514', 'the list warns');
select t.login(t.id('member'));
select t.eq(t.err(format('select inventory_api.set_packing_status(%s, ''packed_out'', true)', pg_temp.lst())), '42501', 'going on anyway needs the same permission');
select t.login(t.id('mentor'));
select inventory_api.set_packing_status(pg_temp.lst(), 'packed_out', true);
select t.eq(pg_temp.done(), 4, 'left behind = done');
-- reopened: a left part can still be taken
select inventory_api.set_packing_status(pg_temp.lst(), 'packing_out');
select inventory_api.set_packing_check(pg_temp.line('ו מיותר'), true);
select t.eq(pg_temp.at('ו מיותר', 'טוט ו'), 2.000, 'taken after all');
select inventory_api.set_packing_check(pg_temp.line('ו מיותר'), false);
select inventory_api.set_packing_status(pg_temp.lst(), 'packed_out', true);

-- the way home asks only for what went out
select inventory_api.set_packing_status(pg_temp.lst(), 'packing_home');
select t.eq(pg_temp.done(), 2, 'the two that stayed home are not waited for');
select t.eq(t.err(format('select inventory_api.set_packing_check(%s, true)', pg_temp.line('ו מיותר'))), '22023', 'and cannot be packed home');
select inventory_api.save_packing_item(pg_temp.line('ו חלקי'), pg_temp.lst(), pg_temp.itm('ו חלקי'), 2, pg_temp.loc('ארון ו'), pg_temp.loc('טוט ו'), '3');
select inventory_api.set_packing_check(pg_temp.line('ו חלקי'), true);
select t.eq(pg_temp.missing('ו חלקי'), 1.000, 'the shortage is remembered on the way home');
select inventory_api.set_packing_status(pg_temp.lst(), 'packed_home', true);
select inventory_api.set_packing_status(pg_temp.lst(), 'unpacking');
select inventory_api.set_packing_check(pg_temp.line('ו חלקי'), true);
select t.eq(pg_temp.at('ו חלקי', 'ארון ו'), 1.000, 'home again, only what there was');
select inventory_api.set_packing_status(pg_temp.lst(), 'unpacked', true);
select t.eq(pg_temp.at('ו מלא', 'ארון ו'), 2.000, 'finishing anyway sends the rest of the box home');
select t.eq(pg_temp.at('ו מיותר', 'ארון ו'), 5.000, 'nothing was invented');
reset role;
