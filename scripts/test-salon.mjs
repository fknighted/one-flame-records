// Stage 3 of the three-business plan: Petttrice Hair Care. Salon staff with
// their own accounts, the price list, completed-service payments, owner-only
// refunds and cancellations, collections by day, week and month, and the
// stage 1 review fix (c): bar tables need a bar business, salon tables a salon.
// An isolated in-memory PostgreSQL engine with made-up people and payments
// only: no credentials, network, owner data or emails. The real local
// Supabase is probed separately by scripts/local-stage3-probe.sql.
import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import ts from 'typescript';

const FLAMES = 'b0000000-0000-4000-8000-000000000001';
const FOLA = 'b0000000-0000-4000-8000-000000000002';
const SALON = 'b0000000-0000-4000-8000-000000000003';
const STAGE3 = '20261130000003';
const STAGE4 = '20261130000004';
const id = () => crypto.randomUUID();
const migrations = fs.readdirSync('supabase/migrations').filter(f => f.endsWith('.sql')).sort();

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
async function migrate(db, { before, from } = {}) {
 for (const file of migrations) {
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
async function person(db, role, { bar = false } = {}) {
 const u = id();
 await db.query(`INSERT INTO auth.users(id,email) VALUES($1,$2)`, [u, `${u}@example.invalid`]);
 if (role !== 'artist' || bar) await db.query(`UPDATE profiles SET role=$2,is_bartender=$3 WHERE id=$1`, [u, role, bar]);
 return u;
}
const stylistRow = (db, user, name, active = true) => db.query(
 `INSERT INTO business_staff(business_id,user_id,job,activated_at,display_name,is_active,deactivated_at) VALUES($1,$2,'stylist',now(),$3,$4,CASE WHEN $4 THEN NULL ELSE now() END)`,
 [SALON, user, name, active]);
async function as(db, user, claims = {}, role = 'authenticated') {
 await db.query('SELECT set_config($1,$2,false)', ['request.jwt.claim.sub', user ?? '']);
 await db.query('SELECT set_config($1,$2,false)', ['request.jwt.claims', JSON.stringify(claims)]);
 await db.exec(`SET ROLE ${role}`);
}
async function asService(db) { await db.exec('RESET ROLE; RESET request.jwt.claim.sub; RESET request.jwt.claims;'); }

const BAR_TABLES = ['pos_items','pos_tabs','pos_tab_items','pos_voids','pos_stock_purchases','game_sessions','bar_regulars','bar_operation_receipts'];
const SALON_TABLES = ['salon_services','salon_payments','salon_refunds','business_change_log'];
async function barSnapshot(db) {
 const { rows } = H(db);
 const out = {};
 for (const t of BAR_TABLES) out[t] = (await rows(`SELECT count(*)::int AS n, count(*) FILTER (WHERE business_id=$1)::int AS flames FROM ${t}`, [FLAMES]))[0];
 Object.assign(out, (await rows(`SELECT (SELECT sum(total_jmd)::int FROM pos_tabs) tabs_total, (SELECT sum(price_jmd*quantity)::int FROM pos_tab_items) lines_total,
  (SELECT sum(stock_quantity)::int FROM pos_items) stock, (SELECT string_agg(status||':'||coalesce(payment_method,'-'),',' ORDER BY name) FROM pos_tabs) statuses`))[0]);
 return out;
}

// Made-up bar history and people, created before stage 3.
async function fillBars(db) {
 const { scalar } = H(db);
 const P = { owner: await person(db, 'admin'), bartender: await person(db, 'bartender'), artist: await person(db, 'artist') };
 await db.query(`INSERT INTO business_staff(business_id,user_id,job,activated_at) VALUES($1,$2,'bar_staff',now()) ON CONFLICT DO NOTHING`, [FOLA, P.bartender]);
 const beer = id();
 await db.query(`INSERT INTO pos_items(id,name,category,price_jmd,cost_jmd,stock_quantity,menu_section) VALUES($1,'Fixture lager','drink',500,200,40,'beer')`, [beer]);
 const tab = await scalar('SELECT bar_open_tab($1,$2,$3,$4,$5)', [id(), P.bartender, 'Fixture tab', null, null]);
 await db.query('SELECT bar_apply_operation($1,$2,$3,$4,$5)', [id(), P.bartender, tab, 'add', JSON.stringify({ item_id: beer })]);
 await db.query('SELECT bar_apply_operation($1,$2,$3,$4,$5)', [id(), P.bartender, tab, 'close', JSON.stringify({ payment_method: 'cash', tip_jmd: 0 })]);
 const open = await scalar('SELECT bar_open_tab($1,$2,$3,$4,$5)', [id(), P.bartender, 'Fixture open tab', null, null]);
 await db.query('SELECT bar_record_purchase($1,$2,$3,$4,$5,$6,$7,$8,$9)', [id(), P.bartender, beer, 12, 200, 2400, null, null, 'Fixture restock']);
 return { P, beer, tab, open };
}

// ── 1. Stage 3 leaves the bars exactly as they were ─────────────────────────
const db = await freshDb();
const { scalar, rows } = H(db);
await migrate(db, { before: STAGE3 });
const fx = await fillBars(db);
const barsBefore = await barSnapshot(db);
await migrate(db, { from: STAGE3 });
assert.deepEqual(await barSnapshot(db), barsBefore, 'every bar count, total, stock figure and tab status identical after stage 3');
for (const t of SALON_TABLES) assert.equal(await scalar(`SELECT count(*)::int FROM ${t}`), 0, `${t} starts empty`);
assert.equal(await scalar(`SELECT count(*)::int FROM information_schema.tables WHERE table_schema='public' AND table_name ~ '(book|deposit|instal|commission|appointment)'`), 0, 'no booking, deposit, instalment or commission tables');
assert.equal(await scalar(`SELECT count(*)::int FROM information_schema.columns WHERE table_schema='public' AND table_name LIKE 'salon%' AND column_name ~ '(book|deposit|instal|commission|balance|due)'`), 0, 'no booking, deposit, instalment or commission fields');
console.log('PASS: stage 3 leaves every bar record and total unchanged; salon tables start empty; no booking, deposit, instalment or commission tables or fields');

// People for the rest of the checks.
const P = fx.P;
P.stylist = await person(db, 'staff'); await stylistRow(db, P.stylist, 'Fixture Stylist A');
P.stylist2 = await person(db, 'staff'); await stylistRow(db, P.stylist2, 'Fixture Stylist B');
// A bartender added to the salon on purpose: their bar rows stay; a salon row is added.
P.both = await person(db, 'bartender'); await stylistRow(db, P.both, 'Fixture Stylist C');
P.leftSalon = await person(db, 'staff'); await stylistRow(db, P.leftSalon, 'Fixture Former', false);
P.staffNoRows = await person(db, 'staff');
assert.equal(await scalar(`SELECT count(*)::int FROM business_staff WHERE user_id=$1 AND job='bar_staff' AND is_active`, [P.stylist]), 0, 'a new staff account gets no bar row by itself');
assert.equal(await scalar(`SELECT count(*)::int FROM business_staff WHERE user_id=$1 AND job='bar_staff' AND is_active AND business_id=$2`, [P.both, FLAMES]), 1, 'the bartender keeps Flames');
await assert.rejects(() => db.query(`INSERT INTO business_staff(business_id,user_id,job) VALUES($1,$2,'bar_staff')`, [SALON, P.artist]), /does not match/, 'a salon row must be a stylist');
await assert.rejects(() => db.query(`INSERT INTO business_staff(business_id,user_id,job) VALUES($1,$2,'stylist')`, [FLAMES, P.artist]), /does not match/, 'a bar row must be bar staff');

// ── 2. Price list: create, edit, price, deactivate, all logged ──────────────
const save = (actor, svc, { kind = 'service', name, price, active = true, reason = null, description = null, sort = 0 }) =>
 scalar('SELECT salon_save_service($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)', [actor, SALON, svc, kind, name, description, price, active, sort, reason]);
const braids = await save(P.owner, null, { kind: 'hairstyle', name: 'Fixture knotless braids', price: 4000 });
const wash = await save(P.owner, null, { name: 'Fixture wash', price: 3000 });
const twists = await save(P.owner, null, { kind: 'hairstyle', name: 'Fixture twists', price: 3500 });
for (const actor of [P.stylist, P.bartender, P.both, P.artist, null])
 await assert.rejects(() => save(actor, null, { name: 'Not allowed', price: 1000 }), /Only the owner/, 'only the owner edits the price list');
await assert.rejects(() => scalar('SELECT salon_save_service($1,$2,NULL,$3,$4,NULL,$5,true,0,NULL)', [P.owner, FLAMES, 'service', 'Bar service', 1000]), /Not a salon/);
await assert.rejects(() => save(P.owner, null, { name: 'Fixture wash', price: 1000 }), /duplicate|unique/, 'one service per name');
await assert.rejects(() => save(P.owner, null, { name: 'Zero', price: 0 }), /positive whole-dollar/);
await assert.rejects(() => db.query(`SELECT salon_save_service($1,$2,NULL,'service','Fraction',NULL,'3000.5',true,0,NULL)`, [P.owner, SALON]), /integer|invalid input/, 'prices are whole dollars');
await assert.rejects(() => save(P.owner, wash, { name: 'Fixture wash', price: 3200 }), /reason/, 'a price change needs a reason');
await save(P.owner, wash, { name: 'Fixture wash and blow-dry', price: 3000, description: 'Renamed' });
const logActions = async svc => (await rows(`SELECT action, reason, actor_id, before->>'price_jmd' b, after->>'price_jmd' a FROM business_change_log WHERE record_id=$1 ORDER BY created_at, id`, [svc]));
assert.deepEqual((await logActions(wash)).map(r => r.action), ['created', 'updated']);
assert.ok((await logActions(wash)).every(r => r.actor_id === P.owner), 'the log keeps who');
console.log('PASS: the owner creates, edits and prices services and hairstyles (whole dollars, one name each, price change needs a reason); staff, bartenders and artists are refused; every save is logged');

// ── 3. Payments: service, stylist, amount, method, time, who entered it ─────
const pay = (actor, { svc = braids, stylist = P.stylist, amount = 4000, method = 'cash', note = null, full = true, request = id(), business = SALON } = {}) =>
 scalar('SELECT salon_record_payment($1,$2,$3,$4,$5,$6,$7,$8,$9)', [request, actor, business, svc, stylist, amount, method, note, full]);
const before = Date.now();
const p1 = await pay(P.stylist);
const row1 = (await rows('SELECT * FROM salon_payments WHERE id=$1', [p1]))[0];
assert.deepEqual([row1.business_id, row1.service_id, row1.service_name, row1.list_price_jmd, row1.amount_jmd, row1.stylist_id, row1.payment_method, row1.entered_by, row1.status],
 [SALON, braids, 'Fixture knotless braids', 4000, 4000, P.stylist, 'cash', P.stylist, 'paid']);
assert.ok(Math.abs(new Date(row1.paid_at).getTime() - before) < 60_000, 'payment time is saved');
const p2 = await pay(P.both, { svc: wash, stylist: P.stylist2, amount: 3000, method: 'bank_transfer' });
assert.equal((await rows('SELECT entered_by, stylist_id FROM salon_payments WHERE id=$1', [p2]))[0].entered_by, P.both, 'the person entering can differ from the stylist');
const p3 = await pay(P.owner, { svc: twists, stylist: P.both, amount: 3500 });
assert.ok(p3, 'the owner can record a payment; a bartender who is also a stylist can be chosen');
// Refused cases.
await assert.rejects(() => pay(P.stylist, { method: 'card' }), /cash or bank transfer/, 'cash and bank transfer only');
await assert.rejects(() => pay(P.stylist, { method: 'comp' }), /cash or bank transfer/);
await assert.rejects(() => pay(P.stylist, { full: false }), /full payment/, 'no deposits or part-payments');
await assert.rejects(() => pay(P.stylist, { amount: 0 }), /positive whole-dollar/);
await assert.rejects(() => pay(P.stylist, { amount: -500, note: 'refund attempt' }), /positive whole-dollar/);
await assert.rejects(() => db.query('SELECT salon_record_payment($1,$2,$3,$4,$5,$6,$7,$8,$9)', [id(), P.stylist, SALON, braids, P.stylist, '3999.5', 'cash', 'x', true]), /integer|invalid input/, 'whole dollars only');
await assert.rejects(() => pay(P.stylist, { stylist: P.leftSalon }), /stylist who works here/, 'a removed stylist cannot be chosen');
await assert.rejects(() => pay(P.stylist, { stylist: P.bartender }), /stylist who works here/, 'a bartender without a salon row cannot be chosen');
await assert.rejects(() => pay(P.stylist, { svc: id() }), /Service not found/);
console.log('PASS: a payment records service, stylist, amount, cash or bank transfer, time and who entered it; card, comp, part-payment, zero, fractions and non-salon stylists are refused');

// ── 4. Price override needs a note (function and table) ─────────────────────
await assert.rejects(() => pay(P.stylist, { amount: 4500 }), /note/, 'changed price without a note');
await assert.rejects(() => pay(P.stylist, { amount: 4500, note: '  ' }), /note/, 'a blank note is not a note');
const p4 = await pay(P.stylist, { amount: 4500, note: 'Extra-long hair' });
assert.deepEqual(Object.values((await rows('SELECT list_price_jmd, amount_jmd, price_note FROM salon_payments WHERE id=$1', [p4]))[0]), [4000, 4500, 'Extra-long hair']);
await assert.rejects(() => db.query(`INSERT INTO salon_payments(business_id,request_id,service_id,service_name,list_price_jmd,amount_jmd,stylist_id,payment_method,entered_by)
 VALUES($1,$2,$3,'x',4000,3800,$4,'cash',$4)`, [SALON, id(), braids, P.stylist]), /note_when_price_changed/, 'the table itself refuses a changed price without a note');
console.log('PASS: the price is filled from the price list; a different amount needs a note, in the function and in the table');

// ── 5. Repeated taps record one payment ─────────────────────────────────────
const tap = id();
const results = [];
for (let i = 0; i < 3; i++) results.push(await pay(P.stylist2, { svc: wash, stylist: P.stylist2, amount: 3000, request: tap }));
assert.equal(new Set(results).size, 1, 'three taps return the same payment');
assert.equal(await scalar('SELECT count(*)::int FROM salon_payments WHERE request_id=$1', [tap]), 1, 'one row for three taps');
const together = id();
const parallel = await Promise.allSettled([0, 1, 2].map(() => pay(P.stylist2, { svc: wash, stylist: P.stylist2, amount: 3000, request: together })));
assert.equal(await scalar('SELECT count(*)::int FROM salon_payments WHERE request_id=$1', [together]), 1, 'three taps sent together: one row');
assert.ok(parallel.every(r => r.status === 'fulfilled'));
await assert.rejects(() => pay(P.stylist2, { svc: wash, stylist: P.stylist2, amount: 3500, note: 'changed', request: tap }), /already used/, 'a used request number cannot save a different payment');
await assert.rejects(() => db.query(`INSERT INTO salon_payments(business_id,request_id,service_id,service_name,list_price_jmd,amount_jmd,stylist_id,payment_method,entered_by)
 VALUES($1,$2,$3,'x',3000,3000,$4,'cash',$4)`, [SALON, tap, wash, P.stylist2]), /duplicate key|unique/, 'the database enforces one payment per request number');
console.log('PASS: the same request number sent three times (one after another, or together) records one payment; the database refuses a duplicate request number');

// ── 6. Old payments keep their price after a price change; deactivation ─────
await save(P.owner, braids, { kind: 'hairstyle', name: 'Fixture knotless braids', price: 5000, reason: 'New price list' });
assert.deepEqual(Object.values((await rows('SELECT list_price_jmd, amount_jmd, service_name FROM salon_payments WHERE id=$1', [p1]))[0]), [4000, 4000, 'Fixture knotless braids'], 'the earlier payment keeps J$4,000');
const p5 = await pay(P.stylist, { amount: 5000 });
assert.equal(await scalar('SELECT list_price_jmd FROM salon_payments WHERE id=$1', [p5]), 5000, 'a new payment uses the new price');
await assert.rejects(() => pay(P.stylist, { amount: 4000 }), /note/, 'the old price now counts as a change');
const priceLog = (await logActions(braids)).at(-1);
assert.deepEqual([priceLog.action, priceLog.b, priceLog.a, priceLog.reason], ['price_changed', '4000', '5000', 'New price list'], 'log keeps before, after and why');
await assert.rejects(() => save(P.owner, twists, { kind: 'hairstyle', name: 'Fixture twists', price: 3500, active: false }), /reason/, 'deactivation needs a reason');
await save(P.owner, twists, { kind: 'hairstyle', name: 'Fixture twists', price: 3500, active: false, reason: 'Not offered for now' });
assert.equal((await logActions(twists)).at(-1).action, 'deactivated');
await assert.rejects(() => pay(P.stylist, { svc: twists, amount: 3500 }), /no longer offered/, 'a deactivated service cannot be paid for');
await assert.rejects(() => db.query('DELETE FROM salon_services WHERE id=$1', [twists]), /foreign key|violates/, 'a service with payments cannot be deleted');
await assert.rejects(() => db.query('UPDATE salon_services SET business_id=$2 WHERE id=$1', [twists, FLAMES]), /another business/);
await assert.rejects(() => db.query(`INSERT INTO salon_services(business_id,name,price_jmd) VALUES($1,'Bar service',100)`, [FLAMES]), /belong to a salon/);
await assert.rejects(() => db.query('UPDATE business_change_log SET reason=$1', ['edited']), /kept/, 'the change log cannot be edited');
console.log('PASS: after a price change old payments keep their price and name; deactivated services cannot be paid for or deleted; the change log keeps before, after, who and why and cannot be edited');

// ── 7. Refunds and cancellations: owner only, who/what/why kept ─────────────
const correct = (actor, payment, action, { amount = null, method = null, reason = 'Fixture reason', request = id() } = {}) =>
 scalar('SELECT salon_correct_payment($1,$2,$3,$4,$5,$6,$7)', [request, actor, payment, action, amount, method, reason]);
for (const actor of [P.stylist, P.stylist2, P.both, P.bartender, P.artist, null]) {
 await assert.rejects(() => correct(actor, p2, 'refunded', { amount: 3000, method: 'cash' }), /Only the owner/, 'only the owner refunds');
 await assert.rejects(() => correct(actor, p2, 'cancelled'), /Only the owner/, 'only the owner cancels');
}
await assert.rejects(() => correct(P.owner, p2, 'refunded', { amount: 3000, method: 'cash', reason: 'x' }), /short reason/, 'a reason is required');
await assert.rejects(() => correct(P.owner, p2, 'refunded', { amount: 3001, method: 'cash' }), /between J\$1 and the amount paid/);
await assert.rejects(() => correct(P.owner, p2, 'refunded', { amount: 1000, method: 'card' }), /money was given back/);
await assert.rejects(() => correct(P.owner, p2, 'deleted'), /cancel or refund/);
const refundReq = id();
const r1 = await correct(P.owner, p2, 'refunded', { amount: 1000, method: 'bank_transfer', reason: 'Customer unhappy with colour', request: refundReq });
assert.equal(await correct(P.owner, p2, 'refunded', { amount: 1000, method: 'bank_transfer', reason: 'Customer unhappy with colour', request: refundReq }), r1, 'a repeated refund tap records once');
const refundRow = (await rows('SELECT * FROM salon_refunds WHERE id=$1', [r1]))[0];
assert.deepEqual([refundRow.payment_id, refundRow.action, refundRow.amount_jmd, refundRow.method, refundRow.reason, refundRow.actor_id], [p2, 'refunded', 1000, 'bank_transfer', 'Customer unhappy with colour', P.owner]);
const p2after = (await rows('SELECT * FROM salon_payments WHERE id=$1', [p2]))[0];
assert.deepEqual([p2after.status, p2after.status_changed_by, p2after.status_reason, p2after.amount_jmd], ['refunded', P.owner, 'Customer unhappy with colour', 3000], 'the payment is kept with who and why');
assert.ok(p2after.status_changed_at, 'and when');
await assert.rejects(() => correct(P.owner, p2, 'cancelled'), /already cancelled or refunded/, 'one correction per payment');
const c1 = await correct(P.owner, p3, 'cancelled', { reason: 'Entered twice by mistake' });
assert.deepEqual(Object.values((await rows('SELECT action, amount_jmd, method FROM salon_refunds WHERE id=$1', [c1]))[0]), ['cancelled', 0, null]);
assert.equal(await scalar(`SELECT count(*)::int FROM business_change_log WHERE record_table='salon_payments' AND actor_id=$1 AND reason IS NOT NULL`, [P.owner]), 2, 'corrections are in the change log');
// The kept records cannot be quietly changed or removed, even by server code.
await assert.rejects(() => db.query('UPDATE salon_payments SET amount_jmd=1 WHERE id=$1', [p1]), /cannot be edited/);
await assert.rejects(() => db.query(`UPDATE salon_payments SET status='paid' WHERE id=$1`, [p2]), /already cancelled or refunded/);
await assert.rejects(() => db.query('DELETE FROM salon_payments WHERE id=$1', [p1]), /kept/);
await assert.rejects(() => db.query('UPDATE salon_refunds SET amount_jmd=1 WHERE id=$1', [r1]), /kept/);
await assert.rejects(() => db.query('DELETE FROM salon_refunds WHERE id=$1', [r1]), /kept/);
await assert.rejects(() => db.query(`UPDATE salon_payments SET status='refunded' WHERE id=$1`, [p1]), /correction_has_who_why/, 'a status change without who and why is refused');
console.log('PASS: only the owner can refund or cancel; who, when, what, how much and why are kept; one correction per payment; repeated taps record once; payments and corrections cannot be edited or deleted');

// ── 8. Collections: day, Monday–Sunday week, calendar month, midnight Jamaica ─
// Payments placed exactly around midnight, including the end of November.
// Jamaica is UTC-5 all year: 00:00 Jamaica = 05:00 UTC.
const reportDb = await freshDb();
const R = H(reportDb);
await migrate(reportDb);
const rp = { owner: await person(reportDb, 'admin'), a: await person(reportDb, 'staff'), b: await person(reportDb, 'staff') };
await stylistRow(reportDb, rp.a, 'Report Stylist A'); await stylistRow(reportDb, rp.b, 'Report Stylist B');
const svcA = await R.scalar(`SELECT salon_save_service($1,$2,NULL,'service','Report wash',NULL,1000,true,0,NULL)`, [rp.owner, SALON]);
const svcB = await R.scalar(`SELECT salon_save_service($1,$2,NULL,'hairstyle','Report braids',NULL,2000,true,0,NULL)`, [rp.owner, SALON]);
const placed = [
 // [label, UTC time, amount, service, stylist, method]
 ['Sun 29 Nov 23:59:59.999', '2026-11-30T04:59:59.999Z', 1001, svcA, rp.a, 'cash'],
 ['Mon 30 Nov 00:00:00', '2026-11-30T05:00:00.000Z', 1002, svcA, rp.b, 'bank_transfer'],
 ['Mon 30 Nov 23:59:59.999 (month end)', '2026-12-01T04:59:59.999Z', 2004, svcB, rp.a, 'bank_transfer'],
 ['Tue 1 Dec 00:00:00 (new month)', '2026-12-01T05:00:00.000Z', 2008, svcB, rp.b, 'cash'],
 ['Sun 6 Dec 23:59:59', '2026-12-07T04:59:59.000Z', 1016, svcA, rp.a, 'cash'],
 ['Mon 7 Dec 00:00:00 (new week)', '2026-12-07T05:00:00.000Z', 1032, svcA, rp.a, 'cash'],
 ['Sun 1 Nov 00:00:00 (month start)', '2026-11-01T05:00:00.000Z', 1064, svcA, rp.b, 'cash'],
 ['Sat 31 Oct 23:59:59 (before month)', '2026-11-01T04:59:59.000Z', 1128, svcA, rp.b, 'cash'],
];
for (const [, at, amount, svc, stylist, method] of placed) {
 const list = svc === svcA ? 1000 : 2000;
 await reportDb.query(`INSERT INTO salon_payments(business_id,request_id,service_id,service_name,list_price_jmd,amount_jmd,price_note,stylist_id,payment_method,entered_by,paid_at)
  VALUES($1,$2,$3,'x',$4,$5,'Report fixture amount',$6,$7,$6,$8)`, [SALON, id(), svc, list, amount, stylist, method, at]);
}
// A cancelled payment is left out; a refund shows apart, in the period it was given.
const cancelled = await R.scalar(`INSERT INTO salon_payments(business_id,request_id,service_id,service_name,list_price_jmd,amount_jmd,price_note,stylist_id,payment_method,entered_by,paid_at)
 VALUES($1,$2,$3,'x',1000,1256,'Report fixture',$4,'cash',$4,'2026-11-30T15:00:00Z') RETURNING id`, [SALON, id(), svcA, rp.a]);
await R.scalar(`SELECT salon_correct_payment($1,$2,$3,'cancelled',NULL,NULL,'Report: entered in error')`, [id(), rp.owner, cancelled]);
const refunded = (await R.rows(`SELECT id FROM salon_payments WHERE amount_jmd=1016`))[0].id;
await reportDb.query(`INSERT INTO salon_refunds(business_id,request_id,payment_id,action,amount_jmd,method,reason,actor_id,created_at) VALUES($1,$2,$3,'refunded',500,'cash','Report refund',$4,'2026-12-07T05:00:00Z')`, [SALON, id(), refunded, rp.owner]);
await reportDb.query(`UPDATE salon_payments SET status='refunded', status_changed_by=$2, status_changed_at=now(), status_reason='Report refund' WHERE id=$1`, [refunded, rp.owner]);

async function view(period, day) {
 const out = await R.rows('SELECT * FROM salon_collections($1,$2,$3)', [SALON, period, day]);
 const total = out.find(r => r.dimension === 'total');
 return {
  total: Number(total.collected_jmd), refunded: Number(total.refunded_jmd), cash: Number(total.cash_jmd), bank: Number(total.bank_jmd), count: total.payments,
  byService: Object.fromEntries(out.filter(r => r.dimension === 'service').map(r => [r.label, Number(r.collected_jmd)])),
  byStylist: Object.fromEntries(out.filter(r => r.dimension === 'stylist').map(r => [r.label, Number(r.collected_jmd)])),
 };
}
// Amounts are distinct powers of two above 1000, so a total shows exactly which payments are in.
const expect = async (period, day, amounts, refunded = 0) => {
 const v = await view(period, day);
 const want = amounts.reduce((a, b) => a + b, 0);
 assert.equal(v.total, want, `${period} ${day}: total ${v.total}, expected ${want} from ${amounts.join('+') || 'nothing'}`);
 assert.equal(v.count, amounts.length, `${period} ${day}: each payment counted once`);
 assert.equal(v.cash + v.bank, v.total, `${period} ${day}: cash plus bank transfer equals the total`);
 assert.equal(Object.values(v.byService).reduce((a, b) => a + b, 0), v.total, `${period} ${day}: by service adds up to the total`);
 assert.equal(Object.values(v.byStylist).reduce((a, b) => a + b, 0), v.total, `${period} ${day}: by stylist adds up to the total`);
 assert.equal(v.refunded, refunded, `${period} ${day}: refunds shown apart`);
 return v;
};
for (const tz of ['UTC', 'America/New_York', 'Asia/Tokyo']) {
 await reportDb.exec(`SET TimeZone='${tz}'`);
 await expect('day', '2026-11-29', [1001]);
 await expect('day', '2026-11-30', [1002, 2004]);
 await expect('day', '2026-12-01', [2008]);
 await expect('day', '2026-12-06', [1016]);
 await expect('day', '2026-12-07', [1032], 500);
 await expect('day', '2026-10-31', [1128]);
 await expect('day', '2026-11-01', [1064]);
 await expect('week', '2026-11-29', [1001]); // Mon 23 – Sun 29 Nov
 await expect('week', '2026-11-30', [1002, 2004, 2008, 1016]); // Mon 30 Nov – Sun 6 Dec, across the month end
 await expect('week', '2026-12-03', [1002, 2004, 2008, 1016]);
 await expect('week', '2026-12-07', [1032], 500);
 await expect('week', '2026-10-27', [1128, 1064]); // Mon 26 Oct – Sun 1 Nov, across the month start
 await expect('month', '2026-11-15', [1064, 1001, 1002, 2004]);
 await expect('month', '2026-12-31', [2008, 1016, 1032], 500);
 await expect('month', '2026-10-01', [1128]);
}
await reportDb.exec(`SET TimeZone='UTC'`);
const nov30 = await view('day', '2026-11-30');
assert.deepEqual(nov30.byService, { 'Report wash': 1002, 'Report braids': 2004 });
assert.deepEqual(nov30.byStylist, { 'Report Stylist A': 2004, 'Report Stylist B': 1002 });
assert.deepEqual([nov30.cash, nov30.bank], [0, 3006]);
const bounds = await R.rows(`SELECT period_start, period_end, first_day::text f, last_day::text l FROM business_period_bounds($1,'week','2026-12-03')`, [SALON]);
assert.deepEqual([bounds[0].period_start.toISOString(), bounds[0].period_end.toISOString(), bounds[0].f, bounds[0].l], ['2026-11-30T05:00:00.000Z', '2026-12-07T05:00:00.000Z', '2026-11-30', '2026-12-06'], 'weeks run Monday to Sunday, midnight to midnight Jamaica time');
const feb = await R.rows(`SELECT last_day::text l FROM business_period_bounds($1,'month','2027-02-10')`, [SALON]);
assert.equal(feb[0].l, '2027-02-28', 'calendar months');
// Every payment is in exactly one day, one week and one month.
const days = Array.from({ length: 50 }, (_, i) => new Date(Date.UTC(2026, 9, 20 + i)).toISOString().slice(0, 10));
const dayTotal = (await Promise.all(days.map(d => view('day', d)))).reduce((a, v) => a + v.total, 0);
const mondays = days.filter(d => new Date(d + 'T00:00:00Z').getUTCDay() === 1);
const weekTotal = (await Promise.all(mondays.map(d => view('week', d)))).reduce((a, v) => a + v.total, 0);
const monthTotal = (await Promise.all(['2026-10-01', '2026-11-01', '2026-12-01'].map(d => view('month', d)))).reduce((a, v) => a + v.total, 0);
const all = placed.reduce((a, p) => a + p[2], 0);
assert.deepEqual([dayTotal, weekTotal, monthTotal], [all, all, all], 'every payment appears exactly once across days, weeks and months');
console.log('PASS: collections by day, Monday–Sunday week and calendar month, by service and by stylist, put payments at 23:59:59.999 and exactly at midnight Jamaica time (including the November month end) in the right period, exactly once, whatever the database time zone; cancelled payments left out, refunds apart');

// ── 9. Fix (c) and separation in the database's own access rules ────────────
const aal = { aal: 'aal1' };
const visible = async (user, table) => { await as(db, user, aal); try { return await scalar(`SELECT count(*)::int FROM ${table}`); } finally { await asService(db); } };
// The stylist sees nothing at either bar and every salon record.
for (const t of BAR_TABLES.filter(t => t !== 'bar_operation_receipts' && t !== 'bar_regulars')) assert.equal(await visible(P.stylist, t), 0, `stylist sees no ${t}`);
for (const t of ['salon_services', 'salon_payments', 'salon_refunds']) assert.ok(await visible(P.stylist, t) > 0, `stylist reads ${t}`);
assert.equal(await visible(P.stylist, 'business_change_log'), 0, 'only the owner reads the change log');
// A bartender sees nothing at the salon; the bartender-stylist sees both.
for (const t of SALON_TABLES) assert.equal(await visible(P.bartender, t), 0, `bartender sees no ${t}`);
for (const t of SALON_TABLES) assert.equal(await visible(P.artist, t), 0, `artist sees no ${t}`);
for (const t of SALON_TABLES) assert.equal(await visible(P.leftSalon, t), 0, `removed stylist sees no ${t}`);
assert.ok(await visible(P.both, 'pos_tabs') > 0, 'bartender-stylist reads bar tabs');
assert.ok(await visible(P.both, 'salon_payments') > 0, 'bartender-stylist reads salon payments');
// Fix (c): the old check let a stylist's salon row through; the kind-aware check does not.
await as(db, P.stylist, aal);
assert.equal(await scalar('SELECT has_business_access($1)', [SALON]), true, 'old one-argument check: true for the stylist');
assert.equal(await scalar(`SELECT has_business_access($1,'bar')`, [SALON]), false, 'new check: the salon is not a bar');
assert.equal(await scalar(`SELECT has_business_access($1,'salon')`, [SALON]), true);
assert.equal(await scalar(`SELECT has_business_access($1,'bar')`, [FLAMES]), false);
await asService(db);
await as(db, P.both, aal);
assert.deepEqual([await scalar(`SELECT has_business_access($1,'bar')`, [FLAMES]), await scalar(`SELECT has_business_access($1,'salon')`, [SALON]), await scalar(`SELECT has_business_access($1,'bar')`, [FOLA])], [true, true, false], 'bartender-stylist: Flames and salon, not Fola');
await asService(db);
// A bar row filed under the salon (only possible with checks switched off) is still invisible to the stylist.
await db.exec('BEGIN; ALTER TABLE pos_tabs DISABLE TRIGGER pos_tabs_business_is_bar;');
await db.query(`INSERT INTO pos_tabs(name,opened_by,business_id) VALUES('Misfiled',$1,$2)`, [P.owner, SALON]);
await db.exec('ALTER TABLE pos_tabs ENABLE TRIGGER pos_tabs_business_is_bar;');
await as(db, P.stylist, aal);
assert.equal(await scalar('SELECT count(*)::int FROM pos_tabs'), 0, 'fix (c): a stylist cannot read a bar tab filed under the salon');
await asService(db);
await db.exec('ROLLBACK');
for (const [table, sql] of [['pos_tabs', `INSERT INTO pos_tabs(name,opened_by,business_id) VALUES('x',$1,'${SALON}')`], ['bar_regulars', `INSERT INTO bar_regulars(name,business_id) VALUES('x','${SALON}') RETURNING $1::uuid`],
 ['game_sessions', `INSERT INTO game_sessions(started_by,station,duration_type,price_jmd,business_id) VALUES($1,'x','one_hour',600,'${SALON}')`]])
 await assert.rejects(() => db.query(sql, [P.owner]), /belong to a bar|not offered/, `${table} cannot be filed under the salon`);
// Browser writes to salon tables are refused; only server functions write.
for (const user of [P.stylist, P.owner]) {
 await as(db, user, aal);
 await assert.rejects(() => db.query(`INSERT INTO salon_services(business_id,name,price_jmd) VALUES($1,'Browser',1)`, [SALON]), /permission denied/);
 await assert.rejects(() => db.query(`UPDATE salon_payments SET amount_jmd=1`), /permission denied/);
 await assert.rejects(() => db.query(`DELETE FROM salon_refunds`), /permission denied/);
 await assert.rejects(() => db.query(`TRUNCATE salon_payments`), /permission denied/);
 for (const fn of [`salon_record_payment('${id()}','${user}','${SALON}','${braids}','${P.stylist}',4000,'cash',NULL,true)`, `salon_collections('${SALON}','day','2026-11-30')`,
  `salon_correct_payment('${id()}','${user}','${p1}','cancelled',NULL,NULL,'browser')`, `salon_save_service('${user}','${SALON}',NULL,'service','B',NULL,1,true,0,NULL)`])
  await assert.rejects(() => db.query(`SELECT ${fn}`), /permission denied/, `browser cannot call ${fn.split('(')[0]}`);
 await asService(db);
}
console.log('PASS: fix (c): bar tables need a bar business and a bar row, salon tables a salon business and a stylist row; a stylist reads no bar record (even one misfiled under the salon), a bartender or artist reads no salon record, a bartender-stylist reads both; bar records cannot be filed under the salon; the browser cannot write salon records or call salon functions');

// ── 10. Stylist refused at every bar function; bartender refused at the salon ─
const { tab, open, beer } = fx;
const stylistBarCalls = [
 ['bar_open_tab (old)', () => db.query('SELECT bar_open_tab($1,$2,$3,$4,$5)', [id(), P.stylist, 'x', null, null])],
 ...[FLAMES, FOLA, SALON].map(b => [`bar_open_tab at ${b.slice(-1)}`, () => db.query('SELECT bar_open_tab($1,$2,$3,$4,$5,$6)', [id(), P.stylist, 'x', null, null, b])]),
 ...['add', 'custom', 'close', 'void', 'away', 'reopen', 'increment', 'decrement', 'remove'].map(op => [`bar_apply_operation ${op}`, () => db.query('SELECT bar_apply_operation($1,$2,$3,$4,$5)',
  [id(), P.stylist, op === 'reopen' ? tab : open, op, JSON.stringify({ item_id: beer, price: 100, payment_method: 'cash', tab_item_id: id(), reason: 'x' })])]),
 ['bar_record_purchase', () => db.query('SELECT bar_record_purchase($1,$2,$3,$4,$5,$6,$7,$8,$9)', [id(), P.stylist, beer, 1, 1, 1, null, null, null])],
 ['bar_copy_items', () => db.query('SELECT bar_copy_items($1,$2,$3,$4)', [P.stylist, FLAMES, FOLA, [beer]])],
];
const barBefore = await barSnapshot(db);
for (const [name, call] of stylistBarCalls) await assert.rejects(call, /Staff access required|No access|Only the owner|Not a bar/, `stylist refused: ${name}`);
assert.deepEqual(await barSnapshot(db), barBefore, 'no bar record changed by any stylist attempt');
// The same stylist, called from a browser session, cannot reach the server-only functions at all.
await as(db, P.stylist, aal);
for (const fn of [`bar_save_regular('${tab}')`, `bar_sales_payment_summary_for('${FLAMES}',NULL)`, `bar_sales_by_category_for('${FLAMES}',NULL)`, `bar_sales_top_items_for('${FLAMES}',NULL,10)`,
 `bar_open_tab('${id()}','${P.stylist}','x',NULL,NULL,'${FLAMES}')`, `bar_copy_items('${P.stylist}','${FLAMES}','${FOLA}',ARRAY['${beer}']::uuid[])`])
 await assert.rejects(() => db.query(`SELECT ${fn}`), /permission denied/, `browser stylist cannot call ${fn.split('(')[0]}`);
await asService(db);
// Bartenders (no salon row) and artists are refused at every salon function.
for (const actor of [P.bartender, P.artist, P.leftSalon, P.staffNoRows]) {
 await assert.rejects(() => pay(actor), /No access/, 'salon payment refused');
 await assert.rejects(() => save(actor, null, { name: 'x', price: 1 }), /Only the owner/);
 await assert.rejects(() => correct(actor, p1, 'cancelled'), /Only the owner/);
}
await assert.rejects(() => pay(P.stylist, { business: FLAMES }), /No access/, 'a salon payment cannot be filed at a bar');
await assert.rejects(() => pay(P.owner, { business: FLAMES }), /No access/, 'not even by the owner');
console.log('PASS: a stylist is refused at every bar till function (old and new open-tab, all tab operations, restock, copy) and cannot call the server-only bar functions; bartenders, artists, removed stylists and staff with no rows are refused at every salon function; salon payments cannot be filed at a bar');

// ── 11. Undo and reapply ────────────────────────────────────────────────────
await assert.rejects(() => db.exec(undo('20261130000003_salon')), /Undo refused/, 'undo refuses while salon records exist');
await db.exec('ROLLBACK');
const undoDb = await freshDb();
const U = H(undoDb);
await migrate(undoDb, { before: STAGE3 });
const ufx = await fillBars(undoDb);
const uBefore = await barSnapshot(undoDb);
await migrate(undoDb, { from: STAGE3, before: STAGE4 });
const lone = await person(undoDb, 'staff');
await assert.rejects(() => undoDb.exec(undo('20261130000003_salon')), /staff role/, 'undo refuses while a staff account exists');
await undoDb.exec('ROLLBACK');
await undoDb.query('DELETE FROM auth.users WHERE id=$1', [lone]);
await undoDb.exec(undo('20261130000003_salon'));
assert.equal(await U.scalar(`SELECT count(*)::int FROM information_schema.tables WHERE table_schema='public' AND table_name IN ('salon_services','salon_payments','salon_refunds','business_change_log')`), 0, 'undo removes the salon tables');
await assert.rejects(() => U.scalar(`SELECT has_business_access($1,'bar')`, [FLAMES]), /does not exist/);
await assert.rejects(() => person(undoDb, 'staff'), /profiles_role_check/, 'undo restores the earlier role list');
assert.deepEqual(await barSnapshot(undoDb), uBefore, 'bar records unchanged by the undo');
const t2 = await U.scalar('SELECT bar_open_tab($1,$2,$3,$4,$5)', [id(), ufx.P.bartender, 'After undo', null, null]);
assert.ok(t2, 'the till still works after the undo');
await migrate(undoDb, { from: STAGE3, before: STAGE4 });
assert.equal(await U.scalar(`SELECT count(*)::int FROM salon_payments`), 0, 'reapplied cleanly');
console.log('PASS: the stage 3 undo refuses while salon records or staff accounts exist, otherwise removes everything it added and restores the earlier rules; bar records and the till are unchanged; it can be applied again');

// ── 12. Server code: salon screens, owner screens, proxy, bar staff page ────
function load(file, imports = {}) {
 const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
 const m = { exports: {} };
 new Function('require', 'module', 'exports', 'process', code)(name => { if (!(name in imports)) throw new Error(`Unexpected import ${name} in ${file}`); return imports[name]; }, m, m.exports, { env: { NODE_ENV: 'test', NEXT_PUBLIC_SITE_URL: 'http://127.0.0.1:3100' } });
 return m.exports;
}
const salonLib = load('src/lib/salon.ts');
assert.deepEqual(['4000', '4,000', 'J$4,000', ' 3500 ', '0', '-1', '3999.5', 'abc', '', '12345678'].map(salonLib.parseWholeJmd), [4000, 4000, 4000, 3500, null, null, null, null, null, null]);
assert.equal(salonLib.priceNoteMissing(4500, 4000, ''), true); assert.equal(salonLib.priceNoteMissing(4500, 4000, 'ok!'), false); assert.equal(salonLib.priceNoteMissing(4000, 4000, ''), false);
assert.equal(salonLib.paymentConfirmLabel(4000, 'cash', 'Knotless braids', 'Stylist A'), 'Save J$4,000 — Cash — Knotless braids — Stylist A');
assert.deepEqual([new Date('2026-12-01T04:59:59.999Z'), new Date('2026-12-01T05:00:00Z')].map(salonLib.jamaicaToday), ['2026-11-30', '2026-12-01'], 'the salon day turns at midnight Jamaica time');
assert.deepEqual([salonLib.shiftPeriod('2026-11-30', 'day', 1), salonLib.shiftPeriod('2026-12-03', 'week', -1), salonLib.shiftPeriod('2026-01-31', 'month', 1), salonLib.shiftPeriod('2026-03-31', 'month', -1)], ['2026-12-01', '2026-11-26', '2026-02-01', '2026-02-01']);
assert.deepEqual(['2026-02-30', '2026-11-30', 'x', undefined].map(salonLib.isIsoDate), [false, true, false, false]);
assert.deepEqual([salonLib.isSalonMethod('cash'), salonLib.isSalonMethod('bank_transfer'), salonLib.isSalonMethod('card'), salonLib.isSalonMethod('comp')], [true, true, false, false]);

const choice = load('src/lib/business-choice.ts');
const Bz = (bid, slug, kind, sortOrder) => ({ id: bid, slug, name: slug, kind, allowsGaming: bid === FLAMES, accentColor: '#000000', dayEndHour: kind === 'bar' ? 5 : 0, sortOrder });
const allB = [Bz(FLAMES, 'flames-lounge', 'bar', 1), Bz(FOLA, 'fola-village-bar', 'bar', 2), Bz(SALON, 'petttrice-hair-care', 'salon', 3)];
const ids = list => list.map(b => b.id);
assert.deepEqual(ids(choice.allowedBusinesses(allB, { role: 'staff', is_bartender: false }, [{ business_id: SALON, job: 'stylist' }])), [SALON], 'stylist: salon only');
assert.deepEqual(ids(choice.allowedBusinesses(allB, { role: 'staff', is_bartender: false }, [{ business_id: FLAMES, job: 'bar_staff' }, { business_id: SALON, job: 'stylist' }])), [SALON], 'a bar row without bar staff status gives no bar');
assert.deepEqual(ids(choice.allowedBusinesses(allB, { role: 'bartender', is_bartender: false }, [{ business_id: FLAMES, job: 'bar_staff' }])), [FLAMES], 'bartender: no salon');
assert.deepEqual(ids(choice.allowedBusinesses(allB, { role: 'bartender', is_bartender: false }, [{ business_id: FLAMES, job: 'bar_staff' }, { business_id: SALON, job: 'stylist' }])), [FLAMES, SALON], 'bartender added to the salon');
assert.equal(choice.resolveCurrentBusiness(choice.allowedBusinesses(allB, { role: 'staff', is_bartender: false }, [{ business_id: SALON, job: 'stylist' }]), null, 'bar').current, null, 'a stylist has no bar to work in');

let signedIn = null, profile = null, staffRows = [], rpcCalls = [], writes = [], records = {}, authCalls = [], users = [];
const businessRows = allB.map(b => ({ id: b.id, slug: b.slug, name: b.name, kind: b.kind, allows_gaming: b.allowsGaming, accent_color: '#000000', day_end_hour: b.dayEndHour, sort_order: b.sortOrder }));
function query(table) {
 const filters = {}; let op = 'select', payload = null; let head = false;
 const q = {
  select(_c, opts) { if (opts?.head) head = true; return q; }, order() { return q; }, in() { return q; }, is() { return q; }, not() { return q; }, gte() { return q; }, lt() { return q; }, neq() { return q; }, or() { return q; },
  eq(col, val) { filters[col] = val; return q; },
  insert(p) { op = 'insert'; payload = p; return q; }, update(p) { op = 'update'; payload = p; return q; }, upsert(p) { op = 'upsert'; payload = p; return q; }, delete() { op = 'delete'; return q; },
  single: async () => ({ data: resolve()[0] ?? null }),
  then(res, rej) { return Promise.resolve(op === 'select' ? (head ? { count: resolve().length, error: null } : { data: resolve(), error: null }) : (writes.push({ table, op, payload, filters }), { error: null })).then(res, rej); },
 };
 function resolve() {
  if (table === 'profiles') return profile ? [profile] : [];
  if (table === 'business_staff') return staffRows.filter(s => Object.entries(filters).every(([k, v]) => s[k] === v));
  const source = table === 'businesses' ? businessRows : (records[table] ?? []);
  return source.filter(row => Object.entries(filters).every(([k, v]) => row[k] === v));
 }
 return q;
}
const service = {
 from: query,
 rpc: async (name, args) => { rpcCalls.push({ name, args }); return { data: name === 'salon_record_payment' ? 'payment-id' : null, error: null }; },
 auth: { admin: {
  inviteUserByEmail: async (email, opts) => { authCalls.push({ email, opts }); return { data: { user: { id: 'new-user' } }, error: null }; },
  listUsers: async () => ({ data: { users }, error: null }),
 } },
};
const sessionClient = { auth: { getUser: async () => ({ data: { user: signedIn ? { id: signedIn } : null } }), mfa: { getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: 'aal2', nextLevel: 'aal2' } }) } }, from: query };
const supabaseServer = { createClient: async () => sessionClient, createServiceClient: () => service };
const navigation = { redirect: path => { throw new Error('redirect:' + path); }, notFound: () => { throw new Error('notFound'); } };
const headers = { cookies: async () => ({ get: () => undefined, set() {} }) };
const authLib = load('src/lib/auth.ts', { 'next/navigation': navigation, '@/lib/supabase/server': supabaseServer });
const business = load('src/lib/business.ts', { 'next/headers': headers, 'next/navigation': navigation, '@/lib/supabase/server': supabaseServer, '@/lib/auth': authLib, '@/lib/business-choice': choice });
const common = { 'next/cache': { revalidatePath() {} }, 'next/navigation': navigation, '@/lib/supabase/server': supabaseServer, '@/lib/business': business, '@/lib/auth': authLib, '@/lib/business-choice': choice, '@/lib/salon': salonLib };
const salonActions = load('src/app/salon/actions.ts', common);
const ownerActions = load('src/app/admin/salon/actions.ts', common);
const barStaffActions = load('src/app/admin/bar/staff/actions.ts', { ...common, '@/lib/email/managed': { renderManagedEmail: async () => ({}) }, '@/lib/auth/password-setup': load('src/lib/auth/password-setup.ts') });
const form = fields => { const f = new FormData(); for (const [k, v] of Object.entries(fields)) for (const x of [].concat(v)) f.append(k, x); return f; };
const signIn = (user, role, rows = [], { bar = false } = {}) => { signedIn = user; profile = { id: user, role, is_bartender: bar }; staffRows = rows.map(([b, job]) => ({ user_id: user, business_id: b, job, is_active: true })); rpcCalls = []; writes = []; authCalls = []; };
const SVC = '11111111-1111-4111-8111-111111111111', STY = '22222222-2222-4222-8222-222222222222';
records.salon_services = [{ id: SVC, business_id: SALON, name: 'Fixture braids', price_jmd: 4000, is_active: true }];
const payForm = extra => form({ request_id: id(), service_id: SVC, stylist_id: STY, amount: '4000', payment_method: 'cash', full_payment: 'yes', ...extra });

