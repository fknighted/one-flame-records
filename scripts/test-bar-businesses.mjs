// Stage 2 of the three-business plan: each bar has its own menu, prices, stock
// and tabs; the owner copies common items from Flames; no gaming at Fola; the
// retired gamer tables are locked. An isolated in-memory PostgreSQL engine with
// made-up people and sales only: no credentials, network, owner data or emails.
// The real local Supabase is probed separately by scripts/local-stage2-probe.sql.
import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import ts from 'typescript';

const FLAMES = 'b0000000-0000-4000-8000-000000000001';
const FOLA = 'b0000000-0000-4000-8000-000000000002';
const SALON = 'b0000000-0000-4000-8000-000000000003';
const STAGE2 = '20261130';
const STAGE3 = '20261130000003';
const CORE = '20261130000001_bar_menus_per_business';
const LOCK = '20261130000002_gamer_tables_lock';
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
async function migrate(db, { before, from, only } = {}) {
 for (const file of migrations) {
  if (before && file >= before) continue;
  if (from && file < from) continue;
  if (only && !file.startsWith(only)) continue;
  if (file.startsWith('20260809')) await db.exec('UPDATE pos_items SET cost_cents=round(cost_cents/100.0)*100 WHERE cost_cents%100<>0');
  try { await db.exec(fs.readFileSync('supabase/migrations/' + file, 'utf8')); }
  catch (e) { console.error('Migration failed:', file, e.message); throw e; }
 }
}
const undoFile = name => fs.readFileSync(`supabase/rollbacks/${name}.down.sql`, 'utf8');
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
async function as(db, user, claims = {}, role = 'authenticated') {
 await db.query('SELECT set_config($1,$2,false)', ['request.jwt.claim.sub', user ?? '']);
 await db.query('SELECT set_config($1,$2,false)', ['request.jwt.claims', JSON.stringify(claims)]);
 await db.exec(`SET ROLE ${role}`);
}
async function asService(db) { await db.exec('RESET ROLE; RESET request.jwt.claim.sub; RESET request.jwt.claims;'); }

// Made-up Flames history through the stage 1 till functions.
async function fillHistory(db) {
 const { scalar } = H(db);
 const staff = { admin: await person(db, 'admin'), both: await person(db, 'bartender'), artist: await person(db, 'artist') };
 // Stage 1 gives existing Flames bar staff Fola too (migration 20261129000002); later people get grants explicitly.
 await db.query(`INSERT INTO business_staff(business_id,user_id,job,activated_at) VALUES($1,$2,'bar_staff',now()) ON CONFLICT DO NOTHING`, [FOLA, staff.both]);
 const beer = id(), shots = id(), bottle = id(), game = id(), snack = id(), regular = id();
 await db.query(`INSERT INTO pos_items(id,name,category,price_jmd,cost_jmd,stock_quantity,reorder_level,menu_section,sort_order) VALUES($1,'Fixture lager','drink',500,200,40,12,'beer',1)`, [beer]);
 await db.query(`INSERT INTO pos_items(id,name,category,price_jmd,cost_jmd,stock_quantity,bottle_yield,bottle_group,menu_section) VALUES($1,'Fixture rum shot','drink',400,150,100,16,'rum','rum')`, [shots]);
 await db.query(`INSERT INTO pos_items(id,name,category,price_jmd,cost_jmd,bottle_parent_id,menu_section) VALUES($1,'Fixture rum bottle','drink',5000,0,$2,'rum')`, [bottle, shots]);
 await db.query(`INSERT INTO pos_items(id,name,category,price_jmd,cost_jmd) VALUES($1,'Fixture game time','game_time',600,0)`, [game]);
 await db.query(`INSERT INTO pos_items(id,name,category,price_jmd,cost_jmd,description) VALUES($1,'Fixture patties','snack',300,120,'Untracked')`, [snack]);
 await db.query(`INSERT INTO bar_regulars(id,name) VALUES($1,'Fixture regular')`, [regular]);
 const tabs = [];
 for (let n = 0; n < 5; n++) {
  const tab = await scalar('SELECT bar_open_tab($1,$2,$3,$4,$5)', [id(), staff.both, `Fixture tab ${n}`, null, n === 0 ? regular : null]);
  const op = (operation, payload = {}) => db.query('SELECT bar_apply_operation($1,$2,$3,$4,$5)', [id(), staff.both, tab, operation, JSON.stringify(payload)]);
  await op('add', { item_id: beer }); await op('add', { item_id: n % 2 ? shots : bottle }); await op('custom', { price: 250 + n, name: 'Fixture other' });
  if (n === 1) await op('add', { item_id: game });
  if (n === 2) { const line = await scalar('SELECT id FROM pos_tab_items WHERE tab_id=$1 ORDER BY created_at LIMIT 1', [tab]); await op('remove', { tab_item_id: line, reason: 'Fixture mistake' }); }
  if (n < 3) await op('close', { payment_method: n === 2 ? 'comp' : 'cash', tip_jmd: n * 50 });
  else if (n === 3) await op('void');
  tabs.push(tab);
 }
 await db.query('SELECT bar_record_purchase($1,$2,$3,$4,$5,$6,$7,$8,$9)', [id(), staff.both, beer, 24, 200, 4800, null, null, 'Fixture restock']);
 await db.query(`INSERT INTO game_sessions(started_by,station,duration_type,price_jmd) VALUES($1,'Fixture console','one_hour',600)`, [staff.both]);
 return { staff, beer, shots, bottle, game, snack, regular, tabs };
}
const TABLES = ['pos_items','pos_tabs','pos_tab_items','pos_voids','pos_stock_purchases','game_sessions','bar_regulars','bar_operation_receipts'];
async function snapshot(db, business = FLAMES) {
 const { rows } = H(db);
 const out = {};
 for (const t of TABLES) out[t] = (await rows(`SELECT count(*)::int AS n FROM ${t} WHERE business_id=$1`, [business]))[0].n;
 Object.assign(out, (await rows(`SELECT
  (SELECT sum(total_jmd)::int FROM pos_tabs WHERE business_id=$1) tabs_total, (SELECT sum(tip_jmd)::int FROM pos_tabs WHERE business_id=$1) tips,
  (SELECT sum(price_jmd*quantity)::int FROM pos_tab_items WHERE business_id=$1) lines_total, (SELECT sum(cost_jmd*quantity)::int FROM pos_tab_items WHERE business_id=$1) lines_cost,
  (SELECT sum(stock_quantity)::int FROM pos_items WHERE business_id=$1) stock, (SELECT sum(price_jmd)::int FROM pos_items WHERE business_id=$1) prices,
  (SELECT sum(quantity)::int FROM pos_voids WHERE business_id=$1) voided, (SELECT sum(total_cost_jmd)::int FROM pos_stock_purchases WHERE business_id=$1) purchases,
  (SELECT string_agg(status||':'||coalesce(payment_method,'-'),',' ORDER BY name) FROM pos_tabs WHERE business_id=$1) statuses`, [business]))[0]);
 return out;
}
const copy = (db, actor, ids, source = FLAMES, target = FOLA) => H(db).scalar('SELECT bar_copy_items($1,$2,$3,$4)', [actor, source, target, ids]);
const opAs = (db, actor, tab, operation, payload = {}) => db.query('SELECT bar_apply_operation($1,$2,$3,$4,$5)', [id(), actor, tab, operation, JSON.stringify(payload)]);

