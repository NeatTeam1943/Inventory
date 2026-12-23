-- =============================================================================
-- Counting per part (from the updated spec): every part can have its own "count
-- every N days". When the time comes the part is marked as needing a count until
-- someone counts it. Only a mark: moving and editing stay possible.
-- Counting a part = entering how many there are in each of its rows, in one go
-- (count_item). A part that sits in one row only is also counted by the existing
-- per-row count. The count per place (locations.count_interval_days) stays as is.
-- Re-runnable.
-- =============================================================================
alter table inventory.items add column if not exists count_interval_days int;
alter table inventory.items add column if not exists last_counted_at timestamptz;
alter table inventory.items drop constraint if exists items_count_interval_check;
alter table inventory.items add constraint items_count_interval_check
  check (count_interval_days is null or count_interval_days between 1 and 730);

-- never counted: the clock runs from when the part was added
create or replace function inventory.item_count_due(p_last timestamptz, p_created timestamptz, p_days int) returns timestamptz
language sql immutable set search_path = '' as $$
  select coalesce(p_last, p_created) + p_days * interval '24 hours';
$$;

drop view if exists inventory_api.items;
create view inventory_api.items with (security_barrier = true) as
select i.*,
  array(select t.team_id from inventory.item_teams t where t.item_id = i.id order by t.team_id) as teams,
  inventory.can_edit_item(i.id) as can_edit,
  inventory.item_count_due(i.last_counted_at, i.created_at, i.count_interval_days) as next_count_due
from inventory.items i where inventory.is_active();

-- as in 0002, plus next_count_due (dropped first: a re-run may find the longer view of 0017)
drop view if exists inventory_api.item_summary;
create view inventory_api.item_summary with (security_barrier = true) as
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
  inventory.item_count_due(i.last_counted_at, i.created_at, i.count_interval_days) as next_count_due
from inventory.items i
left join inventory.stock s on s.item_id = i.id
left join inventory.states st on st.id = s.state_id
left join inventory.locations l on l.id = s.location_id
where inventory.is_active()
group by i.id;

create or replace function inventory_api.set_item_count_interval(p_id bigint, p_days int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not inventory.can_edit_item(p_id) then perform inventory.deny('עריכת החלק'); end if;
  if p_days is not null and p_days not between 1 and 730 then
    raise exception 'ספירה כל 1 עד 730 ימים' using errcode = '22023';
  end if;
  update inventory.items set count_interval_days = p_days where id = p_id;
  if not found then raise exception 'החלק לא נמצא' using errcode = 'P0002'; end if;
  perform inventory.audit('inventory.item_count_interval', 'inventory_item', p_id::text, jsonb_build_object('days', p_days));
end $$;

-- As in 0002, except that counting the only row of a part counts the part.
create or replace function inventory_api.set_count(p_stock bigint, p_quantity numeric, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare s inventory.stock;
begin
  perform inventory.require_perm('inventory.adjust');
  select * into s from inventory.stock where id = p_stock for update;
  if not found then raise exception 'השורה לא נמצאה' using errcode = 'P0002'; end if;
  if p_quantity is null or p_quantity < 0 then raise exception 'כמות לא תקינה' using errcode = '22023'; end if;
  if not exists (select 1 from inventory.stock o where o.item_id = s.item_id and o.id <> s.id) then
    update inventory.items set last_counted_at = now() where id = s.item_id;
  end if;
  if p_quantity = s.quantity then return; end if;
  if p_quantity = 0 then
    delete from inventory.stock where id = p_stock;
  else
    update inventory.stock set quantity = p_quantity, updated_at = now(), updated_by = auth.uid() where id = p_stock;
  end if;
  perform inventory.log('count', s.item_id, p_quantity - s.quantity, s.location_id, s.location_id, s.state_id, s.state_id,
                        s.home_location_id, null, coalesce(p_note, 'ספירה: ' || s.quantity || ' -> ' || p_quantity));
  perform inventory.tidy(s.location_id);
end $$;

-- p_counts: [{"stock": row id, "was": quantity on the screen, "quantity": counted}], one for every
-- row of the part. If the stock changed since the screen was loaded, nothing is saved.
create or replace function inventory_api.count_item(p_item bigint, p_counts jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  perform inventory.require_perm('inventory.adjust');
  perform 1 from inventory.items where id = p_item for update;
  if not found then raise exception 'החלק לא נמצא' using errcode = 'P0002'; end if;
  perform 1 from inventory.stock where item_id = p_item order by id for update;
  if exists (
    select 1 from (select id, quantity from inventory.stock where item_id = p_item) s
    full join jsonb_to_recordset(coalesce(p_counts, '[]')) c(stock bigint, was numeric, quantity numeric) on c.stock = s.id
    where s.id is null or c.stock is null or c.was is distinct from s.quantity) then
    raise exception 'המלאי של החלק השתנה בזמן הספירה. סוגרים את החלון וסופרים שוב' using errcode = '55000';
  end if;
  for r in select c.stock, c.quantity from jsonb_to_recordset(coalesce(p_counts, '[]')) c(stock bigint, quantity numeric) order by c.stock loop
    perform inventory_api.set_count(r.stock, r.quantity);
  end loop;
  update inventory.items set last_counted_at = now() where id = p_item;
  perform inventory.audit('inventory.item_counted', 'inventory_item', p_item::text, coalesce(p_counts, '[]'));
end $$;

revoke all on function inventory.item_count_due(timestamptz, timestamptz, int) from public, anon;
grant execute on function inventory.item_count_due(timestamptz, timestamptz, int) to authenticated;   -- used by the views
revoke all on all functions in schema inventory_api from public, anon;
grant execute on all functions in schema inventory_api to authenticated;
revoke all on all tables in schema inventory_api from anon;
grant select on all tables in schema inventory_api to authenticated;
