-- =============================================================================
-- Swiping between the tabs on a phone can be turned off and on for everyone
-- (issue 102): inventory.settings, key 'swipe_tabs', 'on' or 'off'. On until
-- someone changes it. Re-runnable.
-- =============================================================================
insert into inventory.settings (key, value) values ('swipe_tabs', 'on') on conflict do nothing;

create or replace function inventory_api.set_swipe_tabs(p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v text := case when p_on then 'on' else 'off' end;
begin
  perform inventory.require_perm('inventory.manage');
  if p_on is null then raise exception 'צריך לבחור אם ההחלקה פועלת' using errcode = '22023'; end if;
  insert into inventory.settings (key, value) values ('swipe_tabs', v)
  on conflict (key) do update set value = excluded.value;
  perform inventory.audit('inventory.setting_changed', 'inventory_setting', 'swipe_tabs', jsonb_build_object('value', v));
end $$;

revoke all on function inventory_api.set_swipe_tabs(boolean) from public, anon;
grant execute on function inventory_api.set_swipe_tabs(boolean) to authenticated;
