BEGIN;
-- Stage 3 of docs/plans/2026-11-29-three-business-expansion-plan.md:
-- Petttrice Hair Care. Salon staff accounts, the price list (services and
-- hairstyles), completed-service payments, owner-only refunds and
-- cancellations, and simple collections figures.
--
-- Frank's decisions (29 November): methods are cash and bank transfer only;
-- the price is filled in from the price list and can be changed, with a note;
-- refunds and cancellations of a completed payment are owner only; weeks run
-- Monday to Sunday and months are calendar months; the salon day ends at
-- midnight Jamaica time. No booking, deposits, instalments or commissions:
-- there are no tables or fields for them.
--
-- Additive only: new tables, functions, one new column, a wider role list,
-- and replaced bar read rules (stage 1 review note c). Old definitions are in
-- the undo script: supabase/rollbacks/20261130000003_salon.down.sql
-- (deliberately outside supabase/migrations/, so no tool runs it).
-- Money is whole Jamaican dollars. A payment keeps the service name and list
-- price of the moment it was taken, so later price changes never alter it.

-- ── A "staff" account: no portal or bar rights of its own ───────────────────
-- What a staff account can open comes only from its business rows.
ALTER TABLE public.profiles DROP CONSTRAINT profiles_role_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check
 CHECK (role IN ('admin','artist','bartender','gamer','partner','staff'));

-- The name the owner gave when adding someone to a business (shown on the
-- salon screens instead of an email address).
ALTER TABLE public.business_staff ADD COLUMN display_name text
 CHECK (display_name IS NULL OR length(btrim(display_name)) BETWEEN 1 AND 100);

-- ── Access for one kind of business (stage 1 review note c) ─────────────────
-- has_business_access(id) let any active row for that business through, so a
-- stylist's salon row could pass a bar-table rule if a bar-table row were ever
-- filed under the salon. These versions also require the business to be of
-- the named kind and the row to be the matching job: bar tables need a bar
-- business and bar staff; salon tables need a salon business and a stylist.
CREATE FUNCTION public.has_business_access(p_business uuid, p_kind text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = p_business AND b.kind = p_kind)
  AND (public.is_admin() OR EXISTS (
   SELECT 1 FROM public.business_staff s JOIN public.profiles p ON p.id = s.user_id
   WHERE s.user_id = auth.uid() AND s.business_id = p_business AND s.is_active
    AND s.job = CASE p_kind WHEN 'bar' THEN 'bar_staff' ELSE 'stylist' END
    AND (p_kind <> 'bar' OR p.role = 'bartender' OR (p.role = 'artist' AND p.is_bartender))));
$$;
CREATE FUNCTION public.actor_has_business_access(p_actor uuid, p_business uuid, p_kind text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = p_business AND b.kind = p_kind)
  AND (EXISTS (SELECT 1 FROM public.profiles WHERE id = p_actor AND role = 'admin') OR EXISTS (
   SELECT 1 FROM public.business_staff s JOIN public.profiles p ON p.id = s.user_id
   WHERE s.user_id = p_actor AND s.business_id = p_business AND s.is_active
    AND s.job = CASE p_kind WHEN 'bar' THEN 'bar_staff' ELSE 'stylist' END
    AND (p_kind <> 'bar' OR p.role = 'bartender' OR (p.role = 'artist' AND p.is_bartender))));
