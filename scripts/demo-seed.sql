-- Fake demo data, made through the real inventory_api functions (so the movement
-- log and checks behave as in real use), acting as the user in :demo_user.
-- Everything made is listed in inventory.demo_data; remove it with
--   select inventory.clear_demo();
-- Run as postgres:  psql ... -v demo_user="'<profile uuid>'" -f scripts/demo-seed.sql
select set_config('request.jwt.claims', json_build_object('sub', :demo_user::text, 'role', 'authenticated')::text, false);

do $seed$
declare
  m0_item bigint := coalesce((select max(id) from inventory.items), 0);
  m0_loc  bigint := coalesce((select max(id) from inventory.locations), 0);
  m0_bom  bigint := coalesce((select max(id) from inventory.boms), 0);
  m0_list bigint := coalesce((select max(id) from inventory.packing_lists), 0);
  t_tool bigint := (select id from inventory.item_types where name = 'כלי עבודה');
  t_part bigint := (select id from inventory.item_types where name = 'חלק קבוע');
  t_cons bigint := (select id from inventory.item_types where name = 'חלק מתכלה');
  s_ok   bigint := (select id from inventory.states where is_default);
  s_chk  bigint := (select id from inventory.states where name = 'לבדיקה');
  s_bad  bigint := (select id from inventory.states where name = 'תקול');
  loc jsonb := '{}';
  it  jsonb := '{}';
  v bigint; st bigint; lst bigint; tmpl bigint; bom bigint; r record;
