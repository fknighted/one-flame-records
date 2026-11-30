BEGIN;
-- Stage 4 of docs/plans/2026-11-29-three-business-expansion-plan.md:
-- cash movements, closing counts and reports, per business, each on its own
-- trading day.
--
-- Trading days (already in businesses.day_end_hour, used by
-- business_trading_date and business_period_bounds): the bars run 5 a.m. to
-- just before 5 a.m. Jamaica time, the salon midnight to midnight. Weeks run
-- Monday to Sunday and months are calendar months, each built from that
-- business's own trading days (Frank, 29 November).
--
-- Money rules:
--  * Money counts by payment time (pos_tabs.closed_at, salon_payments.paid_at).
--  * The opening float is never income. Cash expenses never reduce sales and
--    are deducted from the drawer once, as cash movements. Restocks recorded
--    on the stock screen are not cash movements and never touch the drawer.
--  * Expected closing cash = opening float + cash collected + cash tips
--    + cash added - cash removed - cash refunds.
--  * Cash tips (Frank, 29 November): tips on cash and comp tabs are counted in
--    the drawer on their own line (the till takes no other method); tips paid
--    out to staff are recorded as cash removed.
--  * Gaming money is counted once, through the Game Time line on a paid tab;
--    a game session's list price is never added as money.
--  * Salon refunds are reported apart from collections, so the drawer
--    subtracts cash refunds given back that day.
--  * Reopening a closed count is owner only (Frank, 29 November), and keeps
--    who, when and why.
--
-- Every new entry carries a one-time request number held unique by the
-- database, so a repeated tap records once. Entries are never edited or
-- deleted: a mistake is cancelled with who, when and why; a count is reopened
-- by the owner, and the old count is kept.
--
-- Additive only: new tables and functions. Undo:
-- supabase/rollbacks/20261130000004_cash_and_reports.down.sql (deliberately
-- outside supabase/migrations/, so no tool runs it).

-- ── Helpers ─────────────────────────────────────────────────────────────────
-- The signed-in person may read this business's records (bar or salon).
CREATE FUNCTION public.has_cash_access(p_business uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT public.has_business_access(p_business, (SELECT kind FROM public.businesses WHERE id = p_business));
$$;

-- Raises unless this person may record cash for this business on this trading
-- day: staff for the current or the previous trading day (a late count after
-- the day ended), the owner for any day that has started.
CREATE FUNCTION public.cash_check_actor_day(p_actor uuid, p_business uuid, p_date date) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE k text; is_owner boolean; today date;
BEGIN
 SELECT kind INTO k FROM public.businesses WHERE id = p_business;
 IF k IS NULL OR p_actor IS NULL OR NOT public.actor_has_business_access(p_actor, p_business, k) THEN
  RAISE EXCEPTION 'No access to this business';
 END IF;
 is_owner := EXISTS (SELECT 1 FROM public.profiles WHERE id = p_actor AND role = 'admin');
 today := public.business_trading_date(p_business, now());
 IF p_date IS NULL OR p_date > today THEN RAISE EXCEPTION 'That trading day has not started yet'; END IF;
 IF NOT is_owner AND p_date < today - 1 THEN RAISE EXCEPTION 'Only the owner can record cash for an earlier day'; END IF;
 RETURN is_owner;
END; $$;

-- ── Cash days: one per business per trading day, with the opening float ────
CREATE TABLE public.cash_days (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 business_id uuid NOT NULL REFERENCES public.businesses(id),
 trading_date date NOT NULL,
 request_id uuid NOT NULL UNIQUE,
 opening_float_jmd integer NOT NULL CHECK (opening_float_jmd >= 0),
 -- The previous counted closing cash, shown as the suggestion at the time.
 suggested_float_jmd integer CHECK (suggested_float_jmd IS NULL OR suggested_float_jmd >= 0),
 float_note text CHECK (float_note IS NULL OR length(float_note) <= 500),
 opened_by uuid NOT NULL REFERENCES public.profiles(id),
 opened_at timestamptz NOT NULL DEFAULT now(),
 float_corrected_by uuid REFERENCES public.profiles(id),
 float_corrected_at timestamptz,
 float_correction_reason text CHECK (float_correction_reason IS NULL OR length(float_correction_reason) <= 500),
 UNIQUE (business_id, trading_date)
);

-- ── Cash movements: expenses, supplies, handovers, tips paid out, cash added ─
CREATE TABLE public.cash_movements (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 business_id uuid NOT NULL REFERENCES public.businesses(id),
 cash_day_id uuid NOT NULL REFERENCES public.cash_days(id) ON DELETE RESTRICT,
 trading_date date NOT NULL,
 request_id uuid NOT NULL UNIQUE,
 kind text NOT NULL CHECK (kind IN ('expense','supplies','owner_handover','other_removal','tips_paid_out','cash_added')),
 amount_jmd integer NOT NULL CHECK (amount_jmd > 0),
 reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 3 AND 500),
 entered_by uuid NOT NULL REFERENCES public.profiles(id),
 occurred_at timestamptz NOT NULL DEFAULT now(),
 cancelled_by uuid REFERENCES public.profiles(id),
 cancelled_at timestamptz,
 cancel_reason text CHECK (cancel_reason IS NULL OR length(cancel_reason) <= 500),
 CONSTRAINT cash_movements_cancel_has_who_why CHECK ((cancelled_at IS NULL AND cancelled_by IS NULL AND cancel_reason IS NULL)
  OR (cancelled_at IS NOT NULL AND cancelled_by IS NOT NULL AND length(btrim(COALESCE(cancel_reason, ''))) >= 3))
);
CREATE INDEX cash_movements_business_day_idx ON public.cash_movements (business_id, trading_date);

