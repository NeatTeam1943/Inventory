-- =============================================================================
-- Many new parts at once, from an Excel file (issue 148). Every row goes through the
-- same functions as the form of a new part, so the same permissions and the same log
-- apply. All the rows are saved, or none of them. Re-runnable.
-- =============================================================================
-- names as people compare them: "  בורג  M3 " is "בורג m3". The site does the same (src/pages/import/readRows.ts)
create or replace function inventory.same_name(p_name text) returns text
language sql immutable set search_path = '' as $$
  select lower(btrim(regexp_replace(p_name, '\s+', ' ', 'g')));
$$;
revoke all on function inventory.same_name(text) from public, anon, authenticated;
create index if not exists items_same_name_idx on inventory.items (inventory.same_name(name));

-- p_rows: [{name, description, item_type_id, teams, unit_weight_g, sku, unit_price, purchase_url, cad_url, notes,
--           count_interval_days, home, quantity}]. Returns how many parts were made.
create or replace function inventory_api.import_items(p_rows jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare
  x record;
  v_item bigint;
  v_count int := 0;
begin
  if not inventory.has_perm('inventory.edit_all') then perform inventory.require_perm('inventory.edit_team'); end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 1000 then
    raise exception 'אפשר להוסיף בין 1 ל-1000 חלקים בבת אחת' using errcode = '22023';
  end if;
  for x in select * from jsonb_to_recordset(p_rows) as r (name text, description text, item_type_id bigint, teams text[], unit_weight_g numeric,
             sku text, unit_price numeric, purchase_url text, cad_url text, notes text, count_interval_days int, home bigint, quantity numeric) loop
    begin
      -- also catches the same name twice in the file, and a part that someone added meanwhile
      if exists (select 1 from inventory.items i where inventory.same_name(i.name) = inventory.same_name(x.name)) then
        raise exception 'כבר יש חלק בשם הזה' using errcode = '23505';
      end if;
      v_item := inventory_api.save_item(null, x.name, x.description, x.item_type_id, x.unit_weight_g, x.sku, x.unit_price,
                                        x.purchase_url, x.cad_url, x.notes, x.teams, true);
      if x.count_interval_days is not null then perform inventory_api.set_item_count_interval(v_item, x.count_interval_days); end if;
      if x.home is not null then perform inventory_api.set_item_home(v_item, x.home, null, null, null); end if;
      if x.quantity is not null and x.quantity <> 0 then
        if x.home is null then raise exception 'כדי להוסיף כמות צריך לבחור בית' using errcode = '22023'; end if;
        perform inventory_api.add_stock(v_item, x.home, x.quantity, null, x.home, 'ייבוא מאקסל');
      end if;
    exception when others then   -- which row it was; nothing of the file is kept
      raise exception '%: %', coalesce(x.name, '?'), sqlerrm using errcode = sqlstate;
    end;
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

revoke all on function inventory_api.import_items(jsonb) from public, anon;
grant execute on function inventory_api.import_items(jsonb) to authenticated;
