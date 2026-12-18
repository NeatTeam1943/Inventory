-- Inventory: permissions, home vs current location, packing flow.
set role authenticated;

-- lookups exist
select t.login(t.id('member'));
select t.eq((select count(*) from inventory_api.states)::int, 4, 'default states');
select t.eq((select name from inventory_api.states where is_default), 'תקין', 'default state is working');
select t.eq((select count(*) from inventory_api.item_types)::int, 3, 'default item types');

-- locations
select t.eq(t.err($$select inventory_api.save_location(null,'C2','ארון 2',null,'storage',null,'build',true,30)$$), '42501', 'member cannot create location');
select t.login(t.id('otherlead'));
select t.eq(t.err($$select inventory_api.save_location(null,'C2','ארון 2',null,'storage',null,'build',true,30)$$), '42501', 'software lead cannot create build location');
select t.login(t.id('lead'));
select t.eq(t.err($$select inventory_api.save_location(null,'C2','ארון 2',null,'storage',null,'build',true,30)$$), '', 'build lead creates build cabinet');
select t.eq(t.err($$select inventory_api.save_location(null,'GEN','כללי',null,'storage',null,null,true,null)$$), '42501', 'lead cannot create general location');
select t.login(t.id('mentor'));
select inventory_api.save_location(null,'R26','רובוט 2026',null,'temporary',null,null,true,null);
select inventory_api.save_location(null,'C5','ארון 5',null,'storage',null,null,true,null);

-- items
select t.login(t.id('member'));
select t.eq(t.err($$select inventory_api.save_item(null,'NEO',null,(select id from inventory_api.item_types where name='חלק קבוע'),null,null,null,null,null,null,array['build'],true)$$), '42501', 'member cannot create item');
select t.login(t.id('otherlead'));
select t.eq(t.err($$select inventory_api.save_item(null,'NEO',null,(select id from inventory_api.item_types where name='חלק קבוע'),null,null,null,null,null,null,array['build'],true)$$), '42501', 'software lead cannot file under build');
select t.login(t.id('lead'));
select t.eq(t.err($$select inventory_api.save_item(null,'NEO',null,(select id from inventory_api.item_types where name='חלק קבוע'),null,null,null,null,null,null,array['build'],true)$$), '', 'build lead creates NEO');
select inventory_api.save_item(null,'ברגים M4',null,(select id from inventory_api.item_types where name='חלק מתכלה'),0.5,null,null,null,null,null,array['build'],true);
select inventory_api.set_item_home((select id from inventory_api.items where name='NEO'), (select id from inventory_api.locations where code='C2'), '{"x":0.1,"y":0.2,"w":0.1,"h":0.1}', 'מדף 3', null);
select t.eq(t.err($$select inventory_api.set_item_home((select id from inventory_api.items where name='NEO'), (select id from inventory_api.locations where code='R26'), null, null, null)$$), '22023', 'home must be storage');
select t.eq((select can_edit from inventory_api.items where name='NEO'), true, 'lead can_edit own team item');
select t.login(t.id('otherlead'));
select t.eq((select can_edit from inventory_api.items where name='NEO'), false, 'other lead cannot edit');

-- stock: move_only
select t.login(t.id('member'));
select t.eq(t.err($$select inventory_api.add_stock((select id from inventory_api.items where name='NEO'), (select id from inventory_api.locations where code='C2'), 6)$$), '42501', 'member cannot add to move_only item');
select t.eq(t.err($$select inventory_api.add_stock((select id from inventory_api.items where name='ברגים M4'), (select id from inventory_api.locations where code='C5'), 200)$$), '', 'member adds consumables');
select t.login(t.id('lead'));
select inventory_api.add_stock((select id from inventory_api.items where name='NEO'), (select id from inventory_api.locations where code='C2'), 6);
select t.eq((select home_code from inventory_api.stock where item_name='NEO'), 'C2', 'stock added at a home gets that home');

