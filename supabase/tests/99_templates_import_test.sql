-- 0026 and 0027: templates for new parts (issue 141), and many parts from a file (issue 148).
set role authenticated;
select t.login(t.id('member'));
select t.eq((select count(*) from inventory_api.item_templates), 5::bigint, 'a first list of templates');
select t.eq(t.err($$select inventory_api.save_item_template(null, 'ציר', null, '', true, 9)$$), '42501', 'members do not edit templates');
select t.eq(t.err($$select inventory_api.import_items('[{"name": "x"}]')$$), '42501', 'members do not add parts');
select t.login(t.id('mentor'));
select inventory_api.save_item_template(null, ' ציר ', null, 'אורך # מ"מ', true, 9);
select inventory_api.save_item_template((select id from inventory_api.item_templates where name = 'ציר'), 'ציר', null, 'אורך # מ"מ', false, 9);
select t.eq((select fields || '/' || active from inventory_api.item_templates where name = 'ציר'), 'אורך # מ"מ/false', 'a mentor adds and changes');

select inventory_api.save_location(null, '', 'ארון ייבוא', null, 'storage', null, null, true, null);
create function pg_temp.row(p_name text, p_more jsonb default '{}') returns jsonb language sql as
$$ select jsonb_build_object('name', p_name, 'item_type_id', (select id from inventory_api.item_types order by sort limit 1), 'teams', '[]'::jsonb,
     'home', (select id from inventory_api.location_list where name = 'ארון ייבוא')) || p_more $$;
select t.eq(inventory_api.import_items(jsonb_build_array(
  pg_temp.row('ייבוא א', '{"quantity": 12, "teams": ["build"], "sku": "AB-1", "unit_price": 3.5, "count_interval_days": 30}'), pg_temp.row('ייבוא ב', '{"home": null}'))), 2, 'two parts at once');
select t.eq((select quantity || '/' || location_name || '/' || is_away from inventory_api.stock where item_name = 'ייבוא א'), '12.000/ארון ייבוא/false', 'the amount is in its home');
select t.eq((select sku || '/' || unit_price || '/' || count_interval_days || '/' || teams[1] from inventory_api.items where name = 'ייבוא א'), 'AB-1/3.50/30/build', 'with its details');
select t.eq(t.err(format('select inventory_api.import_items(%L)', jsonb_build_array(pg_temp.row('ייבוא ג'), pg_temp.row('  ייבוא   א ')))), '23505', 'a name that exists is refused');
select t.eq(t.err(format('select inventory_api.import_items(%L)', jsonb_build_array(pg_temp.row('ייבוא ג'), pg_temp.row('ייבוא ד', '{"home": null, "quantity": 2}')))), '22023', 'an amount needs a home');
select t.eq((select count(*) from inventory_api.items where name in ('ייבוא ג', 'ייבוא ד')), 0::bigint, 'one bad row, and nothing of the file is saved');
select t.login(t.id('lead'));
select t.eq(t.err(format('select inventory_api.import_items(%L)', jsonb_build_array(pg_temp.row('ייבוא ה')))), '42501', 'a team lead adds only for their team');
select t.eq(inventory_api.import_items(jsonb_build_array(pg_temp.row('ייבוא ה', '{"teams": ["build"]}'))), 1, 'and for their team they may');
reset role;