signIn('stylist-user', 'staff', [[SALON, 'stylist']]);
assert.deepEqual(await salonActions.recordSalonPayment(null, payForm({ business_id: FLAMES })), { ok: 'Saved J$4,000 — Cash — Fixture braids.' });
assert.equal(rpcCalls.length, 1);
assert.deepEqual([rpcCalls[0].name, rpcCalls[0].args.p_business, rpcCalls[0].args.p_actor, rpcCalls[0].args.p_full_payment, rpcCalls[0].args.p_amount], ['salon_record_payment', SALON, 'stylist-user', true, 4000], 'the salon comes from the person\'s access, never the form');
rpcCalls = [];
for (const [extra, msg] of [
 [{ amount: '4500' }, 'Add a short note: the price list says J$4,000.'],
 [{ amount: '4500', price_note: ' a ' }, 'Add a short note: the price list says J$4,000.'],
 [{ full_payment: '' }, 'Only a full payment for a completed service can be saved.'],
 [{ payment_method: 'card' }, 'Choose cash or bank transfer.'],
 [{ payment_method: 'comp' }, 'Choose cash or bank transfer.'],
 [{ amount: '3999.50' }, 'Enter the amount as whole Jamaican dollars.'],
 [{ request_id: '' }, 'Refresh this page before saving a payment.'],
 [{ service_id: 'nope' }, 'Choose a service.'],
]) assert.equal((await salonActions.recordSalonPayment(null, payForm(extra)))?.error, msg, JSON.stringify(extra));
assert.deepEqual(rpcCalls, [], 'refused payments never reach the database');
assert.ok('ok' in await salonActions.recordSalonPayment(null, payForm({ amount: '4500', price_note: 'Extra-long hair' })));
await assert.rejects(() => business.getAdminSalon(), /Forbidden/, 'a stylist cannot open owner salon pages');
await assert.rejects(() => ownerActions.saveSalonService(null, form({ name: 'x', price: '1' })), /Forbidden/);
await assert.rejects(() => ownerActions.correctSalonPayment(null, form({ request_id: id(), payment_id: id(), action: 'cancelled', reason: 'xyz' })), /Forbidden/);
await assert.rejects(() => business.requireBarAccess(), /redirect:\/bar\/business/, 'a stylist has no bar: sent to the chooser, which shows no bar access');