-- move to robot and back
select t.login(t.id('member'));
select inventory_api.move_stock((select id from inventory_api.stock where item_name='NEO'), 4, (select id from inventory_api.locations where code='R26'), 'על הרובוט');
select t.eq((select count(*) from inventory_api.stock where item_name='NEO')::int, 2, 'split into two rows');
select t.eq((select quantity from inventory_api.stock where item_name='NEO' and location_code='R26'), 4.000, '4 on robot');
select t.eq((select is_away from inventory_api.stock where item_name='NEO' and location_code='R26'), true, 'robot row is away');
select t.eq((select home_code from inventory_api.stock where item_name='NEO' and location_code='R26'), 'C2', 'home kept');
select t.eq((select available from inventory_api.item_summary where name='NEO'), 2.000, 'available 2');
select t.eq((select in_use from inventory_api.item_summary where name='NEO'), 4.000, 'in use 4');
select t.eq(inventory_api.return_location_home((select id from inventory_api.locations where code='R26')), 1, 'return robot home');
select t.eq((select quantity from inventory_api.stock where item_name='NEO'), 6.000, 'all 6 back, merged');
select t.eq((select active from inventory_api.locations where code='R26'), false, 'empty temporary location deactivated');
select t.eq((select count(*) from inventory_api.movements where item_name='NEO')::int, 3, 'log: add, move, return');
select t.eq((select string_agg(action, ',' order by id) from inventory_api.movements where item_name='NEO'), 'add,move,return', 'log actions');

-- state change
select inventory_api.change_state((select id from inventory_api.stock where item_name='NEO'), 1, (select id from inventory_api.states where name='תקול'), 'שרוף');
select t.eq((select not_usable from inventory_api.item_summary where name='NEO'), 1.000, '1 damaged');
select t.eq((select available from inventory_api.item_summary where name='NEO'), 5.000, '5 available');
select t.eq(t.err($$select inventory_api.move_stock((select id from inventory_api.stock where item_name='NEO' and state_name='תקין'), 99, (select id from inventory_api.locations where code='C5'))$$), '22023', 'cannot move more than there is');

-- count
select inventory_api.set_count((select id from inventory_api.stock where item_name='ברגים M4'), 180, null);
select t.eq((select quantity from inventory_api.stock where item_name='ברגים M4'), 180.000, 'count sets quantity');

-- packing
select t.login(t.id('member'));
select t.eq(t.err($$select inventory_api.save_packing_list(null,'מחוזי 1',current_date,current_date+2,false)$$), '42501', 'member cannot create packing list');
select t.login(t.id('lead'));
select inventory_api.save_packing_list(null,'מחוזי 1',current_date,current_date+2,false);
select inventory_api.add_packing_container((select id from inventory_api.packing_lists where name='מחוזי 1'), null, 'T1', 'טוט 1');
select inventory_api.save_packing_item(null,(select id from inventory_api.packing_lists where name='מחוזי 1'),(select id from inventory_api.items where name='NEO'),3,(select id from inventory_api.locations where code='C2'),(select id from inventory_api.locations where code='T1'),'תא 2');
select t.login(t.id('member'));
select inventory_api.set_packing_check((select id from inventory_api.packing_items where item_name='NEO'), true);
select t.eq((select quantity from inventory_api.stock where item_name='NEO' and location_code='T1'), 3.000, 'ticking moves 3 into tote');
select t.eq((select expected_return_at from inventory_api.stock where item_name='NEO' and location_code='T1'), current_date+2, 'expected return = list return date');
select t.eq((select away_competition from inventory_api.item_summary where name='NEO'), 3.000, 'summary: 3 at competition');
select t.login(t.id('lead'));
select t.eq(t.err($$select inventory_api.set_packing_status((select id from inventory_api.packing_lists where name='מחוזי 1'),'packed_out')$$), '23514', 'cannot lock while tote unchecked');
select inventory_api.set_container_check((select id from inventory_api.packing_lists where name='מחוזי 1'), (select id from inventory_api.locations where code='T1'), true);
select inventory_api.set_packing_status((select id from inventory_api.packing_lists where name='מחוזי 1'),'packed_out');
select t.eq(t.err($$select inventory_api.set_packing_check((select id from inventory_api.packing_items where item_name='NEO'), false)$$), '55000', 'locked after all packed');
select inventory_api.set_packing_status((select id from inventory_api.packing_lists where name='מחוזי 1'),'packing_home');
select t.eq((select checked_count from inventory_api.packing_lists where name='מחוזי 1')::int, 0, 'checklist reset for the way home');
select inventory_api.set_packing_check((select id from inventory_api.packing_items where item_name='NEO'), true);
select t.eq((select quantity from inventory_api.stock where item_name='NEO' and location_code='T1'), 3.000, 'packing home does not move stock');
select inventory_api.set_container_check((select id from inventory_api.packing_lists where name='מחוזי 1'), (select id from inventory_api.locations where code='T1'), true);
select inventory_api.set_packing_status((select id from inventory_api.packing_lists where name='מחוזי 1'),'packed_home');
select inventory_api.set_packing_status((select id from inventory_api.packing_lists where name='מחוזי 1'),'unpacked');
select t.eq((select count(*) from inventory_api.stock where location_code='T1')::int, 0, 'unpacked: tote empty');
select t.eq((select sum(quantity) from inventory_api.stock where item_name='NEO' and location_code='C2'), 6.000, 'unpacked: all back in C2');
select t.eq((select active from inventory_api.locations where code='T1'), false, 'tote deactivated');

