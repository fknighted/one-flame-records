// Exercises real receiving and sale functions against private in-memory fixtures.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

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

const flames = 'b0000000-0000-4000-8000-000000000001';
const fola = 'b0000000-0000-4000-8000-000000000002';
const cutoff = '20261210000004';
const files = readdirSync('supabase/migrations').filter(f => f.endsWith('.sql')).sort();
async function migrate(files) {
  for (const file of files) {
    if (file.startsWith('20260809')) await db.exec('UPDATE pos_items SET cost_cents=round(cost_cents/100.0)*100 WHERE cost_cents%100<>0');
    await db.exec(readFileSync('supabase/migrations/' + file, 'utf8'));
  }
}
async function pair(bar, quantity, yieldPer) {
  const parent = randomUUID(), child = randomUUID();
  await db.query("insert into pos_items(id,name,category,business_id,price_jmd,bottle_yield,stock_quantity) values($1,'Test shots','drink',$2,250,$3,$4)", [parent, bar, yieldPer, quantity]);
  await db.query("insert into pos_items(id,name,category,business_id,price_jmd,bottle_parent_id) values($1,'Test whole bottle','drink',$2,3500,$3)", [child, bar, parent]);
  return {parent, child};
}
await migrate(files.filter(file => file < cutoff));
const historical = await pair(flames, 37, 22);
const counted = await pair(flames, 0, 16);
const other = await pair(fola, 11, 22);
const staff = randomUUID();
await db.query("insert into auth.users(id,email) values($1,'fixture@example.invalid')", [staff]);
await db.query("update profiles set role='admin' where id=$1", [staff]);
await migrate(files.filter(file => file >= cutoff));
const stock = async id => (await db.query("select stock_quantity, sealed_bottles, bottle_yield from pos_items where id=$1", [id])).rows[0];
const receive = (id, qty, bottles, token = randomUUID()) =>
  db.query("select bar_record_purchase($1,$2,$3,$4,100,$5,$6,$7,null)", [token, staff, id, qty, qty*100, bottles, bottles ? qty*100/bottles : null]);
assert.deepEqual(await stock(historical.parent), { stock_quantity:37, sealed_bottles:null, bottle_yield:16 });
assert.deepEqual(await stock(counted.parent), { stock_quantity:0, sealed_bottles:0, bottle_yield:16 });
assert.deepEqual(await stock(other.parent), { stock_quantity:11, sealed_bottles:null, bottle_yield:22 });
await assert.rejects(() => receive(counted.parent, 22, 1), /750 ml/);
await assert.rejects(() => receive(counted.parent, 16, null), /750 ml/);
await assert.rejects(() => receive(counted.child, 1, null), /shot item/);
assert.equal((await stock(counted.parent)).stock_quantity, 0);
const retry = randomUUID();
await receive(counted.parent,32,2,retry);
await receive(counted.parent,32,2,retry);
assert.deepEqual(await stock(counted.parent), { stock_quantity:32, sealed_bottles:2, bottle_yield:16 });
assert.equal((await db.query('select count(*)::int as n from pos_stock_purchases where pos_item_id=$1',[counted.parent])).rows[0].n,1);
await receive(historical.parent,16,1);
assert.equal((await stock(historical.parent)).sealed_bottles,null);
await assert.rejects(() => db.query('update pos_items set bottle_yield=22 where id=$1',[counted.parent]), /16 shots/);
await assert.rejects(() => db.query('update pos_items set sealed_bottles=3 where id=$1',[counted.parent]), /check constraint/);
await receive(other.parent,22,1);
assert.equal((await stock(other.parent)).stock_quantity,33);
const fresh = await pair(flames, 0, 16);
await receive(fresh.parent,16,1);
assert.equal((await stock(fresh.parent)).sealed_bottles,1);
await db.close();
console.log('Passed standard bottle receipts, mixed-size rejection, retry, legacy counts, and separate-bar receiving.');
