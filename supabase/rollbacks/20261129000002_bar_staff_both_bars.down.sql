BEGIN;
-- UNDO for supabase/migrations/20261129000002_bar_staff_both_bars.sql.
-- Not run by any tool; run by hand only with release approval.
-- Removes the Fola Village Bar rows that migration created. Rows the owner
-- granted later through the staff screen record who granted them
-- (invited_by) and are kept.
DELETE FROM public.business_staff
WHERE business_id = 'b0000000-0000-4000-8000-000000000002' AND job = 'bar_staff' AND invited_by IS NULL;
COMMIT;
