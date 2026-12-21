-- Instant feedback: saving works without Vault/pg_net, and 10 per 15 minutes per person.
set role authenticated;
select t.login(t.id('lead'));
select inventory_api.send_feedback('בדיקה מספר ' || g, null) from generate_series(1, 10) g;
select t.eq((select count(*) from inventory_api.my_feedback)::int, 10, 'saving works with no Vault or pg_net');
select t.eq(t.err($$select inventory_api.send_feedback('עוד אחד', null)$$), '54000', '11th in 15 minutes is refused');
select t.login(t.id('member'));
select t.eq(t.err($$select inventory_api.send_feedback('של מישהו אחר', null)$$), '', 'limit is per person');
reset role;
update inventory.feedback set created_at = now() - interval '20 minutes' where user_name <> 'חבר';
set role authenticated;
select t.login(t.id('lead'));
select t.eq(t.err($$select inventory_api.send_feedback('אחרי רבע שעה', null)$$), '', 'allowed again after 15 minutes');
reset role;
