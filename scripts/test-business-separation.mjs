// Stage 1 of the three-business plan: businesses, per-business staff access and
// a business on every bar record. An isolated in-memory PostgreSQL engine with
// made-up people and sales only: no credentials, network, owner data or emails.
import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import ts from 'typescript';

const FLAMES = 'b0000000-0000-4000-8000-000000000001';
const FOLA = 'b0000000-0000-4000-8000-000000000002';
const SALON = 'b0000000-0000-4000-8000-000000000003';
const STAGE1 = '20261129';
const STAGE2 = '20261130'; // later stages build on stage 1; its undo is checked on stage 1 alone
const BAR_TABLES = ['pos_items','pos_tabs','pos_tab_items','pos_voids','pos_stock_purchases','game_sessions','bar_regulars','bar_operation_receipts'];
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
const helpers = db => ({
 scalar: async (sql, args = []) => Object.values((await db.query(sql, args)).rows[0])[0],
 rows: async (sql, args = []) => (await db.query(sql, args)).rows,
});
async function person(db, role, { bar = false, banned = false } = {}) {
 const u = id();
 await db.query(`INSERT INTO auth.users(id,email,banned_until) VALUES($1,$2,$3)`, [u, `${u}@example.invalid`, banned ? '2999-01-01' : null]);
 if (role !== 'artist' || bar) await db.query(`UPDATE profiles SET role=$2,is_bartender=$3 WHERE id=$1`, [u, role, bar]);
 return u;
}

// Made-up Flames history, written by today's code paths before stage 1.
async function fillHistory(db) {
 const { scalar } = helpers(db);
 const staff = {
  admin: await person(db, 'admin'),
  active: await person(db, 'bartender'),
  active2: await person(db, 'bartender'),
  banned: await person(db, 'bartender', { banned: true }),
  artistBar: await person(db, 'artist', { bar: true }),
  artist: await person(db, 'artist'),
 };
 const beer = id(), bottle = id(), shot = id(), regular = id();
 await db.query(`INSERT INTO pos_items(id,name,category,price_jmd,cost_jmd,stock_quantity) VALUES($1,'Fixture beer','drink',500,200,40)`, [beer]);
 await db.query(`INSERT INTO pos_items(id,name,category,price_jmd,cost_jmd,stock_quantity,bottle_yield) VALUES($1,'Fixture rum shots','drink',400,150,100,16)`, [bottle]);
 await db.query(`INSERT INTO pos_items(id,name,category,price_jmd,cost_jmd,bottle_parent_id) VALUES($1,'Fixture rum bottle','drink',5000,0,$2)`, [shot, bottle]);
 await db.query(`INSERT INTO bar_regulars(id,name) VALUES($1,'Fixture regular')`, [regular]);
 for (let n = 0; n < 6; n++) {
  const tab = await scalar('SELECT bar_open_tab($1,$2,$3,$4,$5)', [id(), staff.active, `Fixture tab ${n}`, null, n === 0 ? regular : null]);
  const op = (operation, payload = {}) => db.query('SELECT bar_apply_operation($1,$2,$3,$4,$5)', [id(), n % 2 ? staff.artistBar : staff.active, tab, operation, JSON.stringify(payload)]);
  await op('add', { item_id: beer }); await op('add', { item_id: n % 2 ? beer : shot }); await op('custom', { price: 300 + n, name: 'Fixture other' });
  if (n === 1) { const line = await scalar('SELECT id FROM pos_tab_items WHERE tab_id=$1 LIMIT 1', [tab]); await op('remove', { tab_item_id: line, reason: 'Fixture mistake' }); }
  if (n < 4) await op('close', { payment_method: n === 3 ? 'comp' : 'cash', tip_jmd: n * 100 });
  else if (n === 4) await op('void'); else await op('away');
 }
 await db.query('SELECT bar_record_purchase($1,$2,$3,$4,$5,$6,$7,$8,$9)', [id(), staff.active, beer, 24, 200, 4800, null, null, 'Fixture restock']);
 await db.query(`INSERT INTO game_sessions(started_by,station,duration_type,price_jmd) VALUES($1,'PS5 fixture','one_hour',600)`, [staff.active]);
 return { staff, beer, bottle, shot, regular };
}
async function snapshot(db) {
 const { rows } = helpers(db);
 const out = {};
 for (const t of BAR_TABLES) out[t] = (await rows(`SELECT count(*)::int AS n FROM ${t}`))[0].n;
 Object.assign(out, (await rows(`SELECT (SELECT sum(total_jmd)::int FROM pos_tabs) tabs_total, (SELECT sum(tip_jmd)::int FROM pos_tabs) tips,
  (SELECT sum(price_jmd*quantity)::int FROM pos_tab_items) lines_total, (SELECT sum(stock_quantity)::int FROM pos_items) stock,
  (SELECT sum(quantity)::int FROM pos_voids) voided, (SELECT sum(total_cost_jmd)::int FROM pos_stock_purchases) purchases,
  (SELECT string_agg(status,',' ORDER BY name) FROM pos_tabs) statuses`))[0]);
 return out;
}
async function as(db, user, claims = {}) {
 await db.query('SELECT set_config($1,$2,false)', ['request.jwt.claim.sub', user ?? '']);
 await db.query('SELECT set_config($1,$2,false)', ['request.jwt.claims', JSON.stringify(claims)]);
 await db.exec('SET ROLE authenticated');
}
async function asService(db) { await db.exec('RESET ROLE; RESET request.jwt.claim.sub; RESET request.jwt.claims;'); }

