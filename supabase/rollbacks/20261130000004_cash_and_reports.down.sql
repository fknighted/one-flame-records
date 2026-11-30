BEGIN;
-- UNDO for supabase/migrations/20261130000004_cash_and_reports.sql.
-- Not run by any tool. Run by hand only on a database where that migration was
-- applied, and only with release approval. Run it before the stage 3, stage 2
-- and stage 1 undo scripts if those are undone too.
--
-- Removes the cash days, cash movements, closing counts, the cash and report
-- functions and the period versions of the sales functions. Nothing that
-- existed before stage 4 is changed: the stage 2 sales functions, the trading
-- day functions and every bar and salon record stay as they are.
--
-- Safety: it refuses while any cash day, cash entry or count exists, because
-- dropping them would lose money records. Decide what happens to them first.
-- Change-log rows written by stage 4 (float corrections, reopened counts) are
-- kept; the change log itself belongs to stage 3.
DO $$ DECLARE n bigint; BEGIN
 SELECT (SELECT count(*) FROM public.cash_days) + (SELECT count(*) FROM public.cash_movements)
  + (SELECT count(*) FROM public.cash_counts) INTO n;
 IF n > 0 THEN RAISE EXCEPTION 'Undo refused: % cash record(s) exist', n; END IF;
END $$;

DROP FUNCTION IF EXISTS public.bar_sales_top_items_between(uuid, timestamptz, timestamptz, int);
DROP FUNCTION IF EXISTS public.bar_sales_by_category_between(uuid, timestamptz, timestamptz);
DROP FUNCTION IF EXISTS public.bar_sales_payment_summary_between(uuid, timestamptz, timestamptz);
DROP FUNCTION IF EXISTS public.business_report(uuid, text, date);
DROP FUNCTION IF EXISTS public.cash_reopen_day(uuid, uuid, date, text);
DROP FUNCTION IF EXISTS public.cash_count_day(uuid, uuid, uuid, date, integer, text);
DROP FUNCTION IF EXISTS public.cash_cancel_movement(uuid, uuid, text);
DROP FUNCTION IF EXISTS public.cash_record_movement(uuid, uuid, uuid, date, text, integer, text);
DROP FUNCTION IF EXISTS public.cash_correct_float(uuid, uuid, integer, text);
DROP FUNCTION IF EXISTS public.cash_open_day(uuid, uuid, uuid, date, integer, text);
DROP FUNCTION IF EXISTS public.cash_day_figures(uuid, date);
DROP TABLE IF EXISTS public.cash_counts;
DROP TABLE IF EXISTS public.cash_movements;
DROP TABLE IF EXISTS public.cash_days;
DROP FUNCTION IF EXISTS public.cash_counts_only_reopen();
DROP FUNCTION IF EXISTS public.cash_movements_only_cancel();
DROP FUNCTION IF EXISTS public.cash_days_only_float_changes();
DROP FUNCTION IF EXISTS public.cash_check_actor_day(uuid, uuid, date);
DROP FUNCTION IF EXISTS public.has_cash_access(uuid);
COMMIT;