-- ── Closing counts: kept for ever; a reopened count is marked, not removed ──
CREATE TABLE public.cash_counts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 business_id uuid NOT NULL REFERENCES public.businesses(id),
 cash_day_id uuid NOT NULL REFERENCES public.cash_days(id) ON DELETE RESTRICT,
 trading_date date NOT NULL,
 request_id uuid NOT NULL UNIQUE,
 counted_jmd integer NOT NULL CHECK (counted_jmd >= 0),
 -- Worked out by the database at the moment of counting.
 expected_jmd integer NOT NULL,
 difference_jmd integer NOT NULL,
 breakdown jsonb NOT NULL,
 note text CHECK (note IS NULL OR length(note) <= 500),
 counted_by uuid NOT NULL REFERENCES public.profiles(id),
 counted_at timestamptz NOT NULL DEFAULT now(),
 reopened_by uuid REFERENCES public.profiles(id),
 reopened_at timestamptz,
 reopen_reason text CHECK (reopen_reason IS NULL OR length(reopen_reason) <= 500),
 CONSTRAINT cash_counts_difference CHECK (difference_jmd = counted_jmd - expected_jmd),
 CONSTRAINT cash_counts_reopen_has_who_why CHECK ((reopened_at IS NULL AND reopened_by IS NULL AND reopen_reason IS NULL)
  OR (reopened_at IS NOT NULL AND reopened_by IS NOT NULL AND length(btrim(COALESCE(reopen_reason, ''))) >= 3))
);
-- At most one standing count per day: the day is closed while it exists.
CREATE UNIQUE INDEX cash_counts_one_standing ON public.cash_counts (cash_day_id) WHERE reopened_at IS NULL;
CREATE INDEX cash_counts_business_day_idx ON public.cash_counts (business_id, trading_date);

-- ── Records are kept: only the correction fields change, once ───────────────
CREATE FUNCTION public.cash_days_only_float_changes() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE f text[] := ARRAY['opening_float_jmd','float_corrected_by','float_corrected_at','float_correction_reason'];
BEGIN
 IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'This record is kept; record a correction instead'; END IF;
 IF (to_jsonb(NEW) - f) IS DISTINCT FROM (to_jsonb(OLD) - f) THEN
  RAISE EXCEPTION 'A cash day cannot be edited; record a correction instead';
 END IF;
 -- Every change of the float is a new correction: a new time, with who and why.
 IF NEW.opening_float_jmd IS DISTINCT FROM OLD.opening_float_jmd AND (NEW.float_corrected_at IS NULL
  OR NEW.float_corrected_at IS NOT DISTINCT FROM OLD.float_corrected_at
  OR NEW.float_corrected_by IS NULL OR length(btrim(COALESCE(NEW.float_correction_reason, ''))) < 3) THEN
  RAISE EXCEPTION 'A float correction needs who, when and why';
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER cash_days_kept BEFORE UPDATE OR DELETE ON public.cash_days
 FOR EACH ROW EXECUTE FUNCTION public.cash_days_only_float_changes();

CREATE FUNCTION public.cash_movements_only_cancel() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE f text[] := ARRAY['cancelled_by','cancelled_at','cancel_reason'];
BEGIN
 IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'This record is kept; record a correction instead'; END IF;
 IF (to_jsonb(NEW) - f) IS DISTINCT FROM (to_jsonb(OLD) - f) THEN
  RAISE EXCEPTION 'A cash entry cannot be edited; cancel it and record it again';
 END IF;
 IF OLD.cancelled_at IS NOT NULL THEN RAISE EXCEPTION 'This entry was already cancelled'; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER cash_movements_kept BEFORE UPDATE OR DELETE ON public.cash_movements
 FOR EACH ROW EXECUTE FUNCTION public.cash_movements_only_cancel();