// ── 1. Existing Flames history is assigned to Flames Lounge, with nothing copied ──
const db = await freshDb();
const { scalar, rows } = helpers(db);
await migrate(db, { before: STAGE1 });
const fx = await fillHistory(db);
const before = await snapshot(db);
await migrate(db, { from: STAGE1 });
const after = await snapshot(db);
assert.deepEqual(after, before, 'row counts and totals must be identical before and after stage 1');
for (const t of BAR_TABLES) {
 const col = await rows(`SELECT is_nullable FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 AND column_name='business_id'`, [t]);
 assert.equal(col[0]?.is_nullable, 'NO', `${t} must have a required business`);
 assert.equal(await scalar(`SELECT count(*)::int FROM ${t} WHERE business_id<>$1`, [FLAMES]), 0, `${t}: every existing row is Flames Lounge`);
}
assert.deepEqual((await rows('SELECT slug,name,kind,day_end_hour,allows_gaming FROM businesses ORDER BY sort_order')).map(Object.values), [
 ['flames-lounge','Flames Lounge','bar',5,true], ['fola-village-bar','Fola Village Bar','bar',5,false], ['petttrice-hair-care','Petttrice Hair Care','salon',0,false]]);
console.log('PASS: every business-owned bar table has a required business; existing Flames records all read as Flames Lounge with identical counts and totals');

// ── 2. Current active bar staff get both bars; nobody else gains anything ──
const access = async u => (await rows(`SELECT b.slug, s.is_active FROM business_staff s JOIN businesses b ON b.id=s.business_id WHERE user_id=$1 ORDER BY b.sort_order`, [u])).map(r => `${r.slug}:${r.is_active}`);
const S = fx.staff;
assert.deepEqual(await access(S.active), ['flames-lounge:true', 'fola-village-bar:true']);
assert.deepEqual(await access(S.active2), ['flames-lounge:true', 'fola-village-bar:true']);
assert.deepEqual(await access(S.artistBar), ['flames-lounge:true', 'fola-village-bar:true']);
// Matches the release-time shape: two bartenders and one artist with bar access active, one deactivated excluded.
assert.equal(await scalar(`SELECT count(DISTINCT user_id)::int FROM business_staff WHERE is_active AND business_id=$1`, [FOLA]), 3);
assert.equal(await scalar(`SELECT count(*)::int FROM business_staff WHERE is_active`), 6);
assert.deepEqual(await access(S.banned), ['flames-lounge:false'], 'a deactivated sign-in keeps an inactive Flames row only');
assert.deepEqual(await access(S.artist), []);
assert.deepEqual(await access(S.admin), [], 'the owner needs no rows');
assert.equal(await scalar(`SELECT count(*)::int FROM auth.users WHERE encrypted_password IS NOT NULL OR (banned_until IS NOT NULL AND id<>$1)`, [S.banned]), 0, 'sign-ins untouched');
assert.deepEqual((await rows('SELECT role,is_bartender FROM profiles WHERE id=ANY($1) ORDER BY role,is_bartender', [[S.active, S.active2, S.artistBar, S.banned]])).map(Object.values), [['artist', true], ['bartender', false], ['bartender', false], ['bartender', false]]);
console.log('PASS: active bartenders and artists with bar access get Flames and Fola; deactivated, plain artist and owner accounts gain nothing; sign-ins and roles unchanged');

