-- 0024: a part's home moves to another place, with what is kept there (issue 152).
set role authenticated;
select t.login(t.id('mentor'));
create temp table mh (name text, id bigint);
insert into mh select 'wall', inventory_api.save_location(null, 'MH-W', 'קיר כלים', null, 'storage', null, 'build', true, null);
insert into mh select 'area', inventory_api.save_location(null, 'MH-A', 'ג׳בקות', null, 'storage', (select id from mh where name = 'wall'), 'build', true, null);
insert into mh select 'robot', inventory_api.save_location(null, 'MH-R', 'רובוט בדיקה', null, 'temporary', null, 'build', true, null);
insert into mh select 'part', inventory_api.save_item(null, 'ג׳בקה', null, (select id from inventory_api.item_types order by sort limit 1), null, null, null, null, null, null, array['build'], true);
create function pg_temp.mh(p text) returns bigint language sql as $$ select id from mh where name = p $$;
select inventory_api.add_stock(pg_temp.mh('part'), pg_temp.mh('wall'), 1, null, null, null);   -- before it had a home
select inventory_api.set_item_home(pg_temp.mh('part'), pg_temp.mh('wall'), '{"x":0.1,"y":0.1,"w":0.2,"h":0.2}', 'A1', 'הערה');
select inventory_api.add_stock(pg_temp.mh('part'), pg_temp.mh('wall'), 5, null, null, null);
select inventory_api.move_stock((select id from inventory_api.stock where item_id = pg_temp.mh('part') and home_location_id = pg_temp.mh('wall')), 2, pg_temp.mh('robot'), null, current_date + 3, 'בדיקה');
select inventory_api.set_stock_notes((select id from inventory_api.stock where item_id = pg_temp.mh('part') and location_id = pg_temp.mh('robot')), 'על הזרוע');
insert into mh select 'list', inventory_api.save_packing_list(null, 'תבנית בית', null, null, true);
insert into mh select 'line', inventory_api.save_packing_item(null, pg_temp.mh('list'), pg_temp.mh('part'), 1, pg_temp.mh('wall'), null, null);

select t.login(t.id('member'));
select t.eq(t.err($$select inventory_api.move_item_home(pg_temp.mh('part'), pg_temp.mh('wall'), pg_temp.mh('area'), null)$$), '42501', 'a member cannot change a home');
select t.login(t.id('otherlead'));
select t.eq(t.err($$select inventory_api.move_item_home(pg_temp.mh('part'), pg_temp.mh('wall'), pg_temp.mh('area'), null)$$), '42501', 'nor can another team');
select t.login(t.id('lead'));
select t.eq(t.err($$select inventory_api.move_item_home(pg_temp.mh('part'), pg_temp.mh('wall'), pg_temp.mh('robot'), null)$$), '22023', 'a home is permanent storage');
select t.eq(t.err($$select inventory_api.move_item_home(pg_temp.mh('part'), pg_temp.mh('area'), pg_temp.mh('wall'), null)$$), '22023', 'only from a place that is its home');

select inventory_api.move_item_home(pg_temp.mh('part'), pg_temp.mh('wall'), pg_temp.mh('area'), 'B2');
select t.eq((select array_agg(location_id) from inventory_api.item_homes where item_id = pg_temp.mh('part')), array[pg_temp.mh('area')], 'the area is the only home');
select t.eq((select cell || '/' || notes || '/' || coalesce(image_rect::text, '-') from inventory_api.item_homes where item_id = pg_temp.mh('part')), 'B2/הערה/-', 'the note stays, the square of the old photo does not');
select t.eq((select quantity from inventory_api.stock where item_id = pg_temp.mh('part') and location_id = pg_temp.mh('area') and not is_away), 4::numeric, 'what was there moved, also what had no home');
select t.eq((select quantity || '/' || expected_return_at || '/' || notes from inventory_api.stock where item_id = pg_temp.mh('part') and location_id = pg_temp.mh('robot') and home_location_id = pg_temp.mh('area')),
  '2.000/' || (current_date + 3) || '/על הזרוע', 'what is out stays out and belongs to the area');
select t.eq((select count(*) from inventory_api.stock where item_id = pg_temp.mh('part') and pg_temp.mh('wall') in (location_id, home_location_id)), 0::bigint, 'nothing is left on the wall itself');
select t.eq((select source_location_id from inventory_api.packing_items where id = pg_temp.mh('line')), pg_temp.mh('area'), 'checklists look for it in the new home');

-- on to a place that is already a home: they become one
select inventory_api.set_item_home(pg_temp.mh('part'), pg_temp.mh('wall'), null, 'W', null);
select inventory_api.move_item_home(pg_temp.mh('part'), pg_temp.mh('area'), pg_temp.mh('wall'), null);
select t.eq((select string_agg(location_id || cell, ',') from inventory_api.item_homes where item_id = pg_temp.mh('part')), pg_temp.mh('wall') || 'W', 'two homes become one');
reset role;
