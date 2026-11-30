BEGIN;
-- Stage 2 of docs/plans/2026-11-29-three-business-expansion-plan.md:
-- each bar keeps its own menu, prices and stock; the owner can copy common
-- items from one bar to another; no gaming where a business does not allow it.
--
-- Additive only. Adds one column, one index, check triggers and new
-- functions. No existing table, column, value or function is changed, so the
-- current live code keeps working if this is applied first.
-- Undo: supabase/rollbacks/20261130000001_bar_menus_per_business.down.sql
--
-- "Same product, different price and stock" means each bar has its own menu
-- rows (Fola's lager is a separate row from Flames' lager). The till already
-- takes price and stock from the item's own row and refuses another bar's
-- item, so a sale or restock at one bar never touches the other.
-- Sale lines keep the price and cost saved at the moment of sale
-- (pos_tab_items.price_jmd / cost_jmd), so later menu price changes never
-- alter history.

-- ── Where a copied item came from; one copy per source item per bar ──────────
ALTER TABLE public.pos_items ADD COLUMN copied_from_item_id uuid REFERENCES public.pos_items(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX pos_items_one_copy_per_business ON public.pos_items (business_id, copied_from_item_id)
 WHERE copied_from_item_id IS NOT NULL;

-- ── Menu item rules per business ─────────────────────────────────────────────
-- Menu items belong to a bar; Game Time only where gaming is allowed; a bottle
-- and its shots in the same business; a copy comes from another business.
CREATE FUNCTION public.pos_item_business_rules() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE b public.businesses; other uuid;
BEGIN
 SELECT * INTO b FROM public.businesses WHERE id = NEW.business_id;
 IF NOT FOUND OR b.kind <> 'bar' THEN RAISE EXCEPTION 'Menu items belong to a bar'; END IF;
 IF NEW.category = 'game_time' AND NOT b.allows_gaming THEN
  RAISE EXCEPTION 'Gaming is not offered at this business';
 END IF;
 IF NEW.bottle_parent_id IS NOT NULL THEN
  SELECT business_id INTO other FROM public.pos_items WHERE id = NEW.bottle_parent_id;
  IF other IS DISTINCT FROM NEW.business_id THEN
   RAISE EXCEPTION 'A bottle and its shots must belong to the same business';
  END IF;
 END IF;
 IF NEW.copied_from_item_id IS NOT NULL AND (TG_OP = 'INSERT' OR NEW.copied_from_item_id IS DISTINCT FROM OLD.copied_from_item_id) THEN
  SELECT business_id INTO other FROM public.pos_items WHERE id = NEW.copied_from_item_id;
  IF other IS NULL OR other = NEW.business_id THEN
   RAISE EXCEPTION 'A copied item must come from another business';
  END IF;
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER pos_items_business_rules BEFORE INSERT OR UPDATE OF category, bottle_parent_id, copied_from_item_id, business_id
 ON public.pos_items FOR EACH ROW EXECUTE FUNCTION public.pos_item_business_rules();

-- A Game Time line can never be sold where gaming is not allowed. (Such items
-- cannot exist there, and the till refuses another bar's item; this repeats
-- the rule at the line itself.) Runs after pos_tab_items_business sets the
-- line's business from its tab (triggers run in name order).
CREATE FUNCTION public.pos_tab_item_gaming_allowed() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF NEW.pos_item_id IS NOT NULL
  AND EXISTS (SELECT 1 FROM public.pos_items WHERE id = NEW.pos_item_id AND category = 'game_time')
  AND NOT EXISTS (SELECT 1 FROM public.businesses WHERE id = NEW.business_id AND allows_gaming) THEN
  RAISE EXCEPTION 'Gaming is not offered at this business';
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER pos_tab_items_gaming_allowed BEFORE INSERT ON public.pos_tab_items
 FOR EACH ROW EXECUTE FUNCTION public.pos_tab_item_gaming_allowed();

-- A game session's linked tab line (stage 1 review note 3) must be a Game Time
-- line on a tab of the same business.
CREATE FUNCTION public.game_session_tab_item_matches() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF NEW.tab_item_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM public.pos_tab_items l JOIN public.pos_items i ON i.id = l.pos_item_id
  WHERE l.id = NEW.tab_item_id AND l.business_id = NEW.business_id AND i.category = 'game_time') THEN
  RAISE EXCEPTION 'The linked tab line must be Game Time on a tab at this business';
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER game_sessions_tab_item_matches BEFORE INSERT OR UPDATE OF tab_item_id ON public.game_sessions
 FOR EACH ROW EXECUTE FUNCTION public.game_session_tab_item_matches();

