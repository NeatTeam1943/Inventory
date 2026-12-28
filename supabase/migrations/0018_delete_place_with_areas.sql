-- Deleting a place deletes the areas inside it too (issue 92). Until now they lost their
-- parent and turned into main places ("אזור 1", "אזור 2"…) in the places list.
-- Nothing is deleted while there is stock in the place or in any of its areas; a place with
-- history is only switched off, and so are the places around it, so it stays inside them.
create or replace function inventory_api.delete_location(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_ids bigint[];
  v_keep bigint[];
begin
  perform inventory.require_perm('inventory.manage');
  with recursive down as (
    select p_id as id union select c.id from inventory.locations c join down d on c.parent_id = d.id)
  select array_agg(id) into v_ids from down;
  if exists (select 1 from inventory.stock where location_id = any (v_ids) or home_location_id = any (v_ids)) then
    raise exception 'יש מלאי במקום הזה או באזורים שבתוכו. קודם להעביר אותו' using errcode = '23503';
  end if;
  with recursive keep as (
    select l.id, l.parent_id from inventory.locations l where l.id = any (v_ids)
      and exists (select 1 from inventory.stock_movements m where m.from_location_id = l.id or m.to_location_id = l.id)
    union
    select l.id, l.parent_id from inventory.locations l join keep k on l.id = k.parent_id where l.id = any (v_ids))
  select coalesce(array_agg(id), '{}') into v_keep from keep;
  update inventory.locations set active = false where id = any (v_keep);   -- keep history
  delete from inventory.locations where id = any (v_ids) and id <> all (v_keep);
  perform inventory.audit('inventory.location_deleted', 'inventory_location', p_id::text,
    jsonb_build_object('areas', cardinality(v_ids) - 1));
end $$;