$$;
REVOKE ALL ON FUNCTION public.has_business_access(uuid, text), public.actor_has_business_access(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.has_business_access(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.actor_has_business_access(uuid, uuid, text) TO service_role;

DROP POLICY "pos_items_select_bar_staff" ON public.pos_items;
CREATE POLICY "pos_items_select_bar_staff" ON public.pos_items FOR SELECT USING (public.has_business_access(business_id, 'bar'));
DROP POLICY "pos_tabs_bar_staff_all" ON public.pos_tabs;
CREATE POLICY "pos_tabs_bar_staff_all" ON public.pos_tabs FOR ALL
 USING (public.has_business_access(business_id, 'bar')) WITH CHECK (public.has_business_access(business_id, 'bar'));
DROP POLICY "pos_tab_items_bar_staff_all" ON public.pos_tab_items;
CREATE POLICY "pos_tab_items_bar_staff_all" ON public.pos_tab_items FOR ALL
 USING (public.has_business_access(business_id, 'bar')) WITH CHECK (public.has_business_access(business_id, 'bar'));
DROP POLICY "game_sessions_bar_staff_all" ON public.game_sessions;
CREATE POLICY "game_sessions_bar_staff_all" ON public.game_sessions FOR ALL
 USING (public.has_business_access(business_id, 'bar')) WITH CHECK (public.has_business_access(business_id, 'bar'));
DROP POLICY "pos_voids_select_bar_staff" ON public.pos_voids;
CREATE POLICY "pos_voids_select_bar_staff" ON public.pos_voids FOR SELECT USING (public.has_business_access(business_id, 'bar'));
DROP POLICY "pos_stock_purchases_select_bar_staff" ON public.pos_stock_purchases;
CREATE POLICY "pos_stock_purchases_select_bar_staff" ON public.pos_stock_purchases FOR SELECT USING (public.has_business_access(business_id, 'bar'));

-- Bar records can only be filed under a bar (menu items already are, since
-- stage 2; lines, voids, restocks and receipts take their parent's business).
CREATE FUNCTION public.record_business_is_bar() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.businesses WHERE id = NEW.business_id AND kind = 'bar') THEN
  RAISE EXCEPTION 'Bar records belong to a bar';
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER pos_tabs_business_is_bar BEFORE INSERT ON public.pos_tabs FOR EACH ROW EXECUTE FUNCTION public.record_business_is_bar();
CREATE TRIGGER bar_regulars_business_is_bar BEFORE INSERT ON public.bar_regulars FOR EACH ROW EXECUTE FUNCTION public.record_business_is_bar();
CREATE TRIGGER game_sessions_business_is_bar BEFORE INSERT ON public.game_sessions FOR EACH ROW EXECUTE FUNCTION public.record_business_is_bar();

-- ── Salon records belong to a salon, never move, and are never deleted ──────
CREATE FUNCTION public.record_business_is_salon() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.businesses WHERE id = NEW.business_id AND kind = 'salon') THEN
  RAISE EXCEPTION 'Salon records belong to a salon';
 END IF;
 RETURN NEW;
END; $$;
CREATE FUNCTION public.record_is_kept() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 RAISE EXCEPTION 'This record is kept; record a correction instead';
END; $$;

-- ── Change log: who changed what, before, after and why ─────────────────────
CREATE TABLE public.business_change_log (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 business_id uuid NOT NULL REFERENCES public.businesses(id),
 record_table text NOT NULL,
 record_id uuid NOT NULL,
 action text NOT NULL,
 before jsonb,
 after jsonb,
 reason text CHECK (reason IS NULL OR length(reason) <= 500),
 actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX business_change_log_record_idx ON public.business_change_log (record_table, record_id, created_at);
CREATE TRIGGER business_change_log_kept BEFORE UPDATE OR DELETE ON public.business_change_log
 FOR EACH ROW EXECUTE FUNCTION public.record_is_kept();

-- ── Price list: services and hairstyles ─────────────────────────────────────
CREATE TABLE public.salon_services (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 business_id uuid NOT NULL REFERENCES public.businesses(id),
 kind text NOT NULL DEFAULT 'service' CHECK (kind IN ('service','hairstyle')),
 name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
 description text CHECK (description IS NULL OR length(description) <= 500),
 price_jmd integer NOT NULL CHECK (price_jmd > 0),
 is_active boolean NOT NULL DEFAULT true,
 sort_order integer NOT NULL DEFAULT 0,
 created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
 updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX salon_services_name_per_business ON public.salon_services (business_id, lower(btrim(name)));
CREATE TRIGGER salon_services_business_is_salon BEFORE INSERT ON public.salon_services FOR EACH ROW EXECUTE FUNCTION public.record_business_is_salon();
CREATE TRIGGER salon_services_business_fixed BEFORE UPDATE OF business_id ON public.salon_services FOR EACH ROW EXECUTE FUNCTION public.business_id_is_fixed();

-- ── Completed-service payments: one row per service, paid in full ───────────
CREATE TABLE public.salon_payments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 business_id uuid NOT NULL REFERENCES public.businesses(id),
 -- One-time request number from the screen: a repeated tap saves once.
 request_id uuid NOT NULL UNIQUE,
 -- A service with payments can be deactivated but never deleted.
 service_id uuid NOT NULL REFERENCES public.salon_services(id) ON DELETE RESTRICT,
 service_name text NOT NULL,
 list_price_jmd integer NOT NULL CHECK (list_price_jmd > 0),
 amount_jmd integer NOT NULL CHECK (amount_jmd > 0),
 price_note text CHECK (price_note IS NULL OR length(price_note) <= 500),
 stylist_id uuid NOT NULL REFERENCES public.profiles(id),
 payment_method text NOT NULL CHECK (payment_method IN ('cash','bank_transfer')),
 paid_at timestamptz NOT NULL DEFAULT now(),
 entered_by uuid NOT NULL REFERENCES public.profiles(id),
 status text NOT NULL DEFAULT 'paid' CHECK (status IN ('paid','cancelled','refunded')),
 status_changed_by uuid REFERENCES public.profiles(id),
 status_changed_at timestamptz,
 status_reason text CHECK (status_reason IS NULL OR length(status_reason) <= 500),
 created_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT salon_payments_note_when_price_changed CHECK (amount_jmd = list_price_jmd OR length(btrim(COALESCE(price_note, ''))) >= 3),
 CONSTRAINT salon_payments_correction_has_who_why CHECK (status = 'paid' OR (status_changed_by IS NOT NULL
  AND status_changed_at IS NOT NULL AND length(btrim(COALESCE(status_reason, ''))) >= 3))
);
CREATE INDEX salon_payments_business_paid_idx ON public.salon_payments (business_id, paid_at);
CREATE TRIGGER salon_payments_business_is_salon BEFORE INSERT ON public.salon_payments FOR EACH ROW EXECUTE FUNCTION public.record_business_is_salon();
CREATE TRIGGER salon_payments_kept BEFORE DELETE ON public.salon_payments FOR EACH ROW EXECUTE FUNCTION public.record_is_kept();
-- Only the status can change, once, from paid to cancelled or refunded.
CREATE FUNCTION public.salon_payment_only_status_changes() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF (to_jsonb(NEW) - ARRAY['status','status_changed_by','status_changed_at','status_reason'])
  IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['status','status_changed_by','status_changed_at','status_reason']) THEN
  RAISE EXCEPTION 'A saved payment cannot be edited; record a correction instead';
 END IF;
 IF NEW.status IS DISTINCT FROM OLD.status AND (OLD.status <> 'paid' OR NEW.status = 'paid') THEN
  RAISE EXCEPTION 'This payment was already cancelled or refunded';
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER salon_payments_only_status_changes BEFORE UPDATE ON public.salon_payments
 FOR EACH ROW EXECUTE FUNCTION public.salon_payment_only_status_changes();

-- ── Owner corrections of a completed payment ────────────────────────────────
-- Cancelled: recorded in error, no money changed hands (amount 0).
-- Refunded: money given back, by cash or bank transfer.
CREATE TABLE public.salon_refunds (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 business_id uuid NOT NULL REFERENCES public.businesses(id),
 request_id uuid NOT NULL UNIQUE,
 payment_id uuid NOT NULL UNIQUE REFERENCES public.salon_payments(id) ON DELETE RESTRICT,
 action text NOT NULL CHECK (action IN ('cancelled','refunded')),
 amount_jmd integer NOT NULL CHECK (amount_jmd >= 0),
 method text CHECK (method IN ('cash','bank_transfer')),
 reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 3 AND 500),
 actor_id uuid NOT NULL REFERENCES public.profiles(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT salon_refunds_shape CHECK ((action = 'cancelled' AND amount_jmd = 0 AND method IS NULL)
  OR (action = 'refunded' AND amount_jmd > 0 AND method IS NOT NULL))
);
CREATE INDEX salon_refunds_business_created_idx ON public.salon_refunds (business_id, created_at);
CREATE TRIGGER salon_refunds_business_is_salon BEFORE INSERT ON public.salon_refunds FOR EACH ROW EXECUTE FUNCTION public.record_business_is_salon();
CREATE TRIGGER salon_refunds_kept BEFORE UPDATE OR DELETE ON public.salon_refunds FOR EACH ROW EXECUTE FUNCTION public.record_is_kept();

-- ── Database access rules: salon staff read their salon; writes are server-only ─
ALTER TABLE public.business_change_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.salon_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.salon_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.salon_refunds ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.business_change_log, public.salon_services, public.salon_payments, public.salon_refunds FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.business_change_log, public.salon_services, public.salon_payments, public.salon_refunds TO authenticated;
GRANT ALL ON public.business_change_log, public.salon_services, public.salon_payments, public.salon_refunds TO service_role;
CREATE POLICY business_change_log_owner_read ON public.business_change_log FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY salon_services_salon_read ON public.salon_services FOR SELECT TO authenticated USING (public.has_business_access(business_id, 'salon'));
CREATE POLICY salon_payments_salon_read ON public.salon_payments FOR SELECT TO authenticated USING (public.has_business_access(business_id, 'salon'));
CREATE POLICY salon_refunds_salon_read ON public.salon_refunds FOR SELECT TO authenticated USING (public.has_business_access(business_id, 'salon'));

-- ── Owner: create or change a service or hairstyle ──────────────────────────
-- A price change or a deactivation needs a reason. Every save is logged.
CREATE FUNCTION public.salon_save_service(p_actor uuid, p_business uuid, p_service uuid, p_kind text, p_name text,
 p_description text, p_price integer, p_active boolean, p_sort integer, p_reason text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE old public.salon_services; result public.salon_services; why text := NULLIF(btrim(COALESCE(p_reason, '')), '');
BEGIN
 IF p_actor IS NULL OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_actor AND role = 'admin') THEN
  RAISE EXCEPTION 'Only the owner can change the price list';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM public.businesses WHERE id = p_business AND kind = 'salon') THEN RAISE EXCEPTION 'Not a salon'; END IF;
 IF p_price IS NULL OR p_price <= 0 THEN RAISE EXCEPTION 'Enter a positive whole-dollar price'; END IF;
 IF p_service IS NULL THEN
  INSERT INTO public.salon_services(business_id, kind, name, description, price_jmd, is_active, sort_order, created_by, updated_by)
  VALUES (p_business, COALESCE(p_kind, 'service'), btrim(p_name), NULLIF(btrim(COALESCE(p_description, '')), ''), p_price,
   COALESCE(p_active, true), COALESCE(p_sort, 0), p_actor, p_actor)
  RETURNING * INTO result;
  INSERT INTO public.business_change_log(business_id, record_table, record_id, action, after, reason, actor_id)
  VALUES (p_business, 'salon_services', result.id, 'created', to_jsonb(result), why, p_actor);
  RETURN result.id;
 END IF;
 SELECT * INTO old FROM public.salon_services WHERE id = p_service AND business_id = p_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Service not found'; END IF;
 IF (p_price <> old.price_jmd OR (old.is_active AND NOT COALESCE(p_active, old.is_active))) AND (why IS NULL OR length(why) < 3) THEN
  RAISE EXCEPTION 'Give a short reason for a price change or deactivation';
 END IF;
 UPDATE public.salon_services SET kind = COALESCE(p_kind, old.kind), name = btrim(p_name),
  description = NULLIF(btrim(COALESCE(p_description, '')), ''), price_jmd = p_price, is_active = COALESCE(p_active, old.is_active),
  sort_order = COALESCE(p_sort, old.sort_order), updated_by = p_actor, updated_at = now()
 WHERE id = p_service RETURNING * INTO result;
 INSERT INTO public.business_change_log(business_id, record_table, record_id, action, before, after, reason, actor_id)
 VALUES (p_business, 'salon_services', result.id,
  CASE WHEN old.is_active AND NOT result.is_active THEN 'deactivated'
       WHEN NOT old.is_active AND result.is_active THEN 'reactivated'
       WHEN old.price_jmd <> result.price_jmd THEN 'price_changed' ELSE 'updated' END,
  to_jsonb(old), to_jsonb(result), why, p_actor);
 RETURN result.id;