signIn('bartender-user', 'bartender', [[FLAMES, 'bar_staff'], [FOLA, 'bar_staff']]);
await assert.rejects(() => salonActions.recordSalonPayment(null, payForm()), /Forbidden/, 'a bartender is refused at the salon');
assert.deepEqual(rpcCalls, []);
signIn('both-user', 'bartender', [[FLAMES, 'bar_staff'], [SALON, 'stylist']]);
assert.ok('ok' in await salonActions.recordSalonPayment(null, payForm()), 'a bartender added to the salon can take salon payments');
assert.equal((await business.requireBarAccess()).business.id, FLAMES, 'and still works at their bar');
signIn('old-staff', 'staff', [[FLAMES, 'bar_staff']]);
await assert.rejects(() => business.requireBarAccess(), /redirect:\/bar\/business/, 'a staff account with a stray bar row still has no bar');

// Owner screens.
signIn('owner', 'admin');
assert.deepEqual(await ownerActions.saveSalonService(null, form({ name: 'New style', kind: 'hairstyle', price: '3,500', sort_order: '2' })), { ok: 'Added New style.' });
assert.deepEqual([rpcCalls[0].name, rpcCalls[0].args.p_business, rpcCalls[0].args.p_price, rpcCalls[0].args.p_service, rpcCalls[0].args.p_active], ['salon_save_service', SALON, 3500, null, true]);
assert.equal((await ownerActions.saveSalonService(null, form({ name: 'x', price: '0' })))?.error, 'Enter the price as whole Jamaican dollars.');
assert.equal((await ownerActions.saveSalonService(null, form({ id: SVC, name: 'x', price: '1000' })))?.ok, 'Saved x.');
assert.equal(rpcCalls.at(-1).args.p_active, false, 'an unticked "offered" box deactivates');
rpcCalls = [];
assert.equal((await ownerActions.correctSalonPayment(null, form({ request_id: id(), payment_id: id(), action: 'refunded', amount: '1000', method: 'card', reason: 'Fixture' })))?.error, 'Choose how the money was given back.');
assert.equal((await ownerActions.correctSalonPayment(null, form({ request_id: id(), payment_id: id(), action: 'refunded', amount: '1000', method: 'cash', reason: 'x' })))?.error, 'Give a short reason.');
assert.deepEqual(rpcCalls, []);
assert.equal((await ownerActions.correctSalonPayment(null, form({ request_id: id(), payment_id: SVC, action: 'cancelled', reason: 'Entered twice' })))?.ok, 'Payment cancelled.');
assert.deepEqual([rpcCalls[0].args.p_action, rpcCalls[0].args.p_amount, rpcCalls[0].args.p_method, rpcCalls[0].args.p_actor], ['cancelled', null, null, 'owner']);
// Invitation: own account, staff role, salon row only, through the existing invite path.
assert.deepEqual(await ownerActions.inviteSalonStaff(null, form({ name: 'Fixture Stylist', email: 'New.Stylist@Example.invalid' })), { ok: 'Invitation sent to Fixture Stylist.' });
assert.equal(authCalls[0].email, 'new.stylist@example.invalid');
assert.match(authCalls[0].opts.redirectTo, /\/auth\/set-password$/, 'they set their own password on the existing page');
assert.deepEqual(writes.map(w => [w.table, w.op, w.payload.job ?? w.payload.role, w.payload.business_id ?? null]), [['profiles', 'update', 'staff', null], ['business_staff', 'upsert', 'stylist', SALON]], 'staff role first (stage 3 review), then the salon row; no bar row');
writes = [];
users = [{ id: 'existing-bartender', email: 'bar@example.invalid' }];
profile = { id: 'owner', role: 'admin', is_bartender: false };
assert.equal((await ownerActions.addExistingToSalon(null, form({ name: 'Fixture C', email: 'missing@example.invalid' })))?.error, 'No account found with that email address.');
assert.equal((await ownerActions.addExistingToSalon(null, form({ name: 'Fixture C', email: 'bar@example.invalid' })))?.ok, 'Fixture C can now use the salon.');
assert.deepEqual(writes.map(w => [w.table, w.op, w.payload.job, w.payload.user_id]), [['business_staff', 'upsert', 'stylist', 'existing-bartender']], 'adding a bartender to the salon changes nothing else');
writes = [];
assert.equal((await ownerActions.setSalonAccess(null, form({ user_id: STY, change: 'remove', reason: '' })))?.error, 'Give a short reason for removing salon access.');
assert.equal(await ownerActions.setSalonAccess(null, form({ user_id: STY, change: 'remove', reason: 'Left the salon' })), null);
assert.deepEqual([writes[0].table, writes[0].payload.is_active, writes[0].filters.job, writes[0].filters.business_id], ['business_staff', false, 'stylist', SALON], 'removing salon access touches only the salon row');
// Bar staff page: a stylist is added to a bar only on purpose; they become bar staff and keep the salon row.
writes = [];
users = [{ id: 'stylist-user', email: 'stylist@example.invalid' }];
profile = { id: 'stylist-user', role: 'staff', is_bartender: false };
const realGetUser = sessionClient.auth.getUser;
sessionClient.auth.getUser = async () => ({ data: { user: { id: 'owner' } } });
// requireAdmin reads the owner's profile first; the action then reads the stylist's.
const seq = [{ id: 'owner', role: 'admin', is_bartender: false }, profile];
const queryBase = service.from;
service.from = t => t === 'profiles' ? Object.assign(queryBase(t), { single: async () => ({ data: seq.length > 1 ? seq.shift() : seq[0] }) }) : queryBase(t);
sessionClient.from = service.from;
assert.equal(await barStaffActions.assignBartenderFlag(null, form({ email: 'stylist@example.invalid', business_ids: [FOLA] })), null);
assert.deepEqual(writes.map(w => [w.table, w.op, JSON.stringify(w.payload.role ?? w.payload.is_bartender ?? w.payload.map?.(r => r.business_id))]), [['business_staff', 'upsert', JSON.stringify([FOLA])], ['profiles', 'update', '"bartender"']], 'stylist added to Fola only, on purpose');
sessionClient.auth.getUser = realGetUser; service.from = queryBase; sessionClient.from = query;

