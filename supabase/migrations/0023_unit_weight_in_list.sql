-- The list of parts also knows how much one unit weighs, to show materials
-- (filament) in grams and kilograms, and not only in units (issue 137).
create or replace view inventory_api.item_summary with (security_barrier = true) as
select i.id, i.name, i.item_type_id, i.active, i.sku,
  array(select t.team_id from inventory.item_teams t where t.item_id = i.id order by t.team_id) as teams,
  coalesce(sum(s.quantity), 0) as total,
  coalesce(sum(s.quantity) filter (where st.counts_as_usable and l.kind = 'storage'), 0) as available,
  coalesce(sum(s.quantity) filter (where l.kind = 'temporary'), 0) as in_use,
  coalesce(sum(s.quantity) filter (where l.kind = 'competition'), 0) as away_competition,
  coalesce(sum(s.quantity) filter (where not st.counts_as_usable), 0) as not_usable,
  bool_or(s.expected_return_at < current_date) as has_overdue,
  array(select distinct l2.code from inventory.item_homes h2 join inventory.locations l2 on l2.id = h2.location_id
        where h2.item_id = i.id order by l2.code) as home_codes,
  array(select distinct s3.location_id from inventory.stock s3 where s3.item_id = i.id
        union select h3.location_id from inventory.item_homes h3 where h3.item_id = i.id) as location_ids,
  array(select distinct s4.state_id from inventory.stock s4 where s4.item_id = i.id) as state_ids,
  inventory.item_count_due(i.last_counted_at, i.created_at, i.count_interval_days) as next_count_due,
  array(select distinct s5.location_id from inventory.stock s5 where s5.item_id = i.id order by s5.location_id) as stock_location_ids,
  i.unit_weight_g
from inventory.items i
left join inventory.stock s on s.item_id = i.id
left join inventory.states st on st.id = s.state_id
left join inventory.locations l on l.id = s.location_id
where inventory.is_active()
group by i.id;