END; $$;

-- ── Staff: record one completed service, paid in full ───────────────────────
-- service → stylist → full payment received → method → save.
CREATE FUNCTION public.salon_record_payment(p_request_id uuid, p_actor uuid, p_business uuid, p_service uuid,
 p_stylist uuid, p_amount integer, p_method text, p_note text, p_full_payment boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.salon_services; existing public.salon_payments; note text := NULLIF(btrim(COALESCE(p_note, '')), ''); result uuid;
BEGIN
 IF p_request_id IS NULL OR p_actor IS NULL OR p_business IS NULL THEN RAISE EXCEPTION 'Missing payment identity'; END IF;
 IF NOT public.actor_has_business_access(p_actor, p_business, 'salon') THEN RAISE EXCEPTION 'No access to this business'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('salon_payment:' || p_request_id::text, 0));
 SELECT * INTO existing FROM public.salon_payments WHERE request_id = p_request_id;
 IF FOUND THEN
  IF existing.business_id <> p_business OR existing.entered_by <> p_actor OR existing.service_id IS DISTINCT FROM p_service
   OR existing.stylist_id IS DISTINCT FROM p_stylist OR existing.amount_jmd IS DISTINCT FROM p_amount
   OR existing.payment_method IS DISTINCT FROM p_method THEN
   RAISE EXCEPTION 'Operation identifier was already used';
  END IF;
  RETURN existing.id;
 END IF;
 IF p_full_payment IS NOT TRUE THEN RAISE EXCEPTION 'Only a full payment for a completed service can be saved'; END IF;
 SELECT * INTO s FROM public.salon_services WHERE id = p_service AND business_id = p_business;
 IF NOT FOUND THEN RAISE EXCEPTION 'Service not found'; END IF;
 IF NOT s.is_active THEN RAISE EXCEPTION 'This service is no longer offered'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.business_staff WHERE user_id = p_stylist AND business_id = p_business AND job = 'stylist' AND is_active) THEN
  RAISE EXCEPTION 'Choose a stylist who works here';
 END IF;
 IF p_amount IS NULL OR p_amount <= 0 THEN RAISE EXCEPTION 'Enter a positive whole-dollar amount'; END IF;
 IF p_amount <> s.price_jmd AND (note IS NULL OR length(note) < 3) THEN
  RAISE EXCEPTION 'Add a short note when the amount differs from the price list';
 END IF;
 IF p_method IS NULL OR p_method NOT IN ('cash','bank_transfer') THEN RAISE EXCEPTION 'Choose cash or bank transfer'; END IF;
 INSERT INTO public.salon_payments(business_id, request_id, service_id, service_name, list_price_jmd, amount_jmd, price_note,
  stylist_id, payment_method, entered_by)
 VALUES (p_business, p_request_id, s.id, s.name, s.price_jmd, p_amount, note,
  p_stylist, p_method, p_actor)
 RETURNING id INTO result;
 RETURN result;
