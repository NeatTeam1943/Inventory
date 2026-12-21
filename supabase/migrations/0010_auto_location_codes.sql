-- =============================================================================
-- Place codes are an internal detail (issue 27): people give a place only a
-- name, and the database makes up its code (L<id>) when none is given. An
-- edit that sends no code keeps the old one. Existing codes stay as they are.
-- Re-runnable.
-- =============================================================================
create or replace function inventory.location_auto_code() returns trigger
language plpgsql set search_path = '' as $$
begin
  if coalesce(btrim(new.code), '') = '' then
    new.code := case when tg_op = 'UPDATE' then old.code else 'L' || new.id end;
  end if;
  return new;
end $$;

drop trigger if exists location_auto_code on inventory.locations;
create trigger location_auto_code before insert or update of code on inventory.locations
for each row execute function inventory.location_auto_code();
