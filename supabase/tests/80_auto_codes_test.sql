-- 0010: places need only a name; the code is made up and kept.
set role authenticated;
select t.login(t.id('mentor'));
select inventory_api.save_location(null, '', 'ארון בלי קוד', null, 'storage', null, null, true, null);
select t.eq((select code from inventory_api.location_list where name = 'ארון בלי קוד') ~ '^L[0-9]+$', true, 'a place without a code gets one');
select inventory_api.save_location(null, null, 'מדף בלי קוד', null, 'storage',
  (select id from inventory_api.location_list where name = 'ארון בלי קוד'), null, true, null);
select t.eq((select count(*) from inventory_api.location_list where name = 'מדף בלי קוד')::int, 1, 'null code works too');
select inventory_api.save_location((select id from inventory_api.location_list where name = 'ארון בלי קוד'), '', 'ארון חדש', null, 'storage', null, null, true, null);
select t.eq((select code from inventory_api.location_list where name = 'ארון חדש') ~ '^L[0-9]+$', true, 'editing without a code keeps the code');
reset role;