CREATE FUNCTION public.cash_counts_only_reopen() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE f text[] := ARRAY['reopened_by','reopened_at','reopen_reason'];
BEGIN
 IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'This record is kept; record a correction instead'; END IF;
 IF (to_jsonb(NEW) - f) IS DISTINCT FROM (to_jsonb(OLD) - f) THEN
  RAISE EXCEPTION 'A cash count cannot be edited; the owner can reopen the day';
 END IF;
 IF OLD.reopened_at IS NOT NULL THEN RAISE EXCEPTION 'This count was already reopened'; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER cash_counts_kept BEFORE UPDATE OR DELETE ON public.cash_counts
 FOR EACH ROW EXECUTE FUNCTION public.cash_counts_only_reopen();

-- ── Database access rules: read your own businesses; writes are server-only ─
ALTER TABLE public.cash_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_counts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cash_days, public.cash_movements, public.cash_counts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.cash_days, public.cash_movements, public.cash_counts TO authenticated;
GRANT ALL ON public.cash_days, public.cash_movements, public.cash_counts TO service_role;
CREATE POLICY cash_days_business_read ON public.cash_days FOR SELECT TO authenticated USING (public.has_cash_access(business_id));
CREATE POLICY cash_movements_business_read ON public.cash_movements FOR SELECT TO authenticated USING (public.has_cash_access(business_id));
CREATE POLICY cash_counts_business_read ON public.cash_counts FOR SELECT TO authenticated USING (public.has_cash_access(business_id));

-- ── One trading day's drawer: what should be there ──────────────────────────
CREATE FUNCTION public.cash_day_figures(p_business uuid, p_date date)
RETURNS TABLE (business_id uuid, trading_date date, period_start timestamptz, period_end timestamptz,
 cash_day_id uuid, has_float boolean, opening_float_jmd bigint, cash_sales_jmd bigint, cash_tips_jmd bigint,
 cash_added_jmd bigint, expenses_jmd bigint, supplies_jmd bigint, owner_handover_jmd bigint, other_removal_jmd bigint,
 tips_paid_out_jmd bigint, cash_removed_jmd bigint, cash_refunds_jmd bigint, expected_jmd bigint,
 is_closed boolean, count_id uuid, counted_jmd bigint, counted_expected_jmd bigint, difference_jmd bigint)
LANGUAGE sql STABLE SET search_path = public AS $$
 WITH b AS (SELECT * FROM public.business_period_bounds(p_business, 'day', p_date)),
 bar AS (
  SELECT COALESCE(sum(t.total_jmd) FILTER (WHERE t.payment_method = 'cash'), 0)::bigint AS sales,
   COALESCE(sum(t.tip_jmd) FILTER (WHERE t.payment_method IN ('cash','comp')), 0)::bigint AS tips
  FROM public.pos_tabs t, b
  WHERE t.business_id = p_business AND t.status = 'closed' AND t.closed_at >= b.period_start AND t.closed_at < b.period_end),
 salon AS (
  SELECT COALESCE(sum(p.amount_jmd), 0)::bigint AS sales FROM public.salon_payments p, b
  WHERE p.business_id = p_business AND p.status <> 'cancelled' AND p.payment_method = 'cash'
   AND p.paid_at >= b.period_start AND p.paid_at < b.period_end),
 refunds AS (
  SELECT COALESCE(sum(r.amount_jmd), 0)::bigint AS amt FROM public.salon_refunds r, b
  WHERE r.business_id = p_business AND r.action = 'refunded' AND r.method = 'cash'
   AND r.created_at >= b.period_start AND r.created_at < b.period_end),
 mv AS (
  SELECT COALESCE(sum(m.amount_jmd) FILTER (WHERE m.kind = 'cash_added'), 0)::bigint AS added,
   COALESCE(sum(m.amount_jmd) FILTER (WHERE m.kind = 'expense'), 0)::bigint AS expense,
   COALESCE(sum(m.amount_jmd) FILTER (WHERE m.kind = 'supplies'), 0)::bigint AS supplies,
   COALESCE(sum(m.amount_jmd) FILTER (WHERE m.kind = 'owner_handover'), 0)::bigint AS handover,
   COALESCE(sum(m.amount_jmd) FILTER (WHERE m.kind = 'other_removal'), 0)::bigint AS other,
   COALESCE(sum(m.amount_jmd) FILTER (WHERE m.kind = 'tips_paid_out'), 0)::bigint AS tips_out
  FROM public.cash_movements m
  WHERE m.business_id = p_business AND m.trading_date = p_date AND m.cancelled_at IS NULL),
 d AS (SELECT * FROM public.cash_days WHERE cash_days.business_id = p_business AND cash_days.trading_date = p_date),
 c AS (SELECT * FROM public.cash_counts WHERE cash_counts.business_id = p_business AND cash_counts.trading_date = p_date AND reopened_at IS NULL),
 f AS (
  SELECT b.period_start, b.period_end, d.id AS day_id, d.id IS NOT NULL AS has_float,
   COALESCE(d.opening_float_jmd, 0)::bigint AS opening, bar.sales + salon.sales AS sales, bar.tips,
   mv.*, mv.expense + mv.supplies + mv.handover + mv.other + mv.tips_out AS removed, refunds.amt AS refunds,
   c.id AS count_id, c.counted_jmd, c.expected_jmd AS counted_expected, c.difference_jmd
  FROM b CROSS JOIN bar CROSS JOIN salon CROSS JOIN refunds CROSS JOIN mv LEFT JOIN d ON true LEFT JOIN c ON true)
 SELECT p_business, p_date, f.period_start, f.period_end, f.day_id, f.has_float, f.opening, f.sales, f.tips,
  f.added, f.expense, f.supplies, f.handover, f.other, f.tips_out, f.removed, f.refunds,
  f.opening + f.sales + f.tips + f.added - f.removed - f.refunds,
  f.count_id IS NOT NULL, f.count_id, f.counted_jmd::bigint, f.counted_expected::bigint, f.difference_jmd::bigint
 FROM f;