// The proxy: staff accounts go to the salon; bar and salon screens each need their own access.
const proxyRows = { profile: null, stylistRows: 0 };
const nextServer = {
 NextResponse: { redirect: url => ({ redirectedTo: url.pathname }), next: () => ({ next: true }) },
};
const proxyMod = load('src/proxy.ts', {
 'next/server': nextServer,
 '@/lib/supabase/middleware': { updateSession: async () => ({ supabaseResponse: { allowed: true }, user: signedIn ? { id: signedIn } : null, supabase: sessionClient }) },
 '@supabase/supabase-js': { createClient: () => ({ from: () => {
  const q = { select: () => q, eq: () => q, single: async () => ({ data: proxyRows.profile }), then: (res) => Promise.resolve({ count: proxyRows.stylistRows }).then(res) };
  return q; } }) },
});
const visit = async path => {
 const url = { pathname: path, searchParams: new URLSearchParams(), search: '' };
 const nextUrl = { ...url, clone: () => ({ ...url, searchParams: new URLSearchParams() }) };
 const res = await proxyMod.proxy({ nextUrl });
 return res.redirectedTo ?? 'allowed';
};
signedIn = 'u';
proxyRows.profile = { role: 'staff', is_bartender: false }; proxyRows.stylistRows = 1;
assert.deepEqual(await Promise.all(['/salon', '/salon/payments', '/bar', '/bar/tabs/new', '/bar/inventory', '/bar/sessions', '/bar/business', '/admin', '/admin/salon', '/admin/bar', '/portal'].map(visit)),
 ['allowed', 'allowed', '/salon', '/salon', '/salon', '/salon', '/salon', '/salon', '/salon', '/salon', '/salon'], 'a stylist opens the salon only; every bar, owner and portal screen sends them back');