// Single-bar staff for the separation checks.
const flamesOnly = await person(db, 'bartender'); // the old-style grant gives Flames only
assert.deepEqual(await access(flamesOnly), ['flames-lounge:true']);
const folaOnly = await person(db, 'artist');
await db.query(`INSERT INTO business_staff(business_id,user_id,job,activated_at) VALUES($1,$2,'bar_staff',now())`, [FOLA, folaOnly]);
await db.query(`UPDATE profiles SET role='bartender' WHERE id=$1`, [folaOnly]);
assert.deepEqual(await access(folaOnly), ['fola-village-bar:true'], 'an explicit Fola grant does not add Flames');

// ── 3. The same bartender can use either bar ──
const folaTab = await scalar('SELECT bar_open_tab($1,$2,$3,$4,$5,$6)', [id(), S.active, 'Fola fixture tab', null, null, FOLA]);
const opAs = (actor, tab, operation, payload = {}, request = id()) => db.query('SELECT bar_apply_operation($1,$2,$3,$4,$5)', [request, actor, tab, operation, JSON.stringify(payload)]);
await opAs(S.active, folaTab, 'custom', { price: 700, name: 'Fola fixture drink' });
const folaItem = id();
await db.query(`INSERT INTO pos_items(id,name,category,price_jmd,cost_jmd,stock_quantity,business_id) VALUES($1,'Fola fixture beer','drink',450,200,10,$2)`, [folaItem, FOLA]);
await opAs(S.active, folaTab, 'add', { item_id: folaItem });
await db.query('SELECT bar_record_purchase($1,$2,$3,$4,$5,$6,$7,$8,$9)', [id(), S.active, folaItem, 6, 200, 1200, null, null, null]);
const flamesTab = await scalar('SELECT bar_open_tab($1,$2,$3,$4,$5)', [id(), S.active, 'Flames fixture tab', null, null]);
await opAs(S.active, flamesTab, 'add', { item_id: fx.beer });
await opAs(S.active, flamesTab, 'close', { payment_method: 'cash' });
await opAs(S.artistBar, folaTab, 'close', { payment_method: 'cash' });
assert.equal(await scalar('SELECT business_id FROM pos_tabs WHERE id=$1', [flamesTab]), FLAMES);
assert.equal(await scalar('SELECT count(*)::int FROM pos_tab_items WHERE tab_id=$1 AND business_id=$2', [folaTab, FOLA]), 2, 'lines follow their tab');
assert.equal(await scalar('SELECT count(*)::int FROM bar_operation_receipts WHERE tab_id IN ($1,$2) AND business_id=$3', [folaTab, folaItem, FOLA]), 5, 'receipts follow their tab or item');
assert.equal(await scalar('SELECT business_id FROM pos_stock_purchases WHERE pos_item_id=$1', [folaItem]), FOLA);
assert.equal(await scalar('SELECT stock_quantity FROM pos_items WHERE id=$1', [folaItem]), 15);
console.log('PASS: the same bartender opens, sells, restocks and closes at Flames Lounge and Fola Village Bar; every line, restock and receipt is filed under its own bar');

// ── 4. Till functions refuse a business the person is not assigned to ──
const openFola = await scalar('SELECT bar_open_tab($1,$2,$3,$4,$5,$6)', [id(), S.active, 'Open Fola fixture', null, null, FOLA]);
const openFlames = await scalar('SELECT bar_open_tab($1,$2,$3,$4,$5)', [id(), S.active, 'Open Flames fixture', null, null]);
for (const [actor, tab, item] of [[flamesOnly, openFola, folaItem], [folaOnly, openFlames, fx.beer]]) {
 for (const [operation, payload] of [['custom', { price: 100 }], ['add', { item_id: item }], ['away', {}], ['void', {}], ['close', { payment_method: 'cash' }]])
  await assert.rejects(() => opAs(actor, tab, operation, payload), /No access to this business/);
 await assert.rejects(() => db.query('SELECT bar_record_purchase($1,$2,$3,$4,$5,$6,$7,$8,$9)', [id(), actor, item, 1, 1, 1, null, null, null]), /No access to this business/);
}
await assert.rejects(() => db.query('SELECT bar_open_tab($1,$2,$3,$4,$5,$6)', [id(), flamesOnly, 'x', null, null, FOLA]), /No access to this business/);
await assert.rejects(() => db.query('SELECT bar_open_tab($1,$2,$3,$4,$5)', [id(), folaOnly, 'x', null, null]), /No access to this business/);
await assert.rejects(() => db.query('SELECT bar_open_tab($1,$2,$3,$4,$5,$6)', [id(), S.active, 'x', null, null, SALON]), /Not a bar/);
await assert.rejects(() => db.query('SELECT bar_open_tab($1,$2,$3,$4,$5)', [id(), S.banned, 'x', null, null]), /No access to this business/);
await assert.rejects(() => opAs(S.active, openFola, 'add', { item_id: fx.beer }), /another business/, 'a Flames item cannot go on a Fola tab');
await assert.rejects(() => db.query('UPDATE pos_tabs SET business_id=$1 WHERE id=$2', [FOLA, openFlames]), /cannot move to another business/);
await assert.rejects(() => db.query('UPDATE pos_tabs SET regular_id=$1 WHERE id=$2', [fx.regular, openFola]), /regular belongs to another business/);
await assert.rejects(() => db.query(`INSERT INTO game_sessions(business_id,duration_type,price_jmd) VALUES($1,'one_hour',600)`, [FOLA]), /Gaming is not offered/);
await db.query(`INSERT INTO game_sessions(duration_type,price_jmd) VALUES('one_hour',600)`); // Flames still offers gaming
assert.equal(await scalar(`SELECT count(*)::int FROM pos_tab_items WHERE tab_id IN ($1,$2)`, [openFola, openFlames]), 0, 'refused calls changed nothing');
console.log('PASS: till, restock and open-tab functions refuse an unassigned bar, a deactivated sign-in, the salon, cross-business items/regulars, moving a record and gaming at Fola');