-- ── Owner action: copy common menu items from one bar to another ────────────
-- Copies name, category, section, description, sort order, bottle settings,
-- reorder level, and price and cost as starting values. Stock starts at 0, or
-- stays "not tracked" when the source is not tracked. No tabs, sales, voids,
-- restocks or regulars are copied. Game Time is skipped where gaming is not
-- allowed. A bottle's stock item is copied with it, and the copy links to the
-- copied stock item. Items already copied to the target are skipped, so
-- repeating the copy adds nothing. Returns how many items were created.
CREATE FUNCTION public.bar_copy_items(p_actor uuid, p_source uuid, p_target uuid, p_item_ids uuid[]) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE tgt public.businesses; ids uuid[]; created int := 0; n int;
BEGIN
 IF p_actor IS NULL OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_actor AND role = 'admin') THEN
  RAISE EXCEPTION 'Only the owner can copy menu items';
 END IF;
 IF p_source IS NULL OR p_target IS NULL OR p_source = p_target THEN RAISE EXCEPTION 'Choose two different bars'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.businesses WHERE id = p_source AND kind = 'bar') THEN RAISE EXCEPTION 'Not a bar'; END IF;
 SELECT * INTO tgt FROM public.businesses WHERE id = p_target AND kind = 'bar';
 IF NOT FOUND THEN RAISE EXCEPTION 'Not a bar'; END IF;
 -- One copy at a time per target bar, so two taps cannot race past the duplicate check.
 PERFORM pg_advisory_xact_lock(hashtextextended('bar_copy_items:' || p_target::text, 0));

 ids := ARRAY(SELECT id FROM public.pos_items WHERE business_id = p_source AND id = ANY(COALESCE(p_item_ids, '{}'))
  AND (category <> 'game_time' OR tgt.allows_gaming));
 ids := ids || ARRAY(SELECT bottle_parent_id FROM public.pos_items WHERE id = ANY(ids) AND bottle_parent_id IS NOT NULL);

 -- Stock items first (no parent), then the bottles that draw on them.
 INSERT INTO public.pos_items(name, category, price_jmd, cost_jmd, description, is_active, sort_order, stock_quantity,
  reorder_level, bottle_group, bottle_yield, menu_section, business_id, copied_from_item_id)
 SELECT s.name, s.category, s.price_jmd, s.cost_jmd, s.description, s.is_active, s.sort_order,
  CASE WHEN s.stock_quantity IS NULL THEN NULL ELSE 0 END, s.reorder_level, s.bottle_group, s.bottle_yield,
  s.menu_section, p_target, s.id
 FROM public.pos_items s
 WHERE s.id = ANY(ids) AND s.bottle_parent_id IS NULL
  AND NOT EXISTS (SELECT 1 FROM public.pos_items c WHERE c.business_id = p_target AND c.copied_from_item_id = s.id)
 ON CONFLICT DO NOTHING;
 GET DIAGNOSTICS n = ROW_COUNT; created := created + n;

 INSERT INTO public.pos_items(name, category, price_jmd, cost_jmd, description, is_active, sort_order, stock_quantity,
  reorder_level, bottle_group, bottle_yield, menu_section, business_id, copied_from_item_id, bottle_parent_id)
 SELECT s.name, s.category, s.price_jmd, s.cost_jmd, s.description, s.is_active, s.sort_order,
  CASE WHEN s.stock_quantity IS NULL THEN NULL ELSE 0 END, s.reorder_level, s.bottle_group, s.bottle_yield,
  s.menu_section, p_target, s.id, parent.id
 FROM public.pos_items s
 JOIN public.pos_items parent ON parent.business_id = p_target AND parent.copied_from_item_id = s.bottle_parent_id
 WHERE s.id = ANY(ids) AND s.bottle_parent_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM public.pos_items c WHERE c.business_id = p_target AND c.copied_from_item_id = s.id)
 ON CONFLICT DO NOTHING;
 GET DIAGNOSTICS n = ROW_COUNT; created := created + n;
 RETURN created;
