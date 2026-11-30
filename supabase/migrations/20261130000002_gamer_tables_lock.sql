BEGIN;
-- Stage 1 review note 1, kept in its own file so it can be left out at
-- release if Frank chooses differently (the live tables get a read-only
-- check first; see docs/architecture.md "Release checks").
--
-- The retired gamer tables are kept with all their data. Nothing is removed
-- or renamed. The app no longer reads or writes either table (only the
-- generated type file mentions them).
--
-- Before: gamer_balance_transactions had database access rules switched off
-- and full table rights for the browser roles, so any visitor or signed-in
-- account could read and change it. gamer_members could be read by any bar
-- staff, whatever their bar.
-- After: neither table can be changed from the browser. Balance rows are
-- readable only by the owner; member rows only by Flames Lounge staff and the
-- owner (gaming exists only at Flames), plus a member's own row as before.
-- Server code (service key) is unaffected.
-- Undo: supabase/rollbacks/20261130000002_gamer_tables_lock.down.sql

ALTER TABLE public.gamer_balance_transactions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.gamer_balance_transactions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.gamer_balance_transactions TO authenticated;
GRANT ALL ON public.gamer_balance_transactions TO service_role;
CREATE POLICY gamer_balance_transactions_owner_read ON public.gamer_balance_transactions
 FOR SELECT TO authenticated USING (public.is_admin());

REVOKE ALL ON public.gamer_members FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.gamer_members TO authenticated;
GRANT ALL ON public.gamer_members TO service_role;
DROP POLICY "gamer_members_bar_staff_all" ON public.gamer_members;
CREATE POLICY "gamer_members_flames_staff_read" ON public.gamer_members
 FOR SELECT TO authenticated USING (public.has_business_access('b0000000-0000-4000-8000-000000000001'));
COMMIT;