proxyRows.stylistRows = 0;
assert.equal(await visit('/salon'), '/login', 'a staff account with no salon row gets nothing');
proxyRows.profile = { role: 'bartender', is_bartender: false };
assert.deepEqual(await Promise.all(['/salon', '/salon/payments', '/bar'].map(visit)), ['/bar', '/bar', 'allowed'], 'a bartender is sent away from the salon');
proxyRows.stylistRows = 1;
assert.deepEqual(await Promise.all(['/salon', '/bar'].map(visit)), ['allowed', 'allowed'], 'a bartender added to the salon opens both');
proxyRows.profile = { role: 'artist', is_bartender: false }; proxyRows.stylistRows = 0;
assert.equal(await visit('/salon'), '/portal');
proxyRows.profile = { role: 'admin', is_bartender: false };
assert.equal(await visit('/salon'), 'allowed', 'the owner opens the salon');
signedIn = null;
console.log('PASS: server code: a payment takes its salon from the person\'s access; changed price without a note, part-payment, card, comp and fractions are refused before the database; owner-only screens refuse staff; invitations create an own account with the staff role and a salon row only; adding a bartender to the salon or a stylist to a bar is deliberate and changes nothing else; the proxy keeps stylists out of every bar, owner and portal screen and bartenders out of the salon');