$$;

-- ── Staff or owner: record the opening float for a trading day ──────────────
CREATE FUNCTION public.cash_open_day(p_request_id uuid, p_actor uuid, p_business uuid, p_date date,
 p_float integer, p_note text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE existing public.cash_days; suggestion integer; result uuid;
BEGIN
 IF p_request_id IS NULL OR p_actor IS NULL OR p_business IS NULL THEN RAISE EXCEPTION 'Missing cash entry identity'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('cash_day:' || p_business::text || ':' || COALESCE(p_date::text, ''), 0));
 SELECT * INTO existing FROM public.cash_days WHERE request_id = p_request_id;
 IF FOUND THEN
  IF existing.business_id <> p_business OR existing.trading_date IS DISTINCT FROM p_date
   OR existing.opened_by <> p_actor OR existing.opening_float_jmd IS DISTINCT FROM p_float THEN
   RAISE EXCEPTION 'Operation identifier was already used';
  END IF;
  RETURN existing.id;
 END IF;
 PERFORM public.cash_check_actor_day(p_actor, p_business, p_date);
 IF p_float IS NULL OR p_float < 0 THEN RAISE EXCEPTION 'Enter the opening float as whole dollars (0 or more)'; END IF;
 IF EXISTS (SELECT 1 FROM public.cash_days WHERE business_id = p_business AND trading_date = p_date) THEN
  RAISE EXCEPTION 'The opening float for this day is already recorded';
 END IF;
 SELECT c.counted_jmd INTO suggestion FROM public.cash_counts c
 WHERE c.business_id = p_business AND c.trading_date < p_date AND c.reopened_at IS NULL
 ORDER BY c.trading_date DESC LIMIT 1;
 INSERT INTO public.cash_days(business_id, trading_date, request_id, opening_float_jmd, suggested_float_jmd, float_note, opened_by)
 VALUES (p_business, p_date, p_request_id, p_float, suggestion, NULLIF(btrim(COALESCE(p_note, '')), ''), p_actor)
 RETURNING id INTO result;
 RETURN result;
END; $$;