// ── 5. Database access rules: signed-in staff read only their businesses ──
const visible = async (table, business) => scalar(`SELECT count(*)::int FROM ${table} WHERE business_id=$1`, [business]);
const counts = {};
for (const t of ['pos_items','pos_tabs','pos_tab_items','pos_voids','pos_stock_purchases','game_sessions']) counts[t] = { flames: await visible(t, FLAMES), fola: await visible(t, FOLA) };
assert(counts.pos_tabs.fola > 0 && counts.pos_items.fola > 0 && counts.pos_tab_items.fola > 0 && counts.pos_stock_purchases.fola > 0);
await db.exec(`INSERT INTO pos_voids(tab_id,name,quantity,price_jmd,reason,voided_by) VALUES('${openFola}','Fola fixture void',1,100,'Fixture','${S.active}')`);
counts.pos_voids.fola += 1;
const seenAs = async (user, claims) => {
 await as(db, user, claims);
 const out = {};
 for (const t of Object.keys(counts)) out[t] = { flames: await visible(t, FLAMES), fola: await visible(t, FOLA) };
 out.access = [await scalar('SELECT has_business_access($1)', [FLAMES]), await scalar('SELECT has_business_access($1)', [FOLA]), await scalar('SELECT has_business_access($1)', [SALON])];
 out.ownRows = await scalar('SELECT count(*)::int FROM business_staff WHERE user_id<>auth.uid()');
 await asService(db);
 return out;
};
const only = which => Object.fromEntries(Object.entries(counts).map(([t, c]) => [t, { flames: which.includes('flames') ? c.flames : 0, fola: which.includes('fola') ? c.fola : 0 }]));
let seen = await seenAs(flamesOnly);
assert.deepEqual({ ...seen, access: undefined, ownRows: undefined }, { ...only(['flames']), access: undefined, ownRows: undefined });
assert.deepEqual(seen.access, [true, false, false]); assert.equal(seen.ownRows, 0, 'staff see only their own access rows');
seen = await seenAs(folaOnly);
assert.deepEqual({ ...seen, access: undefined, ownRows: undefined }, { ...only(['fola']), access: undefined, ownRows: undefined });
assert.deepEqual(seen.access, [false, true, false]);
seen = await seenAs(S.active);
assert.deepEqual(seen.access, [true, true, false]);
assert.deepEqual({ ...seen, access: undefined, ownRows: undefined }, { ...only(['flames','fola']), access: undefined, ownRows: undefined });
for (const user of [S.banned, S.artist]) {
 seen = await seenAs(user);
 assert.deepEqual(seen.access, [false, false, false]);
 assert.deepEqual({ ...seen, access: undefined, ownRows: undefined }, { ...only([]), access: undefined, ownRows: undefined });
}
// Direct writes stay switched off for every signed-in person.
await as(db, flamesOnly);
for (const sql of [`UPDATE pos_tabs SET total_jmd=1 WHERE business_id='${FOLA}'`, `UPDATE pos_tabs SET total_jmd=1 WHERE business_id='${FLAMES}'`,
 `INSERT INTO pos_tabs(name,business_id) VALUES('x','${FOLA}')`, `DELETE FROM pos_tab_items WHERE business_id='${FOLA}'`,
 `INSERT INTO game_sessions(duration_type,price_jmd) VALUES('one_hour',600)`, `INSERT INTO business_staff(business_id,user_id,job) VALUES('${FOLA}','${flamesOnly}','bar_staff')`,
 `UPDATE business_staff SET is_active=true`, `SELECT bar_apply_operation('${id()}','${flamesOnly}','${openFola}','custom','{"price":1}')`,
 `SELECT actor_has_business_access('${flamesOnly}','${FOLA}')`])
 await assert.rejects(() => db.query(sql), /permission denied|row-level security/, sql);