// ── 1. Flames history is untouched by stage 2 ──────────────────────────────
const db = await freshDb();
const { scalar, rows } = H(db);
await migrate(db, { before: STAGE2 });
const fx = await fillHistory(db);
const S = fx.staff;
const flamesBefore = await snapshot(db);
await migrate(db, { from: STAGE2 });
assert.deepEqual(await snapshot(db), flamesBefore, 'Flames counts and totals identical after stage 2');
assert.equal(await scalar('SELECT count(*)::int FROM pos_items WHERE copied_from_item_id IS NOT NULL'), 0, 'existing items are not marked as copies');
console.log('PASS: stage 2 leaves every Flames count, total, stock figure and tab status exactly as before');

// ── 2. Copying common items: no stock, tabs or sales; repeat adds nothing ──
const countsAll = async () => Object.fromEntries(await Promise.all(TABLES.filter(t => t !== 'pos_items').map(async t => [t, await scalar(`SELECT count(*)::int FROM ${t}`)])));
const beforeCopy = await countsAll();
const created = await copy(db, S.admin, [fx.beer, fx.bottle, fx.snack, fx.game]);
assert.equal(created, 4, 'lager, rum bottle with its shot stock item, and patties; never Game Time at Fola');
assert.deepEqual(await countsAll(), beforeCopy, 'copying created no tabs, lines, voids, restocks, sessions, regulars or receipts');
const fola = async name => (await rows(`SELECT * FROM pos_items WHERE business_id=$1 AND name=$2`, [FOLA, name]))[0];
const fBeer = await fola('Fixture lager'), fShots = await fola('Fixture rum shot'), fBottle = await fola('Fixture rum bottle'), fSnack = await fola('Fixture patties');
assert.equal(await fola('Fixture game time'), undefined, 'Game Time is never copied to Fola');
assert.equal(fBeer.stock_quantity, 0); assert.equal(fShots.stock_quantity, 0, 'tracked stock starts at 0');
assert.equal(fSnack.stock_quantity, null, 'untracked stays untracked'); assert.equal(fBottle.stock_quantity, null);
assert.deepEqual([fBeer.price_jmd, fBeer.cost_jmd, fBeer.reorder_level, fBeer.menu_section, fBeer.category, fBeer.copied_from_item_id], [500, 200, 12, 'beer', 'drink', fx.beer]);
assert.equal(fShots.bottle_yield, 16); assert.equal(fShots.bottle_group, 'rum');
assert.equal(fBottle.bottle_parent_id, fShots.id, 'the copied bottle draws on the copied Fola shot stock, not on Flames');
assert.equal(fSnack.description, 'Untracked');
const folaItems = await scalar('SELECT count(*)::int FROM pos_items WHERE business_id=$1', [FOLA]);
assert.equal(await copy(db, S.admin, [fx.beer, fx.bottle, fx.snack, fx.shots]), 0, 'repeating the copy creates nothing');
assert.equal(await scalar('SELECT count(*)::int FROM pos_items WHERE business_id=$1', [FOLA]), folaItems);
await assert.rejects(() => db.query(`INSERT INTO pos_items(name,category,price_jmd,business_id,copied_from_item_id) VALUES('dup','drink',1,$1,$2)`, [FOLA, fx.beer]), /duplicate key|unique/, 'one copy per source item per bar, even outside the copy action');
for (const actor of [S.both, S.artist, null]) await assert.rejects(() => copy(db, actor, [fx.beer]), /Only the owner/);
await assert.rejects(() => copy(db, S.admin, [fx.beer], FLAMES, FLAMES), /two different bars/);
await assert.rejects(() => copy(db, S.admin, [fx.beer], FLAMES, SALON), /Not a bar/);
assert.equal(await copy(db, S.admin, [fBeer.id], FLAMES, FOLA), 0, 'an item from another bar is ignored');
assert.deepEqual(await snapshot(db), flamesBefore, 'Flames unchanged by copying');
await as(db, S.admin, { aal: 'aal2' });
await assert.rejects(() => db.query('SELECT bar_copy_items($1,$2,$3,$4)', [S.admin, FLAMES, FOLA, [fx.beer]]), /permission denied/, 'copying is server-only');
await asService(db);
console.log('PASS: the owner copies common items to Fola with stock at 0 (or not tracked), bottles linked to Fola stock, no Game Time and no tabs, sales, restocks or regulars; a repeated copy adds nothing; staff, artists and the browser are refused');

