-- Loans split a checklist line; borrowed things are listed but never enter the stock.
set role authenticated;
select t.login(t.id('mentor'));
create or replace function pg_temp.loc(p text) returns bigint language sql as $$ select id from inventory_api.location_list where name = p $$;
create or replace function pg_temp.itm(p text) returns bigint language sql as $$ select id from inventory_api.items where name = p $$;
create or replace function pg_temp.at(p_loc text) returns numeric language sql as
$$ select coalesce(sum(quantity), 0) from inventory_api.stock where item_name = 'מנוע ה' and location_name = p_loc $$;
create or replace function pg_temp.lst() returns bigint language sql as $$ select id from inventory_api.packing_lists where name = 'תחרות ה' $$;
create or replace function pg_temp.line(p_box text) returns bigint language sql as
$$ select id from inventory_api.packing_items where list_id = pg_temp.lst() and container_name = p_box $$;
create or replace function pg_temp.loan(p_to text) returns bigint language sql as
$$ select max(id) from inventory_api.loans where list_id = pg_temp.lst() and borrower = p_to $$;
select inventory_api.save_location(null, '', 'ארון ה', null, 'storage', null, null, true, null);
select inventory_api.save_item(null, 'מנוע ה', null, (select id from inventory_api.item_types where name = 'חלק מתכלה'), null, null, null, null, null, null, '{}', true);
select inventory_api.set_item_home(pg_temp.itm('מנוע ה'), pg_temp.loc('ארון ה'), null, null, null);
select inventory_api.add_stock(pg_temp.itm('מנוע ה'), pg_temp.loc('ארון ה'), 10);
select inventory_api.save_packing_list(null, 'תחרות ה', null, null, false);
select inventory_api.add_packing_container(pg_temp.lst(), null, null, 'טוט ה1');
select inventory_api.add_packing_container(pg_temp.lst(), null, null, 'טוט ה2');
select inventory_api.save_packing_item(null, pg_temp.lst(), pg_temp.itm('מנוע ה'), 4, pg_temp.loc('ארון ה'), pg_temp.loc('טוט ה1'), null);
select inventory_api.save_packing_item(null, pg_temp.lst(), pg_temp.itm('מנוע ה'), 2, pg_temp.loc('ארון ה'), pg_temp.loc('טוט ה2'), null);
select inventory_api.set_packing_check(pg_temp.line('טוט ה1'), true);
select inventory_api.set_packing_check(pg_temp.line('טוט ה2'), true);
select inventory_api.set_container_check(pg_temp.lst(), pg_temp.loc(n), true) from (values ('טוט ה1'), ('טוט ה2')) v(n);
select inventory_api.set_packing_status(pg_temp.lst(), 'packed_out');

-- at the competition, with the list locked
select inventory_api.lend_line(pg_temp.line('טוט ה2'), 2, '5951', null);
select t.eq(pg_temp.at('טוט ה2'), 0.000, 'lent from its own box, not from the other one');
select t.eq(pg_temp.at('טוט ה1'), 4.000, 'the other box is untouched');
select inventory_api.lend(pg_temp.lst(), pg_temp.itm('מנוע ה'), 1, '1690', null);
select t.eq((select packing_item_id from inventory_api.loans where id = pg_temp.loan('1690')), pg_temp.line('טוט ה1'), 'the general button finds the line with units left');
select t.eq((select lent from inventory_api.packing_items where id = pg_temp.line('טוט ה1')), 1.000, 'the line knows how many are lent');
select t.eq(t.err(format('select inventory_api.lend_line(%s, 4, ''1'', null)', pg_temp.line('טוט ה1'))), '22023', 'cannot lend more than is left in the line');
select t.login(t.id('member'));
select t.eq(t.err(format('select inventory_api.lend_line(%s, 1, ''1'', null)', pg_temp.line('טוט ה1'))), '42501', 'lending needs the packing permission');
select t.login(t.id('mentor'));

