-- Undo for supabase/migrations/20261130000001_bar_menus_per_business.sql.
-- Never run automatically. Removes the stage 2 checks, copy function, report
-- functions and the copied-from column. Copied menu items stay as ordinary
-- items of their bar (only the "copied from" link is lost); nothing else is
-- changed. Run before the stage 1 undo if both are undone.
BEGIN;
DROP FUNCTION IF EXISTS public.bar_copy_items(uuid, uuid, uuid, uuid[]);
DROP FUNCTION IF EXISTS public.bar_sales_payment_summary_for(uuid, timestamptz);
DROP FUNCTION IF EXISTS public.bar_sales_by_category_for(uuid, timestamptz);
DROP FUNCTION IF EXISTS public.bar_sales_top_items_for(uuid, timestamptz, int);
DROP TRIGGER IF EXISTS game_sessions_tab_item_matches ON public.game_sessions;
DROP FUNCTION IF EXISTS public.game_session_tab_item_matches();
DROP TRIGGER IF EXISTS pos_tab_items_gaming_allowed ON public.pos_tab_items;
DROP FUNCTION IF EXISTS public.pos_tab_item_gaming_allowed();
DROP TRIGGER IF EXISTS pos_items_business_rules ON public.pos_items;
DROP FUNCTION IF EXISTS public.pos_item_business_rules();
DROP INDEX IF EXISTS public.pos_items_one_copy_per_business;
ALTER TABLE public.pos_items DROP COLUMN IF EXISTS copied_from_item_id;
COMMIT;
