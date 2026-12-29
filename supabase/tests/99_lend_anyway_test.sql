-- Lending a part the system has on a robot, or does not have at all (issue 115).
set role authenticated;
select t.login(t.id('mentor'));
create or replace function pg_temp.loc(p text) returns bigint language sql as $$ select id from inventory_api.location_list where name = p $$;
create or replace function pg_temp.itm() returns bigint language sql as $$ select id from inventory_api.items where name = 'לוח ז' $$;
create or replace function pg_temp.at(p_loc text) returns numeric language sql as
$$ select coalesce(sum(quantity), 0) from inventory_api.stock where item_name = 'לוח ז' and location_name = p_loc $$;
create or replace function pg_temp.lst() returns bigint language sql as $$ select id from inventory_api.packing_lists where name = 'תחרות ז' $$;
create or replace function pg_temp.back(p_to text) returns void language sql as
$$ select inventory_api.return_loan(id) from inventory_api.loans where borrower = p_to and returned_at is null $$;
create or replace function pg_temp.msg(p_sql text) returns text language plpgsql as
$$ declare d text; begin execute p_sql; return ''; exception when others then get stacked diagnostics d = pg_exception_detail; return d || '|' || sqlerrm; end $$;
select inventory_api.save_location(null, '', 'ארון ז', null, 'storage', null, null, true, null);
select inventory_api.save_location(null, '', 'רובוט ז', null, 'temporary', null, null, true, null);
select inventory_api.save_item(null, 'לוח ז', null, (select id from inventory_api.item_types where name = 'חלק מתכלה'), null, null, null, null, null, null, '{}', true);
select inventory_api.set_item_home(pg_temp.itm(), pg_temp.loc('ארון ז'), null, null, null);
select inventory_api.add_stock(pg_temp.itm(), pg_temp.loc('ארון ז'), 1);
select inventory_api.move_stock((select id from inventory_api.stock where item_name = 'לוח ז'), 1, pg_temp.loc('רובוט ז'));
select inventory_api.save_packing_list(null, 'תחרות ז', null, null, false);

select t.eq(pg_temp.msg(format('select inventory_api.lend(%s, %s, 1, ''71'', null)', pg_temp.lst(), pg_temp.itm())),
  'lend_short|אין מספיק בארגזים ובארונות (חסרים 1). במערכת רשומים גם: 1 ב-רובוט ז.', 'warns, and says where it is');
select t.eq((select count(*)::int from inventory_api.location_list where name = 'השאלה: 71'), 0, 'a warning leaves nothing behind');
select inventory_api.lend(pg_temp.lst(), pg_temp.itm(), 1, '71', null, true);
select t.eq(pg_temp.at('רובוט ז'), 0.000, 'taken off the robot');
select t.eq(pg_temp.at('השאלה: 71'), 1.000, 'and lent');
select t.eq(pg_temp.msg(format('select inventory_api.lend(%s, %s, 1, ''72'', null)', pg_temp.lst(), pg_temp.itm())),
  'lend_short|אין מספיק בארגזים ובארונות (חסרים 1). לא רשומים במלאי בכלל: 1.', 'what another team holds is not offered');
select pg_temp.back('71');
select t.eq(pg_temp.at('רובוט ז'), 1.000, 'returned to the robot');
select inventory_api.lend(pg_temp.lst(), pg_temp.itm(), 1, '71', null, true);
select t.eq(pg_temp.at('השאלה: 71'), 1.000, 'lent again after it came back');

-- more than the system knows about
select inventory_api.lend(pg_temp.lst(), pg_temp.itm(), 2, '72', null, true);
select t.eq((select quantity from inventory_api.loans where borrower = '72'), 2.000, 'the loan is written');
select t.eq(pg_temp.at('השאלה: 71'), 1.000, 'the other loan is untouched');
select pg_temp.back('72');
select pg_temp.back('71');
select t.eq(pg_temp.at('רובוט ז'), 1.000, 'nothing was invented or lost');
select inventory_api.lend(pg_temp.lst(), pg_temp.itm(), 3, '71', null, true);
select t.eq(pg_temp.at('השאלה: 71'), 1.000, 'moves the one there is');
select pg_temp.back('71');
select t.eq((select total from inventory_api.item_summary where name = 'לוח ז'), 1.000, 'still one');

-- the usual way needs no warning
select inventory_api.add_stock(pg_temp.itm(), pg_temp.loc('ארון ז'), 1);
select inventory_api.lend(pg_temp.lst(), pg_temp.itm(), 1, '73', null);
select t.eq(pg_temp.at('רובוט ז'), 1.000, 'the cabinet comes before the robot');
select pg_temp.back('73');
select t.eq(pg_temp.at('ארון ז'), 1.000, 'and it goes back to the cabinet');
select t.login(t.id('member'));
select t.eq(t.err(format('select inventory_api.lend(%s, %s, 1, ''1'', null, true)', pg_temp.lst(), pg_temp.itm())), '42501', 'going on anyway needs the same permission');
reset role;
