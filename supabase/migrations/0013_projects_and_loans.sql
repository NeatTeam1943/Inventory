-- =============================================================================
-- From the comparison with the updated spec (2026-12-23):
-- 1. A temporary place can be marked as a project: it stays in the lists when
--    it empties, and so do the areas inside it.
-- 2. Moving everything out of a place also takes what is in its inner areas.
-- 3. A loan really moves the units out, to a temporary place named after the
--    borrower, so they don't show as available. Returning the loan brings them
--    back. Loans from before this keep working as a plain note (location_id is
--    null) and no recorded stock is changed here.
-- Re-runnable.
-- =============================================================================

-- 1. Projects --------------------------------------------------------------------
alter table inventory.locations add column if not exists is_project boolean not null default false;

create or replace view inventory_api.location_list with (security_barrier = true) as
select l.id, l.code, l.name, l.description, l.kind, l.parent_id, l.team_id, l.active,
  l.count_interval_days, l.last_counted_at, l.created_at, l.created_by,
  l.image is not null as has_image, l.thumb,
  (select coalesce(sum(s.quantity), 0) from inventory.stock s where s.location_id = l.id) as total_quantity,
  case when l.count_interval_days is not null
       then coalesce(l.last_counted_at, l.created_at) + make_interval(days => l.count_interval_days) end as next_count_due,
  inventory.can_edit_team(l.team_id) as can_edit,
  l.image_rect, l.is_project
from inventory.locations l where inventory.is_active();

