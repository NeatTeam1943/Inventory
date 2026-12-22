-- =============================================================================
-- 1. A part can have a photo (issue 35). It sits in its own table, so the lists
--    everyone loads stay small; a page asks for one photo at a time.
-- 2. Permanent storage can only be inside permanent storage (issue 47): a
--    cabinet can't "live" in something temporary such as a robot or a tote.
--    When a place stops being permanent, the permanent places in it follow.
--    Rows from before this rule are left alone until their type or parent changes.
-- 3. Demo parts: left and right were swapped in the shelf names (issue 44).
-- Re-runnable.
-- =============================================================================

-- 1. Photos --------------------------------------------------------------------
create table if not exists inventory.item_photos (
  item_id    bigint primary key references inventory.items (id) on delete cascade,
  image      text not null check (image ~ '^data:image/' and char_length(image) < 300000),
  updated_at timestamptz not null default now(),
  updated_by uuid
);
alter table inventory.item_photos enable row level security;
revoke all on inventory.item_photos from anon, authenticated;

create or replace view inventory_api.item_photos with (security_barrier = true) as
select p.item_id, p.image, p.updated_at from inventory.item_photos p where inventory.is_active();

create or replace function inventory_api.set_item_photo(p_item bigint, p_image text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not inventory.can_edit_item(p_item) then perform inventory.deny('עריכת החלק'); end if;
  if not exists (select 1 from inventory.items where id = p_item) then raise exception 'החלק לא נמצא' using errcode = 'P0002'; end if;
  if p_image is null then
    delete from inventory.item_photos where item_id = p_item;
  else
    insert into inventory.item_photos (item_id, image, updated_by) values (p_item, p_image, auth.uid())
    on conflict (item_id) do update set image = excluded.image, updated_at = now(), updated_by = excluded.updated_by;
  end if;
  perform inventory.audit('inventory.item_photo', 'inventory_item', p_item::text, jsonb_build_object('removed', p_image is null));
end $$;

-- 2. What can be inside what ------------------------------------------------------
create or replace function inventory.location_nesting() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.kind is not distinct from old.kind and new.parent_id is not distinct from old.parent_id then return new; end if;
  end if;
  if new.kind = 'storage' and exists (select 1 from inventory.locations p where p.id = new.parent_id and p.kind <> 'storage') then
    raise exception 'אחסון קבוע יכול להיות רק בתוך אחסון קבוע אחר' using errcode = '23514';
  end if;
  return new;
end $$;
drop trigger if exists location_nesting on inventory.locations;
create trigger location_nesting before insert or update of kind, parent_id on inventory.locations
for each row execute function inventory.location_nesting();

create or replace function inventory.location_kind_changed() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.kind = 'storage' and new.kind <> 'storage' then
    update inventory.locations set kind = new.kind where parent_id = new.id and kind = 'storage';
  end if;
  return null;
end $$;
drop trigger if exists location_kind_changed on inventory.locations;
create trigger location_kind_changed after update of kind on inventory.locations
for each row execute function inventory.location_kind_changed();

-- 3. Demo shelf names -------------------------------------------------------------
update inventory.item_homes h
set cell = case when (h.image_rect ->> 'x')::numeric < 0.5 then replace(h.cell, 'ימין', 'שמאל') else replace(h.cell, 'שמאל', 'ימין') end
where h.cell ~ '^מדף [0-9]+ (ימין|שמאל)$' and h.image_rect is not null
  and h.item_id in (select id from inventory.demo_data where kind = 'item');

revoke all on function inventory.location_nesting(), inventory.location_kind_changed() from public, anon, authenticated;
revoke all on all functions in schema inventory_api from public, anon;
grant execute on all functions in schema inventory_api to authenticated;
revoke all on all tables in schema inventory_api from anon;
grant select on all tables in schema inventory_api to authenticated;