begin
  -- ---------------------------------------------------------------- locations
  for r in select * from (values
    ('DEMO-C1', 'ארון כלים',        'storage',     null::text, 'ארון מתכת ליד הדלת',   60),
    ('DEMO-C2', 'ארון חשמל',        'storage',     'software', 'בקרים, חיישנים, כבלים', 30),
    ('DEMO-C3', 'ארון מכניקה',      'storage',     'build',    'מנועים, גלגלים, מודולים', 45),
    ('DEMO-C4', 'ארון מתכלים',      'storage',     null,       'ברגים, אומים, אזיקונים', 14),
    ('DEMO-S1', 'מדף פרופילים',     'storage',     'build',    'פרופילים ולוחות',        null),
    ('DEMO-R26','רובוט 2026',        'temporary',   null,       'הרובוט של העונה',        null),
    ('DEMO-R25','רובוט 2025',        'temporary',   null,       'רובוט שנה שעברה, לפירוק', null),
    ('DEMO-WB', 'שולחן עבודה',      'temporary',   null,       null,                     null),
    ('DEMO-T1', 'טוט כלים',          'competition', null,       null,                     null),
    ('DEMO-T2', 'טוט חלקי חילוף',   'competition', null,       null,                     null)
  ) x(code, name, kind, team, descr, every) loop
    v := inventory_api.save_location(null, r.code, r.name, r.descr, r.kind, null, r.team, true, r.every);
    loc := loc || jsonb_build_object(r.code, v);
    if r.kind = 'storage' then
      perform inventory_api.set_location_image(v, 'data:image/svg+xml;base64,' || replace(encode(convert_to(format(
        '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">'
        '<rect width="800" height="600" fill="#cfd8dc"/><rect x="40" y="30" width="720" height="540" rx="10" fill="#78909c"/>'
        '<rect x="60" y="50" width="680" height="500" fill="#eceff1"/>'
        '<line x1="60" y1="175" x2="740" y2="175" stroke="#546e7a" stroke-width="8"/>'
        '<line x1="60" y1="300" x2="740" y2="300" stroke="#546e7a" stroke-width="8"/>'
        '<line x1="60" y1="425" x2="740" y2="425" stroke="#546e7a" stroke-width="8"/>'
        '<line x1="400" y1="50" x2="400" y2="550" stroke="#546e7a" stroke-width="6"/>'
        '<text x="400" y="590" font-size="22" text-anchor="middle" fill="#263238" font-family="sans-serif">%s · %s (DEMO)</text></svg>',
        r.code, r.name), 'UTF8'), 'base64'), E'\n', ''));
    end if;
  end loop;

  -- ---------------------------------------------------------------- items
  -- name, type, teams, weight g, sku, price, home, shelf (0..7: 4 rows x 2 cols), qty at home
  for r in select * from (values
    ('מברג פיליפס #2',             't', '{}',              null::numeric, null::text, 25::numeric,  'DEMO-C1', 0, 6),
    ('סט מפתחות אלן אינץ''',       't', '{}',              null, null,        60,   'DEMO-C1', 1, 4),
    ('מקדחה אלחוטית',              't', '{}',              null, 'DCD777',    450,  'DEMO-C1', 2, 2),
    ('מולטימטר',                   't', '{software}',      null, null,        120,  'DEMO-C1', 3, 3),
    ('מלחם',                       't', '{software}',      null, null,        180,  'DEMO-C1', 4, 2),
    ('מסור ידני',                  't', '{build}',         null, null,        70,   'DEMO-C1', 5, 2),
    ('מלחציים',                    't', '{build}',         null, null,        55,   'DEMO-C1', 6, 8),
    ('מכשיר לחיצת כבלים (קרימפר)', 't', '{software}',      null, null,        140,  'DEMO-C1', 7, 2),
    ('מנוע Kraken X60',            'p', '{build}',         null, 'WCP-0940',  880,  'DEMO-C3', 0, 6),
    ('מנוע NEO Vortex',            'p', '{build}',         null, 'REV-21-1652', 600, 'DEMO-C3', 1, 4),
    ('מנוע NEO 550',               'p', '{build}',         null, 'REV-21-1651', 120, 'DEMO-C3', 2, 5),
    ('מודול סוורב MK4i',            'p', '{build}',         null, 'SDS-MK4i',  1300, 'DEMO-C3', 3, 2),
    ('גלגל Colson 4 אינץ''',       'p', '{build}',         null, null,        40,   'DEMO-C3', 4, 12),
    ('SPARK MAX',                  'p', '{software,build}', null, 'REV-11-2158', 330, 'DEMO-C2', 0, 5),
    ('roboRIO 2.0',                'p', '{software}',      null, 'am-4950',   1700, 'DEMO-C2', 1, 1),
    ('PDH',                        'p', '{software}',      null, 'REV-11-1850', 900, 'DEMO-C2', 2, 1),
    ('Pigeon 2.0',                 'p', '{software}',      null, null,        800,  'DEMO-C2', 3, 2),
    ('CANcoder',                   'p', '{software}',      null, null,        250,  'DEMO-C2', 4, 6),
    ('Limelight 3',                'p', '{software}',      null, null,        1600, 'DEMO-C2', 5, 1),
    ('רדיו VH-109',                'p', '{software}',      null, null,        700,  'DEMO-C2', 6, 1),
    ('סוללה 12V 18Ah',             'p', '{}',              null, null,        420,  'DEMO-C2', 7, 8),
    ('בורג 10-32 x 1/2',           'c', '{}',              1.9,  null,        0.3,  'DEMO-C4', 0, 600),
    ('אום נעילה 10-32',            'c', '{}',              1.1,  null,        0.2,  'DEMO-C4', 1, 450),
    ('מסמרת 3/16',                 'c', '{build}',         0.8,  null,        0.25, 'DEMO-C4', 2, 300),
    ('אזיקונים 20 ס"מ',            'c', '{}',              0.5,  null,        0.05, 'DEMO-C4', 3, 900),
    ('כבל 12AWG (מטר)',            'c', '{software}',      null, null,        6,    'DEMO-C4', 4, 40),
    ('כבל 18AWG (מטר)',            'c', '{software}',      null, null,        3,    'DEMO-C4', 5, 60),
    ('פרופיל אלומיניום 1x2 (מטר)', 'c', '{build}',         null, null,        45,   'DEMO-S1', 0, 14),
    ('לוח פוליקרבונט 3 מ"מ',       'c', '{build}',         null, null,        150,  'DEMO-S1', 2, 5),
    ('פלטת אלומיניום 1/8',          'c', '{build}',         null, null,        200,  'DEMO-S1', 4, 3)
  ) x(name, t, teams, w, sku, price, home, shelf, qty) loop
    v := inventory_api.save_item(null, r.name, null,
           case r.t when 't' then t_tool when 'p' then t_part else t_cons end,
           r.w, r.sku, r.price, null, null, null, r.teams::text[], true);
    it := it || jsonb_build_object(r.name, v);
    perform inventory_api.set_item_home(v, (loc ->> r.home)::bigint,
      jsonb_build_object('x', 0.09 + (r.shelf % 2) * 0.42, 'y', 0.1 + (r.shelf / 2) * 0.208, 'w', 0.38, 'h', 0.17),
      'מדף ' || (r.shelf / 2 + 1) || case when r.shelf % 2 = 0 then ' שמאל' else ' ימין' end, null);
    perform inventory_api.add_stock(v, (loc ->> r.home)::bigint, r.qty, s_ok, null, 'מלאי התחלתי (דמו)');
  end loop;

  -- ---------------------------------------------------------------- life in the workshop
  -- the robot: motors, controllers, swerve, battery
  for r in select * from (values
    ('מנוע Kraken X60', 4), ('SPARK MAX', 3), ('מודול סוורב MK4i', 2), ('roboRIO 2.0', 1), ('PDH', 1),
    ('Pigeon 2.0', 1), ('CANcoder', 4), ('רדיו VH-109', 1), ('סוללה 12V 18Ah', 1), ('גלגל Colson 4 אינץ''', 4),
    ('מנוע NEO 550', 2)
  ) x(name, q) loop
    st := (select id from inventory.stock where item_id = (it ->> r.name)::bigint and state_id = s_ok limit 1);
    perform inventory_api.move_stock(st, r.q, (loc ->> 'DEMO-R26')::bigint, null, null, 'רובוט 2026', null);
  end loop;
  -- last year's robot still has parts, should have come back already (overdue)
  st := (select id from inventory.stock where item_id = (it ->> 'מנוע NEO Vortex')::bigint and location_id = (loc ->> 'DEMO-C3')::bigint);
  perform inventory_api.move_stock(st, 2, (loc ->> 'DEMO-R25')::bigint, 'לפרק ולהחזיר', current_date - 10, 'פירוק רובוט 2025', null);
  -- tools on the work table
  st := (select id from inventory.stock where item_id = (it ->> 'מקדחה אלחוטית')::bigint);
  perform inventory_api.move_stock(st, 1, (loc ->> 'DEMO-WB')::bigint, null, current_date + 2, 'עבודה על הזרוע', null);
  st := (select id from inventory.stock where item_id = (it ->> 'מולטימטר')::bigint);
  perform inventory_api.move_stock(st, 1, (loc ->> 'DEMO-WB')::bigint, null, null, null, null);
  -- broken / to check
  st := (select id from inventory.stock where item_id = (it ->> 'מנוע Kraken X60')::bigint and location_id = (loc ->> 'DEMO-C3')::bigint);
  perform inventory_api.change_state(st, 1, s_bad, 'נשרף בתחרות, לשלוח לאחריות');
  st := (select id from inventory.stock where item_id = (it ->> 'SPARK MAX')::bigint and location_id = (loc ->> 'DEMO-C2')::bigint);
  perform inventory_api.change_state(st, 1, s_chk, 'נורה מהבהבת כתום');
  st := (select id from inventory.stock where item_id = (it ->> 'סוללה 12V 18Ah')::bigint and location_id = (loc ->> 'DEMO-C2')::bigint);
  perform inventory_api.change_state(st, 2, s_bad, 'לא מחזיקה מתח');
  perform inventory_api.set_stock_notes(
    (select id from inventory.stock where item_id = (it ->> 'סוללה 12V 18Ah')::bigint and state_id = s_bad), 'מסומנות X אדום');
  -- consumables used
  st := (select id from inventory.stock where item_id = (it ->> 'בורג 10-32 x 1/2')::bigint);
  perform inventory_api.remove_stock(st, 120, 'נכנסו לשלדה');
  st := (select id from inventory.stock where item_id = (it ->> 'פרופיל אלומיניום 1x2 (מטר)')::bigint);
  perform inventory_api.remove_stock(st, 4, 'נחתך לזרוע');
  st := (select id from inventory.stock where item_id = (it ->> 'אזיקונים 20 ס"מ')::bigint);
  perform inventory_api.set_count(st, 830, null);
  perform inventory_api.mark_counted((loc ->> 'DEMO-C4')::bigint);

  -- ---------------------------------------------------------------- competitions
  tmpl := inventory_api.save_packing_list(null, 'תבנית: תחרות מחוזית', null, null, true);
  perform inventory_api.add_packing_container(tmpl, (loc ->> 'DEMO-T1')::bigint);
  perform inventory_api.add_packing_container(tmpl, (loc ->> 'DEMO-T2')::bigint);
  for r in select * from (values
    ('מברג פיליפס #2', 2, 'DEMO-C1', 'DEMO-T1', '1'), ('סט מפתחות אלן אינץ''', 2, 'DEMO-C1', 'DEMO-T1', '1'),
    ('מלחציים', 2, 'DEMO-C1', 'DEMO-T1', '2'), ('מלחם', 1, 'DEMO-C1', 'DEMO-T1', '3'),
    ('מכשיר לחיצת כבלים (קרימפר)', 1, 'DEMO-C1', 'DEMO-T1', '3'),
    ('מנוע Kraken X60', 1, 'DEMO-C3', 'DEMO-T2', '1'), ('SPARK MAX', 1, 'DEMO-C2', 'DEMO-T2', '2'),
    ('CANcoder', 1, 'DEMO-C2', 'DEMO-T2', '2'), ('אזיקונים 20 ס"מ', 100, 'DEMO-C4', 'DEMO-T2', '3'),
    ('בורג 10-32 x 1/2', 50, 'DEMO-C4', 'DEMO-T2', '3'), ('סוללה 12V 18Ah', 4, 'DEMO-C2', 'DEMO-T2', null)
  ) x(name, q, src, cont, cell) loop
    perform inventory_api.save_packing_item(null, tmpl, (it ->> r.name)::bigint, r.q, (loc ->> r.src)::bigint, (loc ->> r.cont)::bigint, r.cell);
  end loop;
  lst := inventory_api.copy_packing_list(tmpl, 'תחרות מחוזית #1 (דמו)', current_date + 20, current_date + 23);
  -- half packed already
  for r in select pi.id from inventory.packing_items pi where pi.list_id = lst order by pi.id limit 5 loop
    perform inventory_api.set_packing_check(r.id, true);
  end loop;
  perform inventory_api.lend(lst, (it ->> 'CANcoder')::bigint, 1, 'קבוצה 5987', 'להחזיר עד סוף הטורניר');

  -- ---------------------------------------------------------------- BOM
  bom := inventory_api.save_bom(null, 'רובוט 2027 (דמו)', 'BOM התחלתי לשלדה ולהנעה', 'build', (loc ->> 'DEMO-R26')::bigint, true);
  for r in select * from (values
    ('מנוע Kraken X60', 8), ('מודול סוורב MK4i', 4), ('SPARK MAX', 6), ('מנוע NEO 550', 4), ('CANcoder', 4),
    ('roboRIO 2.0', 1), ('PDH', 1), ('Pigeon 2.0', 1), ('Limelight 3', 2), ('רדיו VH-109', 1),
    ('פרופיל אלומיניום 1x2 (מטר)', 18), ('בורג 10-32 x 1/2', 400), ('אום נעילה 10-32', 400)
  ) x(name, q) loop
    perform inventory_api.set_bom_line(bom, (it ->> r.name)::bigint, r.q, null);
  end loop;
  perform inventory_api.copy_bom(bom, 'זרוע 2027 (דמו)');

  -- ---------------------------------------------------------------- tag everything
  insert into inventory.demo_data (kind, id)
  select 'item', id from inventory.items where id > m0_item
  union all select 'location', id from inventory.locations where id > m0_loc
  union all select 'bom', id from inventory.boms where id > m0_bom
  union all select 'packing_list', id from inventory.packing_lists where id > m0_list
  on conflict do nothing;
end $seed$;

select kind, count(*) from inventory.demo_data group by kind order by kind;