// ── 3. Same product, different price and stock; sales and restocks stay at their bar ──
await db.query('UPDATE pos_items SET price_jmd=450 WHERE id=$1', [fBeer.id]);
await db.query('SELECT bar_record_purchase($1,$2,$3,$4,$5,$6,$7,$8,$9)', [id(), S.both, fBeer.id, 10, 210, 2100, null, null, 'Fola fixture restock']);
await db.query('SELECT bar_record_purchase($1,$2,$3,$4,$5,$6,$7,$8,$9)', [id(), S.both, fShots.id, 32, 150, 4800, null, null, null]);
const stock = async item => scalar('SELECT stock_quantity FROM pos_items WHERE id=$1', [item]);
assert.equal(await stock(fBeer.id), 10, 'a Fola restock adds to Fola stock');
const flamesBeerStock = await stock(fx.beer), flamesShotStock = await stock(fx.shots);
const folaTab = await scalar('SELECT bar_open_tab($1,$2,$3,$4,$5,$6)', [id(), S.both, 'Fola fixture tab', null, null, FOLA]);
await opAs(db, S.both, folaTab, 'add', { item_id: fBeer.id });
await opAs(db, S.both, folaTab, 'add', { item_id: fBottle.id });
assert.deepEqual((await rows('SELECT name,price_jmd,cost_jmd,stock_source_id FROM pos_tab_items WHERE tab_id=$1 ORDER BY created_at', [folaTab])).map(Object.values),
 [['Fixture lager', 450, 210, fBeer.id], ['Fixture rum bottle', 5000, 2400, fShots.id]], 'Fola sales use Fola price, cost and stock');
assert.deepEqual([await stock(fBeer.id), await stock(fShots.id)], [9, 16]);
assert.deepEqual([await stock(fx.beer), await stock(fx.shots)], [flamesBeerStock, flamesShotStock], 'Flames stock untouched by Fola sales and restocks');
assert.equal(await scalar('SELECT count(*)::int FROM pos_stock_purchases WHERE business_id=$1', [FLAMES]), flamesBefore.pos_stock_purchases, 'no Flames restock record added');
await assert.rejects(() => opAs(db, S.both, folaTab, 'add', { item_id: fx.beer }), /another business/, 'a Flames item cannot go on a Fola tab');
const flamesTab = await scalar('SELECT bar_open_tab($1,$2,$3,$4,$5)', [id(), S.both, 'Flames fixture tab', null, null]);
await opAs(db, S.both, flamesTab, 'add', { item_id: fx.beer });
assert.equal(await scalar('SELECT price_jmd FROM pos_tab_items WHERE tab_id=$1', [flamesTab]), 500, 'Flames keeps its own price for the same product');
assert.equal(await stock(fBeer.id), 9, 'a Flames sale leaves Fola stock alone');
await assert.rejects(() => opAs(db, S.both, flamesTab, 'add', { item_id: fBeer.id }), /another business/);
await opAs(db, S.both, folaTab, 'void');
assert.deepEqual([await stock(fBeer.id), await stock(fShots.id), await stock(fx.beer)], [10, 32, flamesBeerStock - 1], 'a Fola void restores only Fola stock');
await assert.rejects(() => db.query(`INSERT INTO pos_items(name,category,price_jmd,business_id,bottle_parent_id) VALUES('x','drink',1,$1,$2)`, [FOLA, fx.shots]), /same business/, 'a Fola bottle cannot draw on Flames stock');
await assert.rejects(() => db.query(`INSERT INTO pos_items(name,category,price_jmd,business_id) VALUES('x','drink',1,$1)`, [SALON]), /belong to a bar/);
console.log('PASS: the same product has its own price, cost and stock at each bar; selling, voiding or restocking at Fola leaves Flames untouched and the reverse; items and bottles cannot cross bars');