await asService(db);
console.log('PASS: database access rules show Flames-only staff no Fola rows and Fola-only staff no Flames rows on every bar table; direct writes, self-granting and till functions are refused');

// ── 6. Owner and artist access are unchanged ──
await db.exec(`INSERT INTO auth.mfa_factors VALUES('${S.admin}','verified')`);
seen = await seenAs(S.admin, { aal: 'aal1' });
assert.deepEqual(seen.access, [false, false, false], 'an enrolled owner still needs the second sign-in step');
assert.equal(seen.pos_tabs.flames + seen.pos_tabs.fola, 0);
seen = await seenAs(S.admin, { aal: 'aal2' });
assert.deepEqual(seen.access, [true, true, true]);
assert.deepEqual({ ...seen, access: undefined, ownRows: undefined }, { ...only(['flames','fola']), access: undefined, ownRows: undefined });
assert.equal(await scalar('SELECT actor_has_business_access($1,$2)', [S.admin, FOLA]), true, 'owner actions work at every bar');
await as(db, S.artist);
await assert.rejects(() => db.query('SELECT legal_name FROM artists'), /permission denied/);
await asService(db);
// Old-style revoke and re-promote keep the new rows in step.
await db.query('UPDATE profiles SET is_bartender=false WHERE id=$1', [S.artistBar]);
assert.deepEqual(await access(S.artistBar), ['flames-lounge:false', 'fola-village-bar:false']);
await db.query('UPDATE profiles SET is_bartender=true WHERE id=$1', [S.artistBar]);
assert.deepEqual(await access(S.artistBar), ['flames-lounge:true', 'fola-village-bar:false'], 're-promoting the old way restores Flames, as today');
assert.equal(await scalar('SELECT role FROM profiles WHERE id=$1', [S.artistBar]), 'artist', 'artist keeps the portal');
await assert.rejects(() => db.query(`INSERT INTO business_staff(business_id,user_id,job) VALUES($1,$2,'bar_staff')`, [SALON, S.active]), /does not match/);
assert.equal(await scalar(`SELECT business_trading_date($1,'2026-12-01T09:59:00Z')`, [FLAMES]).then(String), String(await scalar(`SELECT '2026-11-30'::date`)));
assert.equal(await scalar(`SELECT business_trading_date($1,'2026-12-01T10:00:00Z')`, [FLAMES]).then(String), String(await scalar(`SELECT '2026-12-01'::date`)));
assert.equal(await scalar(`SELECT business_trading_date($1,'2026-12-01T05:00:00Z')`, [SALON]).then(String), String(await scalar(`SELECT '2026-12-01'::date`)));
console.log('PASS: owner keeps every business behind the second sign-in step; artist access unchanged; old revoke/promote stay in step; trading-day boundaries are 5 a.m. (bars) and midnight (salon)');

