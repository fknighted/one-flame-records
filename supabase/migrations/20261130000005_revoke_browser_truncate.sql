BEGIN;
-- Release check (b), 2026-11-30. A read-only look at the hosted database found
-- that the browser roles (anon = visitors, authenticated = signed-in accounts)
-- hold TRUNCATE (empty a whole table in one go, ignoring the database access
-- rules) on 26 of 47 public tables, including profiles and the bar tables. It
-- came from the platform's default grants. The web API offers no way to call
-- TRUNCATE, so it was not reachable from outside, but nothing in the app needs
-- it either: the server uses service_role, which keeps every right.
--
-- This removes TRUNCATE only, from the browser roles only, on every table in
-- public, and stops tables created later by postgres from getting it. Reading
-- and writing rights, row rules and data are unchanged. Nothing is deleted.
DO $$
DECLARE t record;
BEGIN
 FOR t IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
 LOOP
  EXECUTE format('REVOKE TRUNCATE ON public.%I FROM PUBLIC, anon, authenticated', t.relname);
 END LOOP;
END $$;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE TRUNCATE ON TABLES FROM PUBLIC, anon, authenticated;
COMMIT;
