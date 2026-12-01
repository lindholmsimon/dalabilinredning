#!/usr/bin/env bash
# Kör migrationer + seed + tester mot lokal Postgres (PGHOST/PGPORT). Skapar om databasen 'dbi_test'.
set -euo pipefail
cd "$(dirname "$0")/.."
export PGUSER=${PGUSER:-postgres}
psql -q -c "drop database if exists dbi_test" -c "create database dbi_test" >/dev/null
P="psql -q -v ON_ERROR_STOP=1 -d dbi_test"
$P -f tests/supabase_shim.sql
for f in migrations/*.sql; do echo "→ $f"; $P -f "$f"; done
[ -f seed.sql ] && { echo "→ seed.sql"; $P -f seed.sql; }
for f in tests/test_*.sql; do echo "→ $f"; $P -f "$f"; done
echo "OK"
