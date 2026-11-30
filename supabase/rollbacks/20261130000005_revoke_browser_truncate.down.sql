-- UNDO for supabase/migrations/20261130000005_revoke_browser_truncate.sql.
-- Restores only the default grant for tables created later. It deliberately
-- does not give TRUNCATE back on existing tables: nothing in the app uses it,
-- and re-granting it everywhere would widen access beyond what was there.
BEGIN;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT TRUNCATE ON TABLES TO anon, authenticated;
COMMIT;
