-- 0009: inner places marked on the parent's photo.
set role authenticated;
select t.login(t.id('mentor'));
select inventory_api.save_location(null, 'BOX1', 'ארון גדול', null, 'storage', null, null, true, null);
select inventory_api.save_location(null, 'BOX1-S1', 'מדף עליון', null, 'storage',
  (select id from inventory_api.location_list where code = 'BOX1'), null, true, null);
select t.eq(t.err($$select inventory_api.set_location_rect((select id from inventory_api.location_list where code = 'BOX1'), '{"x":0.1,"y":0.1,"w":0.2,"h":0.2}')$$),
  '23514', 'a place that is not inside another cannot be marked');
select inventory_api.set_location_rect((select id from inventory_api.location_list where code = 'BOX1-S1'), '{"x":0.1,"y":0.2,"w":0.5,"h":0.25}');
select t.eq((select (image_rect ->> 'w')::numeric from inventory_api.location_list where code = 'BOX1-S1'), 0.5, 'mark saved and listed');
select t.eq(t.err($$select inventory_api.set_location_rect((select id from inventory_api.location_list where code = 'BOX1-S1'), '{"x":2,"y":0,"w":0.1,"h":0.1}')$$),
  '23514', 'mark must be inside the photo');
select t.login(t.id('stranger'));
select t.eq(t.err($$select inventory_api.set_location_rect((select id from inventory_api.location_list where code = 'BOX1-S1'), null)$$),
  '42501', 'no profile: cannot mark');
select t.login(t.id('mentor'));
select inventory_api.save_location((select id from inventory_api.location_list where code = 'BOX1-S1'), 'BOX1-S1', 'מדף עליון', null, 'storage',
  null, null, true, null);
select t.eq((select image_rect from inventory_api.location_list where code = 'BOX1-S1'), null::jsonb, 'moving out of the parent clears the mark');
reset role;
