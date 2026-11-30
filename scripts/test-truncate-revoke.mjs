// Release check (b): the browser roles lose TRUNCATE on every public table,
// keep their other rights, and new tables do not get it back. service_role
// keeps everything. Isolated in-memory PostgreSQL, no credentials or network.
import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const STEP = '20261130000005';
const migrations = fs.readdirSync('supabase/migrations').filter(f => f.endsWith('.sql')).sort();
assert.ok(migrations.some(f => f.startsWith(STEP)), 'the TRUNCATE migration exists');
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
const run = async file => {
 if (file.startsWith('20260809')) await db.exec('UPDATE pos_items SET cost_cents=round(cost_cents/100.0)*100 WHERE cost_cents%100<>0');
 await db.exec(fs.readFileSync('supabase/migrations/' + file, 'utf8'));
};
for (const f of migrations.filter(f => f < STEP)) await run(f);
const count = async (role, priv) => (await db.query(`SELECT count(*)::int n FROM pg_class c JOIN pg_namespace s ON s.oid=c.relnamespace
 WHERE s.nspname='public' AND c.relkind IN ('r','p') AND has_table_privilege($1, c.oid, $2)`, [role, priv])).rows[0].n;
const before = { anonTrunc: await count('anon', 'TRUNCATE'), authSelect: await count('authenticated', 'SELECT'), anonSelect: await count('anon', 'SELECT'), authInsert: await count('authenticated', 'INSERT') };
assert.ok(before.anonTrunc > 0, 'before: the browser roles hold TRUNCATE somewhere (as found on the hosted database)');
for (const f of migrations.filter(f => f >= STEP)) await run(f);
for (const role of ['anon', 'authenticated']) assert.equal(await count(role, 'TRUNCATE'), 0, `after: ${role} holds TRUNCATE on no public table`);
assert.equal(await count('authenticated', 'SELECT'), before.authSelect, 'signed-in read rights unchanged');
assert.equal(await count('anon', 'SELECT'), before.anonSelect, 'visitor read rights unchanged');
assert.equal(await count('authenticated', 'INSERT'), before.authInsert, 'signed-in write rights unchanged');
const tables = (await db.query(`SELECT count(*)::int n FROM pg_class c JOIN pg_namespace s ON s.oid=c.relnamespace WHERE s.nspname='public' AND c.relkind IN ('r','p')`)).rows[0].n;
assert.equal(await count('service_role', 'TRUNCATE'), tables, 'service_role keeps TRUNCATE everywhere');
await db.exec('CREATE TABLE public.fixture_later(id int)');
assert.ok(!(await db.query(`SELECT has_table_privilege('anon','public.fixture_later','TRUNCATE') t`)).rows[0].t, 'a table created later does not give visitors TRUNCATE');
assert.ok((await db.query(`SELECT has_table_privilege('anon','public.fixture_later','SELECT') t`)).rows[0].t, 'a table created later keeps the usual default read grant');
await db.exec('DROP TABLE public.fixture_later');
await db.exec(fs.readFileSync(`supabase/rollbacks/${STEP}_revoke_browser_truncate.down.sql`, 'utf8'));
assert.equal(await count('anon', 'TRUNCATE'), 0, 'the undo does not hand TRUNCATE back on existing tables');
await db.exec(fs.readFileSync(`supabase/migrations/${migrations.find(f => f.startsWith(STEP))}`, 'utf8'));
console.log(`PASS: browser roles lose TRUNCATE on all ${tables} public tables (had it on ${before.anonTrunc}); read and write rights unchanged; service_role keeps it; new tables do not get it; undo and reapply work`);
