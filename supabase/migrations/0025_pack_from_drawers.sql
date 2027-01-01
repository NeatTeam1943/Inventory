-- =============================================================================
-- A checklist line that is taken from a cabinet also takes what is in the areas and
-- drawers inside it, the way the rest of the site treats a place (issue 157). Before,
-- parts that were moved into a drawer of the cabinet were "missing" when ticked.
-- Unticking puts every unit back in the place it was taken from.
-- set_packing_check is as in 0022 plus this. Re-runnable.
-- =============================================================================
-- the place itself, and all the permanent storage inside it
create or replace function inventory.cabinet_places(p_location bigint) returns setof bigint
language sql stable security definer set search_path = '' as $$
  with recursive down as (
    select p_location as id where p_location is not null
    union
    select l.id from inventory.locations l join down d on l.parent_id = d.id where l.kind = 'storage')
  select id from down;
$$;
revoke all on function inventory.cabinet_places(bigint) from public, anon, authenticated;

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
  v_place bigint;
  m record;
  v_part numeric;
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
  elsif pl.status = 'packing_out' then
    v_place := inventory.line_place(p_id);
    if p_checked then
      if v_place is null then v_place := inventory.make_loose_place(pl.id); end if;
      -- take usable units from the source (or from anywhere in storage), oldest rows first
      v_want := pi.quantity - inventory.line_lent(pi.id);   -- lent units are already out
      v_left := v_want;
      for r in select s.id, s.quantity from inventory.stock s
               join inventory.states st on st.id = s.state_id
               join inventory.locations l on l.id = s.location_id
               where s.item_id = pi.item_id and st.counts_as_usable
                 and (s.location_id in (select inventory.cabinet_places(pi.source_location_id)) or (pi.source_location_id is null and l.kind = 'storage'))
               order by (s.location_id is not distinct from pi.source_location_id) desc, s.id loop
        exit when v_left <= 0;
        v_take := least(v_left, r.quantity);
        perform inventory_api.move_stock(r.id, v_take, v_place, 'אריזה: ' || pl.name,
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
          perform inventory.drop_empty_loose_place(pl.id);
          return;
        end if;
      end if;
    else
      -- each unit back to the place it was taken from: the log says which, written at the moment of the tick
      v_left := pi.quantity;
      for m in select sm.from_location_id, sm.home_location_id, sm.to_state_id, sm.quantity from inventory.stock_movements sm
               join inventory.locations l on l.id = sm.from_location_id and l.active
               where sm.item_id = pi.item_id and sm.packing_list_id = pl.id and sm.at = pi.checked_at and sm.to_location_id = v_place
               order by sm.id loop
        v_part := least(v_left, m.quantity);
        for r in select s.id, s.quantity, s.home_location_id from inventory.stock s
                 where s.item_id = pi.item_id and s.location_id = v_place and s.packing_list_id = pl.id and s.state_id = m.to_state_id
                 order by (s.home_location_id is not distinct from m.home_location_id) desc, s.id loop
          exit when v_part <= 0;
          v_take := least(v_part, r.quantity);
          -- taken from its home: to its home, also if that was changed meanwhile
          perform inventory_api.move_stock(r.id, v_take,
            case when m.from_location_id = m.home_location_id then coalesce(r.home_location_id, m.from_location_id) else m.from_location_id end,
            'ביטול אריזה: ' || pl.name);
          v_part := v_part - v_take;
          v_left := v_left - v_take;
        end loop;
      end loop;
      -- and anything the log doesn't tell about
      for r in select s.id, s.quantity from inventory.stock s
               where s.item_id = pi.item_id and s.location_id = v_place and s.packing_list_id = pl.id
               order by s.id loop
        exit when v_left <= 0;
        v_take := least(v_left, r.quantity);
        perform inventory_api.move_stock(r.id, v_take,
          coalesce(pi.source_location_id, (select home_location_id from inventory.stock where id = r.id)),
          'ביטול אריזה: ' || pl.name);
        v_left := v_left - v_take;
      end loop;
      perform inventory.drop_empty_loose_place(pl.id);
    end if;
  end if;

  update inventory.packing_items set checked = p_checked,
    missing = case when pl.status = 'packing_out' then v_missing else missing end,
    checked_by = case when p_checked then auth.uid() end, checked_at = case when p_checked then now() end
  where id = p_id;
end $$;

revoke all on function inventory_api.set_packing_check(bigint, boolean, boolean) from public, anon;
grant execute on function inventory_api.set_packing_check(bigint, boolean, boolean) to authenticated;