END; $$;

-- ── Owner: cancel or refund a completed payment, keeping who, what and why ──
CREATE FUNCTION public.salon_correct_payment(p_request_id uuid, p_actor uuid, p_payment uuid, p_action text,
 p_amount integer, p_method text, p_reason text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE pay public.salon_payments; existing public.salon_refunds; why text := btrim(COALESCE(p_reason, '')); result uuid; amt integer;
BEGIN
 IF p_actor IS NULL OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_actor AND role = 'admin') THEN
  RAISE EXCEPTION 'Only the owner can cancel or refund a payment';
 END IF;
 IF p_request_id IS NULL OR p_payment IS NULL THEN RAISE EXCEPTION 'Missing correction identity'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('salon_correction:' || p_payment::text, 0));
 SELECT * INTO existing FROM public.salon_refunds WHERE request_id = p_request_id;
 IF FOUND THEN
  IF existing.payment_id <> p_payment OR existing.action <> p_action OR existing.actor_id <> p_actor THEN
   RAISE EXCEPTION 'Operation identifier was already used';
  END IF;
  RETURN existing.id;
 END IF;
 SELECT * INTO pay FROM public.salon_payments WHERE id = p_payment FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Payment not found'; END IF;
 IF pay.status <> 'paid' THEN RAISE EXCEPTION 'This payment was already cancelled or refunded'; END IF;
 IF length(why) < 3 THEN RAISE EXCEPTION 'Give a short reason'; END IF;
 IF p_action = 'cancelled' THEN amt := 0;
 ELSIF p_action = 'refunded' THEN
  amt := COALESCE(p_amount, pay.amount_jmd);
  IF amt <= 0 OR amt > pay.amount_jmd THEN RAISE EXCEPTION 'A refund must be between J$1 and the amount paid'; END IF;
  IF p_method IS NULL OR p_method NOT IN ('cash','bank_transfer') THEN RAISE EXCEPTION 'Choose how the money was given back'; END IF;
 ELSE RAISE EXCEPTION 'Choose cancel or refund'; END IF;
 INSERT INTO public.salon_refunds(business_id, request_id, payment_id, action, amount_jmd, method, reason, actor_id)
 VALUES (pay.business_id, p_request_id, pay.id, p_action, amt, CASE WHEN p_action = 'refunded' THEN p_method END, why, p_actor)
 RETURNING id INTO result;
 UPDATE public.salon_payments SET status = p_action, status_changed_by = p_actor, status_changed_at = now(), status_reason = why
 WHERE id = pay.id;
 INSERT INTO public.business_change_log(business_id, record_table, record_id, action, before, after, reason, actor_id)
 VALUES (pay.business_id, 'salon_payments', pay.id, p_action, to_jsonb(pay),
  (SELECT to_jsonb(p) FROM public.salon_payments p WHERE p.id = pay.id), why, p_actor);
 RETURN result;
