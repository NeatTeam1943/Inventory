-- =============================================================================
-- Two checklists from the updated spec, where a tick sends a part home:
-- 1. Unpacking in the workshop: a third round of a competition list
--    (packed_home -> unpacking -> unpacked). The one-button way
--    (packed_home -> unpacked) stays.
-- 2. A return checklist made from a temporary place (robot, project): one line
--    for every part and home in it. It is a packing list of kind 'return' that
--    starts in the unpacking round. Anyone who may move parts can use it.
-- Unticking puts the same units back. Re-runnable.
-- =============================================================================
alter table inventory.packing_lists add column if not exists kind text not null default 'event';
alter table inventory.packing_lists drop constraint if exists packing_lists_kind_check;
alter table inventory.packing_lists add constraint packing_lists_kind_check check (kind in ('event', 'return'));
alter table inventory.packing_lists drop constraint if exists packing_lists_status_check;
alter table inventory.packing_lists add constraint packing_lists_status_check
  check (status in ('packing_out', 'packed_out', 'packing_home', 'packed_home', 'unpacking', 'unpacked'));

drop view if exists inventory_api.packing_lists;
create view inventory_api.packing_lists with (security_barrier = true) as
select pl.*,
  (select count(*) from inventory.packing_items pi where pi.list_id = pl.id) as item_count,
  (select count(*) from inventory.packing_items pi where pi.list_id = pl.id and pi.checked) as checked_count
from inventory.packing_lists pl where inventory.is_active();

