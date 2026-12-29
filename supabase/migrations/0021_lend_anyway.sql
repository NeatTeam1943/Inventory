-- =============================================================================
-- Lending what is in our hands although the system thinks otherwise (issue 115).
-- A part that is recorded on a robot, or not at all, could not be lent. Now the
-- site says where the system thinks it is, and p_force lends it anyway: first
-- from the boxes and cabinets, then from any other place. Units that are not in
-- the stock at all are only written on the loan (loans.unrecorded).
-- The functions are as in 0016 / 0020 plus this. Re-runnable.
-- =============================================================================
alter table inventory.loans add column if not exists unrecorded numeric(12, 3) not null default 0 check (unrecorded >= 0);

drop function if exists inventory_api.lend(bigint, bigint, numeric, text, text);
drop function if exists inventory_api.lend_line(bigint, numeric, text, text);
drop function if exists inventory.lend_units(bigint, bigint, numeric, text, text, bigint);

create or replace function inventory.lend_units(p_list bigint, p_item bigint, p_quantity numeric, p_borrower text, p_note text, p_line bigint, p_force boolean)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  v_id bigint;
  v_name text := left('השאלה: ' || btrim(p_borrower), 60);
  v_loc bigint;
  v_from bigint;
  v_left numeric := p_quantity;
  v_take numeric;
  r record;
  ln inventory.packing_items;
  v_near numeric;
  v_far numeric;
  v_where text;
  v_none numeric;
begin
  select * into ln from inventory.packing_items where id = p_line;
  if p_quantity is null or p_quantity <= 0 then raise exception 'כמות חייבת להיות חיובית' using errcode = '22023'; end if;
  if coalesce(btrim(p_borrower), '') = '' then raise exception 'צריך לכתוב לאיזו קבוצה' using errcode = '22023'; end if;

  -- near: the list's boxes and the cabinets. far: a robot, a project, another box. Not what is lent already.
  select coalesce(sum(x.q) filter (where x.near), 0), coalesce(sum(x.q) filter (where not x.near), 0),
         string_agg(trim_scale(x.q) || ' ב-' || x.name, ', ' order by x.q desc, x.name) filter (where not x.near)
    into v_near, v_far, v_where
  from (select l.name, sum(s.quantity) as q,
               l.kind = 'storage' or exists (select 1 from inventory.packing_containers pc where pc.list_id = p_list and pc.location_id = l.id) as near
        from inventory.stock s join inventory.states st on st.id = s.state_id join inventory.locations l on l.id = s.location_id
        where s.item_id = p_item and st.counts_as_usable
          and not exists (select 1 from inventory.loans o where o.location_id = l.id)
        group by l.id) x;
  v_none := greatest(p_quantity - v_near - v_far, 0);
  if p_quantity > v_near and not coalesce(p_force, false) then   -- the site shows this and offers to go on
    raise exception '%', 'אין מספיק בארגזים ובארונות (חסרים ' || trim_scale(p_quantity - v_near) || ').'
        || coalesce(' במערכת רשומים גם: ' || v_where || '.', '')
        || case when v_none > 0 then ' לא רשומים במלאי בכלל: ' || trim_scale(v_none) || '.' else '' end
      using errcode = '22023', detail = 'lend_short';
  end if;

  if v_none < p_quantity then
    select id into v_loc from inventory.locations where name = v_name and kind = 'temporary' order by id limit 1;
    if v_loc is null then
      insert into inventory.locations (code, name, kind, created_by) values ('', v_name, 'temporary', auth.uid()) returning id into v_loc;
    else
      update inventory.locations set active = true where id = v_loc;
    end if;
  end if;

  -- usable units: first from the line's own box, then this list's other boxes, then the line's cabinet, then any
  -- cabinet, and after the warning also from anywhere else
  for r in select s.id, s.quantity, s.location_id from inventory.stock s
           join inventory.states st on st.id = s.state_id
           join inventory.locations l on l.id = s.location_id
           left join inventory.packing_containers pc on pc.list_id = p_list and pc.location_id = s.location_id
           where s.item_id = p_item and st.counts_as_usable and not exists (select 1 from inventory.loans o where o.location_id = s.location_id)
             and (p_force or pc.location_id is not null or l.kind = 'storage')
           order by (s.location_id is not distinct from ln.container_location_id) desc, (pc.location_id is null), (l.kind <> 'storage'),
                    (s.location_id is not distinct from ln.source_location_id) desc, s.id loop
    exit when v_left <= 0;
    v_take := least(v_left, r.quantity);
    v_from := coalesce(v_from, r.location_id);
    perform inventory_api.move_stock(r.id, v_take, v_loc, v_name, null, v_name, p_list);
    v_left := v_left - v_take;
  end loop;
  insert into inventory.loans (list_id, item_id, quantity, borrower, note, lent_by, location_id, from_location_id, packing_item_id, unrecorded)
  values (p_list, p_item, p_quantity, btrim(p_borrower), nullif(btrim(coalesce(p_note, '')), ''), auth.uid(), v_loc, v_from, p_line, v_left)
  returning id into v_id;
  return v_id;
