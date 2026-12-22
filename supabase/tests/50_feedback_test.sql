-- Feedback: active members send it, who sent it comes from the server, limits hold.
set role authenticated;
select t.login(t.id('stranger'));
select t.eq(t.err($$select inventory_api.send_feedback('בעיה כלשהי', null)$$), '42501', 'no profile: cannot send feedback');
select t.login(t.id('member'));
select t.eq(t.err($$select inventory_api.send_feedback('  ', null)$$), '23514', 'a title is needed');
select t.eq(t.err($$select inventory_api.send_feedback('יש באג', 'גוף', '#/', 'javascript:alert(1)')$$), '23514', 'only image data URLs');
select inventory_api.send_feedback('הכפתור לא עובד', 'לחצתי ולא קרה כלום', '#/location/1', 'data:image/jpeg;base64,AAAA', 'test-agent');
select t.eq((select count(*) from inventory_api.my_feedback)::int, 1, 'I see my feedback');
select t.eq((select status from inventory_api.my_feedback), 'pending', 'pending until the workflow sends it');
select t.eq(t.err($$select * from inventory.feedback$$), '42501', 'table itself is closed');
select t.login(t.id('lead'));
select t.eq((select count(*) from inventory_api.my_feedback)::int, 0, 'others do not see it');
reset role;
select t.eq((select user_name || '/' || coalesce(user_team, '-') || '/' || user_position from inventory.feedback order by id desc limit 1), 'חבר/בנייה/member', 'sender filled from the profile');
set role authenticated;
select t.login(t.id('mentor'));
select t.eq(t.err($$select inventory_api.send_feedback('UI', null)$$), '', 'a short title in capitals is fine');
reset role;
