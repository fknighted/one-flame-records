-- Undo for supabase/migrations/20261130000002_gamer_tables_lock.sql.
-- Never run automatically. Restores the rules and table rights exactly as
-- they were on the local database before the lock (checked 30 Nov 2026),
-- including the open balance table. No data is touched.
BEGIN;
DROP POLICY IF EXISTS gamer_balance_transactions_owner_read ON public.gamer_balance_transactions;
ALTER TABLE public.gamer_balance_transactions DISABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.gamer_balance_transactions TO anon, authenticated;

DROP POLICY IF EXISTS "gamer_members_flames_staff_read" ON public.gamer_members;
CREATE POLICY "gamer_members_bar_staff_all" ON public.gamer_members FOR ALL
 USING (public.is_bar_staff()) WITH CHECK (public.is_bar_staff());
GRANT SELECT, TRUNCATE, REFERENCES, TRIGGER ON public.gamer_members TO anon, authenticated;
COMMIT;
