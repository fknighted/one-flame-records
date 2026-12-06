// Stage 4 of the three-business plan: cash movements, closing counts and
// reports, each business on its own trading day (bars 5 a.m. to 5 a.m.,
// salon midnight to midnight, Jamaica time), Monday–Sunday weeks and calendar
// months; plus the stage 3 review fix (invite sets the staff role first).
// An isolated in-memory PostgreSQL engine with made-up people and money only:
// no credentials, network, owner data or emails. The real local Supabase is
// probed separately by scripts/local-stage4-probe.sql.
import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import ts from 'typescript';

const FLAMES = 'b0000000-0000-4000-8000-000000000001';
const FOLA = 'b0000000-0000-4000-8000-000000000002';
const SALON = 'b0000000-0000-4000-8000-000000000003';
const STAGE4 = '20261130000004';
const id = () => crypto.randomUUID();
const migrations = fs.readdirSync('supabase/migrations').filter(f => f.endsWith('.sql')).sort();

function load(file, imports = {}) {
 const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
 const m = { exports: {} };
 new Function('require', 'module', 'exports', 'process', code)(name => { if (!(name in imports)) throw new Error(`Unexpected import ${name} in ${file}`); return imports[name]; }, m, m.exports, { env: { NODE_ENV: 'test', NEXT_PUBLIC_SITE_URL: 'http://127.0.0.1:3100' } });
 return m.exports;
}

// ── 1. The day calculation in code ──────────────────────────────────────────
const day = load('src/lib/trading-day.ts');
const at = iso => new Date(iso);
// Mon 1 Dec 2025 is both a month end (Nov → Dec) and a week boundary (Sun → Mon).
assert.equal(day.tradingDate(at('2025-12-01T09:59:59Z'), 5), '2025-11-30', 'bar: 4:59:59 a.m. Mon 1 Dec belongs to Sun 30 Nov');
assert.equal(day.tradingDate(at('2025-12-01T10:00:00Z'), 5), '2025-12-01', 'bar: 5:00:00 a.m. starts Mon 1 Dec');
assert.equal(day.tradingDate(at('2025-12-01T07:00:00Z'), 5), '2025-11-30', 'bar: a 2 a.m. payment belongs to the previous evening');
assert.equal(day.tradingDate(at('2025-12-01T07:00:00Z'), 0), '2025-12-01', 'salon: the same 2 a.m. moment is already the new day');
assert.equal(day.tradingDate(at('2025-12-01T04:59:59Z'), 0), '2025-11-30', 'salon: 11:59:59 p.m. is still 30 Nov');
assert.equal(day.tradingDate(at('2025-12-01T05:00:00Z'), 0), '2025-12-01', 'salon: midnight starts 1 Dec');
assert.equal(day.tradingDate(at('2026-01-01T09:59:59Z'), 5), '2025-12-31', 'bar: year end');
assert.equal(day.tradingDate(at('2026-01-01T05:00:00Z'), 0), '2026-01-01', 'salon: year end');
let b = day.periodBounds('month', '2025-11-30', 5);
assert.deepEqual([b.start.toISOString(), b.end.toISOString(), b.firstDay, b.lastDay], ['2025-11-01T10:00:00.000Z', '2025-12-01T10:00:00.000Z', '2025-11-01', '2025-11-30'], 'bar November: 5 a.m. on the 1st to 5 a.m. on 1 Dec');
b = day.periodBounds('month', '2025-11-30', 0);
assert.deepEqual([b.start.toISOString(), b.end.toISOString()], ['2025-11-01T05:00:00.000Z', '2025-12-01T05:00:00.000Z'], 'salon November: midnight to midnight');
b = day.periodBounds('week', '2025-11-30', 5);
assert.deepEqual([b.firstDay, b.lastDay, b.start.toISOString(), b.end.toISOString()], ['2025-11-24', '2025-11-30', '2025-11-24T10:00:00.000Z', '2025-12-01T10:00:00.000Z'], 'a Sunday belongs to the week starting Monday');
b = day.periodBounds('week', '2025-12-01', 5);
assert.deepEqual([b.firstDay, b.lastDay], ['2025-12-01', '2025-12-07'], 'Monday starts a new week');
b = day.periodBounds('day', '2025-11-30', 5);
assert.ok(b.start <= at('2025-12-01T09:59:59Z') && at('2025-12-01T09:59:59Z') < b.end && !(at('2025-12-01T10:00:00Z') < b.end), 'the bar day is [5 a.m., next 5 a.m.)');
assert.deepEqual([day.shiftTradingPeriod('2025-12-31', 'month', 1), day.shiftTradingPeriod('2025-03-31', 'month', -1), day.shiftTradingPeriod('2025-12-01', 'week', -1)], ['2026-01-01', '2025-02-01', '2025-11-24']);
assert.equal(day.dayBoundaryWords(5), '5 a.m. to 5 a.m.'); assert.equal(day.dayBoundaryWords(0), 'midnight to midnight');
const cash = load('src/lib/cash.ts');
assert.equal(cash.expectedCash({ opening: 5000, cashSales: 2000, cashTips: 300, cashAdded: 1000, cashRemoved: 4050, cashRefunds: 0 }), 4250);
assert.deepEqual([-250, 0, 120].map(cash.differenceWords), ['J$250 short', 'Exactly right', 'J$120 over']);
assert.deepEqual(['0', '12,500', 'J$300', '-1', '1.5', ''].map(cash.parseWholeJmdOrZero), [0, 12500, 300, null, null, null]);
assert.equal(cash.cashErrorMessage('ERROR: This day is closed. Only the owner can reopen it'), 'This day is closed. Only the owner can reopen it.');
console.log('PASS: trading days in code: bar 4:59:59/5:00:00 a.m. and salon 23:59:59/00:00 land in the right day, Monday–Sunday week and calendar month, including Nov 30 → Dec 1 and year end; expected cash formula and plain "short/over" wording');