// ── 7. Undo scripts restore the earlier system without touching Flames history ──
const undo = await freshDb();
const u = helpers(undo);
await migrate(undo, { before: STAGE1 });
const ufx = await fillHistory(undo);
const undoBefore = await snapshot(undo);
await migrate(undo, { from: STAGE1, before: STAGE2 });
const strayFola = await u.scalar('SELECT bar_open_tab($1,$2,$3,$4,$5,$6)', [id(), ufx.staff.active, 'Fola fixture', null, null, FOLA]);
await undo.exec(fs.readFileSync('supabase/rollbacks/20261129000002_bar_staff_both_bars.down.sql', 'utf8'));
assert.equal(await u.scalar('SELECT count(*)::int FROM business_staff WHERE business_id=$1', [FOLA]), 0);
await assert.rejects(() => undo.exec(fs.readFileSync('supabase/rollbacks/20261129000001_three_businesses.down.sql', 'utf8')), /Undo refused: pos_tabs has 1 record/);
await undo.exec('ROLLBACK');
await undo.query('DELETE FROM bar_operation_receipts WHERE tab_id=$1', [strayFola]); await undo.query('DELETE FROM pos_tabs WHERE id=$1', [strayFola]);
await undo.exec(fs.readFileSync('supabase/rollbacks/20261129000001_three_businesses.down.sql', 'utf8'));
assert.equal(await u.scalar(`SELECT count(*)::int FROM information_schema.columns WHERE table_schema='public' AND column_name='business_id'`), 0);
assert.equal(await u.scalar(`SELECT count(*)::int FROM pg_proc WHERE proname IN ('has_business_access','actor_has_business_access','business_trading_date')`), 0);
assert.equal(await u.scalar(`SELECT count(*)::int FROM pg_proc WHERE proname='bar_open_tab'`), 1);
assert.deepEqual(await snapshot(undo), undoBefore, 'undo leaves Flames history exactly as before');
const oldTab = await u.scalar('SELECT bar_open_tab($1,$2,$3,$4,$5)', [id(), ufx.staff.active, 'After undo', null, null]);
await undo.query('SELECT bar_apply_operation($1,$2,$3,$4,$5)', [id(), ufx.staff.active, oldTab, 'add', JSON.stringify({ item_id: ufx.beer })]);
await undo.query('DELETE FROM bar_operation_receipts WHERE tab_id=$1', [oldTab]); await undo.query('DELETE FROM pos_tab_items WHERE tab_id=$1', [oldTab]); await undo.query('DELETE FROM pos_tabs WHERE id=$1', [oldTab]);
await undo.query('UPDATE pos_items SET stock_quantity=stock_quantity+1 WHERE id=$1', [ufx.beer]);
await migrate(undo, { from: STAGE1, before: STAGE2 });
assert.deepEqual(await snapshot(undo), undoBefore, 'applying stage 1 again gives the same Flames history');
assert.deepEqual((await u.rows(`SELECT count(*)::int n FROM business_staff WHERE is_active`))[0].n, 6, 'reapplied: three active people at two bars');
console.log('PASS: undo removes Fola grants, refuses while non-Flames records exist, restores the earlier functions and rules with Flames history intact, and stage 1 applies again cleanly');

// ── 8. Server code: the device's remembered business and every bar action ──
function load(file, imports = {}) {
 const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
 const m = { exports: {} };
 new Function('require', 'module', 'exports', 'process', code)(name => { if (!(name in imports)) throw new Error(`Unexpected import ${name} in ${file}`); return imports[name]; }, m, m.exports, { env: { NODE_ENV: 'test' } });
 return m.exports;
}
const choice = load('src/lib/business-choice.ts');
const B = (bid, slug, kind = 'bar', sortOrder = 1) => ({ id: bid, slug, name: slug, kind, allowsGaming: slug === 'flames-lounge', accentColor: '#000000', dayEndHour: 5, sortOrder });
const all = [B(FLAMES, 'flames-lounge', 'bar', 1), B(FOLA, 'fola-village-bar', 'bar', 2), B(SALON, 'petttrice-hair-care', 'salon', 3)];
const bothRows = [{ business_id: FLAMES, job: 'bar_staff' }, { business_id: FOLA, job: 'bar_staff' }];
assert.deepEqual(choice.allowedBusinesses(all, { role: 'admin', is_bartender: false }, []).map(b => b.id), [FLAMES, FOLA, SALON]);
assert.deepEqual(choice.allowedBusinesses(all, { role: 'bartender', is_bartender: false }, bothRows).map(b => b.id), [FLAMES, FOLA]);
assert.deepEqual(choice.allowedBusinesses(all, { role: 'artist', is_bartender: false }, bothRows), [], 'bar rows need the bar flag, like the database');
let r = choice.resolveCurrentBusiness(choice.allowedBusinesses(all, { role: 'bartender' }, [bothRows[0]]), undefined, 'bar');
assert.equal(r.current.id, FLAMES, 'one business: no chooser'); assert.equal(r.choices.length, 1);
r = choice.resolveCurrentBusiness(choice.allowedBusinesses(all, { role: 'bartender' }, bothRows), undefined, 'bar');
assert.equal(r.current, null, 'two bars and nothing remembered: the person must choose'); assert.equal(r.choices.length, 2);
r = choice.resolveCurrentBusiness(choice.allowedBusinesses(all, { role: 'bartender' }, bothRows), FOLA, 'bar');
assert.equal(r.current.id, FOLA, 'the remembered bar is used');
r = choice.resolveCurrentBusiness(choice.allowedBusinesses(all, { role: 'bartender' }, [bothRows[0], { business_id: SALON, job: 'stylist' }]), SALON, 'bar');
assert.equal(r.current.id, FLAMES, 'a remembered business of another kind is ignored');
r = choice.resolveCurrentBusiness(choice.allowedBusinesses(all, { role: 'admin' }, []), 'not-a-business', 'bar');
assert.equal(r.current, null, 'a remembered business the person cannot use is ignored and the chooser is shown');

