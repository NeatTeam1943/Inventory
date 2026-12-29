-- 0020: swiping between the tabs can be turned off for everyone (issue 102).
set role authenticated;
select t.login(t.id('member'));
select t.eq((select value from inventory_api.settings where key = 'swipe_tabs'), 'on', 'swiping is on until someone changes it');
select t.eq(t.err($$select inventory_api.set_swipe_tabs(false)$$), '42501', 'a member cannot turn it off');
select t.login(t.id('mentor'));
select inventory_api.set_swipe_tabs(false);
select t.eq(t.err($$select inventory_api.set_swipe_tabs(null)$$), '22023', 'it is on or off');
select t.login(t.id('member'));
select t.eq((select value from inventory_api.settings where key = 'swipe_tabs'), 'off', 'a mentor turns it off for everyone');
select t.login(t.id('mentor'));
select inventory_api.set_swipe_tabs(true);
select t.eq((select value from inventory_api.settings where key = 'swipe_tabs'), 'on', 'and on again');
reset role;