END; $$;

-- ── Sales figures for one business, comps on their own line ─────────────────
-- Same shapes as the existing bar_sales_* functions (which stay unchanged for
-- the current live code), filtered to one business. Frank's decision of
-- 29 November: comps are "given free", not sales, so the category and item
-- figures leave comp tabs out. The payment summary still returns the comp row,
-- and the page shows it on its own line.
CREATE FUNCTION public.bar_sales_payment_summary_for(p_business uuid, p_start timestamptz)
RETURNS TABLE (payment_method text, tab_count int, revenue_jmd bigint)
LANGUAGE sql STABLE SET search_path = public AS $$
 SELECT COALESCE(t.payment_method, 'unknown'), COUNT(*)::int, SUM(COALESCE(t.total_jmd, 0))::bigint
 FROM public.pos_tabs t
 WHERE t.business_id = p_business AND t.status = 'closed' AND (p_start IS NULL OR t.closed_at >= p_start)
 GROUP BY COALESCE(t.payment_method, 'unknown');
$$;
CREATE FUNCTION public.bar_sales_by_category_for(p_business uuid, p_start timestamptz)
RETURNS TABLE (category text, qty bigint, revenue_jmd bigint, cost_jmd bigint)
LANGUAGE sql STABLE SET search_path = public AS $$
 SELECT COALESCE(pi.category, 'other'), SUM(COALESCE(ti.quantity, 1))::bigint,
  SUM(COALESCE(ti.price_jmd, 0) * COALESCE(ti.quantity, 1))::bigint,
  SUM(COALESCE(ti.cost_jmd, 0) * COALESCE(ti.quantity, 1))::bigint
 FROM public.pos_tab_items ti
 JOIN public.pos_tabs t ON t.id = ti.tab_id
 LEFT JOIN public.pos_items pi ON pi.id = ti.pos_item_id
 WHERE t.business_id = p_business AND t.status = 'closed' AND t.payment_method IS DISTINCT FROM 'comp'
  AND (p_start IS NULL OR t.closed_at >= p_start)
 GROUP BY COALESCE(pi.category, 'other');
$$;
CREATE FUNCTION public.bar_sales_top_items_for(p_business uuid, p_start timestamptz, p_limit int DEFAULT 10)
RETURNS TABLE (name text, category text, qty bigint, revenue_jmd bigint, cost_jmd bigint)
LANGUAGE sql STABLE SET search_path = public AS $$
 SELECT ti.name, MIN(COALESCE(pi.category, 'other')), SUM(COALESCE(ti.quantity, 1))::bigint,
  SUM(COALESCE(ti.price_jmd, 0) * COALESCE(ti.quantity, 1))::bigint,
  SUM(COALESCE(ti.cost_jmd, 0) * COALESCE(ti.quantity, 1))::bigint AS cost_jmd
 FROM public.pos_tab_items ti
 JOIN public.pos_tabs t ON t.id = ti.tab_id
 LEFT JOIN public.pos_items pi ON pi.id = ti.pos_item_id
 WHERE t.business_id = p_business AND t.status = 'closed' AND t.payment_method IS DISTINCT FROM 'comp'
  AND (p_start IS NULL OR t.closed_at >= p_start)
 GROUP BY ti.name
 ORDER BY 4 DESC
 LIMIT p_limit;
$$;

-- Server-only, like the existing till and report functions.
REVOKE ALL ON FUNCTION public.bar_copy_items(uuid, uuid, uuid, uuid[]),
 public.bar_sales_payment_summary_for(uuid, timestamptz), public.bar_sales_by_category_for(uuid, timestamptz),
 public.bar_sales_top_items_for(uuid, timestamptz, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bar_copy_items(uuid, uuid, uuid, uuid[]),
 public.bar_sales_payment_summary_for(uuid, timestamptz), public.bar_sales_by_category_for(uuid, timestamptz),
 public.bar_sales_top_items_for(uuid, timestamptz, int) TO service_role;
REVOKE ALL ON FUNCTION public.pos_item_business_rules(), public.pos_tab_item_gaming_allowed(),
 public.game_session_tab_item_matches() FROM PUBLIC, anon, authenticated;
COMMIT;
