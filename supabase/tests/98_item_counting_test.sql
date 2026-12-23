-- Counting per part: its own interval, a mark until counted, no lock.
set role authenticated;
select t.login(t.id('mentor'));
create or replace function pg_temp.itm() returns bigint language sql as $$ select id from inventory_api.items where name = 'אום ס' $$;
create or replace function pg_temp.row_at(p text) returns bigint language sql as $$ select id from inventory_api.stock where item_name = 'אום ס' and location_name = p $$;
create or replace function pg_temp.due() returns boolean language sql as $$ select next_count_due < now() from inventory_api.item_summary where name = 'אום ס' $$;
select inventory_api.save_location(null, '', n, null, k, null, null, true, null) from (values ('ארון ס', 'storage'), ('רובוט ס', 'temporary')) v(n, k);
select inventory_api.save_item(null, 'אום ס', null, (select id from inventory_api.item_types where name = 'חלק מתכלה'), null, null, null, null, null, null, '{}', true);
select inventory_api.set_item_home(pg_temp.itm(), (select id from inventory_api.location_list where name = 'ארון ס'), null, null, null);
select inventory_api.add_stock(pg_temp.itm(), (select id from inventory_api.location_list where name = 'ארון ס'), 100);
select t.eq(pg_temp.due(), null, 'no interval: never due');
select t.eq(t.err(format('select inventory_api.set_item_count_interval(%s, 0)', pg_temp.itm())), '22023', 'interval must be positive');
select inventory_api.set_item_count_interval(pg_temp.itm(), 14);
select t.eq(pg_temp.due(), false, 'a new part is due only after the interval');
reset role;
update inventory.items set created_at = now() - interval '20 days' where name = 'אום ס';
set role authenticated;
select t.eq(pg_temp.due(), true, 'due 14 days after it was added');
select t.eq((select next_count_due < now() from inventory_api.items where name = 'אום ס'), true, 'the part page says the same');

select t.login(t.id('member'));
select t.eq(t.err(format('select inventory_api.set_item_count_interval(%s, 7)', pg_temp.itm())), '42501', 'member cannot change the interval');
select inventory_api.move_stock(pg_temp.row_at('ארון ס'), 30, (select id from inventory_api.location_list where name = 'רובוט ס'));
select t.eq(pg_temp.due(), true, 'a due part can still be moved, and stays marked');
select inventory_api.set_count(pg_temp.row_at('ארון ס'), 69);
select t.eq(pg_temp.due(), true, 'counting one of two rows is not counting the part');
select t.eq(t.err(format('select inventory_api.count_item(%s, %L)', pg_temp.itm(), jsonb_build_array(jsonb_build_object('stock', pg_temp.row_at('ארון ס'), 'was', 69, 'quantity', 60)))), '55000', 'every row must be counted');
select t.eq(t.err(format('select inventory_api.count_item(%s, %L)', pg_temp.itm(), jsonb_build_array(
  jsonb_build_object('stock', pg_temp.row_at('ארון ס'), 'was', 70, 'quantity', 60), jsonb_build_object('stock', pg_temp.row_at('רובוט ס'), 'was', 30, 'quantity', 30)))), '55000', 'stock changed meanwhile: refused');
select t.eq(t.err(format('select inventory_api.count_item(%s, %L)', pg_temp.itm(), jsonb_build_array(
  jsonb_build_object('stock', pg_temp.row_at('ארון ס'), 'was', 69, 'quantity', 60), jsonb_build_object('stock', pg_temp.row_at('רובוט ס'), 'was', 30)))), '22023', 'an empty count is refused');
select t.eq((select total from inventory_api.item_summary where name = 'אום ס'), 99.000, 'a refused count changes nothing');
select inventory_api.count_item(pg_temp.itm(), jsonb_build_array(
  jsonb_build_object('stock', pg_temp.row_at('ארון ס'), 'was', 69, 'quantity', 60), jsonb_build_object('stock', pg_temp.row_at('רובוט ס'), 'was', 30, 'quantity', 0)));
select t.eq(pg_temp.due(), false, 'counted: the mark goes');
select t.eq((select total from inventory_api.item_summary where name = 'אום ס'), 60.000, 'counted quantities are saved');
reset role;
update inventory.items set last_counted_at = now() - interval '15 days' where name = 'אום ס';
set role authenticated;
select t.eq(pg_temp.due(), true, 'due again 14 days after the last count');
select inventory_api.set_count(pg_temp.row_at('ארון ס'), 60);
select t.eq(pg_temp.due(), false, 'one row only: the row count is enough, also when nothing changed');
select inventory_api.remove_stock(pg_temp.row_at('ארון ס'), 60);
select t.eq(t.err(format('select inventory_api.count_item(%s, ''[]'')', pg_temp.itm())), '', 'a part with no stock can be confirmed as none');
reset role;