-- ── Staff or owner: correct the opening float while the day is open ─────────
CREATE FUNCTION public.cash_correct_float(p_actor uuid, p_day uuid, p_float integer, p_reason text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE d public.cash_days; changed public.cash_days; why text := btrim(COALESCE(p_reason, ''));
BEGIN
 SELECT * INTO d FROM public.cash_days WHERE id = p_day;
 IF NOT FOUND THEN RAISE EXCEPTION 'Cash day not found'; END IF;
 -- Same per-day lock as cash_count_day, taken before the closed-day check, so a
 -- correction and a closing count for the same day can never interleave.
 PERFORM pg_advisory_xact_lock(hashtextextended('cash_day:' || d.business_id::text || ':' || COALESCE(d.trading_date::text, ''), 0));
 SELECT * INTO d FROM public.cash_days WHERE id = p_day FOR UPDATE;
 PERFORM public.cash_check_actor_day(p_actor, d.business_id, d.trading_date);
 IF EXISTS (SELECT 1 FROM public.cash_counts WHERE cash_day_id = d.id AND reopened_at IS NULL) THEN
  RAISE EXCEPTION 'This day is closed. Only the owner can reopen it';
 END IF;
 IF p_float IS NULL OR p_float < 0 THEN RAISE EXCEPTION 'Enter the opening float as whole dollars (0 or more)'; END IF;
 IF length(why) < 3 THEN RAISE EXCEPTION 'Give a short reason'; END IF;
 IF p_float = d.opening_float_jmd THEN RETURN; END IF;
 UPDATE public.cash_days SET opening_float_jmd = p_float, float_corrected_by = p_actor, float_corrected_at = now(),
  float_correction_reason = why WHERE id = d.id RETURNING * INTO changed;
 INSERT INTO public.business_change_log(business_id, record_table, record_id, action, before, after, reason, actor_id)
 VALUES (d.business_id, 'cash_days', d.id, 'float_corrected', to_jsonb(d), to_jsonb(changed), why, p_actor);
END; $$;

-- ── Staff or owner: record cash taken out of or put into the drawer ─────────
CREATE FUNCTION public.cash_record_movement(p_request_id uuid, p_actor uuid, p_business uuid, p_date date,
 p_kind text, p_amount integer, p_reason text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE existing public.cash_movements; d public.cash_days; why text := btrim(COALESCE(p_reason, '')); result uuid;
BEGIN
 IF p_request_id IS NULL OR p_actor IS NULL OR p_business IS NULL THEN RAISE EXCEPTION 'Missing cash entry identity'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('cash_day:' || p_business::text || ':' || COALESCE(p_date::text, ''), 0));
 SELECT * INTO existing FROM public.cash_movements WHERE request_id = p_request_id;
 IF FOUND THEN
  IF existing.business_id <> p_business OR existing.trading_date IS DISTINCT FROM p_date OR existing.entered_by <> p_actor
   OR existing.kind IS DISTINCT FROM p_kind OR existing.amount_jmd IS DISTINCT FROM p_amount THEN
   RAISE EXCEPTION 'Operation identifier was already used';
  END IF;
  RETURN existing.id;
 END IF;
 PERFORM public.cash_check_actor_day(p_actor, p_business, p_date);
 IF p_kind IS NULL OR p_kind NOT IN ('expense','supplies','owner_handover','other_removal','tips_paid_out','cash_added') THEN
  RAISE EXCEPTION 'Choose what the cash was for';
 END IF;
 IF p_amount IS NULL OR p_amount <= 0 THEN RAISE EXCEPTION 'Enter a positive whole-dollar amount'; END IF;
 IF length(why) < 3 THEN RAISE EXCEPTION 'Give a short reason'; END IF;
 SELECT * INTO d FROM public.cash_days WHERE business_id = p_business AND trading_date = p_date;
 IF NOT FOUND THEN RAISE EXCEPTION 'Record the opening float first'; END IF;
 IF EXISTS (SELECT 1 FROM public.cash_counts WHERE cash_day_id = d.id AND reopened_at IS NULL) THEN
  RAISE EXCEPTION 'This day is closed. Only the owner can reopen it';
 END IF;
 INSERT INTO public.cash_movements(business_id, cash_day_id, trading_date, request_id, kind, amount_jmd, reason, entered_by)
 VALUES (p_business, d.id, p_date, p_request_id, p_kind, p_amount, why, p_actor)
 RETURNING id INTO result;
 RETURN result;
END; $$;

-- ── Staff or owner: cancel a cash entry made in error (kept, with who and why) ─
CREATE FUNCTION public.cash_cancel_movement(p_actor uuid, p_movement uuid, p_reason text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE m public.cash_movements; why text := btrim(COALESCE(p_reason, ''));
BEGIN
 SELECT * INTO m FROM public.cash_movements WHERE id = p_movement;
 IF NOT FOUND THEN RAISE EXCEPTION 'Cash entry not found'; END IF;
 -- Same per-day lock as cash_count_day, taken before the closed-day check, so a
 -- cancellation and a closing count for the same day can never interleave.
 PERFORM pg_advisory_xact_lock(hashtextextended('cash_day:' || m.business_id::text || ':' || COALESCE(m.trading_date::text, ''), 0));
 SELECT * INTO m FROM public.cash_movements WHERE id = p_movement FOR UPDATE;
 PERFORM public.cash_check_actor_day(p_actor, m.business_id, m.trading_date);
 IF m.cancelled_at IS NOT NULL THEN RAISE EXCEPTION 'This entry was already cancelled'; END IF;
 IF EXISTS (SELECT 1 FROM public.cash_counts WHERE cash_day_id = m.cash_day_id AND reopened_at IS NULL) THEN
  RAISE EXCEPTION 'This day is closed. Only the owner can reopen it';
 END IF;
 IF length(why) < 3 THEN RAISE EXCEPTION 'Give a short reason'; END IF;
 UPDATE public.cash_movements SET cancelled_by = p_actor, cancelled_at = now(), cancel_reason = why WHERE id = m.id;
END; $$;

-- ── Staff or owner: count the drawer and close the day ──────────────────────
CREATE FUNCTION public.cash_count_day(p_request_id uuid, p_actor uuid, p_business uuid, p_date date,
 p_counted integer, p_note text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE existing public.cash_counts; d public.cash_days; fig record; result uuid;
BEGIN
 IF p_request_id IS NULL OR p_actor IS NULL OR p_business IS NULL THEN RAISE EXCEPTION 'Missing cash entry identity'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('cash_day:' || p_business::text || ':' || COALESCE(p_date::text, ''), 0));
 SELECT * INTO existing FROM public.cash_counts WHERE request_id = p_request_id;
 IF FOUND THEN
  IF existing.business_id <> p_business OR existing.trading_date IS DISTINCT FROM p_date OR existing.counted_by <> p_actor
   OR existing.counted_jmd IS DISTINCT FROM p_counted THEN
   RAISE EXCEPTION 'Operation identifier was already used';
  END IF;
  RETURN existing.id;
 END IF;
 PERFORM public.cash_check_actor_day(p_actor, p_business, p_date);
 IF p_counted IS NULL OR p_counted < 0 THEN RAISE EXCEPTION 'Enter the counted cash as whole dollars (0 or more)'; END IF;
 SELECT * INTO d FROM public.cash_days WHERE business_id = p_business AND trading_date = p_date;
 IF NOT FOUND THEN RAISE EXCEPTION 'Record the opening float first'; END IF;
 IF EXISTS (SELECT 1 FROM public.cash_counts WHERE cash_day_id = d.id AND reopened_at IS NULL) THEN
  RAISE EXCEPTION 'This day is already counted. Only the owner can reopen it';
 END IF;
 SELECT * INTO fig FROM public.cash_day_figures(p_business, p_date);
 INSERT INTO public.cash_counts(business_id, cash_day_id, trading_date, request_id, counted_jmd, expected_jmd,
  difference_jmd, breakdown, note, counted_by)
 VALUES (p_business, d.id, p_date, p_request_id, p_counted, fig.expected_jmd, p_counted - fig.expected_jmd,
  jsonb_build_object('opening_float_jmd', fig.opening_float_jmd, 'cash_sales_jmd', fig.cash_sales_jmd,
   'cash_tips_jmd', fig.cash_tips_jmd, 'cash_added_jmd', fig.cash_added_jmd, 'expenses_jmd', fig.expenses_jmd,
   'supplies_jmd', fig.supplies_jmd, 'owner_handover_jmd', fig.owner_handover_jmd, 'other_removal_jmd', fig.other_removal_jmd,
   'tips_paid_out_jmd', fig.tips_paid_out_jmd, 'cash_removed_jmd', fig.cash_removed_jmd, 'cash_refunds_jmd', fig.cash_refunds_jmd,
   'expected_jmd', fig.expected_jmd),
  NULLIF(btrim(COALESCE(p_note, '')), ''), p_actor)
 RETURNING id INTO result;
 RETURN result;
END; $$;

-- ── Owner only: reopen a counted day (the count is kept, marked reopened) ───
CREATE FUNCTION public.cash_reopen_day(p_actor uuid, p_business uuid, p_date date, p_reason text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.cash_counts; changed public.cash_counts; why text := btrim(COALESCE(p_reason, ''));
BEGIN
 IF p_actor IS NULL OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_actor AND role = 'admin') THEN
  RAISE EXCEPTION 'Only the owner can reopen a counted day';
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('cash_day:' || p_business::text || ':' || COALESCE(p_date::text, ''), 0));
 SELECT * INTO c FROM public.cash_counts WHERE business_id = p_business AND trading_date = p_date AND reopened_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'This day is not closed'; END IF;
 IF length(why) < 3 THEN RAISE EXCEPTION 'Give a short reason'; END IF;
 UPDATE public.cash_counts SET reopened_by = p_actor, reopened_at = now(), reopen_reason = why WHERE id = c.id RETURNING * INTO changed;
 INSERT INTO public.business_change_log(business_id, record_table, record_id, action, before, after, reason, actor_id)
 VALUES (p_business, 'cash_counts', c.id, 'reopened', to_jsonb(c), to_jsonb(changed), why, p_actor);
END; $$;

-- ── Reports: one business, one trading day, Monday–Sunday week or month ─────
-- p_day NULL means the business's current trading day. Money counts by payment
-- time. Comps are "given free", not sales. Unpaid tabs are listed apart and are
-- money still owed now, not part of the period. Expenses never reduce sales.
-- Gaming shows a session count only; its money is in the Game Time tab lines.
CREATE FUNCTION public.business_report(p_business uuid, p_period text, p_day date DEFAULT NULL)
RETURNS TABLE (business_id uuid, kind text, period_start timestamptz, period_end timestamptz, first_day date, last_day date,
 paid_count int, sales_jmd bigint, cash_sales_jmd bigint, bank_sales_jmd bigint, other_sales_jmd bigint,
 given_free_count int, given_free_jmd bigint, tips_jmd bigint, refunds_jmd bigint, cash_refunds_jmd bigint,
 expenses_jmd bigint, supplies_jmd bigint, owner_handover_jmd bigint, tips_paid_out_jmd bigint, other_removal_jmd bigint,
 cash_added_jmd bigint, cost_jmd bigint, game_sessions int, unpaid_count int, unpaid_jmd bigint)
LANGUAGE sql STABLE SET search_path = public AS $$
 WITH biz AS (SELECT * FROM public.businesses WHERE id = p_business),
 b AS (SELECT * FROM public.business_period_bounds(p_business, p_period, COALESCE(p_day, public.business_trading_date(p_business, now())))),
 tabs AS (
  SELECT count(*) FILTER (WHERE t.payment_method IS DISTINCT FROM 'comp')::int AS paid,
   COALESCE(sum(t.total_jmd) FILTER (WHERE t.payment_method IS DISTINCT FROM 'comp'), 0)::bigint AS sales,
   COALESCE(sum(t.total_jmd) FILTER (WHERE t.payment_method = 'cash'), 0)::bigint AS cash,
   COALESCE(sum(t.total_jmd) FILTER (WHERE t.payment_method IS DISTINCT FROM 'comp' AND t.payment_method IS DISTINCT FROM 'cash'), 0)::bigint AS other,
   count(*) FILTER (WHERE t.payment_method = 'comp')::int AS free_n,
   COALESCE(sum(t.total_jmd) FILTER (WHERE t.payment_method = 'comp'), 0)::bigint AS free,
   COALESCE(sum(t.tip_jmd), 0)::bigint AS tips
  FROM public.pos_tabs t, b
  WHERE t.business_id = p_business AND t.status = 'closed' AND t.closed_at >= b.period_start AND t.closed_at < b.period_end),
 cost AS (
  SELECT COALESCE(sum(COALESCE(ti.cost_jmd, 0)::bigint * COALESCE(ti.quantity, 1)), 0)::bigint AS cost
  FROM public.pos_tab_items ti JOIN public.pos_tabs t ON t.id = ti.tab_id, b
  WHERE t.business_id = p_business AND t.status = 'closed' AND t.payment_method IS DISTINCT FROM 'comp'
   AND t.closed_at >= b.period_start AND t.closed_at < b.period_end),
 salon AS (
  SELECT count(*)::int AS paid, COALESCE(sum(p.amount_jmd), 0)::bigint AS sales,
   COALESCE(sum(p.amount_jmd) FILTER (WHERE p.payment_method = 'cash'), 0)::bigint AS cash,
   COALESCE(sum(p.amount_jmd) FILTER (WHERE p.payment_method = 'bank_transfer'), 0)::bigint AS bank
  FROM public.salon_payments p, b
  WHERE p.business_id = p_business AND p.status <> 'cancelled' AND p.paid_at >= b.period_start AND p.paid_at < b.period_end),
 refunds AS (
  SELECT COALESCE(sum(r.amount_jmd), 0)::bigint AS amt, COALESCE(sum(r.amount_jmd) FILTER (WHERE r.method = 'cash'), 0)::bigint AS cash
  FROM public.salon_refunds r, b
  WHERE r.business_id = p_business AND r.action = 'refunded' AND r.created_at >= b.period_start AND r.created_at < b.period_end),
 mv AS (
  SELECT COALESCE(sum(m.amount_jmd) FILTER (WHERE m.kind = 'expense'), 0)::bigint AS expense,
   COALESCE(sum(m.amount_jmd) FILTER (WHERE m.kind = 'supplies'), 0)::bigint AS supplies,
   COALESCE(sum(m.amount_jmd) FILTER (WHERE m.kind = 'owner_handover'), 0)::bigint AS handover,
   COALESCE(sum(m.amount_jmd) FILTER (WHERE m.kind = 'tips_paid_out'), 0)::bigint AS tips_out,
   COALESCE(sum(m.amount_jmd) FILTER (WHERE m.kind = 'other_removal'), 0)::bigint AS other,
   COALESCE(sum(m.amount_jmd) FILTER (WHERE m.kind = 'cash_added'), 0)::bigint AS added
  FROM public.cash_movements m, b
  WHERE m.business_id = p_business AND m.cancelled_at IS NULL AND m.trading_date BETWEEN b.first_day AND b.last_day),
 games AS (
  SELECT count(*)::int AS n FROM public.game_sessions g, b
  WHERE g.business_id = p_business AND g.ended_at >= b.period_start AND g.ended_at < b.period_end),
 unpaid AS (
  SELECT count(*)::int AS n, COALESCE(sum(t.total_jmd), 0)::bigint AS amt FROM public.pos_tabs t
  WHERE t.business_id = p_business AND t.status IN ('open','away'))
 SELECT p_business, biz.kind, b.period_start, b.period_end, b.first_day, b.last_day,
  tabs.paid + salon.paid, tabs.sales + salon.sales, tabs.cash + salon.cash, salon.bank, tabs.other,
  tabs.free_n, tabs.free, tabs.tips, refunds.amt, refunds.cash,
  mv.expense, mv.supplies, mv.handover, mv.tips_out, mv.other, mv.added, cost.cost, games.n, unpaid.n, unpaid.amt
 FROM biz, b, tabs, cost, salon, refunds, mv, games, unpaid;
$$;

-- Sales page: the same figures as stage 2's *_for functions, for a period
-- [start, end) built from trading days. NULL start/end means open-ended.
CREATE FUNCTION public.bar_sales_payment_summary_between(p_business uuid, p_start timestamptz, p_end timestamptz)
RETURNS TABLE (payment_method text, tab_count int, revenue_jmd bigint)
LANGUAGE sql STABLE SET search_path = public AS $$
 SELECT COALESCE(t.payment_method, 'unknown'), COUNT(*)::int, SUM(COALESCE(t.total_jmd, 0))::bigint
 FROM public.pos_tabs t
 WHERE t.business_id = p_business AND t.status = 'closed'
  AND (p_start IS NULL OR t.closed_at >= p_start) AND (p_end IS NULL OR t.closed_at < p_end)
 GROUP BY COALESCE(t.payment_method, 'unknown');
$$;
CREATE FUNCTION public.bar_sales_by_category_between(p_business uuid, p_start timestamptz, p_end timestamptz)
RETURNS TABLE (category text, qty bigint, revenue_jmd bigint, cost_jmd bigint)
LANGUAGE sql STABLE SET search_path = public AS $$
 SELECT COALESCE(pi.category, 'other'), SUM(COALESCE(ti.quantity, 1))::bigint,
  SUM(COALESCE(ti.price_jmd, 0) * COALESCE(ti.quantity, 1))::bigint,
  SUM(COALESCE(ti.cost_jmd, 0) * COALESCE(ti.quantity, 1))::bigint
 FROM public.pos_tab_items ti
 JOIN public.pos_tabs t ON t.id = ti.tab_id
 LEFT JOIN public.pos_items pi ON pi.id = ti.pos_item_id
 WHERE t.business_id = p_business AND t.status = 'closed' AND t.payment_method IS DISTINCT FROM 'comp'
  AND (p_start IS NULL OR t.closed_at >= p_start) AND (p_end IS NULL OR t.closed_at < p_end)
 GROUP BY COALESCE(pi.category, 'other');
$$;
CREATE FUNCTION public.bar_sales_top_items_between(p_business uuid, p_start timestamptz, p_end timestamptz, p_limit int DEFAULT 10)
RETURNS TABLE (name text, category text, qty bigint, revenue_jmd bigint, cost_jmd bigint)
LANGUAGE sql STABLE SET search_path = public AS $$
 SELECT ti.name, MIN(COALESCE(pi.category, 'other')), SUM(COALESCE(ti.quantity, 1))::bigint,
  SUM(COALESCE(ti.price_jmd, 0) * COALESCE(ti.quantity, 1))::bigint,
  SUM(COALESCE(ti.cost_jmd, 0) * COALESCE(ti.quantity, 1))::bigint AS cost_jmd
 FROM public.pos_tab_items ti
 JOIN public.pos_tabs t ON t.id = ti.tab_id
 LEFT JOIN public.pos_items pi ON pi.id = ti.pos_item_id
 WHERE t.business_id = p_business AND t.status = 'closed' AND t.payment_method IS DISTINCT FROM 'comp'
  AND (p_start IS NULL OR t.closed_at >= p_start) AND (p_end IS NULL OR t.closed_at < p_end)
 GROUP BY ti.name
 ORDER BY 4 DESC
 LIMIT p_limit;
$$;

-- ── Server-only, like the till, salon and report functions ──────────────────
REVOKE ALL ON FUNCTION public.has_cash_access(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.has_cash_access(uuid) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.cash_check_actor_day(uuid, uuid, date), public.cash_day_figures(uuid, date),
 public.cash_open_day(uuid, uuid, uuid, date, integer, text), public.cash_correct_float(uuid, uuid, integer, text),
 public.cash_record_movement(uuid, uuid, uuid, date, text, integer, text), public.cash_cancel_movement(uuid, uuid, text),
 public.cash_count_day(uuid, uuid, uuid, date, integer, text), public.cash_reopen_day(uuid, uuid, date, text),
 public.business_report(uuid, text, date), public.bar_sales_payment_summary_between(uuid, timestamptz, timestamptz),
 public.bar_sales_by_category_between(uuid, timestamptz, timestamptz), public.bar_sales_top_items_between(uuid, timestamptz, timestamptz, int)
 FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cash_check_actor_day(uuid, uuid, date), public.cash_day_figures(uuid, date),
 public.cash_open_day(uuid, uuid, uuid, date, integer, text), public.cash_correct_float(uuid, uuid, integer, text),
 public.cash_record_movement(uuid, uuid, uuid, date, text, integer, text), public.cash_cancel_movement(uuid, uuid, text),
 public.cash_count_day(uuid, uuid, uuid, date, integer, text), public.cash_reopen_day(uuid, uuid, date, text),
 public.business_report(uuid, text, date), public.bar_sales_payment_summary_between(uuid, timestamptz, timestamptz),
 public.bar_sales_by_category_between(uuid, timestamptz, timestamptz), public.bar_sales_top_items_between(uuid, timestamptz, timestamptz, int)
 TO service_role;
REVOKE ALL ON FUNCTION public.cash_days_only_float_changes(), public.cash_movements_only_cancel(),
 public.cash_counts_only_reopen() FROM PUBLIC, anon, authenticated;
COMMIT;