// ── 4. No gaming at Fola in the database ──
await assert.rejects(() => db.query(`INSERT INTO pos_items(name,category,price_jmd,business_id) VALUES('Fola game','game_time',600,$1)`, [FOLA]), /Gaming is not offered/);
await assert.rejects(() => db.query(`UPDATE pos_items SET category='game_time' WHERE id=$1`, [fBeer.id]), /Gaming is not offered/);
await assert.rejects(() => db.query(`INSERT INTO game_sessions(business_id,duration_type,price_jmd) VALUES($1,'one_hour',600)`, [FOLA]), /Gaming is not offered/);
// The line-level rule, exercised by switching the item rule off for one statement.
const folaTab2 = await scalar('SELECT bar_open_tab($1,$2,$3,$4,$5,$6)', [id(), S.both, 'Fola fixture tab 2', null, null, FOLA]);
await db.exec('ALTER TABLE pos_items DISABLE TRIGGER pos_items_business_rules');
const sneaky = id();
await db.query(`INSERT INTO pos_items(id,name,category,price_jmd,business_id) VALUES($1,'Sneaky game','game_time',600,$2)`, [sneaky, FOLA]);
await db.exec('ALTER TABLE pos_items ENABLE TRIGGER pos_items_business_rules');
await assert.rejects(() => opAs(db, S.both, folaTab2, 'add', { item_id: sneaky }), /Gaming is not offered/, 'the till refuses a Game Time line at Fola even if such an item slipped in');
await db.query('DELETE FROM pos_items WHERE id=$1', [sneaky]);
// Fix (b): a session's linked tab line must be Game Time at the same bar.
const flamesGameTab = await scalar('SELECT bar_open_tab($1,$2,$3,$4,$5)', [id(), S.both, 'Flames game tab', null, null]);
await opAs(db, S.both, flamesGameTab, 'add', { item_id: fx.game }); await opAs(db, S.both, flamesGameTab, 'add', { item_id: fx.snack });
const gameLine = await scalar(`SELECT id FROM pos_tab_items WHERE tab_id=$1 AND pos_item_id=$2`, [flamesGameTab, fx.game]);
const snackLine = await scalar(`SELECT id FROM pos_tab_items WHERE tab_id=$1 AND pos_item_id=$2`, [flamesGameTab, fx.snack]);
await opAs(db, S.both, folaTab2, 'add', { item_id: fBeer.id });
const folaLine = await scalar('SELECT id FROM pos_tab_items WHERE tab_id=$1', [folaTab2]);
await assert.rejects(() => db.query(`INSERT INTO game_sessions(tab_item_id,duration_type,price_jmd) VALUES($1,'one_hour',600)`, [snackLine]), /must be Game Time/);
await assert.rejects(() => db.query(`INSERT INTO game_sessions(tab_item_id,duration_type,price_jmd) VALUES($1,'one_hour',600)`, [folaLine]), /must be Game Time/, 'a Fola line cannot back a Flames session');
await assert.rejects(() => db.query(`INSERT INTO game_sessions(tab_item_id,duration_type,price_jmd) VALUES($1,'one_hour',600)`, [id()]), /must be Game Time/);
const okSession = await scalar(`INSERT INTO game_sessions(tab_item_id,duration_type,price_jmd) VALUES($1,'one_hour',600) RETURNING id`, [gameLine]);
await assert.rejects(() => db.query('UPDATE game_sessions SET tab_item_id=$1 WHERE id=$2', [snackLine, okSession]), /must be Game Time/);
await opAs(db, S.both, flamesGameTab, 'remove', { tab_item_id: gameLine, reason: 'Fixture' });
assert.equal(await scalar('SELECT tab_item_id FROM game_sessions WHERE id=$1', [okSession]), null, 'removing the line still clears the link');
console.log('PASS: the database refuses Game Time items, lines and sessions at Fola; a session can only link a Game Time line on a tab at its own bar');

// ── 5. Old sales keep their price after a menu price change ──
const priceTab = await scalar('SELECT bar_open_tab($1,$2,$3,$4,$5)', [id(), S.both, 'Price fixture', null, null]);
await opAs(db, S.both, priceTab, 'add', { item_id: fx.beer });
await opAs(db, S.both, priceTab, 'close', { payment_method: 'cash' });
const oldLines = await rows(`SELECT id,price_jmd,cost_jmd FROM pos_tab_items WHERE pos_item_id=$1 ORDER BY id`, [fx.beer]);
const oldTotals = await rows(`SELECT id,total_jmd FROM pos_tabs WHERE business_id=$1 ORDER BY id`, [FLAMES]);
await db.query('UPDATE pos_items SET price_jmd=800, cost_jmd=300 WHERE id=$1', [fx.beer]);
assert.deepEqual(await rows(`SELECT id,price_jmd,cost_jmd FROM pos_tab_items WHERE pos_item_id=$1 ORDER BY id`, [fx.beer]), oldLines, 'sale lines keep the price and cost of the moment of sale');
assert.deepEqual(await rows(`SELECT id,total_jmd FROM pos_tabs WHERE business_id=$1 ORDER BY id`, [FLAMES]), oldTotals, 'tab totals unchanged');
await opAs(db, S.both, flamesTab, 'increment', { tab_item_id: await scalar('SELECT id FROM pos_tab_items WHERE tab_id=$1', [flamesTab]) });
assert.equal(await scalar('SELECT total_jmd FROM pos_tabs WHERE id=$1', [flamesTab]), 1000, 'more of an existing line keeps that line\'s saved price');
const newTab = await scalar('SELECT bar_open_tab($1,$2,$3,$4,$5)', [id(), S.both, 'New price fixture', null, null]);
await opAs(db, S.both, newTab, 'add', { item_id: fx.beer });
assert.equal(await scalar('SELECT price_jmd FROM pos_tab_items WHERE tab_id=$1', [newTab]), 800, 'a new sale uses the new price');
assert.equal(await scalar('SELECT price_jmd FROM pos_items WHERE id=$1', [fBeer.id]), 450, 'a Flames price change leaves the Fola copy alone');
console.log('PASS: changing a menu price leaves earlier sale lines and tab totals unchanged; new sales use the new price; a Flames price change does not touch Fola');

