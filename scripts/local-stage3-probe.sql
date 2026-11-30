-- Stage 3 probe of the REAL local Supabase database (Postgres in Docker), as the
-- seeded made-up people from supabase/seed.sql. Everything runs inside one
-- transaction that is rolled back at the end, so nothing is kept.
-- LOCAL ONLY. Never run this against the hosted database.
--
-- Run from the project folder after `supabase db reset --local`:
--   docker exec -i supabase_db_one_flame_web_app psql -U postgres -d postgres -v ON_ERROR_STOP=1 < scripts/local-stage3-probe.sql
-- Each check prints "PROBE PASS: ..." or stops with "PROBE FAIL: ...".
\set ON_ERROR_STOP 1
BEGIN;

CREATE FUNCTION pg_temp.uid(p_email text) RETURNS uuid LANGUAGE sql AS $$ SELECT id FROM auth.users WHERE email = p_email $$;
CREATE FUNCTION pg_temp.check(ok boolean, what text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'PROBE FAIL: %', what; END IF; RAISE NOTICE 'PROBE PASS: %', what; END $$;
-- Runs a statement that must fail with a message matching the pattern.
CREATE FUNCTION pg_temp.refused(p_sql text, p_pattern text, what text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE msg text;
BEGIN
 BEGIN EXECUTE p_sql; msg := 'ran';
 EXCEPTION WHEN OTHERS THEN msg := SQLERRM; END;
 PERFORM pg_temp.check(msg ~* p_pattern, what || ' [' || msg || ']');
END $$;
-- Signed-in browser session for a seeded person (what the database's web interface does).
CREATE FUNCTION pg_temp.become(p_email text, p_aal text DEFAULT 'aal1') RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 PERFORM set_config('request.jwt.claims', json_build_object('sub', pg_temp.uid(p_email), 'role', 'authenticated', 'aal', p_aal)::text, true);
 PERFORM set_config('request.jwt.claim.sub', pg_temp.uid(p_email)::text, true);
 SET LOCAL ROLE authenticated;
END $$;
CREATE FUNCTION pg_temp.seen(p_table text) RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE n bigint; BEGIN EXECUTE format('SELECT count(*) FROM public.%I', p_table) INTO n; RETURN n; END $$;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA pg_temp TO authenticated, anon;

CREATE TEMP TABLE probe AS SELECT
 'b0000000-0000-4000-8000-000000000001'::uuid flames, 'b0000000-0000-4000-8000-000000000002'::uuid fola,
 'b0000000-0000-4000-8000-000000000003'::uuid salon,
 pg_temp.uid('owner@example.test') owner, pg_temp.uid('stylist@example.test') stylist,
 pg_temp.uid('second-stylist@example.test') stylist2, pg_temp.uid('salon-and-bar@example.test') bothp,
 pg_temp.uid('both-bars@example.test') bartender, pg_temp.uid('artist@example.test') artist,
 (SELECT id FROM salon_services WHERE name = 'Preview Knotless Braids') braids,
 (SELECT id FROM salon_services WHERE name = 'Preview Wash and Blow-dry') wash,
 (SELECT id FROM pos_tabs WHERE status = 'open' AND business_id = 'b0000000-0000-4000-8000-000000000001' LIMIT 1) open_tab,
 (SELECT id FROM pos_items WHERE name = 'Preview Lager' AND business_id = 'b0000000-0000-4000-8000-000000000001') lager;
CREATE TEMP TABLE bar_before AS SELECT (SELECT count(*) FROM pos_tabs) tabs, (SELECT count(*) FROM pos_tab_items) lines,
 (SELECT count(*) FROM pos_stock_purchases) restocks, (SELECT sum(stock_quantity) FROM pos_items) stock, (SELECT sum(total_jmd) FROM pos_tabs) totals;
GRANT SELECT ON probe, bar_before TO authenticated;

SELECT pg_temp.check((SELECT stylist IS NOT NULL AND stylist2 IS NOT NULL AND bothp IS NOT NULL AND braids IS NOT NULL AND open_tab IS NOT NULL FROM probe), 'seeded stylists, bartender-stylist, services and an open Flames tab exist');
SELECT pg_temp.check((SELECT role FROM profiles WHERE id = (SELECT stylist FROM probe)) = 'staff', 'the seeded stylist has the staff role');
SELECT pg_temp.check(NOT EXISTS (SELECT 1 FROM business_staff WHERE user_id = (SELECT stylist FROM probe) AND job = 'bar_staff'), 'the seeded stylist has no bar row');
SELECT pg_temp.check((SELECT count(*) FROM business_staff WHERE user_id = (SELECT bothp FROM probe) AND is_active) = 2, 'the bartender-stylist has exactly Flames and the salon');

-- ── Stylist: refused at every bar table and function, reads the salon ──
SELECT pg_temp.become('stylist@example.test');
SELECT pg_temp.check(pg_temp.seen('pos_items') = 0 AND pg_temp.seen('pos_tabs') = 0 AND pg_temp.seen('pos_tab_items') = 0
 AND pg_temp.seen('pos_voids') = 0 AND pg_temp.seen('pos_stock_purchases') = 0 AND pg_temp.seen('game_sessions') = 0, 'stylist reads no bar table rows');
SELECT pg_temp.refused('SELECT count(*) FROM bar_regulars', 'permission denied|^ran$', 'stylist: regulars query runs under rules');
SELECT pg_temp.check((SELECT count(*) FROM bar_regulars) = 0, 'stylist: no regulars visible') WHERE has_table_privilege('bar_regulars', 'SELECT');
SELECT pg_temp.refused('SELECT count(*) FROM bar_operation_receipts', 'permission denied', 'stylist: till receipts not readable');
SELECT pg_temp.check(pg_temp.seen('salon_services') >= 3 AND pg_temp.seen('salon_payments') >= 2, 'stylist reads the salon price list and payments');
SELECT pg_temp.check(pg_temp.seen('business_change_log') = 0, 'stylist cannot read the change log');
SELECT pg_temp.check(has_business_access((SELECT salon FROM probe)) AND NOT has_business_access((SELECT salon FROM probe), 'bar')
 AND has_business_access((SELECT salon FROM probe), 'salon') AND NOT has_business_access((SELECT flames FROM probe), 'bar'),
 'fix (c): the old check passes the stylist''s salon row; the kind-aware check refuses it for bar tables');
SELECT pg_temp.refused(format('INSERT INTO pos_tabs(name, opened_by, business_id) VALUES (%L, %L, %L)', 'x', (SELECT stylist FROM probe), (SELECT salon FROM probe)), 'permission denied|row-level|belong to a bar', 'stylist cannot write a bar tab, even under the salon');
SELECT pg_temp.refused(format('SELECT bar_open_tab(%L, %L, %L, NULL, NULL, %L)', gen_random_uuid(), (SELECT stylist FROM probe), 'x', (SELECT flames FROM probe)), 'permission denied', 'browser stylist cannot call bar_open_tab');
SELECT pg_temp.refused(format('SELECT bar_apply_operation(%L, %L, %L, %L, %L)', gen_random_uuid(), (SELECT stylist FROM probe), (SELECT open_tab FROM probe), 'add', json_build_object('item_id', (SELECT lager FROM probe))), 'permission denied', 'browser stylist cannot call bar_apply_operation');
SELECT pg_temp.refused(format('SELECT * FROM bar_sales_payment_summary_for(%L, NULL)', (SELECT flames FROM probe)), 'permission denied', 'browser stylist cannot read bar sales');
SELECT pg_temp.refused(format('SELECT salon_record_payment(%L, %L, %L, %L, %L, 4000, %L, NULL, true)', gen_random_uuid(), (SELECT stylist FROM probe), (SELECT salon FROM probe), (SELECT braids FROM probe), (SELECT stylist FROM probe), 'cash'), 'permission denied', 'browser cannot call the salon payment function directly');
SELECT pg_temp.refused(format('UPDATE salon_payments SET amount_jmd = 1 WHERE business_id = %L', (SELECT salon FROM probe)), 'permission denied', 'browser cannot change a salon payment');
SELECT pg_temp.refused('TRUNCATE salon_payments', 'permission denied', 'browser cannot empty salon payments');
RESET ROLE;
-- Server-side till functions with the stylist as the person: all refused, nothing changed.
SELECT pg_temp.refused(format('SELECT bar_open_tab(%L, %L, %L, NULL, NULL)', gen_random_uuid(), (SELECT stylist FROM probe), 'x'), 'Staff access required', 'stylist refused: old open-tab');
SELECT pg_temp.refused(format('SELECT bar_open_tab(%L, %L, %L, NULL, NULL, %L)', gen_random_uuid(), (SELECT stylist FROM probe), 'x', (SELECT fola FROM probe)), 'Staff access required', 'stylist refused: open-tab at Fola');
SELECT pg_temp.refused(format('SELECT bar_open_tab(%L, %L, %L, NULL, NULL, %L)', gen_random_uuid(), (SELECT stylist FROM probe), 'x', (SELECT salon FROM probe)), 'Staff access required|Not a bar', 'stylist refused: open-tab at the salon');
SELECT pg_temp.refused(format('SELECT bar_apply_operation(%L, %L, %L, %L, %L)', gen_random_uuid(), (SELECT stylist FROM probe), (SELECT open_tab FROM probe), 'add', json_build_object('item_id', (SELECT lager FROM probe))), 'Staff access required', 'stylist refused: add to a tab');
SELECT pg_temp.refused(format('SELECT bar_apply_operation(%L, %L, %L, %L, %L)', gen_random_uuid(), (SELECT stylist FROM probe), (SELECT open_tab FROM probe), 'close', '{"payment_method":"cash"}'), 'Staff access required', 'stylist refused: close a tab');
SELECT pg_temp.refused(format('SELECT bar_apply_operation(%L, %L, %L, %L, %L)', gen_random_uuid(), (SELECT stylist FROM probe), (SELECT open_tab FROM probe), 'void', '{}'), 'Staff access required', 'stylist refused: void a tab');
SELECT pg_temp.refused(format('SELECT bar_record_purchase(%L, %L, %L, 1, 1, 1, NULL, NULL, NULL)', gen_random_uuid(), (SELECT stylist FROM probe), (SELECT lager FROM probe)), 'Staff access required', 'stylist refused: restock');
SELECT pg_temp.refused(format('SELECT bar_copy_items(%L, %L, %L, ARRAY[%L]::uuid[])', (SELECT stylist FROM probe), (SELECT flames FROM probe), (SELECT fola FROM probe), (SELECT lager FROM probe)), 'Only the owner', 'stylist refused: copy menu items');
SELECT pg_temp.check((SELECT (SELECT count(*) FROM pos_tabs) = tabs AND (SELECT count(*) FROM pos_tab_items) = lines AND (SELECT count(*) FROM pos_stock_purchases) = restocks
 AND (SELECT sum(stock_quantity) FROM pos_items) = stock AND (SELECT sum(total_jmd) FROM pos_tabs) = totals FROM bar_before), 'no bar record changed by any stylist attempt');

-- ── Bartender (no salon row) and artist: refused at the salon ──
SELECT pg_temp.become('both-bars@example.test');
SELECT pg_temp.check(pg_temp.seen('salon_services') = 0 AND pg_temp.seen('salon_payments') = 0 AND pg_temp.seen('salon_refunds') = 0 AND pg_temp.seen('business_change_log') = 0, 'bartender reads no salon record');
SELECT pg_temp.check(pg_temp.seen('pos_tabs') > 0, 'bartender still reads bar tabs');
RESET ROLE;
SELECT pg_temp.become('artist@example.test');
SELECT pg_temp.check(pg_temp.seen('salon_services') = 0 AND pg_temp.seen('salon_payments') = 0, 'artist reads no salon record');
RESET ROLE;
SELECT pg_temp.refused(format('SELECT salon_record_payment(%L, %L, %L, %L, %L, 4000, %L, NULL, true)', gen_random_uuid(), (SELECT bartender FROM probe), (SELECT salon FROM probe), (SELECT braids FROM probe), (SELECT stylist FROM probe), 'cash'), 'No access to this business', 'bartender refused: salon payment');
SELECT pg_temp.refused(format('SELECT salon_record_payment(%L, %L, %L, %L, %L, 4000, %L, NULL, true)', gen_random_uuid(), (SELECT artist FROM probe), (SELECT salon FROM probe), (SELECT braids FROM probe), (SELECT stylist FROM probe), 'cash'), 'No access to this business', 'artist refused: salon payment');
SELECT pg_temp.refused(format('SELECT salon_save_service(%L, %L, NULL, %L, %L, NULL, 1000, true, 0, NULL)', (SELECT bartender FROM probe), (SELECT salon FROM probe), 'service', 'x'), 'Only the owner', 'bartender refused: price list');

-- ── Bartender-stylist: both, on purpose ──
SELECT pg_temp.become('salon-and-bar@example.test');
SELECT pg_temp.check(pg_temp.seen('pos_tabs') > 0 AND pg_temp.seen('salon_payments') > 0, 'bartender-stylist reads Flames tabs and salon payments');
SELECT pg_temp.check((SELECT count(*) FROM pos_items WHERE business_id = (SELECT fola FROM probe)) = 0, 'bartender-stylist sees no Fola items (not given Fola)');
RESET ROLE;

-- ── Payments: fields, repeated taps, price note ──
CREATE TEMP TABLE pay AS SELECT gen_random_uuid() AS req;
SELECT salon_record_payment((SELECT req FROM pay), (SELECT bothp FROM probe), (SELECT salon FROM probe), (SELECT braids FROM probe), (SELECT stylist2 FROM probe), 4000, 'bank_transfer', NULL, true) FROM generate_series(1, 3);
SELECT pg_temp.check((SELECT count(*) FROM salon_payments WHERE request_id = (SELECT req FROM pay)) = 1, 'the same request number three times: one payment');
SELECT pg_temp.check((SELECT business_id = (SELECT salon FROM probe) AND service_name = 'Preview Knotless Braids' AND list_price_jmd = 4000 AND amount_jmd = 4000
 AND stylist_id = (SELECT stylist2 FROM probe) AND entered_by = (SELECT bothp FROM probe) AND payment_method = 'bank_transfer' AND paid_at IS NOT NULL AND status = 'paid'
 FROM salon_payments WHERE request_id = (SELECT req FROM pay)), 'payment keeps service, list price, amount, stylist, method, time and who entered it');
SELECT pg_temp.refused(format('INSERT INTO salon_payments(business_id, request_id, service_id, service_name, list_price_jmd, amount_jmd, stylist_id, payment_method, entered_by) VALUES (%L, %L, %L, %L, 4000, 4000, %L, %L, %L)',
 (SELECT salon FROM probe), (SELECT req FROM pay), (SELECT braids FROM probe), 'x', (SELECT stylist FROM probe), 'cash', (SELECT stylist FROM probe)), 'duplicate key', 'the database refuses a second payment with the same request number');
SELECT pg_temp.refused(format('SELECT salon_record_payment(%L, %L, %L, %L, %L, 4500, %L, NULL, true)', gen_random_uuid(), (SELECT stylist FROM probe), (SELECT salon FROM probe), (SELECT braids FROM probe), (SELECT stylist FROM probe), 'cash'), 'note', 'a changed price needs a note');
SELECT pg_temp.refused(format('SELECT salon_record_payment(%L, %L, %L, %L, %L, 4000, %L, NULL, true)', gen_random_uuid(), (SELECT stylist FROM probe), (SELECT salon FROM probe), (SELECT braids FROM probe), (SELECT stylist FROM probe), 'card'), 'cash or bank transfer', 'card refused');
SELECT pg_temp.refused(format('SELECT salon_record_payment(%L, %L, %L, %L, %L, 4000, %L, NULL, false)', gen_random_uuid(), (SELECT stylist FROM probe), (SELECT salon FROM probe), (SELECT braids FROM probe), (SELECT stylist FROM probe), 'cash'), 'full payment', 'part-payment refused');
SELECT pg_temp.refused(format('SELECT salon_record_payment(%L, %L, %L, %L, %L, 4000, %L, NULL, true)', gen_random_uuid(), (SELECT stylist FROM probe), (SELECT salon FROM probe), (SELECT braids FROM probe), (SELECT bartender FROM probe), 'cash'), 'stylist who works here', 'a bartender without a salon row cannot be the stylist');
SELECT pg_temp.check(salon_record_payment(gen_random_uuid(), (SELECT stylist FROM probe), (SELECT salon FROM probe), (SELECT braids FROM probe), (SELECT stylist FROM probe), 4500, 'cash', 'Probe: extra-long hair', true) IS NOT NULL, 'a changed price with a note is saved');

-- ── Old payment keeps its price after a price change ──
SELECT pg_temp.refused(format('SELECT salon_save_service(%L, %L, %L, %L, %L, NULL, 4800, true, 1, NULL)', (SELECT owner FROM probe), (SELECT salon FROM probe), (SELECT braids FROM probe), 'hairstyle', 'Preview Knotless Braids'), 'reason', 'a price change needs a reason');
SELECT salon_save_service((SELECT owner FROM probe), (SELECT salon FROM probe), (SELECT braids FROM probe), 'hairstyle', 'Preview Knotless Braids', NULL, 4800, true, 1, 'Probe price rise');
SELECT pg_temp.check((SELECT list_price_jmd = 4000 AND amount_jmd = 4000 FROM salon_payments WHERE request_id = (SELECT req FROM pay)), 'the earlier payment keeps J$4,000 after the price rise');
SELECT pg_temp.check((SELECT action = 'price_changed' AND before->>'price_jmd' = '4000' AND after->>'price_jmd' = '4800' AND reason = 'Probe price rise' AND actor_id = (SELECT owner FROM probe)
 FROM business_change_log WHERE record_id = (SELECT braids FROM probe) ORDER BY created_at DESC LIMIT 1), 'the price change is logged with before, after, who and why');
SELECT salon_save_service((SELECT owner FROM probe), (SELECT salon FROM probe), (SELECT wash FROM probe), 'service', 'Preview Wash and Blow-dry', NULL, 3000, false, 2, 'Probe: not offered');
SELECT pg_temp.refused(format('SELECT salon_record_payment(%L, %L, %L, %L, %L, 3000, %L, NULL, true)', gen_random_uuid(), (SELECT stylist FROM probe), (SELECT salon FROM probe), (SELECT wash FROM probe), (SELECT stylist FROM probe), 'cash'), 'no longer offered', 'a deactivated service cannot be paid for');
SELECT pg_temp.refused(format('DELETE FROM salon_services WHERE id = %L', (SELECT wash FROM probe)), 'foreign key', 'a service with payments cannot be deleted');

-- ── Refunds and cancellations: owner only, who/what/why kept ──
CREATE TEMP TABLE target AS SELECT id FROM salon_payments WHERE request_id = (SELECT req FROM pay);
SELECT pg_temp.refused(format('SELECT salon_correct_payment(%L, %L, %L, %L, 1000, %L, %L)', gen_random_uuid(), p, (SELECT id FROM target), 'refunded', 'cash', 'probe'), 'Only the owner', 'refund refused for ' || who)
 FROM (VALUES ((SELECT stylist FROM probe), 'stylist'), ((SELECT bothp FROM probe), 'bartender-stylist'), ((SELECT bartender FROM probe), 'bartender'), ((SELECT artist FROM probe), 'artist')) v(p, who);
SELECT pg_temp.refused(format('SELECT salon_correct_payment(%L, %L, %L, %L, NULL, NULL, %L)', gen_random_uuid(), (SELECT stylist FROM probe), (SELECT id FROM target), 'cancelled', 'probe'), 'Only the owner', 'cancel refused for the stylist');
SELECT salon_correct_payment(gen_random_uuid(), (SELECT owner FROM probe), (SELECT id FROM target), 'refunded', 1500, 'cash', 'Probe: customer unhappy');
SELECT pg_temp.check((SELECT r.action = 'refunded' AND r.amount_jmd = 1500 AND r.method = 'cash' AND r.reason = 'Probe: customer unhappy' AND r.actor_id = (SELECT owner FROM probe)
 AND p.status = 'refunded' AND p.status_changed_by = (SELECT owner FROM probe) AND p.status_changed_at IS NOT NULL AND p.amount_jmd = 4000
 FROM salon_refunds r JOIN salon_payments p ON p.id = r.payment_id WHERE r.payment_id = (SELECT id FROM target)), 'the refund keeps who, when, how much, how and why; the payment is kept');
SELECT pg_temp.refused(format('SELECT salon_correct_payment(%L, %L, %L, %L, NULL, NULL, %L)', gen_random_uuid(), (SELECT owner FROM probe), (SELECT id FROM target), 'cancelled', 'again'), 'already cancelled or refunded', 'one correction per payment');
SELECT pg_temp.refused(format('DELETE FROM salon_payments WHERE id = %L', (SELECT id FROM target)), 'kept', 'a payment cannot be deleted');

-- ── Collections around midnight and the month end (far from the seeded payments) ──
-- 23:59:59 Jamaica on 31 January 2027 = 04:59:59 UTC on 1 February; midnight = 05:00 UTC.
CREATE TEMP TABLE edge(label text, at timestamptz, amount int);
INSERT INTO edge VALUES ('Sun 31 Jan 23:59:59.999', '2027-02-01 04:59:59.999+00', 1001), ('Mon 1 Feb 00:00:00', '2027-02-01 05:00:00+00', 1002),
 ('Sun 7 Feb 23:59:59', '2027-02-08 04:59:59+00', 1004), ('Mon 8 Feb 00:00:00', '2027-02-08 05:00:00+00', 1008),
 ('Sat 30 Jan 12:00', '2027-01-30 17:00:00+00', 1016);
INSERT INTO salon_payments(business_id, request_id, service_id, service_name, list_price_jmd, amount_jmd, price_note, stylist_id, payment_method, entered_by, paid_at)
SELECT (SELECT salon FROM probe), gen_random_uuid(), (SELECT braids FROM probe), 'Preview Knotless Braids', 4800, amount, 'Probe boundary', (SELECT stylist FROM probe),
 CASE WHEN amount IN (1001, 1008) THEN 'cash' ELSE 'bank_transfer' END, (SELECT stylist FROM probe), at FROM edge;
CREATE FUNCTION pg_temp.total(p_period text, p_day date) RETURNS bigint LANGUAGE sql AS $$
 SELECT collected_jmd FROM salon_collections('b0000000-0000-4000-8000-000000000003', p_period, p_day) WHERE dimension = 'total' $$;
CREATE FUNCTION pg_temp.n(p_period text, p_day date) RETURNS int LANGUAGE sql AS $$
 SELECT payments FROM salon_collections('b0000000-0000-4000-8000-000000000003', p_period, p_day) WHERE dimension = 'total' $$;
SET LOCAL TimeZone = 'Asia/Tokyo';
SELECT pg_temp.check(pg_temp.total('day', '2027-01-31') = 1001 AND pg_temp.n('day', '2027-01-31') = 1, '23:59:59.999 on 31 January is in 31 January');
SELECT pg_temp.check(pg_temp.total('day', '2027-02-01') = 1002 AND pg_temp.n('day', '2027-02-01') = 1, 'exactly midnight is in 1 February');
SELECT pg_temp.check(pg_temp.total('month', '2027-01-15') = 1001 + 1016, 'January month includes 31 January 23:59:59 only');
SELECT pg_temp.check(pg_temp.total('month', '2027-02-27') = 1002 + 1004 + 1008, 'February month starts exactly at midnight');
SELECT pg_temp.check(pg_temp.total('week', '2027-01-31') = 1001 + 1016, 'Monday 25 – Sunday 31 January week');
SELECT pg_temp.check(pg_temp.total('week', '2027-02-03') = 1002 + 1004, 'Monday 1 – Sunday 7 February week, up to 23:59:59 on Sunday');
SELECT pg_temp.check(pg_temp.total('week', '2027-02-08') = 1008, 'a new week starts exactly at midnight on Monday');
SELECT pg_temp.check((SELECT sum(collected_jmd) FROM salon_collections('b0000000-0000-4000-8000-000000000003', 'month', '2027-02-01') WHERE dimension = 'service')
 = pg_temp.total('month', '2027-02-01') AND (SELECT sum(collected_jmd) FROM salon_collections('b0000000-0000-4000-8000-000000000003', 'month', '2027-02-01') WHERE dimension = 'stylist')
 = pg_temp.total('month', '2027-02-01'), 'by service and by stylist add up to the total');
SELECT pg_temp.check((SELECT cash_jmd = 1008 AND bank_jmd = 1002 + 1004 FROM salon_collections('b0000000-0000-4000-8000-000000000003', 'month', '2027-02-01') WHERE dimension = 'total'), 'cash and bank transfer shown apart');
SELECT pg_temp.check((SELECT sum(pg_temp.total('day', d::date)) FROM generate_series('2027-01-25'::date, '2027-02-14'::date, interval '1 day') d) = 1001 + 1002 + 1004 + 1008 + 1016,
 'every boundary payment appears in exactly one day');
SELECT pg_temp.check(pg_temp.total('day', (now() AT TIME ZONE 'America/Jamaica')::date) >= 4000, 'today''s view includes today''s seeded and probe payments');

ROLLBACK;