-- Tick / untick one line in the unpacking round ---------------------------------------
create or replace function inventory.unpack_item(p_id bigint, p_checked boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  pi inventory.packing_items;
  pl inventory.packing_lists;
  r record;
  v_left numeric;
  v_take numeric;
  v_home bigint;
begin
  select * into pi from inventory.packing_items where id = p_id;
  select * into pl from inventory.packing_lists where id = pi.list_id;
  if pi.container_location_id is null then return; end if;
  v_left := pi.quantity;
  if p_checked then
    -- units that belong where this line says come first. Fewer units than the line
    -- says is fine: the rest was lent, used up or already moved.
    for r in select s.id, s.quantity, s.home_location_id from inventory.stock s
             where s.item_id = pi.item_id and s.location_id = pi.container_location_id
               and s.home_location_id is distinct from s.location_id
             order by (s.home_location_id is not distinct from pi.source_location_id) desc,
                      (s.packing_list_id is not distinct from pl.id) desc, s.id loop
      exit when v_left <= 0;
      v_home := coalesce(r.home_location_id, pi.source_location_id);
      if v_home is null then
        raise exception 'לחלק הזה אין מקום קבוע. בוחרים לו בית בדף החלק, ואז מסמנים' using errcode = '22023';
      end if;
      v_take := least(v_left, r.quantity);
      perform inventory_api.move_stock(r.id, v_take, v_home, 'פריקה: ' || pl.name, null, null, pl.id);
      v_left := v_left - v_take;
    end loop;
  else
    -- what the tick moved is in the log, written at the moment of the tick
    for r in select m.to_location_id, m.to_state_id, m.quantity from inventory.stock_movements m
             where m.item_id = pi.item_id and m.packing_list_id = pl.id and m.at = pi.checked_at
               and m.from_location_id = pi.container_location_id and m.to_location_id is distinct from m.from_location_id loop
      update inventory.locations set active = true where id = pi.container_location_id and not active;
      v_left := r.quantity;
      for v_home, v_take in select s.id, s.quantity from inventory.stock s
               where s.item_id = pi.item_id and s.location_id = r.to_location_id and s.state_id = r.to_state_id
               order by (s.home_location_id is not distinct from r.to_location_id) desc, s.id loop
        exit when v_left <= 0;
        perform inventory_api.move_stock(v_home, least(v_left, v_take), pi.container_location_id, 'ביטול פריקה: ' || pl.name, null, pl.name, pl.id);
        v_left := v_left - least(v_left, v_take);
      end loop;
    end loop;
  end if;
end $$;

-- As in 0002, plus the unpacking round.
create or replace function inventory_api.set_packing_check(p_id bigint, p_checked boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  pi inventory.packing_items;
  pl inventory.packing_lists;
  r record;
  v_left numeric;
  v_take numeric;
begin
  perform inventory.require_perm('inventory.move');
  select * into pi from inventory.packing_items where id = p_id for update;
  if not found then raise exception 'הפריט לא נמצא' using errcode = 'P0002'; end if;
  select * into pl from inventory.packing_lists where id = pi.list_id;
  if pl.is_template then raise exception 'זו תבנית. אורזים מרשימה של תחרות' using errcode = '22023'; end if;
  if inventory.list_locked(pl.id) then raise exception 'הרשימה נעולה' using errcode = '55000'; end if;
  if pi.checked = p_checked then return; end if;

  if pl.status = 'unpacking' then
    perform inventory.unpack_item(p_id, p_checked);
  elsif pl.status = 'packing_out' and pi.container_location_id is not null then
    if p_checked then
      -- take usable units from the source (or from anywhere in storage), oldest rows first
      v_left := pi.quantity;
      for r in select s.id, s.quantity from inventory.stock s
               join inventory.states st on st.id = s.state_id
               join inventory.locations l on l.id = s.location_id
               where s.item_id = pi.item_id and st.counts_as_usable
                 and (s.location_id = pi.source_location_id or (pi.source_location_id is null and l.kind = 'storage'))
               order by s.id loop
        exit when v_left <= 0;
        v_take := least(v_left, r.quantity);
        perform inventory_api.move_stock(r.id, v_take, pi.container_location_id, 'אריזה: ' || pl.name,
                                         coalesce(pl.return_date, pl.event_date), pl.name, pl.id);
        v_left := v_left - v_take;
      end loop;
      if v_left > 0 then
        raise exception 'אין מספיק במקום המקור (חסרים %)', v_left using errcode = '22023';
      end if;
    else
      -- put back what this list put in the container
      v_left := pi.quantity;
      for r in select s.id, s.quantity from inventory.stock s
               where s.item_id = pi.item_id and s.location_id = pi.container_location_id and s.packing_list_id = pl.id
               order by s.id loop
        exit when v_left <= 0;
        v_take := least(v_left, r.quantity);
        perform inventory_api.move_stock(r.id, v_take,
          coalesce(pi.source_location_id, (select home_location_id from inventory.stock where id = r.id)),
          'ביטול אריזה: ' || pl.name);
        v_left := v_left - v_take;
      end loop;
    end if;
  end if;

  update inventory.packing_items set checked = p_checked,
    checked_by = case when p_checked then auth.uid() end, checked_at = case when p_checked then now() end
  where id = p_id;
end $$;

-- packing_out -> packed_out -> packing_home -> packed_home -> (unpacking ->) unpacked
create or replace function inventory_api.set_packing_status(p_list bigint, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  pl inventory.packing_lists;
  r record;
begin
  select * into pl from inventory.packing_lists where id = p_list for update;
  perform inventory.require_perm(case when pl.kind = 'return' then 'inventory.move' else 'inventory.pack' end);
  if pl.id is null then raise exception 'הרשימה לא נמצאה' using errcode = 'P0002'; end if;
  if pl.is_template then raise exception 'זו תבנית' using errcode = '22023'; end if;
  if not ((pl.status, p_status) in (('packing_out', 'packed_out'), ('packed_out', 'packing_out'),
                                    ('packed_out', 'packing_home'), ('packing_home', 'packed_home'),
                                    ('packed_home', 'packing_home'), ('packed_home', 'unpacked'),
                                    ('packed_home', 'unpacking'), ('unpacking', 'unpacked'))) then
    raise exception 'אי אפשר לעבור מ-% ל-%', pl.status, p_status using errcode = '22023';
  end if;
  if (p_status in ('packed_out', 'packed_home') or pl.status = 'unpacking') and (
       exists (select 1 from inventory.packing_items where list_id = p_list and not checked)
    or (pl.kind = 'event' and exists (select 1 from inventory.packing_containers where list_id = p_list and not checked))) then
    raise exception 'עוד לא הכל מסומן' using errcode = '23514';
  end if;
  if (pl.status, p_status) in (('packed_out', 'packing_home'), ('packed_home', 'unpacking')) then
    -- "reset the checklist" for the next round
    update inventory.packing_items set checked = false, checked_by = null, checked_at = null where list_id = p_list;
    update inventory.packing_containers set checked = false, checked_by = null, checked_at = null where list_id = p_list;
  end if;
  update inventory.packing_lists set status = p_status, status_changed_by = auth.uid(), status_changed_at = now() where id = p_list;
  if p_status = 'unpacked' then
    for r in select pc.location_id from inventory.packing_containers pc where pc.list_id = p_list order by pc.location_id desc loop
      -- a box is emptied, also of what was never on the list. A robot is not: parts
      -- put on it after the checklist was made stay on it.
      if pl.kind = 'event' then perform inventory_api.return_location_home(r.location_id, 'פריקה: ' || pl.name); end if;
      perform inventory.tidy(r.location_id);
    end loop;
  end if;
  perform inventory.audit('inventory.packing_status', 'inventory_packing_list', p_list::text, jsonb_build_object('status', p_status));
end $$;

-- Return checklists ---------------------------------------------------------------------
-- Returns the open checklist of this place when there is one, so two people share it.
create or replace function inventory_api.create_return_list(p_location bigint) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  l inventory.locations;
  v_id bigint;
  v_places bigint[];
begin
  perform inventory.require_perm('inventory.move');
  select * into l from inventory.locations where id = p_location for update;
  if not found then raise exception 'המקום לא נמצא' using errcode = 'P0002'; end if;
  if l.kind <> 'temporary' then raise exception 'צ׳קליסט החזרה הוא רק למיקום זמני' using errcode = '22023'; end if;
  select pl.id into v_id from inventory.packing_lists pl join inventory.packing_containers pc on pc.list_id = pl.id
  where pl.kind = 'return' and pl.status = 'unpacking' and pc.location_id = p_location order by pl.id limit 1;
  if v_id is not null then return v_id; end if;

  with recursive down as (
    select p_location as id union select c.id from inventory.locations c join down d on c.parent_id = d.id)
  select array_agg(id) into v_places from down;
  if not exists (select 1 from inventory.stock s where s.location_id = any (v_places)
                   and s.home_location_id is not null and s.home_location_id <> s.location_id) then
    raise exception 'אין כאן מה להחזיר' using errcode = '22023';
  end if;
  insert into inventory.packing_lists (name, kind, status, status_changed_by, status_changed_at, created_by)
  values (left('החזרה: ' || l.name, 80), 'return', 'unpacking', auth.uid(), now(), auth.uid()) returning id into v_id;
  insert into inventory.packing_containers (list_id, location_id)
  select v_id, p_location union
  select v_id, s.location_id from inventory.stock s where s.location_id = any (v_places)
    and s.home_location_id is not null and s.home_location_id <> s.location_id;
  insert into inventory.packing_items (list_id, item_id, quantity, source_location_id, container_location_id, sort)
  select v_id, s.item_id, sum(s.quantity), s.home_location_id, s.location_id,
         row_number() over (order by s.home_location_id, i.name)
  from inventory.stock s join inventory.items i on i.id = s.item_id
  where s.location_id = any (v_places) and s.home_location_id is not null and s.home_location_id <> s.location_id
  group by s.item_id, i.name, s.home_location_id, s.location_id;
  perform inventory.audit('inventory.return_list', 'inventory_packing_list', v_id::text, jsonb_build_object('location', p_location));
  return v_id;
end $$;

-- As in 0002, plus: a return checklist can be dropped at any point. What was ticked is already home.
create or replace function inventory_api.delete_packing_list(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_return boolean := exists (select 1 from inventory.packing_lists where id = p_id and kind = 'return');
  v_places bigint[];
  v_loc bigint;
begin
  perform inventory.require_perm(case when v_return then 'inventory.move' else 'inventory.pack' end);
  if not v_return and exists (select 1 from inventory.packing_items where list_id = p_id and checked) then
    raise exception 'יש פריטים ארוזים. קודם לבטל את הסימון' using errcode = '23503';
  end if;
  select array_agg(location_id order by location_id desc) into v_places from inventory.packing_containers where list_id = p_id;
  delete from inventory.packing_lists where id = p_id;
  if v_return then
    foreach v_loc in array coalesce(v_places, '{}') loop perform inventory.tidy(v_loc); end loop;
  end if;
end $$;

revoke all on function inventory.unpack_item(bigint, boolean) from public, anon, authenticated;
revoke all on all functions in schema inventory_api from public, anon;
grant execute on all functions in schema inventory_api to authenticated;
revoke all on all tables in schema inventory_api from anon;
grant select on all tables in schema inventory_api to authenticated;