END; $$;

-- ── Collections: a calendar day, Monday–Sunday week or calendar month ───────
-- The salon day ends at midnight Jamaica time (day_end_hour 0). Jamaica has
-- no daylight saving. A period is [start, end): a payment exactly at midnight
-- belongs to the new day.
CREATE FUNCTION public.business_period_bounds(p_business uuid, p_period text, p_day date)
RETURNS TABLE (period_start timestamptz, period_end timestamptz, first_day date, last_day date)
LANGUAGE sql STABLE SET search_path = public AS $$
 WITH d AS (
  SELECT CASE p_period WHEN 'day' THEN p_day WHEN 'week' THEN date_trunc('week', p_day::timestamp)::date
   WHEN 'month' THEN date_trunc('month', p_day::timestamp)::date END AS f,
   CASE p_period WHEN 'day' THEN p_day + 1 WHEN 'week' THEN date_trunc('week', p_day::timestamp)::date + 7
   WHEN 'month' THEN (date_trunc('month', p_day::timestamp) + interval '1 month')::date END AS t
 )
 SELECT ((d.f::timestamp + make_interval(hours => b.day_end_hour)) AT TIME ZONE 'America/Jamaica'),
  ((d.t::timestamp + make_interval(hours => b.day_end_hour)) AT TIME ZONE 'America/Jamaica'), d.f, d.t - 1
 FROM d, public.businesses b WHERE b.id = p_business AND d.f IS NOT NULL;