create or replace function inventory_api.set_location_project(p_id bigint, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not inventory.can_edit_location(p_id) then perform inventory.deny('עריכת המקום'); end if;
  if p_on and not exists (select 1 from inventory.locations where id = p_id and kind = 'temporary') then
    raise exception 'רק מיקום זמני יכול להיות פרויקט' using errcode = '23514';
  end if;
  update inventory.locations set is_project = coalesce(p_on, false) where id = p_id;
  if not found then raise exception 'המקום לא נמצא' using errcode = 'P0002'; end if;
  perform inventory.audit('inventory.location_project', 'inventory_location', p_id::text, jsonb_build_object('on', p_on));
end $$;

-- As in 0002, except that a project, and any place inside one, stays active.
create or replace function inventory.tidy(p_loc bigint) returns void
language sql security definer set search_path = '' as $$
  update inventory.locations l set active = false
  where l.id = p_loc and l.active and l.kind in ('temporary', 'competition')
    and not exists (select 1 from inventory.stock s where s.location_id = l.id)
    and not exists (select 1 from inventory.locations c where c.parent_id = l.id and c.active)
    and not exists (select 1 from inventory.packing_containers pc join inventory.packing_lists pl on pl.id = pc.list_id
                    where pc.location_id = l.id and pl.status <> 'unpacked' and not pl.is_template)
    and not exists (
      with recursive up as (
        select x.id, x.parent_id, x.kind, x.is_project from inventory.locations x where x.id = p_loc
        union
        select x.id, x.parent_id, x.kind, x.is_project from inventory.locations x join up on x.id = up.parent_id)
      select 1 from up where up.is_project and up.kind = 'temporary');
$$;

-- 2. Move a whole place, inner areas included ---------------------------------------
-- When the target is itself inside p_from (cabinet -> its own shelf), only what
-- lies directly in p_from moves; the other shelves keep their content.
create or replace function inventory_api.move_location(
  p_from bigint, p_to bigint, p_expected_return date default null, p_reason text default null, p_note text default null
) returns int language plpgsql security definer set search_path = '' as $$
declare
  r record;
  n int := 0;
  v_places bigint[];   -- p_from first, deeper places later
  v_loc bigint;
begin
  perform inventory.require_perm('inventory.move');
  if p_from = p_to then raise exception 'זה אותו מקום' using errcode = '22023'; end if;
  with recursive down as (
    select l.id, 0 as depth from inventory.locations l where l.id = p_from
    union all
    select c.id, d.depth + 1 from inventory.locations c join down d on c.parent_id = d.id)
  select array_agg(id order by depth, id) into v_places from down;
  if p_to = any (v_places) then v_places := array[p_from]; end if;

  -- units in a cabinet with no home: the cabinet becomes their home, so they must come back
  for r in select s.id, s.item_id, s.location_id from inventory.stock s join inventory.locations l on l.id = s.location_id
           where s.location_id = any (v_places) and l.kind = 'storage' and s.home_location_id is null order by s.id loop
    insert into inventory.item_homes (item_id, location_id) values (r.item_id, r.location_id) on conflict do nothing;
    perform inventory_api.set_stock_home(r.id, r.location_id);
  end loop;
  for r in select id, quantity from inventory.stock where location_id = any (v_places) order by id loop
    perform inventory_api.move_stock(r.id, r.quantity, p_to, p_note, p_expected_return, p_reason, null);
    n := n + 1;
  end loop;
  -- inner places first, so an emptied outer one can follow
  for v_loc in select u.id from unnest(v_places) with ordinality u(id, ord) order by u.ord desc loop
    perform inventory.tidy(v_loc);
  end loop;
  return n;
end $$;

-- 3. Loans ------------------------------------------------------------------------
-- location_id: where the lent units are listed. from_location_id: where they were taken from.
alter table inventory.loans add column if not exists location_id bigint references inventory.locations (id) on delete set null;
alter table inventory.loans add column if not exists from_location_id bigint references inventory.locations (id) on delete set null;

create or replace function inventory_api.lend(p_list bigint, p_item bigint, p_quantity numeric, p_borrower text, p_note text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  v_id bigint;
  v_name text := left('השאלה: ' || btrim(p_borrower), 60);
  v_loc bigint;
  v_from bigint;
  v_left numeric := p_quantity;
  v_take numeric;
  r record;
begin
  perform inventory.require_perm('inventory.pack');
  if p_quantity is null or p_quantity <= 0 then raise exception 'כמות חייבת להיות חיובית' using errcode = '22023'; end if;
  if coalesce(btrim(p_borrower), '') = '' then raise exception 'צריך לכתוב לאיזו קבוצה' using errcode = '22023'; end if;

  select id into v_loc from inventory.locations where name = v_name and kind = 'temporary' order by id limit 1;
  if v_loc is null then
    insert into inventory.locations (code, name, kind, created_by) values ('', v_name, 'temporary', auth.uid()) returning id into v_loc;
  else
    update inventory.locations set active = true where id = v_loc;
  end if;

  -- usable units: first from this list's boxes, then from the cabinets
  for r in select s.id, s.quantity, s.location_id from inventory.stock s
           join inventory.states st on st.id = s.state_id
           join inventory.locations l on l.id = s.location_id
           left join inventory.packing_containers pc on pc.list_id = p_list and pc.location_id = s.location_id
           where s.item_id = p_item and st.counts_as_usable and (pc.location_id is not null or l.kind = 'storage')
           order by (pc.location_id is null), s.id loop
    exit when v_left <= 0;
    v_take := least(v_left, r.quantity);
    v_from := coalesce(v_from, r.location_id);
    perform inventory_api.move_stock(r.id, v_take, v_loc, v_name, null, v_name, p_list);
    v_left := v_left - v_take;
  end loop;
  if v_left > 0 then
    raise exception 'אין מספיק בארגזים ובארונות (חסרים %)', v_left using errcode = '22023';
  end if;

  insert into inventory.loans (list_id, item_id, quantity, borrower, note, lent_by, location_id, from_location_id)
  values (p_list, p_item, p_quantity, btrim(p_borrower), nullif(btrim(coalesce(p_note, '')), ''), auth.uid(), v_loc, v_from)
  returning id into v_id;
  return v_id;
end $$;

-- Back to the box it came from while the list is still in use; otherwise home.
create or replace function inventory_api.return_loan(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare
  ln inventory.loans;
  v_box bigint;
  v_to bigint;
  v_left numeric;
  v_take numeric;
  r record;
begin
  perform inventory.require_perm('inventory.move');
  update inventory.loans set returned_at = now(), returned_by = auth.uid()
  where id = p_id and returned_at is null returning * into ln;
  if not found then raise exception 'ההשאלה לא נמצאה או כבר הוחזרה' using errcode = 'P0002'; end if;
  if ln.location_id is null then return; end if;   -- a loan from before 0013: the stock never moved

  select pc.location_id into v_box from inventory.packing_containers pc join inventory.packing_lists pl on pl.id = pc.list_id
  where pc.list_id = ln.list_id and pc.location_id = ln.from_location_id and pl.status <> 'unpacked';
  v_left := ln.quantity;
  for r in select id, quantity, home_location_id from inventory.stock
           where item_id = ln.item_id and location_id = ln.location_id order by id loop
    exit when v_left <= 0;
    v_to := coalesce(v_box, r.home_location_id, ln.from_location_id);
    continue when v_to is null;
    update inventory.locations set active = true where id = v_to and not active;
    v_take := least(v_left, r.quantity);
    perform inventory_api.move_stock(r.id, v_take, v_to, 'חזר מהשאלה: ' || ln.borrower);
    v_left := v_left - v_take;
  end loop;
end $$;

revoke all on function inventory.tidy(bigint) from public, anon, authenticated;
revoke all on all functions in schema inventory_api from public, anon;
grant execute on all functions in schema inventory_api to authenticated;
revoke all on all tables in schema inventory_api from anon;
grant select on all tables in schema inventory_api to authenticated;
