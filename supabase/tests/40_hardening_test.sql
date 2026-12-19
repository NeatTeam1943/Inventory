-- 0006: photos out of the shared list, confirmed-email claims, first-admin rule, keeping history.
set role authenticated;
select t.login(t.id('mentor'));
select inventory_api.save_location(null, 'PHOTO1', 'ארון עם תמונה', null, 'storage', null, null, true, null);
select inventory_api.set_location_image((select id from inventory_api.location_list where code = 'PHOTO1'), 'data:image/jpeg;base64,AAAA');
select t.eq((select has_image from inventory_api.location_list where code = 'PHOTO1'), true, 'list says there is a photo');
select t.eq((select thumb from inventory_api.location_list where code = 'PHOTO1'), 'data:image/jpeg;base64,AAAA', 'small photo is its own thumbnail');
select t.eq((select image from inventory_api.location_images where id = (select id from inventory_api.location_list where code = 'PHOTO1')),
            'data:image/jpeg;base64,AAAA', 'photo read one at a time');
select inventory_api.set_location_image((select id from inventory_api.location_list where code = 'PHOTO1'), 'data:image/jpeg;base64,' || repeat('B', 70000), 'data:image/jpeg;base64,CC');
select t.eq((select thumb from inventory_api.location_list where code = 'PHOTO1'), 'data:image/jpeg;base64,CC', 'big photo keeps the given thumbnail');
select inventory_api.set_location_image((select id from inventory_api.location_list where code = 'PHOTO1'), null);
select t.eq((select has_image::text || coalesce(thumb, '-') from inventory_api.location_list where code = 'PHOTO1'), 'false-', 'photo removed with its thumbnail');
select t.login(t.id('member'));
select t.eq(t.err($$select inventory_api.set_location_image((select id from inventory_api.location_list where code = 'PHOTO1'), null)$$), '42501', 'member cannot change photos');
select t.login(t.id('stranger'));
select t.eq((select count(*) from inventory_api.location_list)::int, 0, 'no profile: no locations');

-- an invited profile is not claimed by an unconfirmed email
select t.login(t.id('mentor'));
select inventory_api.invite_user('מנטור מוזמן', 'invited.mentor@x.test', null, 'member');
reset role;
insert into auth.users (id, email, email_confirmed_at) values ('00000000-0000-0000-0000-0000000000bb', 'invited.mentor@x.test', null);
set role authenticated;
select t.login('00000000-0000-0000-0000-0000000000bb');
select t.eq(inventory_api.claim_my_profile(), false, 'unconfirmed email does not claim');
reset role;
update auth.users set email_confirmed_at = now() where id = '00000000-0000-0000-0000-0000000000bb';
set role authenticated;
select t.eq(inventory_api.claim_my_profile(), true, 'confirmed email claims');

-- no active admin, but people are active: a newcomer is NOT made admin
reset role;
create temp table saved_admins as select id from inventory.profiles where is_admin;
update inventory.profiles set is_admin = false;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000cc', 'intruder@x.test');
set role authenticated;
select t.login('00000000-0000-0000-0000-0000000000cc');
select t.eq(inventory_api.request_join('זר', null, null), 'pending', 'no admin left still means pending');
reset role;
update inventory.profiles set is_admin = true where id in (select id from saved_admins);
set role authenticated;

-- deleting an item with history keeps it inactive
select t.login(t.id('mentor'));
select inventory_api.save_item(null, 'חלק עם היסטוריה', null, (select id from inventory_api.item_types where quantity_mode = 'free_edit' limit 1),
                               null, null, null, null, null, null, '{}', true);
select inventory_api.add_stock((select id from inventory_api.items where name = 'חלק עם היסטוריה'), (select id from inventory_api.location_list where code = 'PHOTO1'), 2);
select inventory_api.remove_stock((select id from inventory_api.stock where item_name = 'חלק עם היסטוריה'), 2);
select inventory_api.delete_item((select id from inventory_api.items where name = 'חלק עם היסטוריה'));
select t.eq((select active from inventory_api.items where name = 'חלק עם היסטוריה'), false, 'item with history kept, inactive');
select t.eq((select count(*) from inventory_api.movements where item_name = 'חלק עם היסטוריה')::int, 2, 'its log is still there');
select inventory_api.save_item(null, 'חלק בלי היסטוריה', null, (select id from inventory_api.item_types where quantity_mode = 'free_edit' limit 1),
                               null, null, null, null, null, null, '{}', true);
select inventory_api.delete_item((select id from inventory_api.items where name = 'חלק בלי היסטוריה'));
select t.eq((select count(*) from inventory_api.items where name = 'חלק בלי היסטוריה')::int, 0, 'item without history deleted');
reset role;