$$;

-- Rows: one 'total', one per service, one per stylist. Cancelled payments are
-- left out. Refunds are shown apart, in the period the money was given back.
CREATE FUNCTION public.salon_collections(p_business uuid, p_period text, p_day date)
RETURNS TABLE (dimension text, key uuid, label text, payments integer, cash_jmd bigint, bank_jmd bigint, collected_jmd bigint, refunded_jmd bigint)
LANGUAGE sql STABLE SET search_path = public AS $$
 WITH b AS (SELECT * FROM public.business_period_bounds(p_business, p_period, p_day)),
 pay AS (
  SELECT p.service_id, p.stylist_id, p.amount_jmd, p.payment_method FROM public.salon_payments p, b
  WHERE p.business_id = p_business AND p.status <> 'cancelled' AND p.paid_at >= b.period_start AND p.paid_at < b.period_end),
 ref AS (
  SELECT p.service_id, p.stylist_id, r.amount_jmd FROM public.salon_refunds r JOIN public.salon_payments p ON p.id = r.payment_id, b
  WHERE r.business_id = p_business AND r.action = 'refunded' AND r.created_at >= b.period_start AND r.created_at < b.period_end),
 lines AS (
  SELECT 'total'::text AS dim, NULL::uuid AS k, amount_jmd AS amt, payment_method AS m, 0 AS refund FROM pay
  UNION ALL SELECT 'service', service_id, amount_jmd, payment_method, 0 FROM pay
  UNION ALL SELECT 'stylist', stylist_id, amount_jmd, payment_method, 0 FROM pay
  UNION ALL SELECT 'total', NULL, 0, NULL, amount_jmd FROM ref
  UNION ALL SELECT 'service', service_id, 0, NULL, amount_jmd FROM ref
  UNION ALL SELECT 'stylist', stylist_id, 0, NULL, amount_jmd FROM ref)
 SELECT l.dim, l.k,
  CASE l.dim WHEN 'total' THEN 'All services'
   WHEN 'service' THEN (SELECT name FROM public.salon_services WHERE id = l.k)
   ELSE COALESCE((SELECT display_name FROM public.business_staff WHERE user_id = l.k AND business_id = p_business), 'Stylist') END,
  count(*) FILTER (WHERE l.m IS NOT NULL)::int,
  COALESCE(sum(l.amt) FILTER (WHERE l.m = 'cash'), 0)::bigint,
  COALESCE(sum(l.amt) FILTER (WHERE l.m = 'bank_transfer'), 0)::bigint,
  COALESCE(sum(l.amt), 0)::bigint,
  COALESCE(sum(l.refund), 0)::bigint
 FROM lines l GROUP BY l.dim, l.k
 UNION ALL
 SELECT 'total', NULL, 'All services', 0, 0, 0, 0, 0
 WHERE NOT EXISTS (SELECT 1 FROM pay) AND NOT EXISTS (SELECT 1 FROM ref) AND EXISTS (SELECT 1 FROM b);
$$;

-- Server-only, like the till and report functions.
REVOKE ALL ON FUNCTION public.salon_save_service(uuid, uuid, uuid, text, text, text, integer, boolean, integer, text),
 public.salon_record_payment(uuid, uuid, uuid, uuid, uuid, integer, text, text, boolean),
 public.salon_correct_payment(uuid, uuid, uuid, text, integer, text, text),
 public.business_period_bounds(uuid, text, date), public.salon_collections(uuid, text, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.salon_save_service(uuid, uuid, uuid, text, text, text, integer, boolean, integer, text),
 public.salon_record_payment(uuid, uuid, uuid, uuid, uuid, integer, text, text, boolean),
 public.salon_correct_payment(uuid, uuid, uuid, text, integer, text, text),
 public.business_period_bounds(uuid, text, date), public.salon_collections(uuid, text, date) TO service_role;
REVOKE ALL ON FUNCTION public.record_business_is_bar(), public.record_business_is_salon(), public.record_is_kept(),
 public.salon_payment_only_status_changes() FROM PUBLIC, anon, authenticated;
COMMIT;
