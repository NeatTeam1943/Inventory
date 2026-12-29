-- =============================================================================
-- Finishing a checklist when not everything is there (issue 110). A part ran out, or
-- we decided not to take it: the site warns, and p_force goes on anyway.
-- packing_items.missing = how many units of the line did not go out. They were never
-- moved, so the stock stays right, and the way home does not ask for them.
-- The functions are as in 0016 (save_packing_item: 0002) plus this.
-- Re-runnable.
-- =============================================================================
alter table inventory.packing_items add column if not exists missing numeric(12, 3) not null default 0 check (missing >= 0);

drop view if exists inventory_api.packing_items;
create view inventory_api.packing_items with (security_barrier = true) as
select pi.*, i.name as item_name, ls.code as source_code, lc.code as container_code, lc.name as container_name,
  (select coalesce(sum(ln.quantity), 0) from inventory.loans ln
   where ln.packing_item_id = pi.id and ln.item_id = pi.item_id and ln.returned_at is null) as lent
from inventory.packing_items pi
join inventory.items i on i.id = pi.item_id
left join inventory.locations ls on ls.id = pi.source_location_id
left join inventory.locations lc on lc.id = pi.container_location_id
where inventory.is_active();

-- a line counts as done when all of it is lent or missing
drop view if exists inventory_api.packing_lists;
create view inventory_api.packing_lists with (security_barrier = true) as
select pl.*,
  (select count(*) from inventory.packing_items pi where pi.list_id = pl.id) as item_count,
  (select count(*) from inventory.packing_items pi where pi.list_id = pl.id and (pi.checked or pi.quantity - pi.missing <=
     (select coalesce(sum(ln.quantity), 0) from inventory.loans ln
      where ln.packing_item_id = pi.id and ln.item_id = pi.item_id and ln.returned_at is null))) as checked_count
from inventory.packing_lists pl where inventory.is_active();

-- a new argument makes a new function, so the old ones go
drop function if exists inventory_api.set_packing_check(bigint, boolean);
drop function if exists inventory_api.set_container_check(bigint, bigint, boolean);
drop function if exists inventory_api.set_packing_status(bigint, text);