// Stand-in services for the server modules.
let signedIn = null, profile = null, staffRows = [], cookieJar = {}, rpcCalls = [], writes = [], records = {};
const businessRows = all.map(b => ({ id: b.id, slug: b.slug, name: b.slug, kind: b.kind, allows_gaming: b.allowsGaming, accent_color: '#000000', day_end_hour: 5, sort_order: b.sortOrder }));
function query(table) {
 const filters = {}; let op = 'select', payload = null;
 const q = {
  select() { return q; }, order() { return q; }, in() { return q; }, is() { return q; }, not() { return q; }, gte() { return q; },
  eq(col, val) { filters[col] = val; return q; },
  insert(p) { op = 'insert'; payload = p; return q; }, update(p) { op = 'update'; payload = p; return q; }, delete() { op = 'delete'; return q; },
  single: async () => ({ data: resolve()[0] ?? null }),
  then(res, rej) { return Promise.resolve(op === 'select' ? { data: resolve(), error: null } : (writes.push({ table, op, payload, filters }), { error: null })).then(res, rej); },
 };
 function resolve() {
  if (table === 'profiles') return profile ? [profile] : [];
  if (table === 'business_staff') return staffRows.filter(s => s.user_id === filters.user_id && s.is_active);
  if (table === 'businesses') return businessRows;
  return (records[table] ?? []).filter(row => Object.entries(filters).every(([k, v]) => row[k] === v));
 }
 return q;
}
const service = { from: query, rpc: async (name, args) => { rpcCalls.push({ name, args }); return { data: id(), error: null }; } };
const sessionClient = { auth: { getUser: async () => ({ data: { user: signedIn ? { id: signedIn } : null } }), mfa: { getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: 'aal2', nextLevel: 'aal2' } }) } }, from: query };
const supabaseServer = { createClient: async () => sessionClient, createServiceClient: () => service };
const navigation = { redirect: path => { throw new Error('redirect:' + path); }, notFound: () => { throw new Error('notFound'); } };
const headers = { cookies: async () => ({ get: n => (n in cookieJar ? { value: cookieJar[n] } : undefined), set: (n, v) => { cookieJar[n] = v; } }) };
const authLib = load('src/lib/auth.ts', { 'next/navigation': navigation, '@/lib/supabase/server': supabaseServer });
const business = load('src/lib/business.ts', { 'next/headers': headers, 'next/navigation': navigation, '@/lib/supabase/server': supabaseServer, '@/lib/auth': authLib, '@/lib/business-choice': choice });
const common = { 'next/cache': { revalidatePath() {} }, 'next/navigation': navigation, '@/lib/supabase/server': supabaseServer, '@/lib/business': business, '@/lib/auth': authLib };
const tabActions = load('src/app/bar/tabs/[id]/actions.ts', common);
const newTab = load('src/app/bar/tabs/new/actions.ts', common);
const regulars = load('src/app/bar/regulars/actions.ts', common);
const sessions = load('src/app/bar/sessions/actions.ts', common);
const inventory = load('src/app/bar/inventory/actions.ts', { ...common, '@/lib/bar/inventory': { applyStockPurchase: async input => { rpcCalls.push({ name: 'purchase', args: input }); return { ok: true, quantityAdded: 1, unitCostJmd: 1, newStock: 1 }; } } });
const chooser = load('src/app/bar/business/actions.ts', common);
const form = fields => { const f = new FormData(); for (const [k, v] of Object.entries(fields)) f.set(k, v); return f; };
const asStaff = (user, rows, role = 'bartender') => { signedIn = user; profile = { role, is_bartender: false }; staffRows = rows.map(b => ({ user_id: user, business_id: b, job: 'bar_staff', is_active: true })); rpcCalls = []; writes = []; };
records = {
 pos_tabs: [{ id: 'tab-fola', business_id: FOLA }, { id: 'tab-flames', business_id: FLAMES }],
 pos_items: [{ id: 'item-fola', business_id: FOLA, name: 'Fola fixture', bottle_yield: null }],
 bar_regulars: [{ id: 'regular-fola', business_id: FOLA }],
 game_sessions: [{ id: 'session-flames', business_id: FLAMES, started_at: new Date().toISOString() }],
};
const requestId = id();
asStaff('flames-staff', [FLAMES]);
for (const call of [
 () => tabActions.addCustomItem(null, form({ tab_id: 'tab-fola', request_id: requestId, price: '100' })),
 () => tabActions.closeTab(null, form({ tab_id: 'tab-fola', request_id: requestId, payment_method: 'cash' })),
 () => tabActions.voidTab(null, form({ tab_id: 'tab-fola', request_id: requestId })),
 () => tabActions.saveTabAsRegular('tab-fola'),
 () => inventory.addStock(null, form({ item_id: 'item-fola', request_id: requestId, quantity: '1', unit_cost: '1' })),
 () => regulars.updateRegular('regular-fola', null, form({ name: 'x' })),
 () => regulars.deleteRegular('regular-fola'),
 () => chooser.chooseBarBusiness(form({ business_id: FOLA })),
]) await assert.rejects(call, /Forbidden/);
assert.deepEqual(rpcCalls, [], 'nothing reached the database functions'); assert.deepEqual(writes, [], 'nothing was written');
assert.deepEqual(cookieJar, {}, 'an unassigned business cannot be remembered');
asStaff('fola-staff', [FOLA]);
await assert.rejects(() => sessions.endSession(null, form({ session_id: 'session-flames' })), /Forbidden/);
assert.equal((await sessions.startSession(cookieJar.of_business_bar ?? FOLA, null, form({ duration_type: 'one_hour' })))?.error, 'Gaming is not offered at fola-village-bar.');
assert.deepEqual(writes, [], 'no game session written at Fola');
// The same bartender at both bars: actions use the record's own business.
asStaff('both-staff', [FLAMES, FOLA]);
assert.match((await newTab.openTab(FOLA, null, form({ name: 'Fixture', request_id: requestId }))).error, /selected bar has changed/, 'a submitted form with no current choice must be refreshed');
await assert.rejects(() => chooser.chooseBarBusiness(form({ business_id: SALON })), /Forbidden/);
await assert.rejects(() => chooser.chooseBarBusiness(form({ business_id: FOLA })), /redirect:\/bar$/);
assert.equal(cookieJar.of_business_bar, FOLA, 'the device remembers the chosen bar');
await assert.rejects(() => newTab.openTab(FOLA, null, form({ name: 'Fixture', request_id: requestId })), /redirect:\/bar\/tabs\//);
assert.equal(rpcCalls.at(-1).args.p_business, FOLA, 'the new tab is opened at the remembered bar');
assert.equal(await tabActions.addCustomItem(null, form({ tab_id: 'tab-flames', request_id: requestId, price: '100' })), null, 'a Flames tab still works while Fola is chosen');
assert.equal(rpcCalls.at(-1).args.p_tab_id, 'tab-flames');
assert.equal(await regulars.createRegular(FOLA, null, form({ name: 'Fixture regular' })), null);
assert.equal(writes.at(-1).payload.business_id, FOLA);
assert.equal((await sessions.startSession(cookieJar.of_business_bar ?? FOLA, null, form({ duration_type: 'one_hour' })))?.error, 'Gaming is not offered at fola-village-bar.');
cookieJar.of_business_bar = FLAMES;
assert.equal(await sessions.startSession(cookieJar.of_business_bar ?? FOLA, null, form({ duration_type: 'one_hour' })), null);
assert.equal(writes.at(-1).payload.business_id, FLAMES);
// A bar the person lost is ignored even if this device remembered it.
asStaff('both-staff', [FOLA]); cookieJar.of_business_bar = FLAMES;
await assert.rejects(() => regulars.createRegular(FLAMES, null, form({ name: 'Fixture regular' })), /Forbidden/, 'the old Flames form cannot silently fall back to Fola after access is removed');
assert.deepEqual(writes, [], 'no regular is saved under the remaining bar from a revoked form');
assert.equal(await regulars.createRegular(FOLA, null, form({ name: 'Fixture regular' })), null);
assert.equal(writes.at(-1).payload.business_id, FOLA, 'a freshly bound Fola form still works with one assigned bar');
// Owner and plain artist.
asStaff('owner', [], 'admin'); cookieJar = {};
await assert.rejects(() => chooser.chooseBarBusiness(form({ business_id: FOLA })), /redirect:\/bar$/);
assert.equal(await tabActions.addCustomItem(null, form({ tab_id: 'tab-fola', request_id: requestId, price: '100' })), null);
asStaff('artist', [FLAMES], 'artist');
await assert.rejects(() => tabActions.addCustomItem(null, form({ tab_id: 'tab-flames', request_id: requestId, price: '100' })), /Forbidden/);
console.log('PASS: server actions refuse unassigned bars before any database call, the device remembers only an allowed bar, switching is deliberate, records keep their own business, no gaming at Fola, owner works everywhere, artists stay out');