// ── 6. Per-bar sales figures with comps on their own line ──
const fig = async (b) => ({
 pay: Object.fromEntries((await rows('SELECT payment_method,tab_count,revenue_jmd::int r FROM bar_sales_payment_summary_for($1,NULL)', [b])).map(r => [r.payment_method, [r.tab_count, r.r]])),
 cat: await scalar('SELECT coalesce(sum(revenue_jmd),0)::int FROM bar_sales_by_category_for($1,NULL)', [b]),
 top: await scalar('SELECT coalesce(sum(revenue_jmd),0)::int FROM bar_sales_top_items_for($1,NULL,100)', [b]),
});
const flamesFig = await fig(FLAMES);
const expectPaid = await scalar(`SELECT sum(total_jmd)::int FROM pos_tabs WHERE business_id=$1 AND status='closed' AND payment_method='cash'`, [FLAMES]);
const expectComp = await scalar(`SELECT sum(total_jmd)::int FROM pos_tabs WHERE business_id=$1 AND status='closed' AND payment_method='comp'`, [FLAMES]);
assert.deepEqual(flamesFig.pay.cash[1], expectPaid); assert.deepEqual(flamesFig.pay.comp[1], expectComp);
assert.equal(flamesFig.cat, expectPaid, 'category sales leave comp tabs out'); assert.equal(flamesFig.top, expectPaid);
assert.equal(await scalar('SELECT sum(revenue_jmd)::int FROM bar_sales_by_category(NULL)'), expectPaid + expectComp, 'the old all-bars function is unchanged (it still counts comps)');
const folaClose = await scalar('SELECT bar_open_tab($1,$2,$3,$4,$5,$6)', [id(), S.both, 'Fola paid', null, null, FOLA]);
await opAs(db, S.both, folaClose, 'add', { item_id: fBeer.id }); await opAs(db, S.both, folaClose, 'close', { payment_method: 'cash' });
assert.deepEqual(await fig(FOLA), { pay: { cash: [1, 450] }, cat: 450, top: 450 }, 'Fola figures are Fola only');
assert.deepEqual((await fig(FLAMES)).pay, flamesFig.pay, 'a Fola sale is not in Flames figures');
for (const fn of ['bar_sales_payment_summary_for($1,NULL)', 'bar_sales_by_category_for($1,NULL)', 'bar_sales_top_items_for($1,NULL)']) {
 await as(db, S.both); await assert.rejects(() => db.query(`SELECT * FROM ${fn}`, [FLAMES]), /permission denied/); await asService(db);
}
console.log('PASS: per-bar sales figures show only that bar; comps are given free on their own line and left out of sales; the browser cannot call them');

