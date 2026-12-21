-- =============================================================================
-- Feedback: anyone signed in sends a title, text and an (annotated) screenshot.
-- The GitHub workflow .github/workflows/feedback.yml picks up pending rows,
-- uploads the screenshot and opens an issue with the repository's own token,
-- so the sender needs no GitHub account. Who sent it is taken from their
-- profile on the server, never from the browser. Re-runnable.
-- =============================================================================
create table if not exists inventory.feedback (
  id            bigint generated always as identity primary key,
  created_at    timestamptz not null default now(),
  user_id       uuid not null,
  user_name     text not null,
  user_team     text,
  user_position text,
  title         text not null check (char_length(btrim(title)) between 3 and 120),
  body          text check (body is null or char_length(body) <= 5000),
  page          text check (page is null or char_length(page) <= 500),
  user_agent    text check (user_agent is null or char_length(user_agent) <= 400),
  screenshot    text check (screenshot is null or (screenshot ~ '^data:image/(jpeg|png);base64,' and char_length(screenshot) < 3000000)),
  status        text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  attempts      int not null default 0,
  error         text,
  issue_number  int,
  issue_url     text,
  sent_at       timestamptz
);
create index if not exists feedback_pending_idx on inventory.feedback (id) where status = 'pending';
create index if not exists feedback_user_idx on inventory.feedback (user_id, created_at desc);
alter table inventory.feedback enable row level security;
revoke all on inventory.feedback from anon, authenticated;

create or replace function inventory_api.send_feedback(
  p_title text, p_body text, p_page text default null, p_screenshot text default null, p_user_agent text default null
) returns bigint language plpgsql security definer set search_path = '' as $$
declare
  v_p  inventory.profiles;
  v_id bigint;
begin
  select * into v_p from inventory.profiles where id = auth.uid() and status = 'active';
  if not found then raise exception 'צריך להיות משתמש/ת פעיל/ה' using errcode = '42501'; end if;
  if (select count(*) from inventory.feedback where user_id = v_p.id and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'יותר מדי משובים בשעה האחרונה. אפשר לנסות שוב אחר כך' using errcode = '54000';
  end if;
  insert into inventory.feedback (user_id, user_name, user_team, user_position, title, body, page, user_agent, screenshot)
  values (v_p.id, v_p.full_name, (select t.name from inventory.teams t where t.id = v_p.team), v_p.position,
          btrim(p_title), nullif(btrim(coalesce(p_body, '')), ''), left(p_page, 500), left(p_user_agent, 400), p_screenshot)
  returning id into v_id;
  return v_id;
end $$;

-- What I sent and whether it became an issue (no screenshots: they are big).
drop view if exists inventory_api.my_feedback;
create view inventory_api.my_feedback with (security_barrier = true) as
select f.id, f.created_at, f.title, f.status, f.issue_number, f.issue_url
from inventory.feedback f
where f.user_id = auth.uid() and inventory.is_active();

revoke all on all functions in schema inventory_api from public, anon;
grant execute on all functions in schema inventory_api to authenticated;
revoke all on all tables in schema inventory_api from anon;
grant select on all tables in schema inventory_api to authenticated;
