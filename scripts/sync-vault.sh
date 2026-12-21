#!/usr/bin/env bash
# Copies the repository secret TEAMLAY_GITHUB_TOKEN into Supabase Vault
# ('teamlay_github_token'), where the database uses it to start the feedback
# workflow right away (0008_feedback_instant.sql). Run by the deploy workflow.
# Does nothing when the secret is not set. The token is never printed.
set -euo pipefail
DB="${SUPABASE_DB_URL:?}"
if [[ -z "${TEAMLAY_GITHUB_TOKEN:-}" ]]; then echo "TEAMLAY_GITHUB_TOKEN not set: feedback stays on the 5-minute schedule"; exit 0; fi
psql "$DB" -X -q -v ON_ERROR_STOP=1 -v token="$TEAMLAY_GITHUB_TOKEN" -v repo="${GITHUB_REPOSITORY:-NeatTeam1943/Inventory}" <<'SQL'
select set_config('teamlay.token', :'token', false), set_config('teamlay.repo', :'repo', false) \g /dev/null
do $$
declare
  v_id uuid;
  v_name text;
  v_value text;
begin
  foreach v_name in array array['teamlay_github_token', 'teamlay_github_repo'] loop
    v_value := current_setting(case v_name when 'teamlay_github_token' then 'teamlay.token' else 'teamlay.repo' end);
    select id into v_id from vault.secrets where name = v_name;
    if v_id is null then
      perform vault.create_secret(v_value, v_name);
    elsif (select decrypted_secret from vault.decrypted_secrets where id = v_id) is distinct from v_value then
      perform vault.update_secret(v_id, v_value);
    end if;
  end loop;
end $$;
SQL
echo "GitHub token stored in Supabase Vault: feedback opens issues right away"