// ── 7. Retired gamer tables locked (own migration), and its undo ──
const flamesOnly = await person(db, 'bartender');
const folaOnly = await person(db, 'artist');
await db.query(`INSERT INTO business_staff(business_id,user_id,job,activated_at) VALUES($1,$2,'bar_staff',now())`, [FOLA, folaOnly]);
await db.query(`UPDATE profiles SET role='bartender' WHERE id=$1`, [folaOnly]);
const member = id();
await db.query(`INSERT INTO gamer_members(id,display_name,email) VALUES($1,'Fixture gamer','gamer@example.invalid')`, [member]);
await db.query(`INSERT INTO gamer_balance_transactions(member_id,type,amount_minutes) VALUES($1,'topup',60)`, [member]);
const gamerView = async (user, claims = {}, role = 'authenticated') => {
 await as(db, user, claims, role);
 const out = { members: await scalar('SELECT count(*)::int FROM gamer_members'), balances: await scalar('SELECT count(*)::int FROM gamer_balance_transactions') };
 for (const sql of [`INSERT INTO gamer_balance_transactions(member_id,type,amount_minutes) VALUES('${member}','adjustment',999)`,
  `UPDATE gamer_balance_transactions SET amount_minutes=0`, `DELETE FROM gamer_balance_transactions`,
  `UPDATE gamer_members SET minutes_balance=999`, `INSERT INTO gamer_members(display_name,email) VALUES('x','x@example.invalid')`,
  `TRUNCATE gamer_balance_transactions`, `TRUNCATE gamer_members`])
  await assert.rejects(() => db.query(sql), /permission denied|row-level security/, `${role} ${sql}`);
 await asService(db);
 return out;
};
await db.exec(`INSERT INTO auth.mfa_factors VALUES('${S.admin}','verified')`);
assert.deepEqual(await gamerView(null, {}, 'anon').catch(e => e.message), 'permission denied for table gamer_members', 'visitors cannot even read the member table');
assert.deepEqual(await gamerView(S.artist), { members: 0, balances: 0 }, 'a plain signed-in account sees nothing and changes nothing');
assert.deepEqual(await gamerView(folaOnly), { members: 0, balances: 0 }, 'Fola-only staff see no gamer members');
assert.deepEqual(await gamerView(flamesOnly), { members: 1, balances: 0 }, 'Flames staff can read members, not balances');
assert.deepEqual(await gamerView(S.admin, { aal: 'aal2' }), { members: 1, balances: 1 }, 'the owner can read both');
assert.equal(await scalar('SELECT count(*)::int FROM gamer_balance_transactions'), 1, 'no data removed');
// Undo restores the earlier (open) state; applying again locks it again.
await db.exec(undoFile(LOCK));
await as(db, S.artist);
await db.query(`INSERT INTO gamer_balance_transactions(member_id,type,amount_minutes) VALUES($1,'adjustment',1)`, [member]);
await asService(db);
await as(db, folaOnly); assert.equal(await scalar('SELECT count(*)::int FROM gamer_members'), 1, 'after undo, any bar staff reads members again, as before'); await asService(db);
await db.query(`DELETE FROM gamer_balance_transactions WHERE amount_minutes=1`);
await migrate(db, { only: LOCK });
assert.deepEqual(await gamerView(S.artist), { members: 0, balances: 0 }, 'lock applies again cleanly');
console.log('PASS: the retired gamer tables keep their data; visitors and signed-in accounts can no longer change them, balances are owner-only and members Flames-staff-only; the separate undo restores the earlier rules and the lock reapplies');

// ── 8. Stage 2 undo keeps Flames history; stage 2 applies again ──
const undo = await freshDb();
const u = H(undo);
await migrate(undo, { before: STAGE2 });
const ufx = await fillHistory(undo);
const uBefore = await snapshot(undo);
// Stage 2 on its own (stage 3 has its own undo test in scripts/test-salon.mjs).
await migrate(undo, { from: STAGE2, before: STAGE3 });
await u.scalar('SELECT bar_copy_items($1,$2,$3,$4)', [ufx.staff.admin, FLAMES, FOLA, [ufx.beer]]);
await undo.exec(undoFile(LOCK));
await undo.exec(undoFile(CORE));
assert.equal(await u.scalar(`SELECT count(*)::int FROM information_schema.columns WHERE table_name='pos_items' AND column_name='copied_from_item_id'`), 0);
assert.equal(await u.scalar(`SELECT count(*)::int FROM pg_proc WHERE proname IN ('bar_copy_items','bar_sales_by_category_for','pos_item_business_rules','game_session_tab_item_matches')`), 0);
assert.deepEqual(await snapshot(undo), uBefore, 'Flames history unchanged by the stage 2 undo');
assert.equal(await u.scalar('SELECT count(*)::int FROM pos_items WHERE business_id=$1', [FOLA]), 1, 'copied items stay as ordinary Fola items');
const oldTab = await u.scalar('SELECT bar_open_tab($1,$2,$3,$4,$5)', [id(), ufx.staff.both, 'After undo', null, null]);
await undo.query('SELECT bar_apply_operation($1,$2,$3,$4,$5)', [id(), ufx.staff.both, oldTab, 'add', JSON.stringify({ item_id: ufx.beer })]);
await migrate(undo, { from: STAGE2, before: STAGE3 });
assert.equal(await u.scalar('SELECT bar_copy_items($1,$2,$3,$4)', [ufx.staff.admin, FLAMES, FOLA, [ufx.snack]]), 1, 'stage 2 applies again and copying works');
console.log('PASS: the stage 2 undo scripts remove only stage 2 objects, keep Flames history and the till working, and stage 2 applies again cleanly');

// ── 9. Server code: owner bar picker, menu actions, copy, sessions, add-item ──
function load(file, imports = {}) {
 const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
 const m = { exports: {} };
 new Function('require', 'module', 'exports', 'process', code)(name => { if (!(name in imports)) throw new Error(`Unexpected import ${name} in ${file}`); return imports[name]; }, m, m.exports, { env: { NODE_ENV: 'test' } });
 return m.exports;
}
const choice = load('src/lib/business-choice.ts');
const Bz = (bid, slug, kind, sortOrder, allowsGaming) => ({ id: bid, slug, name: slug, kind, allowsGaming, accentColor: '#000000', dayEndHour: 5, sortOrder });
const all = [Bz(SALON, 'petttrice-hair-care', 'salon', 3, false), Bz(FOLA, 'fola-village-bar', 'bar', 2, false), Bz(FLAMES, 'flames-lounge', 'bar', 1, true)];
assert.equal(choice.pickAdminBar(all, undefined).business.id, FLAMES, 'owner pages default to Flames');
assert.equal(choice.pickAdminBar(all, 'fola-village-bar').business.id, FOLA);
assert.equal(choice.pickAdminBar(all, 'petttrice-hair-care').business.id, FLAMES, 'the salon is never a bar choice');
assert.equal(choice.pickAdminBar(all, 'nonsense').business.id, FLAMES);
assert.deepEqual(choice.pickAdminBar(all, null).bars.map(b => b.id), [FLAMES, FOLA]);
assert.equal(choice.adminBarHref('/admin/bar/sales', { slug: 'fola-village-bar' }, { period: 'week', cat: undefined }), '/admin/bar/sales?bar=fola-village-bar&period=week');

