-- 0028: templates for new parts, with a list of fields instead of one line of text.
set role authenticated;
select t.login(t.id('member'));
select t.eq((select string_agg(name, ', ' order by sort) from inventory_api.part_templates), 'גלגל שיניים, Sprocket, גלגל compliant, בורג, שייבה', 'the old list moved, in its order');
select t.eq((select fields -> 0 from inventory_api.part_templates where name = 'גלגל שיניים'),
  '{"label": "שיניים", "kind": "number", "options": [], "unit": "שיניים", "in_name": false, "required": false}'::jsonb, '"# שיניים" is a number with a word after it');
select t.eq((select fields -> 1 from inventory_api.part_templates where name = 'בורג'),
  '{"label": "אורך", "kind": "text", "options": [], "unit": "אינץ''", "in_name": true, "required": false}'::jsonb, '"אורך # אינץ''" has a label and a unit');
select t.eq((select fields -> 0 from inventory_api.part_templates where name = 'שייבה'),
  '{"label": "לבורג", "kind": "choice", "options": ["10-32", "1/4-20", "8-32", "M3", "M4", "M5"], "unit": "", "in_name": true, "required": false}'::jsonb, 'with its ready answers');
select t.eq((select fields #>> '{1,options,0}' from inventory_api.part_templates where name = 'Sprocket'), '#25', 'a # inside an answer stays');
select t.eq(t.err($$select inventory_api.save_part_template(null, 'ציר', null, '[]', true)$$), '42501', 'members do not edit templates');
select t.eq(t.err($$select inventory_api.delete_part_template(1)$$), '42501', 'or delete them');
select t.eq(t.err($$select inventory_api.sort_part_templates('{2,1}')$$), '42501', 'or order them');

select t.login(t.id('mentor'));
select inventory_api.save_part_template(null, ' ציר ', null, '[{"label": " אורך, נטו ", "required": true}, {"label": "חומר", "kind": "choice", "options": ["פלדה", " ", "אלומיניום", "פלדה "]}]', true);
select t.eq((select name || '/' || sort || '/' || fields::text from inventory_api.part_templates where name = 'ציר'), 'ציר/6/' ||
  '[{"label": "אורך, נטו", "kind": "text", "options": [], "unit": "", "in_name": false, "required": true}, {"label": "חומר", "kind": "choice", "options": ["פלדה", "אלומיניום"], "unit": "", "in_name": false, "required": false}]'::jsonb::text,
  'a new one is last, and its fields are cleaned');
select t.eq(t.err($$select inventory_api.save_part_template(null, 'x', null, '[{"label": " "}]', true)$$), '22023', 'a field needs a name');
select t.eq(t.err($$select inventory_api.save_part_template(null, 'x', null, '[{"label": "חומר", "kind": "choice", "options": [" "]}]', true)$$), '22023', 'a choice needs answers');
select t.eq(t.err($$select inventory_api.save_part_template(null, ' ', null, '[]', true)$$), '22023', 'a template needs a name');
select inventory_api.save_part_template((select id from inventory_api.part_templates where name = 'ציר'), 'ציר', null, '[]', false);
select t.eq((select fields || '/' || active from (select fields::text, active from inventory_api.part_templates where name = 'ציר') x), '[]/false', 'a mentor changes one');
select inventory_api.sort_part_templates((select array_agg(id order by sort desc) from inventory_api.part_templates));
select t.eq((select name from inventory_api.part_templates order by sort limit 1), 'ציר', 'and the order');
select inventory_api.sort_part_templates((select array_agg(id order by sort desc) from inventory_api.part_templates));
select inventory_api.delete_part_template((select id from inventory_api.part_templates where name = 'ציר'));
select t.eq((select count(*) from inventory_api.part_templates), 5::bigint, 'and deletes');
reset role;
