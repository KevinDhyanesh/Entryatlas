#!/usr/bin/env bash
# Build a throwaway database from supabase/migrations and supabase/seed.sql on
# plain PostgreSQL, then run the pgTAP tests in supabase/tests/database.
#
# Needs psql, pg_prove and the pgTAP extension, and a server reachable through
# the usual PG* variables (PGHOST, PGPORT, PGUSER, PGPASSWORD). The connecting
# user must be able to create databases and roles.
#
# With the Supabase CLI and Docker you can run the same tests against the full
# local stack instead: supabase start && supabase test db
#
#   scripts/test-db.sh            build the database and run every test
#   scripts/test-db.sh --schema   build the database and print its schema only
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
db="${ENTRYATLAS_TEST_DB:-entryatlas_test}"
export PGOPTIONS="${PGOPTIONS:-} -c client_min_messages=warning"
psql_quiet=(psql --quiet --no-psqlrc -v ON_ERROR_STOP=1)

"${psql_quiet[@]}" -d postgres -c "drop database if exists \"$db\" with (force)"
"${psql_quiet[@]}" -d postgres -c "create database \"$db\""

PGOPTIONS="$PGOPTIONS -c client_min_messages=error" "${psql_quiet[@]}" -d "$db" -f "$root/scripts/supabase-shim.sql"
for migration in "$root"/supabase/migrations/*.sql; do
  echo "migration: $(basename "$migration")" >&2
  "${psql_quiet[@]}" -d "$db" --single-transaction -f "$migration"
done
"${psql_quiet[@]}" -d "$db" --single-transaction -f "$root/supabase/seed.sql"

if [[ "${1:-}" == "--schema" ]]; then
  pg_dump --schema-only --no-owner --schema=public --schema=auth "$db"
  exit 0
fi

pg_prove --dbname "$db" --ext .sql --recurse "$root/supabase/tests/database"