let signedIn = null, profile = null, records = {}, rpcCalls = [], writes = [];
const businessRows = all.map(b => ({ id: b.id, slug: b.slug, name: b.slug, kind: b.kind, allows_gaming: b.allowsGaming, accent_color: '#000000', day_end_hour: 5, sort_order: b.sortOrder }));
function query(table) {
 const filters = {}; let op = 'select', payload = null;
 const q = {
  select() { return q; }, order() { return q; }, in() { return q; }, is() { return q; }, not() { return q; }, gte() { return q; }, neq() { return q; },
  eq(col, val) { filters[col] = val; return q; },
  insert(p) { op = 'insert'; payload = p; return q; }, update(p) { op = 'update'; payload = p; return q; }, delete() { op = 'delete'; return q; },
  single: async () => ({ data: resolve()[0] ?? null }),
  then(res, rej) { return Promise.resolve(op === 'select' ? { data: resolve(), error: null } : (writes.push({ table, op, payload, filters }), { error: null })).then(res, rej); },
 };
 function resolve() {
  if (table === 'profiles') return profile ? [profile] : [];
  if (table === 'business_staff') return (records.business_staff ?? []).filter(s => s.user_id === filters.user_id && s.is_active);
  const source = table === 'businesses' ? businessRows : (records[table] ?? []);
  return source.filter(row => Object.entries(filters).every(([k, v]) => row[k] === v));
 }
 return q;
}
const service = { from: query, rpc: async (name, args) => { rpcCalls.push({ name, args }); return { data: name === 'bar_copy_items' ? 3 : null, error: null }; } };
const sessionClient = { auth: { getUser: async () => ({ data: { user: signedIn ? { id: signedIn } : null } }), mfa: { getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: 'aal2', nextLevel: 'aal2' } }) } }, from: query };
const supabaseServer = { createClient: async () => sessionClient, createServiceClient: () => service };
const navigation = { redirect: path => { throw new Error('redirect:' + path); }, notFound: () => { throw new Error('notFound'); } };
let cookieJar = {};
const headers = { cookies: async () => ({ get: n => (n in cookieJar ? { value: cookieJar[n] } : undefined), set: (n, v) => { cookieJar[n] = v; } }) };
const authLib = load('src/lib/auth.ts', { 'next/navigation': navigation, '@/lib/supabase/server': supabaseServer });
const business = load('src/lib/business.ts', { 'next/headers': headers, 'next/navigation': navigation, '@/lib/supabase/server': supabaseServer, '@/lib/auth': authLib, '@/lib/business-choice': choice });
const common = { 'next/cache': { revalidatePath() {} }, 'next/navigation': navigation, '@/lib/supabase/server': supabaseServer, '@/lib/business': business, '@/lib/auth': authLib, '@/lib/business-choice': choice };
const items = load('src/app/admin/bar/items/actions.ts', common);
const sessions = load('src/app/bar/sessions/actions.ts', common);
const tabActions = load('src/app/bar/tabs/[id]/actions.ts', common);
const form = fields => { const f = new FormData(); for (const [k, v] of Object.entries(fields)) for (const x of [].concat(v)) f.append(k, x); return f; };
const signIn = (user, role, staffBars = []) => {
 signedIn = user; profile = { id: user, role, is_bartender: false };
 records.business_staff = staffBars.map(b => ({ user_id: user, business_id: b, job: 'bar_staff', is_active: true }));
 rpcCalls = []; writes = [];
};
records = {
 pos_items: [{ id: 'item-fola', business_id: FOLA, category: 'drink' }, { id: 'item-flames-game', business_id: FLAMES, category: 'game_time' }, { id: 'item-fola-game', business_id: FOLA, category: 'game_time' }, { id: 'item-flames-drink', business_id: FLAMES, category: 'drink' }],
 pos_tabs: [{ id: 'tab-fola', business_id: FOLA }, { id: 'tab-flames', business_id: FLAMES }],
 pos_tab_items: [
  { id: '11111111-1111-4111-8111-111111111111', business_id: FLAMES, pos_item_id: 'item-flames-game' },
  { id: '22222222-2222-4222-8222-222222222222', business_id: FOLA, pos_item_id: 'item-fola' },
  { id: '33333333-3333-4333-8333-333333333333', business_id: FLAMES, pos_item_id: 'item-flames-drink' },
  { id: '44444444-4444-4444-8444-444444444444', business_id: FLAMES, pos_item_id: null }],
};
const itemFields = (extra) => ({ name: 'Fixture', category: 'drink', price: '500', ...extra });
const uuid = () => crypto.randomUUID();