end $$;

create or replace function inventory_api.lend(p_list bigint, p_item bigint, p_quantity numeric, p_borrower text, p_note text, p_force boolean default false)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_line bigint;
begin
  perform inventory.require_perm('inventory.pack');
  select pi.id into v_line from inventory.packing_items pi join inventory.packing_lists pl on pl.id = pi.list_id
  where pi.list_id = p_list and pi.item_id = p_item and pl.kind = 'event' and pl.status not in ('unpacking', 'unpacked')
    and pi.quantity - pi.missing - inventory.line_lent(pi.id) >= p_quantity
  order by pi.checked desc, pi.id limit 1;
  return inventory.lend_units(p_list, p_item, p_quantity, p_borrower, p_note, v_line, p_force);
end $$;

create or replace function inventory_api.lend_line(p_line bigint, p_quantity numeric, p_borrower text, p_note text, p_force boolean default false)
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
  return inventory.lend_units(pi.list_id, pi.item_id, p_quantity, p_borrower, p_note, pi.id, p_force);
end $$;

create or replace function inventory_api.return_loan(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare
  ln inventory.loans;
  v_box bigint;
  v_to bigint;
  v_left numeric;
  v_take numeric;
  r record;
  pi inventory.packing_items;
  v_status text;
begin
  perform inventory.require_perm('inventory.move');
  update inventory.loans set returned_at = now(), returned_by = auth.uid()
  where id = p_id and returned_at is null returning * into ln;
  if not found then raise exception 'ההשאלה לא נמצאה או כבר הוחזרה' using errcode = 'P0002'; end if;
  if ln.location_id is null then return; end if;   -- a loan from before 0013: the stock never moved

  select pc.location_id into v_box from inventory.packing_containers pc join inventory.packing_lists pl on pl.id = pc.list_id
  where pc.list_id = ln.list_id and pc.location_id = ln.from_location_id and pl.status <> 'unpacked';
  -- lent out of a checklist line: back to where the rest of that line is now
  select * into pi from inventory.packing_items where id = ln.packing_item_id;
  if pi.id is not null then
    select status into v_status from inventory.packing_lists where id = pi.list_id;
    v_box := case when v_status = 'unpacked' or (v_status = 'packing_out' and not pi.checked) or (v_status = 'unpacking' and pi.checked)
                  then null else pi.container_location_id end;
  end if;
  -- taken off a robot or a project: back to it
  if pi.id is null and v_box is null then
    select id into v_box from inventory.locations where id = ln.from_location_id and kind = 'temporary';
  end if;
  v_left := ln.quantity - ln.unrecorded;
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

revoke all on function inventory.lend_units(bigint, bigint, numeric, text, text, bigint, boolean) from public, anon, authenticated;
revoke all on all functions in schema inventory_api from public, anon;
grant execute on all functions in schema inventory_api to authenticated;
