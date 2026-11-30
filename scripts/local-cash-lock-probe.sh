#!/usr/bin/env bash
# Race probe of the REAL local Supabase database (Postgres in Docker): two real
# sessions at the same moment. Session A counts the drawer and holds its
# transaction open for a few seconds; session B tries to cancel a cash entry
# (then, second round, to correct the float) for the same day while A is still
# counting. With the per-day lock, B waits for A and is then refused because the
# day is closed. Without it, B slips through and changes a counted day.
#
# LOCAL ONLY. Never run this against the hosted database. It KEEPS made-up cash
# records for the Fola test bar today (cash records cannot be deleted), so run it
# on a fresh `supabase db reset --local` and reset again afterwards.
#
# Run from the project folder:  bash scripts/local-cash-lock-probe.sh
set -euo pipefail
DB=${DB_CONTAINER:-supabase_db_one_flame_web_app}
q() { docker exec -i "$DB" psql -U postgres -d postgres -v ON_ERROR_STOP=1 -qAt "$@"; }
FOLA=b0000000-0000-4000-8000-000000000002
BART=$(q -c "SELECT id FROM auth.users WHERE email='both-bars@example.test'")
OWNER=$(q -c "SELECT id FROM auth.users WHERE email='owner@example.test'")
[ -n "$BART" ] && [ -n "$OWNER" ] || { echo "PROBE FAIL: seeded people missing (run supabase db reset --local)"; exit 1; }
DAY=$(q -c "SELECT business_trading_date('$FOLA', now())")
if [ "$(q -c "SELECT count(*) FROM cash_days WHERE business_id='$FOLA' AND trading_date='$DAY'")" != "0" ]; then
  echo "PROBE FAIL: Fola already has a cash day today; reset the local database first"; exit 1
fi
DAY_ID=$(q -c "SELECT cash_open_day(gen_random_uuid(), '$BART', '$FOLA', '$DAY', 5000, 'Probe float')")
ENTRY=$(q -c "SELECT cash_record_movement(gen_random_uuid(), '$BART', '$FOLA', '$DAY', 'expense', 300, 'Probe ice')")

race() { # $1 = what B does (SQL), $2 = label
  ( q -c "BEGIN; SELECT cash_count_day(gen_random_uuid(), '$BART', '$FOLA', '$DAY', 4700, 'Probe count'); SELECT pg_sleep(3); COMMIT;" >/dev/null ) &
  local a=$!
  sleep 1
  local out start end
  start=$(date +%s)
  out=$(q -c "$1" 2>&1 || true)
  end=$(date +%s)
  wait "$a"
  if [[ "$out" == *"This day is closed"* ]] && (( end - start >= 1 )); then
    echo "PROBE PASS: $2 waited for the closing count ($((end - start))s) and was then refused: day closed"
  else
    echo "PROBE FAIL: $2 was not held back by the closing count [waited $((end - start))s; $out]"; exit 1
  fi
}

race "SELECT cash_cancel_movement('$BART', '$ENTRY', 'Probe race cancel')" "cancelling an entry during a count"
[ "$(q -c "SELECT cancelled_at IS NULL FROM cash_movements WHERE id='$ENTRY'")" = "t" ] \
  && echo "PROBE PASS: the entry stayed uncancelled on the counted day" || { echo "PROBE FAIL: entry was cancelled after the count"; exit 1; }

q -c "SELECT cash_reopen_day('$OWNER', '$FOLA', '$DAY', 'Probe reopen for second race')" >/dev/null
race "SELECT cash_correct_float('$BART', '$DAY_ID', 4000, 'Probe race float')" "correcting the float during a count"
[ "$(q -c "SELECT opening_float_jmd FROM cash_days WHERE id='$DAY_ID'")" = "5000" ] \
  && echo "PROBE PASS: the float stayed J\$5,000 on the counted day" || { echo "PROBE FAIL: float changed after the count"; exit 1; }
echo "PROBE DONE: reset the local database (supabase db reset --local) to clear the probe's cash records"
