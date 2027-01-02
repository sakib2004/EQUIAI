#!/usr/bin/env bash
# Rebuilds a TEST database from scratch with Supabase stand-ins: ./replay.sh <dbname>   (PostgreSQL on a unix socket in /tmp, port 5544 by default)
set -e
DB=${1:-eq}; HOST=${PGHOST_TEST:-/tmp}; PORT=${PGPORT_TEST:-5544}
HERE="$(cd "$(dirname "$0")" && pwd)"; SB="$HERE/../../../frontend/supabase"
PSQL="psql -h $HOST -p $PORT -U postgres"
$PSQL -q -c "drop database if exists $DB" -c "create database $DB encoding 'UTF8' template template0 lc_collate 'C.UTF-8' lc_ctype 'C.UTF-8'"
P="$PSQL -d $DB -v ON_ERROR_STOP=1 -q"
$P -f "$HERE/stub.sql"
for f in "$SB"/migrations/[0-9][0-9][0-9]_*.sql "$SB/seed/policies.sql" "$SB/seed/ai_seed.sql"; do echo "applying $(basename $f)"; $P -f "$f" 2>&1 | grep -v NOTICE || true; done