-- untick puts back
select inventory_api.copy_packing_list((select id from inventory_api.packing_lists where name='מחוזי 1'),'מחוזי 2',current_date,current_date+1);
select t.eq((select item_count from inventory_api.packing_lists where name='מחוזי 2')::int, 1, 'copy carries items');
select inventory_api.add_packing_container((select id from inventory_api.packing_lists where name='מחוזי 2'), (select id from inventory_api.locations where code='T1'));
select inventory_api.set_packing_check((select id from inventory_api.packing_items where item_name='NEO' and list_id=(select id from inventory_api.packing_lists where name='מחוזי 2')), true);
select inventory_api.set_packing_check((select id from inventory_api.packing_items where item_name='NEO' and list_id=(select id from inventory_api.packing_lists where name='מחוזי 2')), false);
select t.eq((select count(*) from inventory_api.stock where location_code='T1')::int, 0, 'untick puts units back');

-- loans
select inventory_api.lend((select id from inventory_api.packing_lists where name='מחוזי 2'),(select id from inventory_api.items where name='ברגים M4'),10,'קבוצה 5990',null);
select t.login(t.id('member'));
select inventory_api.return_loan((select id from inventory_api.loans limit 1));
select t.eq((select returned_at is not null from inventory_api.loans limit 1), true, 'loan returned');

-- visibility and direct access
select t.login(t.id('pending'));
select t.eq((select count(*) from inventory_api.items)::int, 0, 'pending sees no items');
select t.eq(t.err($$select inventory_api.move_stock(1, 1, 1)$$), '42501', 'pending cannot move');
select t.login(t.id('member'));
select t.eq(t.err($$insert into inventory.stock (item_id,state_id,location_id,quantity) values (1,1,1,1)$$), '42501', 'no direct table writes');
select t.eq(t.err($$delete from inventory.stock_movements$$), '42501', 'log cannot be deleted');
select t.eq(t.err($$select * from inventory.items$$), '42501', 'no direct table reads');
reset role;
set role anon;
select t.eq(t.err($$select * from inventory_api.items$$), '42501', 'anon cannot read');
reset role;

-- manage
set role authenticated;
select t.login(t.id('lead'));
select t.eq(t.err($$select inventory_api.save_state(null,'בתיקון',false,false,'#ff9800',true,5)$$), '42501', 'lead cannot edit states');
select t.login(t.id('mentor'));
select t.eq(t.err($$select inventory_api.save_state(null,'בתיקון',false,false,'#ff9800',true,5)$$), '', 'mentor adds a state');
select t.eq(t.err($$select inventory_api.save_state((select id from inventory_api.states where name='תקין'),'תקין',true,false,'#2e7d32',true,1)$$), '23514', 'must keep one default');
select t.login(t.id('admin'));
select t.eq(t.err($$select inventory_api.save_item(null,'מקדחה',null,1,null,null,null,null,null,null,null,true)$$), '', 'admin creates general item');
reset role;

-- empty a whole cabinet into a tote; everything comes back
select t.login(t.id('mentor'));
select inventory_api.save_location(null,'CAB9','ארון 9',null,'storage',null,null,true,null);
select inventory_api.save_location(null,'TOTE9','טוט 9',null,'competition',null,null,true,null);
select inventory_api.save_item(null,'מברג',null,(select id from inventory_api.item_types where name='כלי עבודה'),null,null,null,null,null,null,array[]::text[],true);
select inventory_api.add_stock((select id from inventory_api.items where name='מברג'), (select id from inventory_api.locations where code='CAB9'), 3);
select t.login(t.id('member'));
select t.eq(inventory_api.move_location((select id from inventory_api.locations where code='CAB9'), (select id from inventory_api.locations where code='TOTE9'), null, 'תחרות', null), 1, 'cabinet emptied into tote');
select t.eq((select count(*) from inventory_api.stock where location_code='CAB9')::int, 0, 'cabinet empty');
select t.eq((select is_away and home_code = 'CAB9' from inventory_api.stock where location_code='TOTE9' and item_name='מברג'), true, 'tote contents away from CAB9');
select inventory_api.return_location_home((select id from inventory_api.locations where code='TOTE9'));
select t.eq((select quantity from inventory_api.stock where location_code='CAB9' and item_name='מברג')::int, 3, 'all back in CAB9');
select t.eq((select unit_weight_g from inventory_api.stock where item_name='מברג' limit 1), null::numeric, 'stock shows unit weight');