// Owner pages and menu actions.
signIn('owner', 'admin');
assert.equal((await business.getAdminBar('fola-village-bar')).business.id, FOLA);
assert.equal((await business.getAdminBar(undefined)).business.id, FLAMES);
assert.equal((await items.createMenuItem(null, form(itemFields({ category: 'game_time', business_id: FOLA }))))?.error, 'Gaming is not offered at fola-village-bar.');
assert.equal((await items.createMenuItem(null, form(itemFields({ business_id: SALON }))))?.error, 'Choose a bar for this item.');
assert.equal((await items.createMenuItem(null, form(itemFields({}))))?.error, 'Choose a bar for this item.');
assert.deepEqual(writes, [], 'refused items are never written');
await assert.rejects(() => items.createMenuItem(null, form(itemFields({ business_id: FOLA }))), /redirect:\/admin\/bar\/items\?bar=fola-village-bar/);
assert.equal(writes.at(-1).payload.business_id, FOLA, 'a new item is created at the picked bar');
writes = [];
assert.equal((await items.updateMenuItem(null, form(itemFields({ id: 'item-fola', category: 'game_time', business_id: FLAMES }))))?.error, 'Gaming is not offered at fola-village-bar.', 'the item\'s own bar decides, not the form');
await assert.rejects(() => items.updateMenuItem(null, form(itemFields({ id: 'item-fola', business_id: FLAMES }))), /redirect:\/admin\/bar\/items\?bar=fola-village-bar/);
assert.equal('business_id' in writes.at(-1).payload, false, 'editing never moves an item to another bar');
const ids = [uuid(), uuid()];
assert.match((await items.copyMenuItems(null, form({ source_id: FLAMES, target_id: FOLA, item_id: [...ids, 'not-an-id'] })))?.ok, /Copied 3 items to fola-village-bar/);
assert.deepEqual(rpcCalls.at(-1), { name: 'bar_copy_items', args: { p_actor: 'owner', p_source: FLAMES, p_target: FOLA, p_item_ids: ids } });
rpcCalls = [];
assert.equal((await items.copyMenuItems(null, form({ source_id: FLAMES, target_id: FLAMES, item_id: ids })))?.error, 'Choose two different bars.');
assert.equal((await items.copyMenuItems(null, form({ source_id: FLAMES, target_id: SALON, item_id: ids })))?.error, 'Choose two different bars.');
assert.equal((await items.copyMenuItems(null, form({ source_id: FLAMES, target_id: FOLA })))?.error, 'Tick at least one item to copy.');
assert.deepEqual(rpcCalls, []);
signIn('staff', 'bartender', [FLAMES, FOLA]);
await assert.rejects(() => business.getAdminBar('fola-village-bar'), /Forbidden/, 'bar staff cannot open owner bar pages');
await assert.rejects(() => items.copyMenuItems(null, form({ source_id: FLAMES, target_id: FOLA, item_id: ids })), /Forbidden/);
await assert.rejects(() => items.createMenuItem(null, form(itemFields({ business_id: FOLA }))), /Forbidden/);
assert.deepEqual([rpcCalls, writes], [[], []]);

// Sessions: no gaming at Fola; fix (b) checks the linked tab line.
cookieJar = { of_business_bar: FOLA };
assert.equal((await sessions.startSession(cookieJar.of_business_bar, null, form({ duration_type: 'one_hour' })))?.error, 'Gaming is not offered at fola-village-bar.');
cookieJar = { of_business_bar: FLAMES };
for (const [line, msg] of [['22222222-2222-4222-8222-222222222222', 'That tab line was not found.'], ['33333333-3333-4333-8333-333333333333', 'Only a Game Time line can be linked to a session.'],
 ['44444444-4444-4444-8444-444444444444', 'Only a Game Time line can be linked to a session.'], [uuid(), 'That tab line was not found.'], ['not-a-uuid', 'That tab line was not found.']])
 assert.equal((await sessions.startSession(cookieJar.of_business_bar, null, form({ duration_type: 'one_hour', tab_item_id: line })))?.error, msg, line);
assert.deepEqual(writes, [], 'no session written for a bad tab line');
assert.equal(await sessions.startSession(cookieJar.of_business_bar, null, form({ duration_type: 'one_hour', tab_item_id: '11111111-1111-4111-8111-111111111111' })), null);
assert.equal(writes.at(-1).payload.tab_item_id, '11111111-1111-4111-8111-111111111111');
assert.equal(await sessions.startSession(cookieJar.of_business_bar, null, form({ duration_type: 'half_hour' })), null, 'a session without a tab line still works');

// Adding Game Time to a Fola tab is refused before the database call.
assert.equal((await tabActions.addItemToTab(null, form({ tab_id: 'tab-fola', request_id: uuid(), item_id: 'item-fola-game' })))?.error, 'Gaming is not offered at fola-village-bar.');
assert.deepEqual(rpcCalls, []);
assert.equal(await tabActions.addItemToTab(null, form({ tab_id: 'tab-fola', request_id: uuid(), item_id: 'item-fola' })), null);
assert.equal(await tabActions.addItemToTab(null, form({ tab_id: 'tab-flames', request_id: uuid(), item_id: 'item-flames-game' })), null, 'Game Time still sells at Flames');
assert.equal(rpcCalls.length, 2);
console.log('PASS: owner bar pages pick one bar (Flames by default, never the salon); menu actions keep items at their own bar and refuse Game Time at Fola; copying is owner-only; sessions refuse gaming at Fola and an unchecked tab line; Game Time cannot be added to a Fola tab');