create or replace function inventory_api.set_packing_check(p_id bigint, p_checked boolean, p_force boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare
  pi inventory.packing_items;
  pl inventory.packing_lists;
  r record;
  v_left numeric;
  v_take numeric;
  v_want numeric;
  v_missing numeric := 0;
begin
  perform inventory.require_perm('inventory.move');
  select * into pi from inventory.packing_items where id = p_id for update;
  if not found then raise exception 'הפריט לא נמצא' using errcode = 'P0002'; end if;
  select * into pl from inventory.packing_lists where id = pi.list_id;
  if pl.is_template then raise exception 'זו תבנית. אורזים מרשימה של תחרות' using errcode = '22023'; end if;
  if inventory.list_locked(pl.id) then raise exception 'הרשימה נעולה' using errcode = '55000'; end if;
  if pi.checked = p_checked then return; end if;
  if pl.status <> 'packing_out' and p_checked and pi.quantity - pi.missing <= inventory.line_lent(pi.id) then
    raise exception 'הפריט הזה לא נלקח' using errcode = '22023';
  end if;

  if pl.status = 'unpacking' then
    perform inventory.unpack_item(p_id, p_checked);
  elsif pl.status = 'packing_out' and pi.container_location_id is not null then
    if p_checked then
      -- take usable units from the source (or from anywhere in storage), oldest rows first
      v_want := pi.quantity - inventory.line_lent(pi.id);   -- lent units are already out
      v_left := v_want;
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
        if not coalesce(p_force, false) then   -- the site reads the detail and offers to go on
          raise exception 'אין מספיק במקום המקור (חסרים %)', trim_scale(v_left)
            using errcode = '22023', detail = 'short:' || trim_scale(v_left);
        end if;
        v_missing := v_left;
        if v_left = v_want then   -- nothing at all to take: the line is skipped, not packed
          update inventory.packing_items set missing = v_missing where id = p_id;
          return;
        end if;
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
    missing = case when pl.status = 'packing_out' then v_missing else missing end,
    checked_by = case when p_checked then auth.uid() end, checked_at = case when p_checked then now() end
  where id = p_id;
end $$;

create or replace function inventory_api.set_container_check(p_list bigint, p_location bigint, p_checked boolean, p_force boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare v_out boolean := exists (select 1 from inventory.packing_lists where id = p_list and status = 'packing_out');
begin
  perform inventory.require_perm('inventory.move');
  if inventory.list_locked(p_list) then raise exception 'הרשימה נעולה' using errcode = '55000'; end if;
  if p_checked and not coalesce(p_force, false) and exists (select 1 from inventory.packing_items where list_id = p_list and container_location_id = p_location
                             and not checked and quantity - missing > inventory.line_lent(id)) then
    raise exception 'יש בארגז פריטים שעוד לא סומנו' using errcode = '23514';
  end if;
  update inventory.packing_containers set checked = p_checked,
    checked_by = case when p_checked then auth.uid() end, checked_at = case when p_checked then now() end
  where list_id = p_list and location_id = p_location;
  if not found then raise exception 'הארגז לא שייך לרשימה' using errcode = 'P0002'; end if;
  if v_out then   -- closing the box without them: they stay home. Opening it: they are wanted again
    update inventory.packing_items set missing = case when p_checked then greatest(quantity - inventory.line_lent(id), 0) else 0 end
    where list_id = p_list and container_location_id = p_location and not checked;
  end if;
end $$;

create or replace function inventory_api.set_packing_status(p_list bigint, p_status text, p_force boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare
  pl inventory.packing_lists;
  r record;
  v_open int;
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
  if p_status in ('packed_out', 'packed_home') or pl.status = 'unpacking' then
    select count(*) into v_open from inventory.packing_items
    where list_id = p_list and not checked and quantity - missing > inventory.line_lent(id);
    if not coalesce(p_force, false) and (v_open > 0
         or (pl.kind = 'event' and exists (select 1 from inventory.packing_containers where list_id = p_list and not checked))) then
      raise exception 'עוד לא הכל מסומן' using errcode = '23514';
    end if;
    if p_status = 'packed_out' then   -- leaving without them, so nobody looks for them on the way home
      update inventory.packing_items set missing = greatest(quantity - inventory.line_lent(id), 0) where list_id = p_list and not checked;
    end if;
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
  perform inventory.audit('inventory.packing_status', 'inventory_packing_list', p_list::text, jsonb_strip_nulls(jsonb_build_object('status', p_status, 'unticked', nullif(v_open, 0))));
end $$;

create or replace function inventory_api.lend(p_list bigint, p_item bigint, p_quantity numeric, p_borrower text, p_note text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_line bigint;
begin
  perform inventory.require_perm('inventory.pack');
  select pi.id into v_line from inventory.packing_items pi join inventory.packing_lists pl on pl.id = pi.list_id
  where pi.list_id = p_list and pi.item_id = p_item and pl.kind = 'event' and pl.status not in ('unpacking', 'unpacked')
    and pi.quantity - pi.missing - inventory.line_lent(pi.id) >= p_quantity
  order by pi.checked desc, pi.id limit 1;
  return inventory.lend_units(p_list, p_item, p_quantity, p_borrower, p_note, v_line);
end $$;

create or replace function inventory_api.lend_line(p_line bigint, p_quantity numeric, p_borrower text, p_note text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  pi inventory.packing_items;
  pl inventory.packing_lists;
begin
  perform inventory.require_perm('inventory.pack');
  select * into pi from inventory.packing_items where id = p_line for update;
  if not found then raise exception 'הפריט לא נמצא' using errcode = 'P0002'; end if;
  select * into pl from inventory.packing_lists where id = pi.list_id;
  if pl.is_template or pl.kind <> 'event' or pl.status in ('unpacking', 'unpacked') then
    raise exception 'אי אפשר להשאיל מהרשימה הזו' using errcode = '22023';
  end if;
  if p_quantity > pi.quantity - pi.missing - inventory.line_lent(pi.id) then
    raise exception 'בשורה הזו נשארו רק %', trim_scale(pi.quantity - pi.missing - inventory.line_lent(pi.id)) using errcode = '22023';
  end if;
  return inventory.lend_units(pi.list_id, pi.item_id, p_quantity, p_borrower, p_note, pi.id);
end $$;

-- a line edited before leaving is wanted again
create or replace function inventory_api.save_packing_item(
  p_id bigint, p_list bigint, p_item bigint, p_quantity numeric, p_source bigint, p_container bigint, p_cell text
) returns bigint language plpgsql security definer set search_path = '' as $$
declare v_id bigint;
begin
  perform inventory.require_perm('inventory.pack');
  if inventory.list_locked(p_list) then raise exception 'הרשימה נעולה' using errcode = '55000'; end if;
  if p_container is not null and not exists (select 1 from inventory.packing_containers where list_id = p_list and location_id = p_container) then
    raise exception 'הארגז לא שייך לרשימה' using errcode = '22023';
  end if;
  if p_id is null then
    insert into inventory.packing_items (list_id, item_id, quantity, source_location_id, container_location_id, cell)
    values (p_list, p_item, p_quantity, p_source, p_container, nullif(btrim(coalesce(p_cell, '')), '')) returning id into v_id;
  else
    update inventory.packing_items set item_id = p_item, quantity = p_quantity, missing = case when (select status from inventory.packing_lists where id = p_list) = 'packing_out' then 0 else least(missing, p_quantity) end,
      source_location_id = p_source,
      container_location_id = p_container, cell = nullif(btrim(coalesce(p_cell, '')), '')
    where id = p_id and list_id = p_list and not checked returning id into v_id;
    if v_id is null then raise exception 'הפריט לא נמצא או כבר ארוז' using errcode = 'P0002'; end if;
  end if;
  return v_id;
end $$;

revoke all on all functions in schema inventory_api from public, anon;
grant execute on all functions in schema inventory_api to authenticated;
revoke all on all tables in schema inventory_api from anon;
grant select on all tables in schema inventory_api to authenticated;
