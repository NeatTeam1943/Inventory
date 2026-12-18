-- People: joining, approving, invited profiles, editing roles, the permission matrix.
set role authenticated;

-- a stranger with no profile sees nothing but can ask to join
select t.login(t.id('stranger'));
select t.eq((select count(*) from inventory_api.states)::int, 0, 'no profile: no data');
select t.eq(inventory_api.request_join('אורח חדש', 'cad', 'שלום'), 'pending', 'join request is pending');
select t.eq((select status from inventory_api.people where id = t.id('stranger')), 'pending', 'sees own pending profile');
select t.eq((select count(*) from inventory_api.people)::int, 1, 'pending sees only self');

-- members cannot approve; mentor can
select t.login(t.id('member'));
select t.eq((select count(*) from inventory_api.people where status = 'pending')::int, 0, 'member does not see requests');
select t.eq(t.err($$select inventory_api.decide_user(t.id('stranger'), true)$$), '42501', 'member cannot approve');
select t.login(t.id('mentor'));
select t.eq((select email from inventory_api.people where id = t.id('stranger')), 'stranger@x.test', 'approver sees email');
select inventory_api.decide_user(t.id('stranger'), true, null, 'member');
select t.eq((select status || '/' || team || '/' || position from inventory_api.people where id = t.id('stranger')), 'active/cad/member', 'approved with requested team');
select t.login(t.id('stranger'));
select t.eq((select count(*) from inventory_api.states)::int > 0, true, 'approved member sees data');
select t.eq((select 'inventory.move' = any (permissions) from inventory_api.me), true, 'member has inventory.move');

-- editing roles: mentor (not admin) can make a lead but not an admin
select t.login(t.id('mentor'));
select t.eq(t.err($$select inventory_api.save_user(t.id('stranger'), 'אורח חדש', 'cad', 'team_lead', false, 'active')$$), '', 'mentor makes a team lead');
select t.eq(t.err($$select inventory_api.save_user(t.id('stranger'), 'אורח חדש', 'cad', 'team_lead', true, 'active')$$), '42501', 'mentor cannot make admin');
select t.eq(t.err($$select inventory_api.set_role_permission('member', 'inventory.pack', true)$$), '42501', 'mentor cannot edit matrix');
select t.login(t.id('admin'));
select t.eq(t.err($$select inventory_api.save_user(t.id('admin'), 'מנהל', null, 'member', false, 'active')$$), '42501', 'cannot drop own admin');
select inventory_api.set_role_permission('member', 'inventory.pack', true);
select t.eq((select 'member' = any (roles) from inventory_api.permissions where key = 'inventory.pack'), true, 'matrix updated');
select t.login(t.id('member'));
select t.eq(inventory.has_perm('inventory.pack'), true, 'member now packs');
select t.login(t.id('admin'));
select inventory_api.set_role_permission('member', 'inventory.pack', false);
select t.eq(t.err($$select inventory_api.set_role_permission('admin', 'users.grant_permissions', false)$$), '42501', 'admins keep matrix access');

-- archive: no more access
select inventory_api.save_user(t.id('stranger'), 'אורח חדש', 'cad', 'member', false, 'archived');
select t.login(t.id('stranger'));
select t.eq(inventory.is_active(), false, 'archived is not active');

-- invited profile is claimed on first sign-in by email
select t.login(t.id('mentor'));
select t.eq(t.err($$select inventory_api.invite_user('מוזמנת', 'Newbie@x.test', 'software', 'captain')$$), '', 'invite a captain');
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000aa', 'newbie@x.test');
set role authenticated;
select t.login('00000000-0000-0000-0000-0000000000aa');
select t.eq(inventory_api.request_join('מוזמנת', null, null), 'active', 'invited person is active right away');
select t.eq((select position || '/' || team from inventory_api.me), 'captain/software', 'keeps invited role and team');

-- first person in an empty system becomes admin
reset role;
create temp table saved_profiles as select * from inventory.profiles;
delete from inventory.profiles;
set role authenticated;
select t.login(t.id('pending'));
select t.eq(inventory_api.request_join('ראשונה', null, null), 'active', 'first person is active');
select t.eq((select is_admin from inventory_api.me), true, 'first person is admin');
reset role;
delete from inventory.profiles;
insert into inventory.profiles select * from saved_profiles;
