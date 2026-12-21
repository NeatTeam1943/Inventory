-- =============================================================================
-- Feedback reaches GitHub right away. When a feedback row is saved, the
-- database asks GitHub (repository_dispatch "feedback") to run
-- .github/workflows/feedback.yml now instead of at its next 5-minute check.
-- The GitHub token lives in Supabase Vault ('teamlay_github_token'); the
-- deploy workflow copies it there from the repository secret
-- TEAMLAY_GITHUB_TOKEN (scripts/sync-vault.sh). With no token, or if the
-- call fails, nothing breaks: the 5-minute schedule still picks it up.
-- Re-runnable.
-- =============================================================================
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net with schema extensions;
  end if;
end $$;

create or replace function inventory.feedback_notify() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_token text;
  v_repo  text;
begin
  begin
    select decrypted_secret into v_token from vault.decrypted_secrets where name = 'teamlay_github_token';
    select decrypted_secret into v_repo from vault.decrypted_secrets where name = 'teamlay_github_repo';
    if coalesce(v_token, '') = '' then return new; end if;
    perform net.http_post(
      url     := 'https://api.github.com/repos/' || coalesce(nullif(v_repo, ''), 'NeatTeam1943/Inventory') || '/dispatches',
      body    := jsonb_build_object('event_type', 'feedback', 'client_payload', jsonb_build_object('id', new.id)),
      headers := jsonb_build_object('Authorization', 'Bearer ' || v_token, 'Accept', 'application/vnd.github+json',
                                    'X-GitHub-Api-Version', '2022-11-28', 'User-Agent', 'teamlay', 'Content-Type', 'application/json'));
  exception when others then
    raise warning 'feedback_notify: %', sqlerrm;   -- never block saving feedback
  end;
  return new;
end $$;
revoke all on function inventory.feedback_notify() from public, anon, authenticated;

drop trigger if exists feedback_notify on inventory.feedback;
create trigger feedback_notify after insert on inventory.feedback
for each row execute function inventory.feedback_notify();

-- At most 10 feedback messages per person in 15 minutes (on top of
-- send_feedback's hourly cap), so one person can't flood GitHub or the
-- automatic fixer.
create or replace function inventory.feedback_rate_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.user_id is not null and (select count(*) from inventory.feedback
      where user_id = new.user_id and created_at > now() - interval '15 minutes') >= 10 then
    raise exception 'שלחת הרבה משובים ברבע השעה האחרונה. אפשר לנסות שוב עוד כמה דקות' using errcode = '54000';
  end if;
  return new;
end $$;
revoke all on function inventory.feedback_rate_limit() from public, anon, authenticated;

drop trigger if exists feedback_rate_limit on inventory.feedback;
create trigger feedback_rate_limit before insert on inventory.feedback
for each row execute function inventory.feedback_rate_limit();
