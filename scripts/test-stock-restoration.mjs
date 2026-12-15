// Run the till against a disposable in-memory PostgreSQL database, including tabs
// opened before the deduction history was available.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
const actor = randomUUID();
const migration = '20261210000005';
const migrations = readdirSync('supabase/migrations').filter(file => file.endsWith('.sql')).sort();

async function migrate(file) {
  if (file.startsWith('20260809')) {
    await db.exec('UPDATE pos_items SET cost_cents=round(cost_cents/100.0)*100 WHERE cost_cents%100<>0');
  }
  await db.exec(readFileSync('supabase/migrations/' + file, 'utf8'));
}
async function value(sql, args) {
  return Object.values((await db.query(sql, args)).rows[0])[0];
}
async function item(name, count = null, parent = null) {
  return value(`INSERT INTO pos_items(name, category, price_jmd, stock_quantity, bottle_parent_id)
    VALUES ($1,'drink',300,$2,$3) RETURNING id`, [name, count, parent]);
}
const tab = () => value("INSERT INTO pos_tabs(name) VALUES ('Test tab') RETURNING id");
const sale = (tabId, operation, payload = {}, requestId = randomUUID()) => db.query(
  'SELECT bar_apply_operation($1,$2,$3,$4,$5)', [requestId, actor, tabId, operation, JSON.stringify(payload)]);
const add = (tabId, itemId) => sale(tabId, 'add', { item_id: itemId });
const lineOn = tabId => value('SELECT id FROM pos_tab_items WHERE tab_id=$1', [tabId]);
const stock = itemId => value('SELECT stock_quantity FROM pos_items WHERE id=$1', [itemId]);
const sealed = itemId => value('SELECT sealed_bottles FROM pos_items WHERE id=$1', [itemId]);
const count = (itemId, qty) => db.query('UPDATE pos_items SET stock_quantity=$2 WHERE id=$1', [itemId, qty]);
const receive = (itemId, qty) => db.query(
  'SELECT bar_record_purchase($1,$2,$3,$4,100,$5,NULL,NULL,NULL)', [randomUUID(), actor, itemId, qty, qty * 100]);

await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
  CREATE SCHEMA auth; CREATE SCHEMA storage;
  CREATE TABLE auth.users(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),email text,raw_user_meta_data jsonb DEFAULT '{}');
  CREATE TABLE auth.mfa_factors(user_id uuid,status text);
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT NULLIF(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
  CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql AS $$ SELECT 'service_role'::text $$;
  CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$ SELECT '{}'::jsonb $$;
  CREATE TABLE storage.buckets(id text PRIMARY KEY,file_size_limit bigint,allowed_mime_types text[]);
  INSERT INTO storage.buckets(id) VALUES('public-media'),('private-assets'),('generated-videos');
  GRANT USAGE ON SCHEMA public,auth TO anon,authenticated,service_role;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon,authenticated,service_role;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon,authenticated,service_role;
`);
for (const file of migrations.filter(file => file < migration)) await migrate(file);
await db.query("INSERT INTO auth.users(id,email) VALUES($1,'staff@example.invalid')", [actor]);
await db.query("UPDATE profiles SET role='admin' WHERE id=$1", [actor]);
const legacyItem = await item('Legacy');
const legacyTab = await tab();
await add(legacyTab, legacyItem);
const legacyLine = await lineOn(legacyTab);
await receive(legacyItem, 10);
for (const file of migrations.filter(file => file >= migration)) await migrate(file);

for (const reversal of ['decrement', 'remove', 'void']) {
  const goods = await item('Start tracking');
  const open = await tab();
  await add(open, goods);
  const line = await lineOn(open);
  await receive(goods, 10);
  const request = randomUUID();
  const payload = reversal === 'void' ? {} : { tab_item_id: line };
  await sale(open, reversal, payload, request);
  await sale(open, reversal, payload, request);
  assert.equal(await stock(goods), 10, reversal + ' must restore only units actually taken');
}
console.log('PASS: first delivery then removal, decrement or void leaves all ten units, including a repeated submission');

const mixed = await item('Mixed');
const mixedTab = await tab();
await add(mixedTab, mixed);
const mixedLine = { tab_item_id: await lineOn(mixedTab) };
await receive(mixed, 10);
await sale(mixedTab, 'increment', mixedLine);
assert.equal(await stock(mixed), 9);
await count(mixed, null);
await sale(mixedTab, 'increment', mixedLine);
await count(mixed, 9);
await sale(mixedTab, 'decrement', mixedLine);
assert.equal(await stock(mixed), 9);
await sale(mixedTab, 'decrement', mixedLine);
assert.equal(await stock(mixed), 10);
await sale(mixedTab, 'remove', mixedLine);
assert.equal(await stock(mixed), 10);
console.log('PASS: mixed tracked and untracked additions unwind in sale order');

await sale(legacyTab, 'increment', { tab_item_id: legacyLine });
await assert.rejects(sale(legacyTab, 'remove', { tab_item_id: legacyLine }), { code: 'P0L01' });
await assert.rejects(sale(legacyTab, 'void'), { code: 'P0L01' });
assert.equal(await stock(legacyItem), 9);
await sale(legacyTab, 'void', { confirm_legacy_stock: true });
assert.equal(await stock(legacyItem), 10);
console.log('PASS: older open tabs require a shelf-count acknowledgement and restore only later known deductions');

const shots = await item('Shot pool', 34);
const bottle = await item('Whole bottle', null, shots);
await db.query('UPDATE pos_items SET bottle_yield=16, sealed_bottles=NULL WHERE id=$1', [shots]);
const bottlesTab = await tab();
await assert.rejects(add(bottlesTab, bottle), /sealed|shelf/i);
await db.query('UPDATE pos_items SET sealed_bottles=2 WHERE id=$1', [shots]);
await add(bottlesTab, bottle);
const bottleLine = { tab_item_id: await lineOn(bottlesTab) };
assert.equal(await stock(shots), 18);
assert.equal(await sealed(shots), 1);
await sale(bottlesTab, 'increment', bottleLine);
assert.equal(await stock(shots), 2);
assert.equal(await sealed(shots), 0);
await assert.rejects(sale(bottlesTab, 'increment', bottleLine), /stock|sealed/i);
await sale(bottlesTab, 'decrement', bottleLine);
await db.query('UPDATE pos_items SET is_active=false WHERE id=$1', [shots]);
await assert.rejects(sale(bottlesTab, 'increment', bottleLine), /available|inactive/i);
await assert.rejects(add(bottlesTab, bottle), /available|inactive/i);
await sale(bottlesTab, 'void');
assert.equal(await stock(shots), 34);
assert.equal(await sealed(shots), 2);
await db.query('UPDATE pos_items SET is_active=true WHERE id=$1', [shots]);
const pourTab = await tab();
await add(pourTab, shots);
const pour = { tab_item_id: await lineOn(pourTab) };
await sale(pourTab, 'increment', pour);
assert.equal(await sealed(shots), 2);
await sale(pourTab, 'increment', pour);
assert.equal(await sealed(shots), 1, 'pouring past the two loose shots opens a bottle');
await sale(pourTab, 'void');
assert.equal(await stock(shots), 34);
assert.equal(await sealed(shots), 1, 'putting shots back does not reseal an opened bottle');
console.log('PASS: confirmed sealed bottles, last-bottle reserve, retired shot pools, whole-bottle returns and opened bottles');
await db.close();