// ── Database helpers (same shape as the stage 1–3 tests) ────────────────────
async function freshDb() {
 const db = new PGlite();
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
CREATE SCHEMA auth; CREATE SCHEMA storage;
CREATE TABLE auth.users(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),email text,raw_user_meta_data jsonb DEFAULT '{}',banned_until timestamptz,encrypted_password text);
CREATE TABLE auth.mfa_factors(user_id uuid,status text);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT NULLIF(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql AS $$ SELECT COALESCE(NULLIF(current_setting('request.jwt.claim.role',true),''),'service_role') $$;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$ SELECT COALESCE(NULLIF(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
CREATE TABLE storage.buckets(id text PRIMARY KEY,file_size_limit bigint,allowed_mime_types text[]);
INSERT INTO storage.buckets(id) VALUES('public-media'),('private-assets'),('generated-videos');
GRANT USAGE ON SCHEMA public,auth TO anon,authenticated,service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon,authenticated,service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon,authenticated,service_role;`);
 return db;
}
async function migrate(db, { before, from, only } = {}) {
 for (const file of migrations) {
  if (only && !file.startsWith(only)) continue;
  if (before && file >= before) continue;
  if (from && file < from) continue;
  if (file.startsWith('20260809')) await db.exec('UPDATE pos_items SET cost_cents=round(cost_cents/100.0)*100 WHERE cost_cents%100<>0');
  try { await db.exec(fs.readFileSync('supabase/migrations/' + file, 'utf8')); }
  catch (e) { console.error('Migration failed:', file, e.message); throw e; }
 }
}
const undo = name => fs.readFileSync(`supabase/rollbacks/${name}.down.sql`, 'utf8');
const H = db => ({
 scalar: async (sql, args = []) => Object.values((await db.query(sql, args)).rows[0])[0],
 rows: async (sql, args = []) => (await db.query(sql, args)).rows,
});
async function person(db, role, { bar = false, rows = [] } = {}) {
 const u = id();
 await db.query(`INSERT INTO auth.users(id,email) VALUES($1,$2)`, [u, `${u}@example.invalid`]);
 for (const [biz, job, name] of rows) await db.query(`INSERT INTO business_staff(business_id,user_id,job,activated_at,display_name) VALUES($1,$2,$3,now(),$4)`, [biz, u, job, name ?? null]);
 if (role !== 'artist' || bar) await db.query(`UPDATE profiles SET role=$2,is_bartender=$3 WHERE id=$1`, [u, role, bar]);
 return u;
}
async function as(db, user, role = 'authenticated') {
 await db.query('SELECT set_config($1,$2,false)', ['request.jwt.claim.sub', user ?? '']);
 await db.query('SELECT set_config($1,$2,false)', ['request.jwt.claims', JSON.stringify({ sub: user, role, aal: 'aal1' })]);
 await db.exec(`SET ROLE ${role}`);
}
async function asService(db) { await db.exec('RESET ROLE; RESET request.jwt.claim.sub; RESET request.jwt.claims;'); }
const BAR_TABLES = ['pos_items', 'pos_tabs', 'pos_tab_items', 'pos_voids', 'pos_stock_purchases', 'game_sessions', 'bar_regulars', 'bar_operation_receipts'];
async function history(db) {
 const { rows } = H(db);
 const out = {};
 for (const t of [...BAR_TABLES, 'salon_payments', 'salon_refunds']) out[t] = (await rows(`SELECT count(*)::int AS n FROM ${t}`))[0].n;
 Object.assign(out, (await rows(`SELECT (SELECT sum(total_jmd)::int FROM pos_tabs) tabs_total, (SELECT sum(tip_jmd)::int FROM pos_tabs) tips,
  (SELECT sum(price_jmd*quantity)::int FROM pos_tab_items) lines_total, (SELECT sum(stock_quantity)::int FROM pos_items) stock,
  (SELECT string_agg(status||':'||coalesce(payment_method,'-')||':'||closed_at::text,',' ORDER BY id) FROM pos_tabs) tabs,
  (SELECT count(*) FILTER (WHERE business_id<>$1)::int FROM pos_tabs) non_flames`, [FLAMES]))[0]);
 return out;
}

// ── 2. Stage 4 leaves Flames history exactly as it was ──────────────────────
const db = await freshDb();
const { scalar, rows } = H(db);
await migrate(db, { before: STAGE4 });
const P = {};
P.owner = await person(db, 'admin');
P.bart = await person(db, 'bartender', { rows: [[FLAMES, 'bar_staff'], [FOLA, 'bar_staff']] }); // both bars
P.flamesOnly = await person(db, 'bartender');
P.folaOnly = await person(db, 'bartender', { rows: [[FOLA, 'bar_staff']] });
P.stylist = await person(db, 'staff', { rows: [[SALON, 'stylist', 'Fixture Stylist']] });
P.artist = await person(db, 'artist');
const op = (actor, tab, name, payload = {}) => db.query('SELECT bar_apply_operation($1,$2,$3,$4,$5)', [id(), actor, tab, name, JSON.stringify(payload)]);
const openTab = (actor, biz, name = 'Fixture tab') => scalar('SELECT bar_open_tab($1,$2,$3,$4,$5,$6)', [id(), actor, name, null, null, biz]);
async function paidTab(actor, biz, price, method = 'cash', tip = 0, closedAt = null) {
 const tab = await openTab(actor, biz);
 await op(actor, tab, 'custom', { price, name: 'Fixture line' });
 await op(actor, tab, 'close', { payment_method: method, tip_jmd: tip });
 if (closedAt) await db.query('UPDATE pos_tabs SET closed_at=$2 WHERE id=$1', [tab, closedAt]);
 return tab;
}
// Made-up Flames history before stage 4: paid, comp, open and voided tabs.
await paidTab(P.flamesOnly, FLAMES, 1200, 'cash', 100, '2025-10-04T03:00:00Z');
await paidTab(P.flamesOnly, FLAMES, 900, 'comp', 0, '2025-10-05T15:00:00Z');
const histOpen = await openTab(P.flamesOnly, FLAMES, 'Fixture open');
await op(P.flamesOnly, histOpen, 'custom', { price: 450 });
const before = await history(db);
await migrate(db, { from: STAGE4 });
assert.deepEqual(await history(db), before, 'every Flames tab, line, total, tip, stock figure, payment time and status identical after stage 4');
assert.equal(before.non_flames, 0);
for (const t of ['cash_days', 'cash_movements', 'cash_counts']) assert.equal(await scalar(`SELECT count(*)::int FROM ${t}`), 0, `${t} starts empty`);
// The old stage 2 report functions still answer (the live code keeps working).
assert.equal(Number(await scalar(`SELECT sum(revenue_jmd) FROM bar_sales_payment_summary_for($1,NULL) WHERE payment_method='cash'`, [FLAMES])), 1200);
console.log('PASS: stage 4 leaves every Flames count, total, tip, stock figure, payment time and status unchanged; cash tables start empty; the stage 2 report functions still work');

// ── 3. Trading days in the database: bars at 5 a.m., the salon at midnight ──
const report = (biz, period, d) => rows('SELECT * FROM business_report($1,$2,$3)', [biz, period, d]).then(r => r[0]);
const salonService = await scalar(`SELECT salon_save_service($1,$2,NULL,'service','Fixture wash',NULL,3000,true,1,NULL)`, [P.owner, SALON]);
async function salonPayment(amount, method, paidAt) {
 const pid = id();
 await db.query(`INSERT INTO salon_payments(id,business_id,request_id,service_id,service_name,list_price_jmd,amount_jmd,price_note,stylist_id,payment_method,paid_at,entered_by)
  VALUES($1,$2,$3,$4,'Fixture wash',3000,$5,CASE WHEN $5<>3000 THEN 'Fixture price' END,$6,$7,$8,$6)`, [pid, SALON, id(), salonService, amount, P.stylist, method, paidAt]);
 return pid;
}
await paidTab(P.bart, FLAMES, 1000, 'cash', 0, '2025-12-01T09:59:59Z');  // 4:59:59 a.m. Mon 1 Dec
await paidTab(P.bart, FLAMES, 2000, 'cash', 0, '2025-12-01T10:00:00Z');  // 5:00:00 a.m. Mon 1 Dec
await paidTab(P.bart, FLAMES, 400, 'cash', 0, '2025-12-01T07:00:00Z');   // 2 a.m.
await paidTab(P.bart, FOLA, 700, 'cash', 0, '2025-12-01T09:59:59Z');     // same moment at Fola: Fola only
await paidTab(P.bart, FLAMES, 300, 'cash', 0, '2026-01-01T09:59:59Z');   // year end
await paidTab(P.bart, FLAMES, 50, 'cash', 0, '2026-01-01T10:00:00Z');
await salonPayment(4000, 'cash', '2025-12-01T04:59:59Z');                // 11:59:59 p.m. Sun 30 Nov
await salonPayment(3500, 'cash', '2025-12-01T05:00:00Z');                // midnight Mon 1 Dec
for (const [biz, ts_, want] of [[FLAMES, '2025-12-01T09:59:59Z', '2025-11-30'], [FLAMES, '2025-12-01T10:00:00Z', '2025-12-01'],
 [FLAMES, '2025-12-01T07:00:00Z', '2025-11-30'], [SALON, '2025-12-01T07:00:00Z', '2025-12-01'], [SALON, '2025-12-01T04:59:59Z', '2025-11-30'],
 [SALON, '2025-12-01T05:00:00Z', '2025-12-01'], [FOLA, '2026-01-01T09:59:59Z', '2025-12-31']]) {
 const got = await scalar('SELECT business_trading_date($1,$2)::text', [biz, ts_]);
 assert.equal(got, want, `${biz} ${ts_}`);
 assert.equal(day.tradingDate(at(ts_), biz === SALON ? 0 : 5), got, 'the code and the database agree');
}
const sales = async (biz, period, d) => Number((await report(biz, period, d)).sales_jmd);
assert.equal(await sales(FLAMES, 'day', '2025-11-30'), 1400, 'bar Sun 30 Nov: the 4:59:59 and 2 a.m. payments');
assert.equal(await sales(FLAMES, 'day', '2025-12-01'), 2000, 'bar Mon 1 Dec: the 5:00:00 payment');
assert.equal(await sales(FLAMES, 'week', '2025-11-30'), 1400, 'bar week Mon 24 – Sun 30 Nov');
assert.equal(await sales(FLAMES, 'week', '2025-12-03'), 2000, 'bar week Mon 1 – Sun 7 Dec');
assert.equal(await sales(FLAMES, 'month', '2025-11-10'), 1400, 'bar November');
assert.equal(await sales(FLAMES, 'month', '2025-12-31'), 2300, 'bar December: 2,000 + the year-end 4:59:59 payment');
assert.equal(await sales(FLAMES, 'month', '2026-01-01'), 50, 'bar January starts at 5 a.m. on the 1st');
assert.equal(await sales(FOLA, 'day', '2025-11-30'), 700, 'Fola has its own figures');
assert.equal(await sales(SALON, 'day', '2025-11-30'), 4000, 'salon Sun 30 Nov: 11:59:59 p.m.');
assert.equal(await sales(SALON, 'day', '2025-12-01'), 3500, 'salon Mon 1 Dec: midnight');
assert.equal(await sales(SALON, 'month', '2025-11-01'), 4000, 'salon November');
assert.equal(await sales(SALON, 'month', '2025-12-15'), 3500, 'salon December');
assert.equal(await sales(SALON, 'week', '2025-11-24'), 4000);
assert.equal(await sales(SALON, 'week', '2025-12-07'), 3500);
// Closing uses the same cutoff (owner may open any past day).
for (const [biz, d] of [[FLAMES, '2025-11-30'], [FLAMES, '2025-12-01'], [SALON, '2025-11-30'], [SALON, '2025-12-01']]) {
 await db.query('SELECT cash_open_day($1,$2,$3,$4,0,NULL)', [id(), P.owner, biz, d]);
}
const fig = async (biz, d) => (await rows('SELECT * FROM cash_day_figures($1,$2)', [biz, d]))[0];
assert.deepEqual(await Promise.all([[FLAMES, '2025-11-30'], [FLAMES, '2025-12-01'], [SALON, '2025-11-30'], [SALON, '2025-12-01']].map(async ([bz, d]) => Number((await fig(bz, d)).cash_sales_jmd))),
 [1400, 2000, 4000, 3500], 'each business closes its drawer on its own cutoff');
console.log('PASS: in the database, bar payments at 4:59:59 and 5:00:00 a.m. (Mon 1 Dec: month end and Sunday/Monday week) and salon payments at 23:59:59 and 00:00 land in the right day, week, month and cash closing, each by its own cutoff; a 2 a.m. bar payment belongs to the evening before; year end too; code and database agree');

// ── 4. A worked day: float, sales, gaming, comp, tips, expenses, handover ───
const T = await scalar(`SELECT business_trading_date($1, now())::text`, [FLAMES]);
const rid = id();
const dayId = await scalar('SELECT cash_open_day($1,$2,$3,$4,$5,$6)', [rid, P.bart, FLAMES, T, 5000, 'Fixture float']);
assert.equal(await scalar('SELECT cash_open_day($1,$2,$3,$4,$5,$6)', [rid, P.bart, FLAMES, T, 5000, 'Fixture float']), dayId, 'a repeated tap returns the same day');
await assert.rejects(() => db.query('SELECT cash_open_day($1,$2,$3,$4,$5,NULL)', [rid, P.bart, FLAMES, T, 6000]), /Operation identifier was already used/);
await assert.rejects(() => db.query('SELECT cash_open_day($1,$2,$3,$4,$5,NULL)', [id(), P.bart, FLAMES, T, 5000]), /already recorded/, 'one float per business per day');
const gameItem = id();
await db.query(`INSERT INTO pos_items(id,name,category,price_jmd,cost_jmd) VALUES($1,'Fixture Game Time','game_time',600,0)`, [gameItem]);
const gTab = await openTab(P.bart, FLAMES, 'Fixture gamer');
await op(P.bart, gTab, 'add', { item_id: gameItem });
await op(P.bart, gTab, 'custom', { price: 1400 });
const gLine = await scalar(`SELECT id FROM pos_tab_items WHERE tab_id=$1 AND pos_item_id=$2`, [gTab, gameItem]);
await db.query(`INSERT INTO game_sessions(started_by,station,duration_type,price_jmd,tab_item_id,ended_at) VALUES($1,'Fixture console','one_hour',600,$2,now())`, [P.bart, gLine]);
await op(P.bart, gTab, 'close', { payment_method: 'cash', tip_jmd: 300 });
await paidTab(P.bart, FLAMES, 800, 'comp');
const unpaid = await openTab(P.bart, FLAMES, 'Fixture unpaid');
await op(P.bart, unpaid, 'custom', { price: 700 });
const stockItem = id();
await db.query(`INSERT INTO pos_items(id,name,category,price_jmd,cost_jmd,stock_quantity) VALUES($1,'Fixture stock','drink',500,200,0)`, [stockItem]);
await db.query('SELECT bar_record_purchase($1,$2,$3,$4,$5,$6,$7,$8,$9)', [id(), P.bart, stockItem, 10, 200, 2000, null, null, 'Fixture restock (not from the drawer)']);
const move = (actor, kind, amount, reason = 'Fixture reason', r = id(), biz = FLAMES, d = T) =>
 scalar('SELECT cash_record_movement($1,$2,$3,$4,$5,$6,$7)', [r, actor, biz, d, kind, amount, reason]);
const expenseRid = id();
const expense = await move(P.bart, 'expense', 400, 'Fixture ice', expenseRid);
assert.equal(await move(P.bart, 'expense', 400, 'Fixture ice', expenseRid), expense, 'a repeated expense tap records once');
await assert.rejects(() => move(P.bart, 'expense', 450, 'Fixture ice', expenseRid), /Operation identifier was already used/);
await move(P.bart, 'supplies', 250, 'Fixture limes');
await move(P.bart, 'owner_handover', 3000, 'Fixture handover');
await move(P.bart, 'tips_paid_out', 300, 'Fixture tips to bartender');
await move(P.bart, 'cash_added', 1000, 'Fixture change');
await move(P.bart, 'other_removal', 100, 'Fixture other');
const mistake = await move(P.bart, 'expense', 999, 'Fixture typo');
await assert.rejects(() => db.query('SELECT cash_cancel_movement($1,$2,$3)', [P.bart, mistake, 'x']), /short reason/);
await db.query('SELECT cash_cancel_movement($1,$2,$3)', [P.bart, mistake, 'Entered twice']);
await assert.rejects(() => db.query('SELECT cash_cancel_movement($1,$2,$3)', [P.bart, mistake, 'Again please']), /already cancelled/);
assert.equal(await scalar(`SELECT count(*)::int FROM cash_movements WHERE trading_date=$1 AND business_id=$2`, [T, FLAMES]), 7, 'the cancelled entry is kept');
assert.equal(await scalar(`SELECT count(*)::int FROM cash_movements WHERE request_id=$1`, [expenseRid]), 1);
let f = await fig(FLAMES, T);
assert.deepEqual([f.opening_float_jmd, f.cash_sales_jmd, f.cash_tips_jmd, f.cash_added_jmd, f.expenses_jmd, f.supplies_jmd, f.owner_handover_jmd, f.tips_paid_out_jmd, f.other_removal_jmd, f.cash_removed_jmd, f.cash_refunds_jmd].map(Number),
 [5000, 2000, 300, 1000, 400, 250, 3000, 300, 100, 4050, 0], 'every line of the drawer');
assert.equal(Number(f.expected_jmd), 5000 + 2000 + 300 + 1000 - 4050, 'expected = float + cash collected + tips + added − removed − refunds');
assert.equal(Number(f.cash_sales_jmd), 2000, 'gaming cash counted once: the Game Time line (600) is in the tab, the session list price is not added again');
let r = await report(FLAMES, 'day', T);
assert.equal(Number(r.sales_jmd), 2000, 'sales: the float (5,000) is not income, expenses do not reduce it, the comp is not a sale, the unpaid tab is not collected');
assert.deepEqual([r.given_free_jmd, r.given_free_count, r.tips_jmd, r.expenses_jmd, r.supplies_jmd, r.owner_handover_jmd, r.tips_paid_out_jmd, r.cash_added_jmd, r.game_sessions, r.unpaid_count, r.unpaid_jmd].map(Number),
 [800, 1, 300, 400, 250, 3000, 300, 1000, 1, 2, 1150], 'given free, tips, expenses, handover and unpaid tabs on their own lines; game sessions as a count only');
const countRid = id();
const countId = await scalar('SELECT cash_count_day($1,$2,$3,$4,$5,$6)', [countRid, P.bart, FLAMES, T, 4000, 'Fixture count']);
assert.equal(await scalar('SELECT cash_count_day($1,$2,$3,$4,$5,$6)', [countRid, P.bart, FLAMES, T, 4000, 'Fixture count']), countId, 'a repeated count tap records once');
const c1 = (await rows('SELECT * FROM cash_counts WHERE id=$1', [countId]))[0];
assert.deepEqual([c1.counted_jmd, c1.expected_jmd, c1.difference_jmd, c1.counted_by], [4000, 4250, -250, P.bart], 'count, expected at the count, difference and who');
assert.equal(cash.differenceWords(c1.difference_jmd), 'J$250 short');
assert.equal(Number(c1.breakdown.cash_tips_jmd), 300);
console.log('PASS: a worked bar day: float, cash tab with Game Time, comp, unpaid tab, restock, expense, supplies, owner handover, tips in and paid out, cash added; expected J$4,250, counted J$4,000, "J$250 short"; float not income; gaming counted once; repeated taps record once; a cancelled entry is kept with who and why');

// ── 5. A closed day is locked; only the owner reopens it, keeping the count ─
await assert.rejects(() => move(P.bart, 'expense', 100, 'Late ice'), /day is closed/);
await assert.rejects(() => db.query('SELECT cash_cancel_movement($1,$2,$3)', [P.bart, expense, 'Fixture undo']), /day is closed/);
await assert.rejects(() => db.query('SELECT cash_count_day($1,$2,$3,$4,$5,NULL)', [id(), P.bart, FLAMES, T, 4250]), /already counted/);
await assert.rejects(() => db.query('SELECT cash_correct_float($1,$2,$3,$4)', [P.bart, dayId, 4000, 'Fixture fix']), /day is closed/);
for (const who of [P.bart, P.flamesOnly, P.stylist, P.artist]) {
 await assert.rejects(() => db.query('SELECT cash_reopen_day($1,$2,$3,$4)', [who, FLAMES, T, 'Fixture reopen']), /Only the owner/, 'staff cannot reopen a count');
}
await assert.rejects(() => db.query('SELECT cash_reopen_day($1,$2,$3,$4)', [P.owner, FLAMES, T, 'x']), /short reason/);
await db.query('SELECT cash_reopen_day($1,$2,$3,$4)', [P.owner, FLAMES, T, 'Expense left out']);
await assert.rejects(() => db.query('SELECT cash_reopen_day($1,$2,$3,$4)', [P.owner, FLAMES, T, 'Expense left out']), /not closed/);
const kept = (await rows('SELECT * FROM cash_counts WHERE id=$1', [countId]))[0];
assert.deepEqual([kept.counted_jmd, kept.reopened_by, kept.reopen_reason], [4000, P.owner, 'Expense left out'], 'the reopened count is kept with who and why');
assert.equal(await scalar(`SELECT count(*)::int FROM business_change_log WHERE record_table='cash_counts' AND record_id=$1 AND action='reopened' AND actor_id=$2`, [countId, P.owner]), 1);
await move(P.bart, 'expense', 250, 'Fixture forgotten expense');
const count2 = await scalar('SELECT cash_count_day($1,$2,$3,$4,$5,NULL)', [id(), P.bart, FLAMES, T, 4000]);
assert.equal(await scalar('SELECT difference_jmd FROM cash_counts WHERE id=$1', [count2]), 0, 'after the missed expense the drawer balances');
assert.equal(await scalar(`SELECT count(*)::int FROM cash_counts WHERE business_id=$1 AND trading_date=$2`, [FLAMES, T]), 2, 'both counts kept');
await assert.rejects(() => db.query(`INSERT INTO cash_counts(business_id,cash_day_id,trading_date,request_id,counted_jmd,expected_jmd,difference_jmd,breakdown,counted_by) VALUES($1,$2,$3,$4,1,1,0,'{}',$5)`, [FLAMES, dayId, T, id(), P.owner]), /cash_counts_one_standing/, 'the database allows one standing count per day');
// Float correction while open: kept with who, before, after and why.
await db.query('SELECT cash_reopen_day($1,$2,$3,$4)', [P.owner, FLAMES, T, 'Fixture float check']);
await db.query('SELECT cash_correct_float($1,$2,$3,$4)', [P.bart, dayId, 4800, 'Miscounted float']);
assert.deepEqual(Object.values((await rows(`SELECT opening_float_jmd, float_corrected_by=$2 AS who, float_correction_reason FROM cash_days WHERE id=$1`, [dayId, P.bart]))[0]), [4800, true, 'Miscounted float']);
assert.equal(await scalar(`SELECT (before->>'opening_float_jmd')||'>'||(after->>'opening_float_jmd') FROM business_change_log WHERE record_id=$1 AND action='float_corrected'`, [dayId]), '5000>4800');
// Review fix: cancelling an entry and correcting the float take the closing
// count's per-day lock before checking whether the day is closed, so neither can
// slip past a count made at the same moment. One engine cannot run two sessions,
// so this checks the lock is held inside the transaction and comes before the
// closed-day check; scripts/local-cash-lock-probe.sh races two real sessions.
const dayLockHeld = () => scalar(`SELECT count(*)::int FROM pg_locks WHERE locktype='advisory' AND pid=pg_backend_pid() AND granted
 AND ((classid::bigint << 32) | objid::bigint) = hashtextextended('cash_day:' || $1 || ':' || $2, 0)`, [FLAMES, T]);
const openEntry = await scalar('SELECT id FROM cash_movements WHERE business_id=$1 AND trading_date=$2 AND cancelled_at IS NULL LIMIT 1', [FLAMES, T]);
assert.ok(openEntry, 'an uncancelled entry exists on the open day');
for (const [what, sql, args] of [
 ['cancelling an entry', 'SELECT cash_cancel_movement($1,$2,$3)', [P.bart, openEntry, 'Fixture lock check']],
 ['correcting the float', 'SELECT cash_correct_float($1,$2,$3,$4)', [P.bart, dayId, 4700, 'Fixture lock check']],
]) {
 await db.exec('BEGIN');
 assert.equal(await dayLockHeld(), 0, 'no day lock before the call');
 await db.query(sql, args);
 assert.equal(await dayLockHeld(), 1, `${what} takes the same per-day lock as the closing count`);
 await db.exec('ROLLBACK');
}
for (const fn of ['cash_cancel_movement', 'cash_correct_float', 'cash_count_day', 'cash_record_movement']) {
 const src = await scalar(`SELECT pg_get_functiondef('public.${fn}'::regproc)`);
 const lock = src.indexOf("pg_advisory_xact_lock(hashtextextended('cash_day:'");
 const check = src.search(/FROM public\.cash_counts WHERE cash_day_id = [dm]\.(id|cash_day_id) AND reopened_at IS NULL/);
 assert.ok(lock > 0 && check > lock, `${fn} locks the day before checking for a standing count`);
}
// Records are never edited or deleted.
await assert.rejects(() => db.query('UPDATE cash_movements SET amount_jmd=1 WHERE id=$1', [expense]), /cannot be edited/);
await assert.rejects(() => db.query('DELETE FROM cash_movements WHERE id=$1', [expense]), /kept/);
await assert.rejects(() => db.query('UPDATE cash_counts SET counted_jmd=1 WHERE id=$1', [countId]), /cannot be edited/);
await assert.rejects(() => db.query('DELETE FROM cash_counts WHERE id=$1', [countId]), /kept/);
await assert.rejects(() => db.query('DELETE FROM cash_days WHERE id=$1', [dayId]), /kept/);
await assert.rejects(() => db.query('UPDATE cash_days SET trading_date=$2 WHERE id=$1', [dayId, '2020-01-01']), /cannot be edited/);
await assert.rejects(() => db.query('UPDATE cash_days SET opening_float_jmd=1 WHERE id=$1', [dayId]), /who, when and why/);
await assert.rejects(() => db.query(`INSERT INTO cash_movements(business_id,cash_day_id,trading_date,request_id,kind,amount_jmd,reason,entered_by) SELECT business_id,cash_day_id,trading_date,request_id,kind,amount_jmd,reason,entered_by FROM cash_movements WHERE id=$1`, [expense]), /cash_movements_request_id_key/, 'request numbers are unique in the database');
console.log('PASS: a counted day refuses new entries, cancellations, a second count and float changes; only the owner can reopen it, with a reason; the old count is kept and logged; cancelling and float correction take the closing count’s per-day lock first; a float correction keeps before, after, who and why; cash records cannot be edited or deleted; request numbers are unique');

// ── 6. Salon drawer: cash refunds subtracted, bank transfer and cancelled out ─
const S = await scalar(`SELECT business_trading_date($1, now())::text`, [SALON]);
await db.query('SELECT cash_open_day($1,$2,$3,$4,2000,NULL)', [id(), P.stylist, SALON, S]);
const pay = (amount, method) => scalar('SELECT salon_record_payment($1,$2,$3,$4,$5,$6,$7,$8,true)', [id(), P.stylist, SALON, salonService, P.stylist, amount, method, amount === 3000 ? null : 'Fixture price']);
const p1 = await pay(4000, 'cash');
await pay(3500, 'bank_transfer');
const p3 = await pay(3000, 'cash');
await db.query('SELECT salon_correct_payment($1,$2,$3,$4,$5,$6,$7)', [id(), P.owner, p1, 'refunded', 1000, 'cash', 'Fixture refund']);
await db.query('SELECT salon_correct_payment($1,$2,$3,$4,NULL,NULL,$5)', [id(), P.owner, p3, 'cancelled', 'Fixture entered in error']);
f = await fig(SALON, S);
assert.deepEqual([f.opening_float_jmd, f.cash_sales_jmd, f.cash_refunds_jmd, f.cash_tips_jmd, f.expected_jmd].map(Number), [2000, 4000, 1000, 0, 5000],
 'salon: float 2,000 + cash 4,000 − cash refund 1,000 = 5,000 (bank transfer and the cancelled payment are not drawer cash)');
r = await report(SALON, 'day', S);
assert.deepEqual([r.sales_jmd, r.cash_sales_jmd, r.bank_sales_jmd, r.refunds_jmd, r.cash_refunds_jmd].map(Number), [7500, 4000, 3500, 1000, 1000], 'salon report: collections apart from refunds; cash apart from bank transfer');
console.log('PASS: salon drawer subtracts the cash refund, leaves bank transfer and the cancelled payment out; the salon report shows refunds apart from collections and cash apart from bank transfer');

// ── 7. Each business's cash stays its own ───────────────────────────────────
const refusedFor = async (actor, biz, d, re, what) => assert.rejects(() => db.query('SELECT cash_open_day($1,$2,$3,$4,0,NULL)', [id(), actor, biz, d]), re, what);
const FT = await scalar(`SELECT business_trading_date($1, now())::text`, [FOLA]);
await refusedFor(P.flamesOnly, FOLA, FT, /No access/, 'a Flames-only bartender cannot open the Fola drawer');
await refusedFor(P.folaOnly, FLAMES, T, /No access/, 'a Fola-only bartender cannot touch Flames cash');
await refusedFor(P.stylist, FLAMES, T, /No access/, 'a stylist cannot touch bar cash');
await refusedFor(P.bart, SALON, S, /No access/, 'a bartender cannot touch salon cash');
await refusedFor(P.artist, FLAMES, T, /No access/);
await assert.rejects(() => move(P.folaOnly, 'expense', 100), /No access/, 'nor record a Flames expense');
await assert.rejects(() => db.query('SELECT cash_cancel_movement($1,$2,$3)', [P.stylist, expense, 'Not mine']), /No access/, 'nor cancel another business\'s entry');
// Staff work today or the day before (a late count); earlier days are the owner's.
const T2 = await scalar(`SELECT ($1::date - 2)::text`, [T]);
const Tnext = await scalar(`SELECT ($1::date + 1)::text`, [T]);
await refusedFor(P.bart, FLAMES, T2, /Only the owner can record cash for an earlier day/);
await refusedFor(P.owner, FLAMES, Tnext, /not started yet/);
await db.query('SELECT cash_open_day($1,$2,$3,$4,0,NULL)', [id(), P.bart, FLAMES, await scalar(`SELECT ($1::date - 1)::text`, [T])]);
await db.query('SELECT cash_open_day($1,$2,$3,$4,0,NULL)', [id(), P.owner, FLAMES, T2]);
await db.query('SELECT cash_open_day($1,$2,$3,$4,0,NULL)', [id(), P.folaOnly, FOLA, FT]);
// Database read rules, as each signed-in person.
const seen = async (who) => { await as(db, who); const out = {}; for (const t of ['cash_days', 'cash_movements', 'cash_counts']) out[t] = (await rows(`SELECT business_id FROM ${t}`)).map(x => x.business_id); await asService(db); return out; };
const only = (list, allowed) => list.every(b => allowed.includes(b));
let v = await seen(P.flamesOnly);
assert.ok(v.cash_days.length > 0 && only(v.cash_days, [FLAMES]) && only(v.cash_movements, [FLAMES]) && only(v.cash_counts, [FLAMES]), 'Flames-only reads only Flames cash');
v = await seen(P.folaOnly);
assert.ok(v.cash_days.length === 1 && only(v.cash_days, [FOLA]) && v.cash_movements.length === 0, 'Fola-only reads only Fola cash');
v = await seen(P.stylist);
assert.ok(v.cash_days.length > 0 && only(v.cash_days, [SALON]) && v.cash_counts.length === 0, 'a stylist reads only salon cash');
v = await seen(P.artist);
assert.deepEqual([v.cash_days.length, v.cash_movements.length, v.cash_counts.length], [0, 0, 0], 'an artist reads none');
v = await seen(P.owner);
assert.ok([FLAMES, FOLA, SALON].every(b => v.cash_days.includes(b)), 'the owner reads every business');
for (const sql of [
 [`INSERT INTO cash_days(business_id,trading_date,request_id,opening_float_jmd,opened_by) VALUES('${FLAMES}','2025-01-01','${id()}',0,'${P.flamesOnly}')`, /permission denied/],
 [`UPDATE cash_movements SET reason='x'`, /permission denied/],
 [`DELETE FROM cash_counts`, /permission denied/],
 [`SELECT cash_open_day('${id()}','${P.flamesOnly}','${FLAMES}','${T}',0,NULL)`, /permission denied/],
 [`SELECT cash_reopen_day('${P.owner}','${FLAMES}','${T}','Fixture forged')`, /permission denied/],
 [`SELECT * FROM business_report('${FLAMES}','day',NULL)`, /permission denied/],
 [`SELECT * FROM cash_day_figures('${FLAMES}','${T}')`, /permission denied/],
]) {
 await as(db, P.flamesOnly);
 await assert.rejects(() => db.query(sql[0]), sql[1], sql[0].slice(0, 60));
 await asService(db);
}
console.log('PASS: staff cannot read or write another business\'s cash (bar to bar, bar to salon, salon to bar); signed-in browsers can only read their own businesses and cannot write or call the cash and report functions; staff work today or the day before, earlier days are the owner\'s, future days nobody\'s');

// ── 8. Undo and reapply ─────────────────────────────────────────────────────
await assert.rejects(() => db.exec(undo('20261130000004_cash_and_reports')), /Undo refused/, 'undo refuses while cash records exist');
await db.exec('ROLLBACK');
const u = await freshDb();
const U = H(u);
await migrate(u);
await u.exec(undo('20261130000004_cash_and_reports'));
assert.equal(await U.scalar(`SELECT count(*)::int FROM information_schema.tables WHERE table_schema='public' AND table_name IN ('cash_days','cash_movements','cash_counts')`), 0, 'undo removes the cash tables');
await assert.rejects(() => U.scalar(`SELECT * FROM business_report($1,'day',NULL)`, [FLAMES]), /does not exist/);
assert.ok(await U.scalar(`SELECT count(*) >= 0 FROM salon_collections($1,'day',current_date)`, [SALON]), 'salon reports untouched by the undo');
assert.ok(await U.scalar(`SELECT count(*) >= 0 FROM bar_sales_payment_summary_for($1,NULL)`, [FLAMES]), 'stage 2 sales functions untouched by the undo');
// Only the cash migration was undone. Later unrelated migrations are still
// applied and must not be applied a second time during this rollback check.
await migrate(u, { only: STAGE4 });
assert.equal(await U.scalar(`SELECT count(*)::int FROM cash_days`), 0, 'reapplied cleanly');
console.log('PASS: the stage 4 undo refuses while cash records exist, otherwise removes only what stage 4 added (salon and stage 2 report functions stay); it can be applied again');

// ── 9. Server code: business from access, staff day limits, owner-only reopen, invite order ─
const choice = load('src/lib/business-choice.ts');
const salonLib = load('src/lib/salon.ts');
let signedIn = null, profile = null, staffRows = [], rpcCalls = [], writes = [], records = {}, authCalls = [], failTable = null, ownerProfileFirst = null;
const businessRows = [[FLAMES, 'flames-lounge', 'bar', 5, true, 1], [FOLA, 'fola-village-bar', 'bar', 5, false, 2], [SALON, 'petttrice-hair-care', 'salon', 0, false, 3]]
 .map(([bid, slug, kind, end, gaming, sort]) => ({ id: bid, slug, name: slug, kind, allows_gaming: gaming, accent_color: '#000000', day_end_hour: end, sort_order: sort }));
function query(table) {
 const filters = {}; let op = 'select', payload = null;
 const q = {
  select() { return q; }, order() { return q; }, in() { return q; }, is() { return q; }, not() { return q; }, gte() { return q; }, lt() { return q; }, lte() { return q; }, limit() { return q; },
  eq(col, val) { filters[col] = val; return q; },
  insert(p) { op = 'insert'; payload = p; return q; }, update(p) { op = 'update'; payload = p; return q; }, upsert(p) { op = 'upsert'; payload = p; return q; },
  single: async () => ({ data: resolve()[0] ?? null }), maybeSingle: async () => ({ data: resolve()[0] ?? null }),
  then(res, rej) {
   if (op === 'select') return Promise.resolve({ data: resolve(), error: null }).then(res, rej);
   writes.push({ table, op, payload, filters });
   return Promise.resolve({ error: failTable === table ? { message: 'Fixture failure' } : null }).then(res, rej);
  },
 };
 function resolve() {
  if (table === 'profiles') { if (ownerProfileFirst) { const p = ownerProfileFirst; ownerProfileFirst = null; return [p]; } return profile ? [profile] : []; }
  if (table === 'business_staff') return staffRows.filter(s => Object.entries(filters).every(([k, v]) => s[k] === v));
  const source = table === 'businesses' ? businessRows : (records[table] ?? []);
  return source.filter(row => Object.entries(filters).every(([k, v]) => row[k] === v));
 }
 return q;
}
const service = {
 from: query,
 rpc: async (name, args) => { rpcCalls.push({ name, args }); return { data: name === 'cash_count_day' ? 'count-id' : null, error: null }; },
 auth: { admin: {
  inviteUserByEmail: async (email, opts) => { authCalls.push({ email, opts }); return { data: { user: { id: 'new-user' } }, error: null }; },
  getUserById: async () => ({ data: { user: { user_metadata: {} } } }),
 } },
};
const sessionClient = { auth: { getUser: async () => ({ data: { user: signedIn ? { id: signedIn } : null } }), mfa: { getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: 'aal2', nextLevel: 'aal2' } }) } }, from: query };
const supabaseServer = { createClient: async () => sessionClient, createServiceClient: () => service };
const navigation = { redirect: path => { throw new Error('redirect:' + path); }, notFound: () => { throw new Error('notFound'); } };
const headers = { cookies: async () => ({ get: () => undefined, set() {} }) };
const authLib = load('src/lib/auth.ts', { 'next/navigation': navigation, '@/lib/supabase/server': supabaseServer });
const business = load('src/lib/business.ts', { 'next/headers': headers, 'next/navigation': navigation, '@/lib/supabase/server': supabaseServer, '@/lib/auth': authLib, '@/lib/business-choice': choice });
const cashServer = load('src/lib/cash-server.ts', { '@/lib/supabase/server': supabaseServer, '@/lib/cash': cash, '@/lib/salon': salonLib, '@/lib/trading-day': day });
const common = { 'next/cache': { revalidatePath() {} }, 'next/navigation': navigation, '@/lib/supabase/server': supabaseServer, '@/lib/business': business, '@/lib/auth': authLib,
 '@/lib/business-choice': choice, '@/lib/salon': salonLib, '@/lib/cash': cash, '@/lib/cash-server': cashServer, '@/lib/trading-day': day };
const barCash = load('src/app/bar/cash/actions.ts', common);
const salonCash = load('src/app/salon/cash/actions.ts', common);
const ownerCash = load('src/app/admin/reports/actions.ts', common);
const salonOwner = load('src/app/admin/salon/actions.ts', common);
const barStaff = load('src/app/admin/bar/staff/actions.ts', { ...common, '@/lib/email/managed': { renderManagedEmail: async () => ({}) }, '@/lib/auth/password-setup': load('src/lib/auth/password-setup.ts') });
const form = fields => { const fd = new FormData(); for (const [k, val] of Object.entries(fields)) for (const x of [].concat(val)) fd.append(k, x); return fd; };
const signIn = (user, role, rowsIn = []) => { signedIn = user; profile = { id: user, role, is_bartender: false }; staffRows = rowsIn.map(([bz, job]) => ({ user_id: user, business_id: bz, job, is_active: true })); rpcCalls = []; writes = []; authCalls = []; failTable = null; };
const barToday = day.currentTradingDate(5), salonToday = day.currentTradingDate(0);
const moveForm = extra => form({ request_id: id(), trading_date: barToday, kind: 'expense', amount: '400', reason: 'Fixture ice', ...extra });

signIn('flames-only', 'bartender', [[FLAMES, 'bar_staff']]);
assert.equal((await barCash.barRecordCashMovement(FLAMES, null, moveForm({ business_id: FOLA })))?.ok, 'Saved: Cash expense J$400.');
assert.deepEqual([rpcCalls[0].name, rpcCalls[0].args.p_business, rpcCalls[0].args.p_actor, rpcCalls[0].args.p_amount], ['cash_record_movement', FLAMES, 'flames-only', 400], 'the business comes from the person\'s access, never the form');
rpcCalls = [];
for (const [extra, msg] of [
 [{ request_id: '' }, 'Refresh this page before saving.'],
 [{ trading_date: day.shiftTradingPeriod(barToday, 'day', -2) }, 'Only the owner can record cash for an earlier day.'],
 [{ trading_date: day.shiftTradingPeriod(barToday, 'day', 1) }, 'Only the owner can record cash for an earlier day.'],
 [{ kind: 'bonus' }, 'Choose what the cash was for.'],
 [{ amount: '0' }, 'Enter a positive whole-dollar amount.'],
 [{ amount: '12.50' }, 'Enter a positive whole-dollar amount.'],
 [{ reason: 'x' }, 'Give a short reason.'],
]) assert.equal((await barCash.barRecordCashMovement(FLAMES, null, moveForm(extra)))?.error, msg, JSON.stringify(extra));
assert.deepEqual(rpcCalls, [], 'refused entries never reach the database');
assert.ok('ok' in await barCash.barRecordCashMovement(FLAMES, null, moveForm({ trading_date: day.previousTradingDate(barToday) })), 'staff may record for the previous trading day (a late count)');
records.cash_movements = [{ id: '33333333-3333-4333-8333-333333333333', business_id: FOLA }];
rpcCalls = [];
assert.equal((await barCash.barCancelCashMovement(FLAMES, null, form({ movement_id: '33333333-3333-4333-8333-333333333333', reason: 'Not mine' })))?.error, 'Cash entry not found.', 'an entry of another business is refused by its own business');
assert.deepEqual(rpcCalls, []);
assert.equal((await barCash.barOpenCashDay(FLAMES, null, form({ request_id: id(), trading_date: barToday, amount: '5,000' })))?.ok, 'Opening float J$5,000 saved. The float is the drawer\'s starting cash, not income.');
assert.equal((await barCash.barCountCashDay(FLAMES, null, form({ request_id: id(), trading_date: barToday, amount: '4000' })))?.ok, 'Count saved: J$4,000. The day is now closed.');
await assert.rejects(() => salonCash.salonRecordCashMovement(null, moveForm({ trading_date: salonToday })), /Forbidden/, 'a bartender cannot use the salon drawer');
await assert.rejects(() => ownerCash.ownerReopenCashDay(null, form({ business_id: FLAMES, trading_date: barToday, reason: 'Fixture' })), /Forbidden/, 'only the owner can reopen');
signIn('stylist', 'staff', [[SALON, 'stylist']]);
await assert.rejects(() => barCash.barRecordCashMovement(FLAMES, null, moveForm()), /redirect:\/bar\/business|Forbidden/, 'a stylist cannot use a bar drawer');
assert.ok('ok' in await salonCash.salonRecordCashMovement(null, moveForm({ trading_date: salonToday, business_id: FLAMES })));
assert.equal(rpcCalls.at(-1).args.p_business, SALON, 'the salon drawer is always the salon');
await assert.rejects(() => ownerCash.ownerReopenCashDay(null, form({ business_id: SALON, trading_date: salonToday, reason: 'Fixture' })), /Forbidden/);
signIn('owner', 'admin');
rpcCalls = [];
assert.equal((await ownerCash.ownerReopenCashDay(null, form({ business_id: FLAMES, trading_date: barToday, reason: 'x' })))?.error, 'Give a short reason.');
assert.equal((await ownerCash.ownerReopenCashDay(null, form({ business_id: FLAMES, trading_date: barToday, reason: 'Expense left out' })))?.ok, 'Day reopened. The earlier count is kept.');
assert.deepEqual([rpcCalls[0].name, rpcCalls[0].args.p_business, rpcCalls[0].args.p_actor], ['cash_reopen_day', FLAMES, 'owner']);
assert.ok('ok' in await ownerCash.ownerRecordCashMovement(FOLA, null, moveForm({ trading_date: '2025-06-01' })), 'the owner may record for an earlier day');
assert.equal(rpcCalls.at(-1).args.p_business, FOLA);
console.log('PASS: server code: cash entries take the business from the person\'s access, never the form; bad amounts, reasons, kinds, request numbers and days are refused before the database; staff may work today or the day before only; a bartender cannot use the salon drawer or a stylist a bar drawer; reopening is owner only');

// Invite order (stage 3 review): the account leaves the artist role first.
signIn('owner', 'admin');
assert.deepEqual(await salonOwner.inviteSalonStaff(null, form({ name: 'Fixture Stylist', email: 'new@example.invalid' })), { ok: 'Invitation sent to Fixture Stylist.' });
assert.deepEqual(writes.map(w => [w.table, w.op, w.payload.role ?? w.payload.job]), [['profiles', 'update', 'staff'], ['business_staff', 'upsert', 'stylist']], 'salon: staff role first, then the salon row');
assert.equal(writes[0].filters.role, 'artist', 'only an artist account is switched');
signIn('owner', 'admin'); failTable = 'business_staff';
assert.match((await salonOwner.inviteSalonStaff(null, form({ name: 'Fixture Stylist', email: 'new@example.invalid' })))?.error ?? '', /salon access was not assigned/);
assert.deepEqual(writes.map(w => [w.table, w.payload.role ?? w.payload.job]), [['profiles', 'staff'], ['business_staff', 'stylist']], 'if the salon row fails, the account is already "staff" (no portal), not "artist"');
signIn('owner', 'admin');
assert.equal(await barStaff.inviteBartender(null, form({ name: 'Fixture Bartender', email: 'bar@example.invalid', business_ids: [FOLA] })), null);
assert.deepEqual(writes.map(w => [w.table, w.op, w.payload.role ?? JSON.stringify(w.payload.map?.(x => x.business_id))]),
 [['profiles', 'update', 'staff'], ['business_staff', 'upsert', JSON.stringify([FOLA])], ['profiles', 'update', 'bartender']],
 'bar: staff role first, then the chosen bars, then the bartender role (so Flames is not added by itself)');
signIn('owner', 'admin'); failTable = 'business_staff';
assert.match((await barStaff.inviteBartender(null, form({ name: 'Fixture Bartender', email: 'bar@example.invalid', business_ids: [FOLA] })))?.error ?? '', /bar access was not assigned/);
assert.deepEqual(writes.map(w => w.payload.role ?? 'rows'), ['staff', 'rows'], 'if the bar rows fail, the account is "staff" with no portal and no bar');
console.log('PASS: invitations (salon and bar) switch the new account from "artist" to "staff" straight after the invite, so a later failure never leaves an invited account with portal access; the bar role is set last, after the chosen bars');

// The real database agrees that a staff account with bar rows but no bar role opens no bar, and with no rows opens nothing.
const d2 = await freshDb(); await migrate(d2); const D2 = H(d2);
const held = await person(d2, 'staff', { rows: [[FOLA, 'bar_staff']] });
assert.equal(await D2.scalar(`SELECT actor_has_business_access($1,$2,'bar')`, [held, FOLA]), false, 'a "staff" account with a bar row has no bar access until it becomes a bartender');
const bare = await person(d2, 'staff');
assert.equal(await D2.scalar(`SELECT count(*)::int FROM business_staff WHERE user_id=$1`, [bare]), 0);
await d2.query(`UPDATE profiles SET role='bartender' WHERE id=$1`, [held]);
assert.deepEqual((await D2.rows(`SELECT business_id FROM business_staff WHERE user_id=$1 AND is_active`, [held])).map(x => x.business_id), [FOLA], 'becoming a bartender after the bar rows keeps Fola only');

// ── 10. Report screens say each business has its own day; nothing reads old windows ─
const overview = fs.readFileSync('src/app/admin/reports/page.tsx', 'utf8');
assert.match(overview, /Each business uses its own trading day/);
assert.match(overview, /combined figures below add up each business&apos;s own figures/);
for (const file of ['src/app/admin/bar/page.tsx', 'src/app/admin/bar/sales/page.tsx', 'src/app/bar/page.tsx', 'src/app/bar/sessions/page.tsx', 'src/app/admin/bar/inventory/page.tsx']) {
 const src = fs.readFileSync(file, 'utf8');
 assert.ok(!/jamaicaMidnight\(|jamaicaMonthStart\(/.test(src), `${file} no longer uses the midnight or rolling 7/30-day windows`);
 assert.ok(!/from\("pos_tabs"\)[^\n]*\.gte\("created_at"/.test(src), `${file} does not count tabs by the time they were opened`);
}
const sessionsSrc = fs.readFileSync('src/app/bar/sessions/page.tsx', 'utf8');
assert.ok(!/Revenue|formatJmd\(todayRevenue/.test(sessionsSrc), 'game sessions are shown as counts, never as money');
for (const file of ['src/app/salon/cash/page.tsx', 'src/app/salon/cash/actions.ts']) {
 assert.ok(!/pos_items|pos_tabs|game_sessions|Flames|Fola/.test(fs.readFileSync(file, 'utf8')), `${file} has no bar products or other business names`);
}
console.log('PASS: the combined overview says plainly that each business uses its own trading day and that combined figures add each business\'s own; bar screens no longer use midnight, rolling 7/30-day or tab-opened windows; game sessions are counts, not money');
