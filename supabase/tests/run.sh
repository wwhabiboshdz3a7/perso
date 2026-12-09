#!/usr/bin/env bash
# Tests de la base : migrations + tests d'attaque + 50 réservations simultanées.
# - En local : démarre un Postgres jetable (initdb) si PGHOST n'est pas fourni.
# - En CI : utilise le service Postgres du workflow (PGHOST, PGUSER, PGPASSWORD).
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -z "${PGHOST:-}" ]; then
  BIN=$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)
  TMP=$(mktemp -d); chmod 777 "$TMP"
  AS=""; [ "$(id -u)" = "0" ] && AS="runuser -u postgres --"      # initdb refuse de tourner en root
  $AS "$BIN/initdb" -D "$TMP/data" -U postgres -A trust >/dev/null
  $AS "$BIN/pg_ctl" -D "$TMP/data" -o "-k $TMP -p 54329 -c listen_addresses='' -c max_connections=200" -l "$TMP/log" -w start >/dev/null
  trap '$AS "$BIN/pg_ctl" -D "$TMP/data" -m immediate stop >/dev/null; rm -rf "$TMP"' EXIT
  export PGHOST="$TMP" PGPORT=54329 PGUSER=postgres
fi
export PGDATABASE=${PGDATABASE:-postgres}
DB=villas_test_$$
psql -qX -c "create database $DB" >/dev/null
export PGDATABASE=$DB
run() { psql -qX -v ON_ERROR_STOP=1 "$@"; }

run -f tests/stubs.sql
for f in migrations/*.sql; do run -f "$f"; done
run -f seed.sql
echo "Migrations et seed appliqués."
OUT=$(mktemp)
if ! run -o /dev/null -f tests/attacks.sql >"$OUT" 2>&1; then cat "$OUT"; rm -f "$OUT"; echo "ÉCHEC des tests d'attaque"; exit 1; fi
grep -oE "(ok : .*|--- .* ---)" "$OUT"; rm -f "$OUT"

# ---- 50 clics simultanés sur « Payer » avec la même clé : 1 seule réservation, 1 seule session
echo "50 réservations simultanées avec la même clé d'idempotence…"
for i in $(seq 1 50); do
  psql -qXtA -c "set role service_role; select create_booking_tx('{\"ref\":\"ZZ$(printf %06d $i)\",\"property_id\":\"appartement\",\"check_in\":\"2027-06-01\",\"check_out\":\"2027-06-05\",\"adults\":2,\"children\":0,\"kind\":\"payment\",\"idempotency_key\":\"cinquante-clics-0000000001\",\"request_hash\":\"h50\"}'::jsonb)->>'ref';" &
done > /tmp/villas_refs_$$ 2>&1
wait
N=$(psql -qXtA -c "select count(*) from bookings where idempotency_key = 'cinquante-clics-0000000001'")
DISTINCT=$(grep -E '^ZZ' /tmp/villas_refs_$$ | sort -u | wc -l); rm -f /tmp/villas_refs_$$
[ "$N" = "1" ] && [ "$DISTINCT" = "1" ] || { echo "ÉCHEC : $N réservations, $DISTINCT références différentes renvoyées"; exit 1; }
echo "ok : 50 clics -> 1 réservation, la même référence renvoyée 50 fois"

# ---- 50 clics simultanés avec des clés différentes sur les mêmes dates : 1 seule gagne
for i in $(seq 1 50); do
  psql -qXtA -c "set role service_role; select coalesce(create_booking_tx('{\"ref\":\"YY$(printf %06d $i)\",\"property_id\":\"appartement\",\"check_in\":\"2027-07-01\",\"check_out\":\"2027-07-05\",\"adults\":2,\"children\":0,\"kind\":\"payment\",\"idempotency_key\":\"course-aux-dates-$(printf %010d $i)\",\"request_hash\":\"h\"}'::jsonb)->>'error','ok');" &
done > /tmp/villas_race_$$ 2>&1
wait
WIN=$(grep -c '^ok$' /tmp/villas_race_$$ || true); rm -f /tmp/villas_race_$$
N=$(psql -qXtA -c "select count(*) from bookings where check_in = '2027-07-01' and status = 'pending'")
[ "$WIN" = "1" ] && [ "$N" = "1" ] || { echo "ÉCHEC : $WIN gagnants, $N réservations actives sur les mêmes dates"; exit 1; }
echo "ok : 50 voyageurs sur les mêmes dates au même instant -> 1 seule réservation"

# ---- 50 webhooks identiques reçus en même temps : 1 seul traité
psql -qXtA -c "set role service_role; select attach_checkout((select id from bookings where idempotency_key='cinquante-clics-0000000001'), 'initial', 'cs_race', 'https://checkout.stripe.com/r', 480);" >/dev/null
for i in $(seq 1 50); do
  psql -qXtA -c "set role service_role; select case when claim_event('evt_race','checkout.session.completed') then settle_payment('cs_race','pi_race',48000) else 'doublon' end;" &
done > /tmp/villas_wh_$$ 2>&1
wait
C=$(grep -c '^confirmed$' /tmp/villas_wh_$$ || true); rm -f /tmp/villas_wh_$$
PAID=$(psql -qXtA -c "select amount_paid from bookings where idempotency_key = 'cinquante-clics-0000000001'")
[ "$C" = "1" ] && [ "$PAID" = "480.00" ] || { echo "ÉCHEC : $C confirmations, $PAID encaissés"; exit 1; }
echo "ok : 50 webhooks identiques -> 1 confirmation, 480 € comptés une fois"
echo "Base : tous les tests passent."