// ── 13. Salon screens show Petttrice branding, no bar products or gaming ────
const shell = fs.readFileSync('src/components/InkShell.tsx', 'utf8');
const salonNav = shell.slice(shell.indexOf('const SALON_NAV'), shell.indexOf('const PORTAL_NAV'));
assert.ok(!/\/bar|Gaming|Sessions|Inventory|Regulars|Tabs/.test(salonNav), 'the salon menu has no bar or gaming links');
assert.match(shell, /mode === "salon" \? <SalonWordmark/, 'the salon header shows the Petttrice name instead of the One Flame mark');
for (const file of ['src/app/salon/page.tsx', 'src/app/salon/SalonPaymentForm.tsx', 'src/app/salon/payments/page.tsx', 'src/app/salon/layout.tsx', 'src/app/salon/actions.ts']) {
 const src = fs.readFileSync(file, 'utf8');
 assert.ok(!/pos_items|pos_tabs|game_sessions|game_time|One Flame|Flames|Fola/.test(src), `${file} has no bar products, gaming or other business names`);
}
assert.ok(/Petttrice Hair Care/.test(shell) && !/Pettrice|Petrice/.test(shell + fs.readFileSync('src/app/admin/salon/staff/page.tsx', 'utf8')), 'Petttrice is spelled with three t\'s');
assert.equal(await scalar(`SELECT name FROM businesses WHERE id=$1`, [SALON]), 'Petttrice Hair Care');
console.log('PASS: salon screens use the Petttrice Hair Care name (three t\'s) and band, with no bar products, gaming or other business names');
