-- =============================================================================
-- Changing a part's home in one step, for example from a wall to one area on it
-- (issue 152). Before, the new home had to be added and the old one removed, and
-- a home that has stock could not be removed.
-- What was kept in the old home moves to the new one, what is out now belongs to
-- the new one, and open checklists look for the part there. Re-runnable.
-- =============================================================================
create or replace function inventory_api.move_item_home(p_item bigint, p_from bigint, p_to bigint, p_cell text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  s inventory.stock;
  v_loc bigint;
  v_new bigint;
  v_cell text := nullif(btrim(coalesce(p_cell, '')), '');
begin
  if not inventory.can_edit_item(p_item) then perform inventory.deny('עריכת החלק'); end if;
  if p_from = p_to then raise exception 'זה כבר הבית של החלק' using errcode = '22023'; end if;
  perform 1 from inventory.item_homes where item_id = p_item and location_id = p_from for update;
  if not found then raise exception 'המקום הזה הוא לא בית של החלק' using errcode = '22023'; end if;
  if not exists (select 1 from inventory.locations where id = p_to and kind = 'storage' and active) then
    raise exception 'בית של חלק חייב להיות מקום אחסון קבוע' using errcode = '22023';
  end if;

  -- the square stays behind: it was marked on the photo of the old home
  insert into inventory.item_homes (item_id, location_id, cell, notes)
  select p_item, p_to, v_cell, h.notes from inventory.item_homes h where h.item_id = p_item and h.location_id = p_from
  on conflict (item_id, location_id) do update set cell = coalesce(excluded.cell, inventory.item_homes.cell);

  for s in select * from inventory.stock
           where item_id = p_item and (home_location_id = p_from or (home_location_id is null and location_id = p_from))
           order by id for update loop
    perform inventory.require_perm('inventory.move');
    v_loc := case when s.location_id = p_from then p_to else s.location_id end;
    delete from inventory.stock where id = s.id;
    v_new := inventory.put(s.item_id, s.state_id, p_to, v_loc, s.quantity, s.away_since, s.expected_return_at, s.away_reason, s.packing_list_id);
    update inventory.stock set notes = coalesce(notes, s.notes) where id = v_new;
    if v_loc <> s.location_id then
      perform inventory.log('move', s.item_id, s.quantity, s.location_id, v_loc, s.state_id, s.state_id, p_to, null, 'הבית של החלק השתנה');
    end if;
  end loop;

  update inventory.packing_items pi set source_location_id = p_to
  from inventory.packing_lists pl
  where pl.id = pi.list_id and pi.item_id = p_item and pi.source_location_id = p_from and (pl.is_template or pl.status <> 'unpacked');

  delete from inventory.item_homes where item_id = p_item and location_id = p_from;
  perform inventory.audit('inventory.item_home_moved', 'inventory_item', p_item::text, jsonb_build_object('from', p_from, 'to', p_to));
end $$;

revoke all on function inventory_api.move_item_home(bigint, bigint, bigint, text) from public, anon;
grant execute on function inventory_api.move_item_home(bigint, bigint, bigint, text) to authenticated;