-- the way home: box 2 is lent out completely
select inventory_api.set_packing_status(pg_temp.lst(), 'packing_home');
select t.eq((select checked_count from inventory_api.packing_lists where id = pg_temp.lst())::int, 1, 'a fully lent line counts as done');
select inventory_api.set_container_check(pg_temp.lst(), pg_temp.loc('טוט ה2'), true);
select t.eq(t.err(format('select inventory_api.set_container_check(%s, %s, true)', pg_temp.lst(), pg_temp.loc('טוט ה1'))), '23514', 'a partly lent line still needs its tick');
select inventory_api.return_loan(pg_temp.loan('5951'));
select t.eq(pg_temp.at('טוט ה2'), 2.000, 'returned to its box');
select inventory_api.set_packing_check(id, true) from inventory_api.packing_items where list_id = pg_temp.lst();
select inventory_api.set_container_check(pg_temp.lst(), pg_temp.loc('טוט ה1'), true);
select inventory_api.set_packing_status(pg_temp.lst(), 'packed_home');
select inventory_api.set_packing_status(pg_temp.lst(), 'unpacking');
select t.eq(t.err(format('select inventory_api.lend_line(%s, 1, ''1'', null)', pg_temp.line('טוט ה1'))), '22023', 'no lending from a list that is being unpacked');
select inventory_api.set_packing_check(pg_temp.line('טוט ה1'), true);
select inventory_api.return_loan(pg_temp.loan('1690'));
select t.eq(pg_temp.at('ארון ה'), 8.000, 'its line is unpacked already: the loan goes home');

-- before leaving: lent from a ticked and from an unticked line
select inventory_api.save_packing_list(null, 'תחרות ה־ב', null, null, false);
create or replace function pg_temp.lst() returns bigint language sql as $$ select id from inventory_api.packing_lists where name = 'תחרות ה־ב' $$;
select inventory_api.add_packing_container(pg_temp.lst(), null, null, 'טוט ה3');
select inventory_api.save_packing_item(null, pg_temp.lst(), pg_temp.itm('מנוע ה'), 4, pg_temp.loc('ארון ה'), pg_temp.loc('טוט ה3'), null);
select inventory_api.lend_line(pg_temp.line('טוט ה3'), 1, '2230', null);
select inventory_api.set_packing_check(pg_temp.line('טוט ה3'), true);
select t.eq(pg_temp.at('טוט ה3'), 3.000, 'packing takes only what is not lent');
select inventory_api.return_loan(pg_temp.loan('2230'));
select t.eq(pg_temp.at('טוט ה3'), 4.000, 'returned to the packed line: the box is complete');

-- borrowed from another team
select inventory_api.borrow(pg_temp.lst(), ' מנוע ה ', 2, '3339', null);
select inventory_api.borrow(pg_temp.lst(), 'מטען מוזר', 1, 'קבוצה 254', 'כחול');
select t.eq((select item_id from inventory_api.borrowed where lender = '3339'), pg_temp.itm('מנוע ה'), 'a known part is recognised by name');
select t.eq((select item_id from inventory_api.borrowed where lender = 'קבוצה 254'), null, 'anything else is fine too');
select t.eq((select total from inventory_api.item_summary where name = 'מנוע ה'), 10.000, 'borrowed units are not our stock');
select t.eq(t.err(format('select inventory_api.borrow(%s, ''x'', 1, '' '', null)', pg_temp.lst())), '22023', 'from whom is required');
select inventory_api.set_packing_check(pg_temp.line('טוט ה3'), false);
select t.eq(t.err(format('select inventory_api.delete_packing_list(%s)', pg_temp.lst())), '23503', 'a list with something to give back stays');
select t.login(t.id('member'));
select t.eq(t.err(format('select inventory_api.borrow(%s, ''x'', 1, ''1'', null)', pg_temp.lst())), '42501', 'borrowing needs the packing permission');
select inventory_api.return_borrowed(id) from inventory_api.borrowed where list_id = pg_temp.lst();
select t.eq((select count(*) from inventory_api.borrowed where returned_at is null)::int, 0, 'a member can mark it as given back');
select t.login(t.id('mentor'));
select t.eq(t.err(format('select inventory_api.delete_packing_list(%s)', pg_temp.lst())), '', 'and then the list can go');
reset role;
