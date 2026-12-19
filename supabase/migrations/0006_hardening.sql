-- =============================================================================
-- Hardening and speed (audit of 2026-12-19). Re-runnable, and safe for the
-- app version before it (nothing it reads or calls changes shape).
--   1. Location photos stay out of the list everyone loads. New views:
--      location_list (no photo; a small thumbnail instead) and
--      location_images (one photo at a time). The old "locations" view stays
--      for the previous app version.
--   2. An invited profile is claimed only by a confirmed email.
--   3. The "first person becomes admin" rule only applies to an empty system,
--      not to one that happens to have no active admin.
--   4. Deleting an item that has history keeps it (inactive) so the log stays.
--   5. Giving units a home and "we finished counting" are written to the log.
-- =============================================================================

-- 1. Photos --------------------------------------------------------------------
alter table inventory.locations add column if not exists thumb text;
do $$ begin
  alter table inventory.locations add constraint locations_thumb_check
    check (thumb is null or (thumb ~ '^data:image/' and char_length(thumb) < 60000));
exception when duplicate_object then null; end $$;
-- photos that are already small enough are their own thumbnail
update inventory.locations set thumb = image
where thumb is null and image ~ '^data:image/' and char_length(image) < 60000;

drop view if exists inventory_api.location_list, inventory_api.location_images;

create view inventory_api.location_list with (security_barrier = true) as
select l.id, l.code, l.name, l.description, l.kind, l.parent_id, l.team_id, l.active,
  l.count_interval_days, l.last_counted_at, l.created_at, l.created_by,
  l.image is not null as has_image, l.thumb,
  (select coalesce(sum(s.quantity), 0) from inventory.stock s where s.location_id = l.id) as total_quantity,
  case when l.count_interval_days is not null
       then coalesce(l.last_counted_at, l.created_at) + make_interval(days => l.count_interval_days) end as next_count_due,
  inventory.can_edit_team(l.team_id) as can_edit
from inventory.locations l where inventory.is_active();

create view inventory_api.location_images with (security_barrier = true) as
select l.id, l.image from inventory.locations l where inventory.is_active() and l.image is not null;

