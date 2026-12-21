-- =============================================================================
-- Storage spots inside a place, marked on its photo (feedback #3 / issue 15).
-- A location that is "inside" another (parent_id) can have a rectangle on the
-- parent's photo (image_rect, fractions 0..1 like item_homes.image_rect). The
-- parent's page shows these squares; tapping one opens that inner place.
-- Moving a place to another parent clears its mark. Re-runnable.
-- =============================================================================
alter table inventory.locations add column if not exists image_rect jsonb;
do $$ begin
  alter table inventory.locations add constraint locations_image_rect_check check (image_rect is null or (
    jsonb_typeof(image_rect) = 'object'
    and (image_rect ->> 'x')::numeric between 0 and 1 and (image_rect ->> 'y')::numeric between 0 and 1
    and (image_rect ->> 'w')::numeric between 0 and 1 and (image_rect ->> 'h')::numeric between 0 and 1));
exception when duplicate_object then null; end $$;

create or replace function inventory.location_parent_changed() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.parent_id is distinct from old.parent_id then new.image_rect := null; end if;
  return new;
end $$;
drop trigger if exists location_parent_changed on inventory.locations;
create trigger location_parent_changed before update of parent_id on inventory.locations
for each row execute function inventory.location_parent_changed();

drop view if exists inventory_api.location_list;
create view inventory_api.location_list with (security_barrier = true) as
select l.id, l.code, l.name, l.description, l.kind, l.parent_id, l.team_id, l.active,
  l.count_interval_days, l.last_counted_at, l.created_at, l.created_by,
  l.image is not null as has_image, l.thumb,
  (select coalesce(sum(s.quantity), 0) from inventory.stock s where s.location_id = l.id) as total_quantity,
  case when l.count_interval_days is not null
       then coalesce(l.last_counted_at, l.created_at) + make_interval(days => l.count_interval_days) end as next_count_due,
  inventory.can_edit_team(l.team_id) as can_edit,
  l.image_rect
from inventory.locations l where inventory.is_active();

create or replace function inventory_api.set_location_rect(p_id bigint, p_rect jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not inventory.can_edit_location(p_id) then perform inventory.deny('עריכת המקום'); end if;
  if p_rect is not null and (select parent_id from inventory.locations where id = p_id) is null then
    raise exception 'אפשר לסמן רק מקום שנמצא בתוך מקום אחר' using errcode = '23514';
  end if;
  update inventory.locations set image_rect = p_rect where id = p_id;
  if not found then raise exception 'המקום לא נמצא' using errcode = 'P0002'; end if;
  perform inventory.audit('inventory.location_marked', 'inventory_location', p_id::text, jsonb_build_object('rect', p_rect));
end $$;

revoke all on all functions in schema inventory_api from public, anon;
grant execute on all functions in schema inventory_api to authenticated;
revoke all on all tables in schema inventory_api from anon;
grant select on all tables in schema inventory_api to authenticated;
