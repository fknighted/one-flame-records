-- Stage 2 probe of the REAL local Supabase database (Postgres in Docker), as the
-- seeded made-up people from supabase/seed.sql. Everything runs inside one
-- transaction that is rolled back at the end, so nothing is kept.
-- LOCAL ONLY. Never run this against the hosted database.
--
-- Run from the project folder after `supabase db reset --local`:
--   docker exec -i supabase_db_one_flame_web_app psql -U postgres -d postgres -v ON_ERROR_STOP=1 < scripts/local-stage2-probe.sql
-- Each check prints "PROBE PASS: ..." or stops with "PROBE FAIL: ...".
\set ON_ERROR_STOP 1
BEGIN;

CREATE FUNCTION pg_temp.uid(p_email text) RETURNS uuid LANGUAGE sql AS $$ SELECT id FROM auth.users WHERE email = p_email $$;
CREATE FUNCTION pg_temp.check(ok boolean, what text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'PROBE FAIL: %', what; END IF; RAISE NOTICE 'PROBE PASS: %', what; END $$;
-- Signed-in browser session for a seeded person (what the database's web interface does).
CREATE FUNCTION pg_temp.become(p_email text, p_aal text DEFAULT 'aal1') RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 PERFORM set_config('request.jwt.claims', json_build_object('sub', pg_temp.uid(p_email), 'role', 'authenticated', 'aal', p_aal)::text, true);
 PERFORM set_config('request.jwt.claim.sub', pg_temp.uid(p_email)::text, true);
 SET LOCAL ROLE authenticated;
END $$;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA pg_temp TO authenticated, anon;

CREATE TEMP TABLE probe_before AS
 SELECT (SELECT count(*) FROM pos_tabs) tabs, (SELECT count(*) FROM pos_tab_items) lines, (SELECT count(*) FROM pos_voids) voids,
  (SELECT count(*) FROM pos_stock_purchases) restocks, (SELECT count(*) FROM bar_regulars) regulars, (SELECT count(*) FROM game_sessions) sessions,
  (SELECT count(*) FROM bar_operation_receipts) receipts,
  (SELECT sum(price_jmd * quantity) FROM pos_tab_items WHERE business_id = 'b0000000-0000-4000-8000-000000000001') flames_lines,
  (SELECT sum(total_jmd) FROM pos_tabs WHERE business_id = 'b0000000-0000-4000-8000-000000000001') flames_tabs,
  (SELECT stock_quantity FROM pos_items WHERE name = 'Preview Lager' AND business_id = 'b0000000-0000-4000-8000-000000000001') flames_lager;
GRANT SELECT ON probe_before TO authenticated;

-- ── Copying: no stock, tabs or sales; a repeat adds nothing ──
SELECT pg_temp.check(bar_copy_items(pg_temp.uid('owner@example.test'), 'b0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000002',
 ARRAY(SELECT id FROM pos_items WHERE business_id = 'b0000000-0000-4000-8000-000000000001' AND name IN ('Preview Lager','Preview Rum Shot','Game Time (Preview)'))) = 2,
 'owner copied 2 items to Fola; Game Time skipped');
SELECT pg_temp.check((SELECT count(*) FROM pos_items WHERE business_id = 'b0000000-0000-4000-8000-000000000002' AND category = 'game_time') = 0, 'no Game Time item at Fola');
SELECT pg_temp.check((SELECT bool_and(stock_quantity = 0) FROM pos_items WHERE business_id = 'b0000000-0000-4000-8000-000000000002' AND copied_from_item_id IS NOT NULL), 'copied items start with stock 0');
SELECT pg_temp.check((SELECT (SELECT count(*) FROM pos_tabs) = tabs AND (SELECT count(*) FROM pos_tab_items) = lines AND (SELECT count(*) FROM pos_voids) = voids
 AND (SELECT count(*) FROM pos_stock_purchases) = restocks AND (SELECT count(*) FROM bar_regulars) = regulars AND (SELECT count(*) FROM game_sessions) = sessions
 AND (SELECT count(*) FROM bar_operation_receipts) = receipts FROM probe_before), 'copying created no tabs, lines, voids, restocks, regulars, sessions or receipts');
SELECT pg_temp.check(bar_copy_items(pg_temp.uid('owner@example.test'), 'b0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000002',
 ARRAY(SELECT id FROM pos_items WHERE business_id = 'b0000000-0000-4000-8000-000000000001' AND name IN ('Preview Lager','Preview Rum Shot'))) = 0, 'repeated copy created nothing');
DO $$ BEGIN
 PERFORM bar_copy_items(pg_temp.uid('both-bars@example.test'), 'b0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000002', '{}');
 RAISE EXCEPTION 'PROBE FAIL: bartender could copy';
EXCEPTION WHEN raise_exception THEN
 IF SQLERRM LIKE 'PROBE FAIL%' THEN RAISE; END IF; RAISE NOTICE 'PROBE PASS: a bartender cannot copy menu items (%)', SQLERRM;
END $$;

-- ── Same product, different price and stock; selling and restocking stay at that bar ──
UPDATE pos_items SET price_jmd = 550 WHERE business_id = 'b0000000-0000-4000-8000-000000000002' AND copied_from_item_id IS NOT NULL AND name = 'Preview Lager';
SELECT bar_record_purchase(gen_random_uuid(), pg_temp.uid('both-bars@example.test'),
 (SELECT id FROM pos_items WHERE business_id = 'b0000000-0000-4000-8000-000000000002' AND copied_from_item_id IS NOT NULL AND name = 'Preview Lager'), 12, 240, 2880, NULL, NULL, 'Probe restock');
CREATE TEMP TABLE probe_tab AS SELECT bar_open_tab(gen_random_uuid(), pg_temp.uid('fola-only@example.test'), 'Probe Fola tab', NULL, NULL, 'b0000000-0000-4000-8000-000000000002') AS id;
SELECT bar_apply_operation(gen_random_uuid(), pg_temp.uid('fola-only@example.test'), (SELECT id FROM probe_tab), 'add',
 jsonb_build_object('item_id', (SELECT id FROM pos_items WHERE business_id = 'b0000000-0000-4000-8000-000000000002' AND copied_from_item_id IS NOT NULL AND name = 'Preview Lager')));
SELECT pg_temp.check((SELECT price_jmd FROM pos_tab_items WHERE tab_id = (SELECT id FROM probe_tab)) = 550, 'Fola sale used the Fola price (550), not the Flames price (600)');
SELECT pg_temp.check((SELECT stock_quantity FROM pos_items WHERE business_id = 'b0000000-0000-4000-8000-000000000002' AND copied_from_item_id IS NOT NULL AND name = 'Preview Lager') = 11, 'Fola stock: 0 + 12 restocked - 1 sold = 11');
SELECT pg_temp.check((SELECT stock_quantity FROM pos_items WHERE name = 'Preview Lager' AND business_id = 'b0000000-0000-4000-8000-000000000001') = (SELECT flames_lager FROM probe_before), 'Flames lager stock untouched by the Fola restock and sale');
SELECT pg_temp.check((SELECT count(*) FROM pos_stock_purchases WHERE business_id = 'b0000000-0000-4000-8000-000000000001') = 1, 'no Flames restock record added');
DO $$ BEGIN
 PERFORM bar_apply_operation(gen_random_uuid(), pg_temp.uid('both-bars@example.test'), (SELECT id FROM probe_tab), 'add',
  jsonb_build_object('item_id', (SELECT id FROM pos_items WHERE name = 'Preview Lager' AND business_id = 'b0000000-0000-4000-8000-000000000001')));
 RAISE EXCEPTION 'PROBE FAIL: Flames item went on a Fola tab';
EXCEPTION WHEN raise_exception THEN
 IF SQLERRM LIKE 'PROBE FAIL%' THEN RAISE; END IF; RAISE NOTICE 'PROBE PASS: a Flames item cannot go on a Fola tab (%)', SQLERRM;
END $$;

-- ── No gaming at Fola in the database; fix (b) ──
DO $$ DECLARE msg text; BEGIN
 BEGIN INSERT INTO pos_items(name, category, price_jmd, business_id) VALUES ('Probe game', 'game_time', 600, 'b0000000-0000-4000-8000-000000000002'); msg := 'allowed';
 EXCEPTION WHEN raise_exception THEN msg := SQLERRM; END;
 PERFORM pg_temp.check(msg = 'Gaming is not offered at this business', 'database refuses a Game Time item at Fola');
 BEGIN INSERT INTO game_sessions(business_id, duration_type, price_jmd) VALUES ('b0000000-0000-4000-8000-000000000002', 'one_hour', 600); msg := 'allowed';
 EXCEPTION WHEN raise_exception THEN msg := SQLERRM; END;
 PERFORM pg_temp.check(msg = 'Gaming is not offered at this business', 'database refuses a game session at Fola');
 BEGIN INSERT INTO game_sessions(tab_item_id, duration_type, price_jmd) VALUES ((SELECT id FROM pos_tab_items WHERE tab_id = (SELECT id FROM probe_tab)), 'one_hour', 600); msg := 'allowed';
 EXCEPTION WHEN raise_exception THEN msg := SQLERRM; END;
 PERFORM pg_temp.check(msg LIKE 'The linked tab line must be Game Time%', 'a Flames session cannot link a Fola tab line (fix b)');
 BEGIN INSERT INTO game_sessions(tab_item_id, duration_type, price_jmd) VALUES ((SELECT l.id FROM pos_tab_items l WHERE l.business_id = 'b0000000-0000-4000-8000-000000000001' AND l.pos_item_id IS NOT NULL LIMIT 1), 'one_hour', 600); msg := 'allowed';
 EXCEPTION WHEN raise_exception THEN msg := SQLERRM; END;
 PERFORM pg_temp.check(msg LIKE 'The linked tab line must be Game Time%', 'a session cannot link a non-Game-Time line (fix b)');
END $$;

-- ── Old sales keep their price after a menu price change ──
UPDATE pos_items SET price_jmd = 999, cost_jmd = 999 WHERE name = 'Preview Lager' AND business_id = 'b0000000-0000-4000-8000-000000000001';
SELECT pg_temp.check((SELECT (SELECT sum(price_jmd * quantity) FROM pos_tab_items WHERE business_id = 'b0000000-0000-4000-8000-000000000001') = flames_lines
 AND (SELECT sum(total_jmd) FROM pos_tabs WHERE business_id = 'b0000000-0000-4000-8000-000000000001') = flames_tabs FROM probe_before), 'Flames sale lines and tab totals unchanged after a price change');

-- ── Per-bar figures, comps on their own line ──
SELECT pg_temp.check((SELECT revenue_jmd FROM bar_sales_payment_summary_for('b0000000-0000-4000-8000-000000000001', NULL) WHERE payment_method = 'comp')
 = (SELECT sum(total_jmd) FROM pos_tabs WHERE business_id = 'b0000000-0000-4000-8000-000000000001' AND status = 'closed' AND payment_method = 'comp'), 'comp row reported on its own');
SELECT pg_temp.check((SELECT sum(revenue_jmd) FROM bar_sales_by_category_for('b0000000-0000-4000-8000-000000000001', NULL))
 = (SELECT sum(total_jmd) FROM pos_tabs WHERE business_id = 'b0000000-0000-4000-8000-000000000001' AND status = 'closed' AND payment_method = 'cash'), 'Flames category sales equal paid (cash) tabs, comps left out');

-- ── Signed-in people through the browser role ──
INSERT INTO gamer_members(id, display_name, email) VALUES ('c0000000-0000-4000-8000-0000000000aa', 'Probe gamer', 'probe-gamer@example.test');
INSERT INTO gamer_balance_transactions(member_id, type, amount_minutes) VALUES ('c0000000-0000-4000-8000-0000000000aa', 'topup', 30);
DO $$ DECLARE n int; msg text; BEGIN
 PERFORM pg_temp.become('fola-only@example.test');
 PERFORM pg_temp.check((SELECT count(*) FROM pos_items WHERE business_id = 'b0000000-0000-4000-8000-000000000001') = 0, 'Fola-only sees no Flames menu items');
 PERFORM pg_temp.check((SELECT count(*) FROM pos_items WHERE copied_from_item_id IS NOT NULL) = 2, 'Fola-only sees the 2 copied Fola items');
 PERFORM pg_temp.check((SELECT count(*) FROM gamer_members) = 0, 'Fola-only staff see no gamer members');
 BEGIN PERFORM bar_copy_items(pg_temp.uid('owner@example.test'), 'b0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000002', '{}'); msg := 'allowed';
 EXCEPTION WHEN insufficient_privilege THEN msg := 'denied'; END;
 PERFORM pg_temp.check(msg = 'denied', 'the browser role cannot call the copy function');
 BEGIN PERFORM * FROM bar_sales_by_category_for('b0000000-0000-4000-8000-000000000001', NULL); msg := 'allowed';
 EXCEPTION WHEN insufficient_privilege THEN msg := 'denied'; END;
 PERFORM pg_temp.check(msg = 'denied', 'the browser role cannot call the per-bar sales functions');
 BEGIN UPDATE pos_items SET price_jmd = 1 WHERE copied_from_item_id IS NOT NULL; msg := 'allowed';
 EXCEPTION WHEN insufficient_privilege THEN msg := 'denied'; END;
 PERFORM pg_temp.check(msg = 'denied', 'the browser role cannot change menu prices');
 RESET ROLE;

 PERFORM pg_temp.become('flames-only@example.test');
 PERFORM pg_temp.check((SELECT count(*) FROM pos_items WHERE business_id = 'b0000000-0000-4000-8000-000000000002') = 0, 'Flames-only sees no Fola menu items');
 PERFORM pg_temp.check((SELECT count(*) FROM gamer_members) = 1, 'Flames staff can read gamer members');
 PERFORM pg_temp.check((SELECT count(*) FROM gamer_balance_transactions) = 0, 'Flames staff cannot read gamer balances');
 RESET ROLE;

 PERFORM pg_temp.become('artist@example.test');
 PERFORM pg_temp.check((SELECT count(*) FROM gamer_members) + (SELECT count(*) FROM gamer_balance_transactions) = 0, 'a plain artist sees no gamer data');
 BEGIN INSERT INTO gamer_balance_transactions(member_id, type, amount_minutes) VALUES ('c0000000-0000-4000-8000-0000000000aa', 'adjustment', 999); msg := 'allowed';
 EXCEPTION WHEN insufficient_privilege THEN msg := 'denied'; END;
 PERFORM pg_temp.check(msg = 'denied', 'a signed-in account can no longer write gamer balances (fix a)');
 BEGIN UPDATE gamer_members SET minutes_balance = 999; msg := 'allowed';
 EXCEPTION WHEN insufficient_privilege THEN msg := 'denied'; END;
 PERFORM pg_temp.check(msg = 'denied', 'a signed-in account cannot change gamer members');
 RESET ROLE;

 PERFORM pg_temp.become('owner@example.test');
 PERFORM pg_temp.check((SELECT count(*) FROM gamer_balance_transactions) = 1 AND (SELECT count(*) FROM gamer_members) = 1, 'the owner can read both gamer tables');
 RESET ROLE;

 SET LOCAL ROLE anon;
 BEGIN PERFORM count(*) FROM gamer_balance_transactions; msg := 'allowed';
 EXCEPTION WHEN insufficient_privilege THEN msg := 'denied'; END;
 PERFORM pg_temp.check(msg = 'denied', 'visitors (not signed in) cannot read gamer balances');
 RESET ROLE;
END $$;

ROLLBACK;
\echo 'Probe finished; every change above was rolled back.'