drop function if exists inventory_api.set_location_image(bigint, text);
drop function if exists inventory_api.set_location_image(bigint, text, text);
create function inventory_api.set_location_image(p_id bigint, p_image text, p_thumb text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not inventory.can_edit_location(p_id) then perform inventory.deny('עריכת המקום'); end if;
  update inventory.locations set image = p_image,
    thumb = case when p_image is null then null
                 when p_thumb is not null then p_thumb
                 when char_length(p_image) < 60000 then p_image end
  where id = p_id;
  if not found then raise exception 'המקום לא נמצא' using errcode = 'P0002'; end if;
  perform inventory.audit('inventory.location_image', 'inventory_location', p_id::text,
                          jsonb_build_object('removed', p_image is null));
end $$;

-- 2. Claim only with a confirmed email ------------------------------------------
create or replace function inventory_api.claim_my_profile() returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_uid   uuid := auth.uid();
  v_email text;
  v       uuid;
begin
  if v_uid is null then return false; end if;
  if exists (select 1 from inventory.profiles where id = v_uid and status in ('active', 'archived')) then return false; end if;
  -- an unconfirmed address proves nothing (e.g. an email/password sign-up typed with a mentor's address)
  select lower(u.email) into v_email from auth.users u where u.id = v_uid and u.email_confirmed_at is not null;
  if coalesce(v_email, '') = '' then return false; end if;
  select id into v from inventory.profiles where invited and email <> '' and lower(email) = v_email order by created_at limit 1;
  if v is null then return false; end if;
  delete from inventory.profiles where id = v_uid;   -- a join request made meanwhile gives way
  update inventory.profiles set id = v_uid, invited = false where id = v;
  perform inventory.audit('user.claimed', 'user', v_uid::text, jsonb_build_object('from', v));
  return true;
end $$;

-- 3. First admin only in an empty system ----------------------------------------
create or replace function inventory_api.request_join(p_full_name text, p_team text default null, p_note text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_uid   uuid := auth.uid();
  v_email text;
  v_cur   text;
begin
  if v_uid is null then
    raise exception 'צריך להתחבר' using errcode = '28000';
  end if;
  if inventory_api.claim_my_profile() then return 'active'; end if;
  select p.status into v_cur from inventory.profiles p where p.id = v_uid;
  if v_cur in ('active', 'archived') then
    raise exception 'כבר יש לך חשבון' using errcode = '23505';
  end if;
  if p_team is not null and not exists (select 1 from inventory.teams t where t.id = p_team) then
    raise exception 'צוות לא קיים' using errcode = '22023';
  end if;
  select u.email into v_email from auth.users u where u.id = v_uid;
  -- Only a brand-new system (nobody active at all) hands out admin to the first
  -- person in. Losing every admin later must not let a stranger take over.
  perform pg_advisory_xact_lock(hashtext('inventory.first_admin'));
  if not exists (select 1 from inventory.profiles where status = 'active') then
    insert into inventory.profiles (id, email, full_name, team, position, is_admin, status, decided_at)
    values (v_uid, coalesce(v_email, ''), btrim(p_full_name), p_team, 'mentor', true, 'active', now())
    on conflict (id) do update set full_name = excluded.full_name, team = excluded.team, position = 'mentor',
      is_admin = true, status = 'active', decided_at = now();
    perform inventory.audit('user.first_admin', 'user', v_uid::text, '{}'::jsonb);
    return 'active';
  end if;
  insert into inventory.profiles (id, email, full_name, requested_team, join_note, status)
  values (v_uid, coalesce(v_email, ''), btrim(p_full_name), p_team, nullif(btrim(coalesce(p_note, '')), ''), 'pending')
  on conflict (id) do update set
    full_name = excluded.full_name, requested_team = excluded.requested_team, join_note = excluded.join_note,
    status = 'pending', decided_by = null, decided_at = null;
  perform inventory.audit('user.join_requested', 'user', v_uid::text, jsonb_build_object('team', p_team));
  return 'pending';
end $$;

-- 4. Deleting an item with history keeps it --------------------------------------
create or replace function inventory_api.delete_item(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform inventory.require_perm('inventory.manage');
  if exists (select 1 from inventory.stock where item_id = p_id) then
    raise exception 'יש מלאי של החלק. קודם להוריד אותו, או לסמן כלא פעיל' using errcode = '23503';
  end if;
  if exists (select 1 from inventory.stock_movements where item_id = p_id) then
    -- the movement log would go with it (cascade); keep it, just hide the item
    update inventory.items set active = false, updated_at = now(), updated_by = auth.uid() where id = p_id;
  else
    delete from inventory.items where id = p_id;
  end if;
  if not found then raise exception 'החלק לא נמצא' using errcode = 'P0002'; end if;
  perform inventory.audit('inventory.item_deleted', 'inventory_item', p_id::text, '{}'::jsonb);
end $$;

-- 5. Log the two silent changes -------------------------------------------------
create or replace function inventory_api.set_stock_home(p_stock bigint, p_home bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare s inventory.stock;
begin
  perform inventory.require_perm('inventory.move');
  select * into s from inventory.stock where id = p_stock for update;
  if not found then raise exception 'השורה לא נמצאה' using errcode = 'P0002'; end if;
  if p_home is not distinct from s.home_location_id then return; end if;
  if p_home is not null and not exists (select 1 from inventory.item_homes where item_id = s.item_id and location_id = p_home) then
    raise exception 'המקום הזה הוא לא בית של החלק' using errcode = '22023';
  end if;
  delete from inventory.stock where id = p_stock;
  perform inventory.put(s.item_id, s.state_id, p_home, s.location_id, s.quantity, s.away_since, s.expected_return_at, s.away_reason, s.packing_list_id);
  perform inventory.audit('inventory.stock_home', 'inventory_item', s.item_id::text,
    jsonb_build_object('location', s.location_id, 'quantity', s.quantity, 'from_home', s.home_location_id, 'to_home', p_home));
end $$;

create or replace function inventory_api.mark_counted(p_location bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform inventory.require_perm('inventory.adjust');
  update inventory.locations set last_counted_at = now() where id = p_location;
  if not found then raise exception 'המקום לא נמצא' using errcode = 'P0002'; end if;
  perform inventory.audit('inventory.location_counted', 'inventory_location', p_location::text, '{}'::jsonb);
end $$;

-- Access --------------------------------------------------------------------------
revoke all on all functions in schema inventory_api from public, anon;
grant execute on all functions in schema inventory_api to authenticated;
revoke all on all tables in schema inventory_api from anon;
grant select on all tables in schema inventory_api to authenticated;
