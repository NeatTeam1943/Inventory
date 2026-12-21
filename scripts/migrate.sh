#!/usr/bin/env bash
# Applies the SQL migrations that the database has not had yet, in order,
# each in its own transaction, and records them in inventory.schema_migrations.
# Run by the deploy workflow before the site is published, so a merge on
# GitHub (even from a phone) updates the database and then the app.
#   SUPABASE_DB_URL=postgresql://... scripts/migrate.sh
# The live database had 0001-0005 applied by hand before this existed; on
# first run against a database that already has the inventory, those are
# recorded as applied without running them again.
set -euo pipefail
shopt -s nullglob
cd "$(dirname "$0")/.."
DB="${SUPABASE_DB_URL:?SUPABASE_DB_URL is not set (GitHub: Settings → Secrets and variables → Actions)}"
BASELINE="0005_demo.sql"
q() { psql "$DB" -v ON_ERROR_STOP=1 -X -q -t -A "$@"; }

had_inventory=$(q -c "select to_regclass('inventory.profiles') is not null")
q <<'SQL'
create schema if not exists inventory;
create table if not exists inventory.schema_migrations (
  file       text primary key,
  applied_at timestamptz not null default now()
);
alter table inventory.schema_migrations enable row level security;
revoke all on inventory.schema_migrations from public;
SQL

if [[ "$had_inventory" == "t" && "$(q -c 'select count(*) from inventory.schema_migrations')" == "0" ]]; then
  for f in supabase/migrations/*.sql; do
    name=$(basename "$f")
    [[ "$name" > "$BASELINE" ]] && break
    q -c "insert into inventory.schema_migrations (file) values ('$name') on conflict do nothing"
    echo "baseline: $name (already on the database)"
  done
fi

applied=0
for f in supabase/migrations/*.sql; do
  name=$(basename "$f")
  if [[ "$(q -c "select count(*) from inventory.schema_migrations where file = '$name'")" == "0" ]]; then
    echo "== applying $name"
    # the file and its record commit together, or neither does
    { cat "$f"; printf "\ninsert into inventory.schema_migrations (file) values ('%s');\n" "$name"; } \
      | PGOPTIONS="-c client_min_messages=warning" psql "$DB" -v ON_ERROR_STOP=1 -X -q --single-transaction
    applied=$((applied + 1))
  fi
done
echo "database up to date ($applied applied)"
