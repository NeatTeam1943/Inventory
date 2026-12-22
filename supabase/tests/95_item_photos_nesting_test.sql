-- 0011: part photos, and what can be inside what.
set role authenticated;
select t.login(t.id('mentor'));
select inventory_api.save_item(null, 'חלק עם תמונה', null, (select min(id) from inventory_api.item_types), null, null, null, null, null, null, '{build}', true);
create temp table ph as select id from inventory_api.items where name = 'חלק עם תמונה';
select t.login(t.id('lead'));
select inventory_api.set_item_photo((select id from ph), 'data:image/jpeg;base64,AAAA');
select t.login(t.id('member'));
select t.eq((select image from inventory_api.item_photos where item_id = (select id from ph)), 'data:image/jpeg;base64,AAAA', 'members see the photo');
select t.eq(t.err($$select inventory_api.set_item_photo((select id from ph), null)$$), '42501', 'members cannot change it');
select t.login(t.id('otherlead'));
select t.eq(t.err($$select inventory_api.set_item_photo((select id from ph), null)$$), '42501', 'a lead of another team cannot change it');
select t.login(t.id('stranger'));
select t.eq((select count(*) from inventory_api.item_photos), 0::bigint, 'no profile: no photos');
select t.login(t.id('mentor'));
select t.eq(t.err($$select inventory_api.set_item_photo((select id from ph), 'https://x.test/a.jpg')$$), '23514', 'only an uploaded picture');
select inventory_api.set_item_photo((select id from ph), null);
select t.eq((select count(*) from inventory_api.item_photos where item_id = (select id from ph)), 0::bigint, 'photo removed');

select inventory_api.save_location(null, 'N-TMP', 'שולחן', null, 'temporary', null, null, true, null);
select inventory_api.save_location(null, 'N-CAB', 'ארון', null, 'storage', null, null, true, null);
create temp table nl as select id, code from inventory_api.location_list where code like 'N-%';
select t.eq(t.err($$select inventory_api.save_location(null, 'N-X', 'מדף', null, 'storage', (select id from nl where code = 'N-TMP'), null, true, null)$$),
  '23514', 'permanent storage cannot be inside a temporary place');
select inventory_api.save_location(null, 'N-T2', 'ארגז על המדף', null, 'temporary', (select id from nl where code = 'N-CAB'), null, true, null);
select inventory_api.save_location(null, 'N-S1', 'מדף', null, 'storage', (select id from nl where code = 'N-CAB'), null, true, null);
select inventory_api.save_location(null, 'N-S2', 'מגירה במדף', null, 'storage', (select id from inventory_api.location_list where code = 'N-S1'), null, true, null);
select inventory_api.save_location((select id from nl where code = 'N-CAB'), 'N-CAB', 'ארון', null, 'competition', null, null, true, null);
select t.eq((select string_agg(code || ':' || kind, ' ' order by code) from inventory_api.location_list where code in ('N-S1', 'N-S2', 'N-T2')),
  'N-S1:competition N-S2:competition N-T2:temporary', 'permanent places inside follow, at any depth');
select t.eq(t.err($$select inventory_api.save_location((select id from inventory_api.location_list where code = 'N-S1'), 'N-S1', 'מדף', null, 'storage', (select id from nl where code = 'N-CAB'), null, true, null)$$),
  '23514', 'and cannot be turned back while the place around them is not permanent');
reset role;
