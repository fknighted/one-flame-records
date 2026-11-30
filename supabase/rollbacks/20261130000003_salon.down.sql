BEGIN;
-- UNDO for supabase/migrations/20261130000003_salon.sql.
-- Not run by any tool. Run by hand only on a database where that migration was
-- applied, and only with release approval. Run it before the stage 2 and
-- stage 1 undo scripts if those are undone too.
--
-- Removes the salon tables, salon functions, the change log, the kind-aware
-- access checks, the "bar records belong to a bar" checks, the staff display
-- name and the "staff" role, and restores the stage 1 bar read rules.
--
-- Safety: it refuses while any salon service, payment or correction exists,
-- any salon staff row exists, or any account has the "staff" role, because
-- dropping them would lose money records or leave accounts with no valid role.
-- Decide what happens to them first.
DO $$ DECLARE n bigint; BEGIN
 SELECT (SELECT count(*) FROM public.salon_services) + (SELECT count(*) FROM public.salon_payments)
  + (SELECT count(*) FROM public.salon_refunds) INTO n;
 IF n > 0 THEN RAISE EXCEPTION 'Undo refused: % salon record(s) exist', n; END IF;
 SELECT count(*) INTO n FROM public.business_staff WHERE job = 'stylist';
 IF n > 0 THEN RAISE EXCEPTION 'Undo refused: % salon staff row(s) exist', n; END IF;
 SELECT count(*) INTO n FROM public.profiles WHERE role = 'staff';
 IF n > 0 THEN RAISE EXCEPTION 'Undo refused: % account(s) have the staff role', n; END IF;
END $$;

DROP FUNCTION IF EXISTS public.salon_collections(uuid, text, date);
DROP FUNCTION IF EXISTS public.business_period_bounds(uuid, text, date);
DROP FUNCTION IF EXISTS public.salon_correct_payment(uuid, uuid, uuid, text, integer, text, text);
DROP FUNCTION IF EXISTS public.salon_record_payment(uuid, uuid, uuid, uuid, uuid, integer, text, text, boolean);
DROP FUNCTION IF EXISTS public.salon_save_service(uuid, uuid, uuid, text, text, text, integer, boolean, integer, text);
DROP TABLE IF EXISTS public.salon_refunds;
DROP TABLE IF EXISTS public.salon_payments;
DROP TABLE IF EXISTS public.salon_services;
DROP TABLE IF EXISTS public.business_change_log;
DROP FUNCTION IF EXISTS public.salon_payment_only_status_changes();
DROP FUNCTION IF EXISTS public.record_is_kept();
DROP FUNCTION IF EXISTS public.record_business_is_salon();

DROP TRIGGER IF EXISTS pos_tabs_business_is_bar ON public.pos_tabs;
DROP TRIGGER IF EXISTS bar_regulars_business_is_bar ON public.bar_regulars;
DROP TRIGGER IF EXISTS game_sessions_business_is_bar ON public.game_sessions;
DROP FUNCTION IF EXISTS public.record_business_is_bar();

-- Stage 1 bar read rules (copied unchanged from 20261129000001).
DROP POLICY "pos_items_select_bar_staff" ON public.pos_items;
CREATE POLICY "pos_items_select_bar_staff" ON public.pos_items FOR SELECT USING (public.has_business_access(business_id));
DROP POLICY "pos_tabs_bar_staff_all" ON public.pos_tabs;
CREATE POLICY "pos_tabs_bar_staff_all" ON public.pos_tabs FOR ALL
 USING (public.has_business_access(business_id)) WITH CHECK (public.has_business_access(business_id));
DROP POLICY "pos_tab_items_bar_staff_all" ON public.pos_tab_items;
CREATE POLICY "pos_tab_items_bar_staff_all" ON public.pos_tab_items FOR ALL
 USING (public.has_business_access(business_id)) WITH CHECK (public.has_business_access(business_id));
DROP POLICY "game_sessions_bar_staff_all" ON public.game_sessions;
CREATE POLICY "game_sessions_bar_staff_all" ON public.game_sessions FOR ALL
 USING (public.has_business_access(business_id)) WITH CHECK (public.has_business_access(business_id));
DROP POLICY "pos_voids_select_bar_staff" ON public.pos_voids;
CREATE POLICY "pos_voids_select_bar_staff" ON public.pos_voids FOR SELECT USING (public.has_business_access(business_id));
DROP POLICY "pos_stock_purchases_select_bar_staff" ON public.pos_stock_purchases;
CREATE POLICY "pos_stock_purchases_select_bar_staff" ON public.pos_stock_purchases FOR SELECT USING (public.has_business_access(business_id));

DROP FUNCTION IF EXISTS public.actor_has_business_access(uuid, uuid, text);
DROP FUNCTION IF EXISTS public.has_business_access(uuid, text);

ALTER TABLE public.business_staff DROP COLUMN IF EXISTS display_name;

-- Role list from 20261106000001.
ALTER TABLE public.profiles DROP CONSTRAINT profiles_role_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check CHECK (role IN ('admin','artist','bartender','gamer','partner'));
COMMIT;
