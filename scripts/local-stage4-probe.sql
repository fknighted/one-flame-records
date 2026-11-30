-- Stage 4 probe of the REAL local Supabase database (Postgres in Docker), as the
-- seeded made-up people from supabase/seed.sql. Everything runs inside one
-- transaction that is rolled back at the end, so nothing is kept.
-- LOCAL ONLY. Never run this against the hosted database.
--
-- Run from the project folder after `supabase db reset --local`:
--   docker exec -i supabase_db_one_flame_web_app psql -U postgres -d postgres -v ON_ERROR_STOP=1 < scripts/local-stage4-probe.sql
-- Each check prints "PROBE PASS: ..." or stops with "PROBE FAIL: ...".
\set ON_ERROR_STOP 1
BEGIN;

CREATE FUNCTION pg_temp.uid(p_email text) RETURNS uuid LANGUAGE sql AS $$ SELECT id FROM auth.users WHERE email = p_email $$;
CREATE FUNCTION pg_temp.check(ok boolean, what text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'PROBE FAIL: %', what; END IF; RAISE NOTICE 'PROBE PASS: %', what; END $$;
CREATE FUNCTION pg_temp.refused(p_sql text, p_pattern text, what text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE msg text;
BEGIN
 BEGIN EXECUTE p_sql; msg := 'ran';
 EXCEPTION WHEN OTHERS THEN msg := SQLERRM; END;
 PERFORM pg_temp.check(msg ~* p_pattern, what || ' [' || msg || ']');
END $$;
CREATE FUNCTION pg_temp.become(p_email text, p_aal text DEFAULT 'aal1') RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 PERFORM set_config('request.jwt.claims', json_build_object('sub', pg_temp.uid(p_email), 'role', 'authenticated', 'aal', p_aal)::text, true);
 PERFORM set_config('request.jwt.claim.sub', pg_temp.uid(p_email)::text, true);
 SET LOCAL ROLE authenticated;
END $$;
CREATE FUNCTION pg_temp.seen(p_table text, p_business uuid) RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE n bigint; BEGIN EXECUTE format('SELECT count(*) FROM public.%I WHERE business_id = $1', p_table) INTO n USING p_business; RETURN n; END $$;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA pg_temp TO authenticated, anon;

CREATE TEMP TABLE probe AS SELECT
 'b0000000-0000-4000-8000-000000000001'::uuid flames, 'b0000000-0000-4000-8000-000000000002'::uuid fola,
 'b0000000-0000-4000-8000-000000000003'::uuid salon,
 pg_temp.uid('owner@example.test') owner, pg_temp.uid('both-bars@example.test') bart,
 pg_temp.uid('flames-only@example.test') flames_only, pg_temp.uid('fola-only@example.test') fola_only,
 pg_temp.uid('stylist@example.test') stylist, pg_temp.uid('artist@example.test') artist,
 (SELECT id FROM salon_services WHERE name = 'Preview Knotless Braids') braids,
 (SELECT id FROM pos_items WHERE name = 'Game Time (Preview)') game_item;
GRANT SELECT ON probe TO authenticated;
-- Results of earlier steps, shared between DO blocks.
CREATE TEMP TABLE kept (k text PRIMARY KEY, v text);
GRANT ALL ON kept TO authenticated;

-- ── Flames history and the seeded previous day ──────────────────────────────
SELECT pg_temp.check((SELECT count(*) = 8 AND sum(total_jmd) = 9436 AND sum(tip_jmd) = 750 FROM pos_tabs WHERE business_id = (SELECT flames FROM probe)),
 'Flames history intact: 8 tabs, J$9,436, tips J$750 (same as before stage 4)');
SELECT pg_temp.check((SELECT count(*) FROM pos_tabs WHERE business_id <> (SELECT flames FROM probe)) = 0, 'no history copied to another business');
SELECT pg_temp.check((SELECT difference_jmd = -200 AND expected_jmd = 2500 FROM cash_counts c, probe p WHERE c.business_id = p.flames),
 'seeded Flames previous day: float 5,000 − supplies 500 − handover 2,000 = expected 2,500; counted 2,300 = J$200 short');

-- ── Boundaries (2025, so every day has started): bar 5 a.m., salon midnight ─
DO $$
DECLARE p probe; t uuid; ts timestamptz; want int; got int;
BEGIN
 SELECT * INTO p FROM probe;
 FOR ts, want IN SELECT * FROM (VALUES ('2025-12-01 09:59:59+00'::timestamptz, 1000), ('2025-12-01 10:00:00+00', 2000), ('2025-12-01 07:00:00+00', 400)) v LOOP
  t := bar_open_tab(gen_random_uuid(), p.bart, 'Probe boundary', NULL, NULL, p.flames);
  PERFORM bar_apply_operation(gen_random_uuid(), p.bart, t, 'custom', jsonb_build_object('price', want));
  PERFORM bar_apply_operation(gen_random_uuid(), p.bart, t, 'close', '{"payment_method":"cash","tip_jmd":0}');
  UPDATE pos_tabs SET closed_at = ts WHERE id = t;
 END LOOP;
 INSERT INTO salon_payments(business_id, request_id, service_id, service_name, list_price_jmd, amount_jmd, price_note, stylist_id, payment_method, paid_at, entered_by)
 VALUES (p.salon, gen_random_uuid(), p.braids, 'Preview Knotless Braids', 4000, 4000, NULL, p.stylist, 'cash', '2025-12-01 04:59:59+00', p.stylist),
        (p.salon, gen_random_uuid(), p.braids, 'Preview Knotless Braids', 4000, 3500, 'Probe price', p.stylist, 'cash', '2025-12-01 05:00:00+00', p.stylist);
END $$;
SELECT pg_temp.check(business_trading_date(flames, '2025-12-01 09:59:59+00') = '2025-11-30' AND business_trading_date(flames, '2025-12-01 10:00:00+00') = '2025-12-01'
 AND business_trading_date(flames, '2025-12-01 07:00:00+00') = '2025-11-30' AND business_trading_date(salon, '2025-12-01 07:00:00+00') = '2025-12-01'
 AND business_trading_date(salon, '2025-12-01 04:59:59+00') = '2025-11-30' AND business_trading_date(salon, '2025-12-01 05:00:00+00') = '2025-12-01', 'trading dates: bar 4:59:59 → Sun 30 Nov, 5:00:00 → Mon 1 Dec, 2 a.m. → previous evening; salon 23:59:59 → 30 Nov, 00:00 → 1 Dec') FROM probe;
SELECT pg_temp.check((SELECT sales_jmd FROM business_report(flames, 'day', '2025-11-30')) = 1400 AND (SELECT sales_jmd FROM business_report(flames, 'day', '2025-12-01')) = 2000, 'bar daily totals by its own cutoff') FROM probe;
SELECT pg_temp.check((SELECT sales_jmd FROM business_report(flames, 'week', '2025-11-30')) = 1400 AND (SELECT sales_jmd FROM business_report(flames, 'week', '2025-12-01')) = 2000
 AND (SELECT first_day FROM business_report(flames, 'week', '2025-11-30')) = '2025-11-24', 'bar Sunday/Monday week boundary (Mon 24 – Sun 30 Nov | Mon 1 Dec)') FROM probe;
SELECT pg_temp.check((SELECT sales_jmd FROM business_report(flames, 'month', '2025-11-15')) = 1400 AND (SELECT sales_jmd FROM business_report(flames, 'month', '2025-12-15')) = 2000
 AND (SELECT period_end FROM business_report(flames, 'month', '2025-11-15')) = '2025-12-01 10:00:00+00', 'bar month end Nov 30 → Dec 1 at 5 a.m.') FROM probe;
SELECT pg_temp.check((SELECT sales_jmd FROM business_report(salon, 'day', '2025-11-30')) = 4000 AND (SELECT sales_jmd FROM business_report(salon, 'day', '2025-12-01')) = 3500
 AND (SELECT sales_jmd FROM business_report(salon, 'month', '2025-11-15')) = 4000 AND (SELECT sales_jmd FROM business_report(salon, 'month', '2025-12-15')) = 3500
 AND (SELECT sales_jmd FROM business_report(salon, 'week', '2025-11-30')) = 4000, 'salon day, week and month end at midnight') FROM probe;
SELECT pg_temp.check((SELECT sales_jmd FROM business_report(fola, 'month', '2025-11-15')) = 0, 'Fola is not touched by Flames payments') FROM probe;
SELECT cash_open_day(gen_random_uuid(), owner, flames, '2025-11-30', 0, NULL), cash_open_day(gen_random_uuid(), owner, salon, '2025-11-30', 0, NULL) FROM probe;
SELECT pg_temp.check((SELECT cash_sales_jmd FROM cash_day_figures(flames, '2025-11-30')) = 1400 AND (SELECT cash_sales_jmd FROM cash_day_figures(flames, '2025-12-01')) = 2000
 AND (SELECT cash_sales_jmd FROM cash_day_figures(salon, '2025-11-30')) = 4000 AND (SELECT cash_sales_jmd FROM cash_day_figures(salon, '2025-12-01')) = 3500,
 'cash closing uses each business''s own cutoff') FROM probe;

-- ── A worked Flames day on today's trading date, through the real functions ─
DO $$
DECLARE p probe; d date; t uuid; line uuid; rid uuid := gen_random_uuid(); day_id uuid; mv uuid; c uuid;
BEGIN
 SELECT * INTO p FROM probe;
 d := business_trading_date(p.flames, now());
 day_id := cash_open_day(rid, p.bart, p.flames, d, 5000, 'Probe float');
 PERFORM pg_temp.check(cash_open_day(rid, p.bart, p.flames, d, 5000, 'Probe float') = day_id
  AND (SELECT count(*) FROM cash_days WHERE business_id = p.flames AND trading_date = d) = 1, 'repeated float tap records once');
 PERFORM pg_temp.check((SELECT suggested_float_jmd FROM cash_days WHERE id = day_id) = 2300, 'the previous counted closing cash is kept as the suggested float');
 t := bar_open_tab(gen_random_uuid(), p.bart, 'Probe gamer', NULL, NULL, p.flames);
 PERFORM bar_apply_operation(gen_random_uuid(), p.bart, t, 'add', jsonb_build_object('item_id', p.game_item));
 SELECT id INTO line FROM pos_tab_items WHERE tab_id = t;
 INSERT INTO game_sessions(started_by, station, duration_type, price_jmd, tab_item_id, ended_at) VALUES (p.bart, 'Probe console', 'one_hour', 600, line, now());
 PERFORM bar_apply_operation(gen_random_uuid(), p.bart, t, 'custom', '{"price":1400}');
 PERFORM bar_apply_operation(gen_random_uuid(), p.bart, t, 'close', '{"payment_method":"cash","tip_jmd":300}');
 mv := gen_random_uuid();
 PERFORM cash_record_movement(mv, p.bart, p.flames, d, 'expense', 400, 'Probe ice');
 PERFORM cash_record_movement(mv, p.bart, p.flames, d, 'expense', 400, 'Probe ice');
 PERFORM pg_temp.check((SELECT count(*) FROM cash_movements WHERE request_id = mv) = 1, 'repeated expense tap records once');
 PERFORM cash_record_movement(gen_random_uuid(), p.bart, p.flames, d, 'owner_handover', 3000, 'Probe handover');
 PERFORM cash_record_movement(gen_random_uuid(), p.bart, p.flames, d, 'tips_paid_out', 300, 'Probe tips paid');
 PERFORM cash_record_movement(gen_random_uuid(), p.bart, p.flames, d, 'cash_added', 1000, 'Probe change');
 INSERT INTO kept VALUES ('flames_day', d::text), ('flames_day_id', day_id::text);
END $$;
SELECT pg_temp.check((SELECT opening_float_jmd = 5000 AND cash_tips_jmd >= 300 AND cash_removed_jmd = 3700 AND cash_added_jmd = 1000
  AND expected_jmd = opening_float_jmd + cash_sales_jmd + cash_tips_jmd + cash_added_jmd - cash_removed_jmd - cash_refunds_jmd
  FROM cash_day_figures(flames, (SELECT v::date FROM kept WHERE k = 'flames_day'))),
 'expected = float + cash collected + tips + added − removed − refunds; handover and tips paid out are cash removed') FROM probe;
SELECT pg_temp.check((SELECT r.sales_jmd = f.cash_sales_jmd + r.other_sales_jmd AND r.sales_jmd < f.opening_float_jmd + f.cash_sales_jmd
  FROM business_report(flames, 'day', (SELECT v::date FROM kept WHERE k = 'flames_day')) r, cash_day_figures(flames, (SELECT v::date FROM kept WHERE k = 'flames_day')) f),
 'the float is not income and expenses do not reduce sales') FROM probe;
SELECT pg_temp.check((SELECT count(*) FROM pos_tabs t JOIN pos_tab_items i ON i.tab_id = t.id WHERE t.name = 'Probe gamer' AND i.pos_item_id = (SELECT game_item FROM probe)) = 1
  AND (SELECT sales_jmd FROM business_report(flames, 'day', (SELECT v::date FROM kept WHERE k = 'flames_day')))
   = (SELECT COALESCE(sum(total_jmd), 0) FROM pos_tabs t, business_period_bounds(flames, 'day', (SELECT v::date FROM kept WHERE k = 'flames_day')) b
      WHERE t.business_id = flames AND t.status = 'closed' AND t.payment_method = 'cash' AND t.closed_at >= b.period_start AND t.closed_at < b.period_end),
 'gaming cash counted once: sales equal paid tab totals; the session list price is not added') FROM probe;
DO $$
DECLARE p probe; d date; c uuid; rid uuid := gen_random_uuid(); diff int; exp int;
BEGIN
 SELECT * INTO p FROM probe; d := (SELECT v::date FROM kept WHERE k = 'flames_day');
 SELECT expected_jmd INTO exp FROM cash_day_figures(p.flames, d);
 c := cash_count_day(rid, p.bart, p.flames, d, exp - 250, 'Probe count');
 PERFORM pg_temp.check(cash_count_day(rid, p.bart, p.flames, d, exp - 250, 'Probe count') = c
  AND (SELECT count(*) FROM cash_counts WHERE business_id = p.flames AND trading_date = d) = 1, 'repeated count tap records once');
 SELECT difference_jmd INTO diff FROM cash_counts WHERE id = c;
 PERFORM pg_temp.check(diff = -250, 'closing difference = counted − expected (J$250 short)');
 INSERT INTO kept VALUES ('flames_count', c::text);
END $$;
SELECT pg_temp.refused(format('SELECT cash_record_movement(gen_random_uuid(), %L, %L, %L, ''expense'', 100, ''Probe late'')', bart, flames, (SELECT v FROM kept WHERE k = 'flames_day')),
 'day is closed', 'a counted day refuses new entries') FROM probe;
SELECT pg_temp.refused(format('SELECT cash_reopen_day(%L, %L, %L, ''Probe reopen'')', bart, flames, (SELECT v FROM kept WHERE k = 'flames_day')), 'Only the owner', 'a bartender cannot reopen a count') FROM probe;
SELECT pg_temp.refused(format('SELECT cash_reopen_day(%L, %L, %L, ''Probe reopen'')', stylist, flames, (SELECT v FROM kept WHERE k = 'flames_day')), 'Only the owner', 'a stylist cannot reopen a count') FROM probe;
SELECT cash_reopen_day(owner, flames, (SELECT v::date FROM kept WHERE k = 'flames_day'), 'Probe: expense left out') FROM probe;
SELECT pg_temp.check((SELECT reopened_by = (SELECT owner FROM probe) AND reopen_reason = 'Probe: expense left out' AND counted_jmd IS NOT NULL
  FROM cash_counts WHERE id = (SELECT v::uuid FROM kept WHERE k = 'flames_count'))
  AND (SELECT count(*) FROM business_change_log WHERE record_id = (SELECT v::uuid FROM kept WHERE k = 'flames_count') AND action = 'reopened') = 1,
 'only the owner reopens; the old count is kept with who and why, and logged');
SELECT pg_temp.refused('UPDATE cash_counts SET counted_jmd = 1', 'cannot be edited', 'counts cannot be edited');
SELECT pg_temp.refused('DELETE FROM cash_movements', 'kept', 'cash entries cannot be deleted');

-- ── Salon: a cash refund is subtracted from the drawer ──────────────────────
DO $$
DECLARE p probe; d date; pay uuid;
BEGIN
 SELECT * INTO p FROM probe; d := business_trading_date(p.salon, now());
 PERFORM cash_open_day(gen_random_uuid(), p.stylist, p.salon, d, 2000, NULL);
 pay := salon_record_payment(gen_random_uuid(), p.stylist, p.salon, p.braids, p.stylist, 4000, 'cash', NULL, true);
 PERFORM salon_correct_payment(gen_random_uuid(), p.owner, pay, 'refunded', 1000, 'cash', 'Probe refund');
 PERFORM pg_temp.check((SELECT cash_refunds_jmd = 1000 AND expected_jmd = opening_float_jmd + cash_sales_jmd - 1000 FROM cash_day_figures(p.salon, d)),
  'salon cash refund subtracted from expected cash');
 PERFORM pg_temp.check((SELECT refunds_jmd >= 1000 AND sales_jmd >= 4000 FROM business_report(p.salon, 'day', d)), 'salon refunds reported apart from collections');
 INSERT INTO kept VALUES ('salon_day', d::text);
END $$;

-- ── Each business's cash is its own (as signed-in people and as till users) ─
SELECT pg_temp.refused(format('SELECT cash_open_day(gen_random_uuid(), %L, %L, business_trading_date(%L, now()), 0, NULL)', flames_only, fola, fola), 'No access', 'Flames-only bartender cannot write Fola cash') FROM probe;
SELECT pg_temp.refused(format('SELECT cash_record_movement(gen_random_uuid(), %L, %L, %L, ''expense'', 100, ''Probe'')', stylist, flames, (SELECT v FROM kept WHERE k = 'flames_day')), 'No access', 'a stylist cannot write bar cash') FROM probe;
SELECT pg_temp.refused(format('SELECT cash_record_movement(gen_random_uuid(), %L, %L, %L, ''expense'', 100, ''Probe'')', bart, salon, (SELECT v FROM kept WHERE k = 'salon_day')), 'No access', 'a bartender cannot write salon cash') FROM probe;
SELECT pg_temp.refused(format('SELECT cash_open_day(gen_random_uuid(), %L, %L, business_trading_date(%L, now()) - 3, 0, NULL)', bart, fola, fola), 'Only the owner can record cash for an earlier day', 'staff cannot back-date cash') FROM probe;
SELECT pg_temp.become('flames-only@example.test');
SELECT pg_temp.check(pg_temp.seen('cash_days', (SELECT flames FROM probe)) > 0 AND pg_temp.seen('cash_days', (SELECT salon FROM probe)) = 0
 AND pg_temp.seen('cash_movements', (SELECT salon FROM probe)) = 0 AND pg_temp.seen('cash_counts', (SELECT salon FROM probe)) = 0, 'Flames-only reads Flames cash, not salon cash');
SELECT pg_temp.refused('INSERT INTO cash_movements(business_id) VALUES (''b0000000-0000-4000-8000-000000000001'')', 'permission denied', 'browser writes refused');
SELECT pg_temp.refused('SELECT * FROM business_report(''b0000000-0000-4000-8000-000000000001'', ''day'', NULL)', 'permission denied', 'reports are server-only');
RESET ROLE;
SELECT pg_temp.become('fola-only@example.test');
SELECT pg_temp.check(pg_temp.seen('cash_days', (SELECT flames FROM probe)) = 0 AND pg_temp.seen('cash_counts', (SELECT flames FROM probe)) = 0
 AND pg_temp.seen('cash_movements', (SELECT flames FROM probe)) = 0, 'Fola-only reads no Flames cash');
RESET ROLE;
SELECT pg_temp.become('stylist@example.test');
SELECT pg_temp.check(pg_temp.seen('cash_days', (SELECT salon FROM probe)) > 0 AND pg_temp.seen('cash_days', (SELECT flames FROM probe)) = 0
 AND pg_temp.seen('cash_movements', (SELECT flames FROM probe)) = 0, 'a stylist reads salon cash only');
RESET ROLE;
SELECT pg_temp.become('artist@example.test');
SELECT pg_temp.check(pg_temp.seen('cash_days', (SELECT flames FROM probe)) + pg_temp.seen('cash_days', (SELECT salon FROM probe)) = 0, 'an artist reads no cash');
RESET ROLE;
SELECT pg_temp.become('owner@example.test');
SELECT pg_temp.check(pg_temp.seen('cash_days', (SELECT flames FROM probe)) > 0 AND pg_temp.seen('cash_days', (SELECT salon FROM probe)) > 0, 'the owner reads every business''s cash');
RESET ROLE;

-- ── Invite order fix: a "staff" account opens nothing until its rows and role are set ─
DO $$
DECLARE p probe; u uuid := gen_random_uuid();
BEGIN
 SELECT * INTO p FROM probe;
 INSERT INTO auth.users(id, email) VALUES (u, 'probe-invite@example.test');
 UPDATE profiles SET role = 'staff' WHERE id = u AND role = 'artist';
 PERFORM pg_temp.check((SELECT role FROM profiles WHERE id = u) = 'staff' AND NOT actor_has_business_access(u, p.salon, 'salon')
  AND NOT actor_has_business_access(u, p.flames, 'bar'), 'invite step 1: the new account is "staff" (no portal) and opens no business');
 INSERT INTO business_staff(business_id, user_id, job, activated_at) VALUES (p.fola, u, 'bar_staff', now());
 PERFORM pg_temp.check(NOT actor_has_business_access(u, p.fola, 'bar'), 'invite step 2 (bar): a bar row alone gives no bar access');
 UPDATE profiles SET role = 'bartender' WHERE id = u;
 PERFORM pg_temp.check(actor_has_business_access(u, p.fola, 'bar') AND NOT actor_has_business_access(u, p.flames, 'bar'),
  'invite step 3 (bar): the bartender role last gives the chosen bar only, not Flames by itself');
END $$;

-- ── Undo is refused while cash records exist ────────────────────────────────
SELECT pg_temp.check((SELECT count(*) FROM cash_days) > 0, 'cash records exist, so the stage 4 undo would refuse (checked in npm test)');

ROLLBACK;
