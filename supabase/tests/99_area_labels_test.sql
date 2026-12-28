-- 0019: areas on a photo show their name or what is in them (issue 95).
set role authenticated;
select t.login(t.id('mentor'));
select t.eq((select value from inventory_api.settings where key = 'area_label'), 'name', 'areas show their names until someone changes it');
create temp table al (name text, id bigint);
insert into al select 'cab', inventory_api.save_location(null, 'AL-C', 'ארון תוויות', null, 'storage', null, 'build', true, null);
insert into al select 'a1', inventory_api.save_location(null, 'AL-1', 'אזור 1', null, 'storage', (select id from al where name = 'cab'), 'build', true, null);
select t.eq((select area_label from inventory_api.location_list where code = 'AL-1'), null::text, 'a new area has no choice of its own');

select inventory_api.set_default_area_label('content');
select t.eq((select value from inventory_api.settings where key = 'area_label'), 'content', 'a mentor changes the general choice');
select t.eq(t.err($$select inventory_api.set_default_area_label('x')$$), '22023', 'only name or content');
select t.eq(t.err($$select inventory_api.set_default_area_label(null)$$), '22023', 'the general choice cannot be empty');
select inventory_api.set_location_area_label((select id from al where name = 'a1'), 'name');
select t.eq((select area_label from inventory_api.location_list where code = 'AL-1'), 'name', 'one area can be different');
select t.eq(t.err($$select inventory_api.set_location_area_label((select id from al where name = 'a1'), 'x')$$), '22023', 'only name or content for an area too');

-- saving the place's other details keeps the choice
select inventory_api.save_location((select id from al where name = 'a1'), 'AL-1', 'אזור ראשון', null, 'storage', (select id from al where name = 'cab'), 'build', true, null);
select t.eq((select area_label from inventory_api.location_list where code = 'AL-1'), 'name', 'renaming keeps it');

select t.login(t.id('lead'));
select inventory_api.set_location_area_label((select id from al where name = 'a1'), null);
select t.eq((select area_label from inventory_api.location_list where code = 'AL-1'), null::text, 'the team lead of the place can go back to the general choice');
select t.eq(t.err($$select inventory_api.set_default_area_label('name')$$), '42501', 'but not change the general one');
select t.login(t.id('otherlead'));
select t.eq(t.err($$select inventory_api.set_location_area_label((select id from al where name = 'a1'), 'name')$$), '42501', 'nor can another team change this place');
select t.login(t.id('member'));
select t.eq(t.err($$select inventory_api.set_location_area_label((select id from al where name = 'a1'), 'name')$$), '42501', 'nor a member');
select t.eq((select count(*) from inventory_api.settings where key = 'area_label'), 1::bigint, 'members see the general choice');
select t.eq(t.err($$select * from inventory.settings$$), '42501', 'the table itself is closed');
select t.login(t.id('pending'));
select t.eq((select count(*) from inventory_api.settings), 0::bigint, 'people who are not approved see nothing');

select t.login(t.id('mentor'));
select inventory_api.set_default_area_label('name');
select inventory_api.delete_location((select id from al where name = 'cab'));
reset role;
