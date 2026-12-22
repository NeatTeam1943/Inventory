-- Issue 31: return only some of the units; the rest stay out, with their return date.
set role authenticated;
select t.login(t.id('mentor'));
select inventory_api.save_location(null, 'PR-H', 'בית להחזרה חלקית', null, 'storage', null, null, true, null);
select inventory_api.save_location(null, 'PR-R', 'רובוט להחזרה חלקית', null, 'temporary', null, null, true, null);
select inventory_api.save_item(null, 'גלגל להחזרה', null, (select id from inventory_api.item_types order by sort limit 1), null, null, null, null, null, null, '{}', true);
select inventory_api.set_item_home((select id from inventory_api.items where name = 'גלגל להחזרה'), (select id from inventory_api.locations where code = 'PR-H'), null, null, null);
select inventory_api.add_stock((select id from inventory_api.items where name = 'גלגל להחזרה'), (select id from inventory_api.locations where code = 'PR-H'), 8);

select t.login(t.id('member'));
select inventory_api.move_stock((select id from inventory_api.stock where item_name = 'גלגל להחזרה'), 8, (select id from inventory_api.locations where code = 'PR-R'), null, current_date + 5, 'רובוט');
select inventory_api.move_stock((select id from inventory_api.stock where item_name = 'גלגל להחזרה'), 3, (select id from inventory_api.locations where code = 'PR-H'));
select t.eq((select quantity from inventory_api.stock where item_name = 'גלגל להחזרה' and location_code = 'PR-H'), 3.000, '3 of 8 are home');
select t.eq((select is_away from inventory_api.stock where item_name = 'גלגל להחזרה' and location_code = 'PR-H'), false, 'returned units are not away');
select t.eq((select quantity from inventory_api.stock where item_name = 'גלגל להחזרה' and location_code = 'PR-R'), 5.000, '5 stay out');
select t.eq((select expected_return_at from inventory_api.stock where item_name = 'גלגל להחזרה' and location_code = 'PR-R'), current_date + 5, 'the rest keep their return date');
select t.eq((select away_reason from inventory_api.stock where item_name = 'גלגל להחזרה' and location_code = 'PR-R'), 'רובוט', 'the rest keep their reason');
select t.eq((select string_agg(action, ',' order by id) from inventory_api.movements where item_name = 'גלגל להחזרה'), 'add,move,return', 'logged as a return');
reset role;
