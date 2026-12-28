-- =============================================================================
-- What is written on an area on the photo of its place (issue 95): its name, or
-- the parts that are in it now.
-- * One choice for all permanent storage: inventory.settings, key 'area_label'.
-- * A place can have its own choice (locations.area_label), which also covers
--   the areas inside it. null = like the place around it, and at the top like
--   the general choice.
-- Until someone changes it, everything shows names as before. Re-runnable.
-- =============================================================================
create table if not exists inventory.settings (
  key text primary key,
  value text not null
);
alter table inventory.settings enable row level security;
revoke all on inventory.settings from anon, authenticated;
insert into inventory.settings (key, value) values ('area_label', 'name') on conflict do nothing;

alter table inventory.locations add column if not exists area_label text;
do $$ begin
  alter table inventory.locations add constraint locations_area_label_check check (area_label in ('name', 'content'));
exception when duplicate_object then null; end $$;

create or replace view inventory_api.settings with (security_barrier = true) as
select key, value from inventory.settings where inventory.is_active();

-- As in 0013, with area_label.
create or replace view inventory_api.location_list with (security_barrier = true) as
select l.id, l.code, l.name, l.description, l.kind, l.parent_id, l.team_id, l.active,
  l.count_interval_days, l.last_counted_at, l.created_at, l.created_by,
  l.image is not null as has_image, l.thumb,
  (select coalesce(sum(s.quantity), 0) from inventory.stock s where s.location_id = l.id) as total_quantity,
  case when l.count_interval_days is not null
       then coalesce(l.last_counted_at, l.created_at) + make_interval(days => l.count_interval_days) end as next_count_due,
  inventory.can_edit_team(l.team_id) as can_edit,
  l.image_rect, l.is_project, l.area_label
from inventory.locations l where inventory.is_active();

create or replace function inventory_api.set_default_area_label(p_label text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform inventory.require_perm('inventory.manage');
  if p_label is null or p_label not in ('name', 'content') then
    raise exception 'אפשר להציג שם אזור או מה שיש בו' using errcode = '22023';
  end if;
  insert into inventory.settings (key, value) values ('area_label', p_label)
  on conflict (key) do update set value = excluded.value;
  perform inventory.audit('inventory.setting_changed', 'inventory_setting', 'area_label', jsonb_build_object('value', p_label));
end $$;

create or replace function inventory_api.set_location_area_label(p_id bigint, p_label text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not inventory.can_edit_location(p_id) then perform inventory.deny('עריכת המקום'); end if;
  if p_label not in ('name', 'content') then   -- null is fine: like the place around it
    raise exception 'אפשר להציג שם אזור או מה שיש בו' using errcode = '22023';
  end if;
  update inventory.locations set area_label = p_label where id = p_id;
  if not found then raise exception 'המקום לא נמצא' using errcode = 'P0002'; end if;
  perform inventory.audit('inventory.location_area_label', 'inventory_location', p_id::text, jsonb_build_object('value', p_label));
end $$;

revoke all on all functions in schema inventory_api from public, anon;
grant execute on all functions in schema inventory_api to authenticated;
revoke all on all tables in schema inventory_api from anon;
grant select on all tables in schema inventory_api to authenticated;
