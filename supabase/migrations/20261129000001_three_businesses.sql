BEGIN;
-- Stage 1 of docs/plans/2026-11-29-three-business-expansion-plan.md:
-- three businesses, per-person per-business staff access, and a business on
-- every business-owned bar record.
--
-- Additive only. No table or column is dropped and no existing value is
-- rewritten. Each new business_id column has Flames Lounge as its fixed
-- default, so every existing row reads as Flames Lounge without being copied
-- or rewritten, and today's code (which does not know about businesses) keeps
-- writing Flames Lounge records.
--
-- Replaced access rules and functions keep their old definitions in the undo
-- script: supabase/rollbacks/20261129000001_three_businesses.down.sql
-- (deliberately outside supabase/migrations/, so no tool runs it).

-- ── Businesses ──────────────────────────────────────────────────────────────
CREATE TABLE public.businesses (
 id uuid PRIMARY KEY,
 slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]+$'),
 name text NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
 kind text NOT NULL CHECK (kind IN ('bar','salon')),
 -- The trading day ends at this Jamaica hour: 5 for the bars, 0 (midnight) for the salon.
 day_end_hour smallint NOT NULL CHECK (day_end_hour BETWEEN 0 AND 23),
 allows_gaming boolean NOT NULL DEFAULT false,
 accent_color text NOT NULL CHECK (accent_color ~ '^#[0-9A-Fa-f]{6}$'),
 sort_order smallint NOT NULL DEFAULT 0,
 created_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT businesses_gaming_only_at_bars CHECK (kind = 'bar' OR NOT allows_gaming)
);
-- Fixed, known identifiers. Code refers to the slug; the Flames identifier is
-- also the default on every business_id column below.
INSERT INTO public.businesses(id, slug, name, kind, day_end_hour, allows_gaming, accent_color, sort_order) VALUES
 ('b0000000-0000-4000-8000-000000000001','flames-lounge','Flames Lounge','bar',5,true,'#C8321F',1),
 ('b0000000-0000-4000-8000-000000000002','fola-village-bar','Fola Village Bar','bar',5,false,'#2F6B3A',2),
 ('b0000000-0000-4000-8000-000000000003','petttrice-hair-care','Petttrice Hair Care','salon',0,false,'#FFF7E6',3);

ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.businesses FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.businesses TO authenticated;
GRANT ALL ON public.businesses TO service_role;
CREATE POLICY businesses_read_signed_in ON public.businesses FOR SELECT TO authenticated USING (true);

-- ── Staff access, one row per person per business ───────────────────────────
CREATE TABLE public.business_staff (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 business_id uuid NOT NULL REFERENCES public.businesses(id),
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 job text NOT NULL CHECK (job IN ('bar_staff','stylist')),
 is_active boolean NOT NULL DEFAULT true,
 invited_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
 activated_at timestamptz,
 deactivated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
 deactivated_at timestamptz,
 deactivation_reason text CHECK (length(deactivation_reason) <= 500),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (business_id, user_id),
 CONSTRAINT business_staff_inactive_has_when CHECK (is_active OR deactivated_at IS NOT NULL)
);
CREATE INDEX business_staff_user_idx ON public.business_staff (user_id) WHERE is_active;

-- A bar row must be bar staff and a salon row a stylist.
CREATE FUNCTION public.business_staff_job_matches() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE k text;
BEGIN
 SELECT kind INTO k FROM public.businesses WHERE id = NEW.business_id;
 IF (k = 'bar' AND NEW.job <> 'bar_staff') OR (k = 'salon' AND NEW.job <> 'stylist') THEN
  RAISE EXCEPTION 'This job does not match the business';
 END IF;
 IF TG_OP = 'UPDATE' AND (NEW.user_id <> OLD.user_id OR NEW.business_id <> OLD.business_id) THEN
  RAISE EXCEPTION 'Staff access rows cannot move to another person or business';
 END IF;
 NEW.updated_at := now();
 RETURN NEW;
END; $$;
CREATE TRIGGER business_staff_job_matches BEFORE INSERT OR UPDATE ON public.business_staff
 FOR EACH ROW EXECUTE FUNCTION public.business_staff_job_matches();

ALTER TABLE public.business_staff ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.business_staff FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.business_staff TO authenticated;
GRANT ALL ON public.business_staff TO service_role;
CREATE POLICY business_staff_read_own_or_admin ON public.business_staff FOR SELECT TO authenticated
 USING (user_id = auth.uid() OR public.is_admin());

-- ── Access checks ───────────────────────────────────────────────────────────
-- Signed-in caller (database access rules): the owner after the second sign-in
-- step, or an active staff row for that business. Bar rows also need the
-- existing bar flag/role, so revoking bar access the old way still works.
CREATE FUNCTION public.has_business_access(p_business uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT public.is_admin() OR EXISTS (
  SELECT 1 FROM public.business_staff s JOIN public.profiles p ON p.id = s.user_id
  WHERE s.user_id = auth.uid() AND s.business_id = p_business AND s.is_active
   AND (s.job <> 'bar_staff' OR p.role = 'bartender' OR (p.role = 'artist' AND p.is_bartender)));
$$;
-- Named person (for the service-only till functions, which receive the actor).
-- The owner's second sign-in step is checked by the server code before these run.
CREATE FUNCTION public.actor_has_business_access(p_actor uuid, p_business uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_actor AND role = 'admin') OR EXISTS (
  SELECT 1 FROM public.business_staff s JOIN public.profiles p ON p.id = s.user_id
  WHERE s.user_id = p_actor AND s.business_id = p_business AND s.is_active
   AND (s.job <> 'bar_staff' OR p.role = 'bartender' OR (p.role = 'artist' AND p.is_bartender)));
$$;
REVOKE ALL ON FUNCTION public.actor_has_business_access(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.actor_has_business_access(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.has_business_access(uuid) TO authenticated, service_role;

-- Which trading day a moment belongs to (Jamaica has no daylight saving).
-- Created now for stage 4; nothing uses it yet.
CREATE FUNCTION public.business_trading_date(p_business uuid, p_at timestamptz) RETURNS date
LANGUAGE sql STABLE SET search_path = public AS $$
 SELECT ((p_at AT TIME ZONE 'America/Jamaica') - make_interval(hours => b.day_end_hour))::date
 FROM public.businesses b WHERE b.id = p_business;
$$;

-- ── A business on every business-owned bar record ───────────────────────────
-- A constant default is stored once in the catalogue; existing rows are not rewritten.
ALTER TABLE public.pos_items             ADD COLUMN business_id uuid NOT NULL DEFAULT 'b0000000-0000-4000-8000-000000000001' REFERENCES public.businesses(id);
ALTER TABLE public.pos_tabs              ADD COLUMN business_id uuid NOT NULL DEFAULT 'b0000000-0000-4000-8000-000000000001' REFERENCES public.businesses(id);
ALTER TABLE public.pos_tab_items         ADD COLUMN business_id uuid NOT NULL DEFAULT 'b0000000-0000-4000-8000-000000000001' REFERENCES public.businesses(id);
ALTER TABLE public.pos_voids             ADD COLUMN business_id uuid NOT NULL DEFAULT 'b0000000-0000-4000-8000-000000000001' REFERENCES public.businesses(id);
ALTER TABLE public.pos_stock_purchases   ADD COLUMN business_id uuid NOT NULL DEFAULT 'b0000000-0000-4000-8000-000000000001' REFERENCES public.businesses(id);
ALTER TABLE public.game_sessions         ADD COLUMN business_id uuid NOT NULL DEFAULT 'b0000000-0000-4000-8000-000000000001' REFERENCES public.businesses(id);
ALTER TABLE public.bar_regulars          ADD COLUMN business_id uuid NOT NULL DEFAULT 'b0000000-0000-4000-8000-000000000001' REFERENCES public.businesses(id);
ALTER TABLE public.bar_operation_receipts ADD COLUMN business_id uuid NOT NULL DEFAULT 'b0000000-0000-4000-8000-000000000001' REFERENCES public.businesses(id);
CREATE INDEX pos_items_business_idx ON public.pos_items (business_id);
CREATE INDEX pos_tabs_business_status_idx ON public.pos_tabs (business_id, status);
CREATE INDEX game_sessions_business_idx ON public.game_sessions (business_id);
CREATE INDEX bar_regulars_business_idx ON public.bar_regulars (business_id);

-- A record never moves to another business (switching business never moves a transaction).
CREATE FUNCTION public.business_id_is_fixed() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF NEW.business_id IS DISTINCT FROM OLD.business_id THEN
  RAISE EXCEPTION 'A record cannot move to another business';
 END IF;
 RETURN NEW;
END; $$;
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['pos_items','pos_tabs','pos_tab_items','pos_voids','pos_stock_purchases',
  'game_sessions','bar_regulars','bar_operation_receipts'] LOOP
  EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OF business_id ON public.%I FOR EACH ROW EXECUTE FUNCTION public.business_id_is_fixed()', t || '_business_fixed', t);
 END LOOP;
END $$;

-- Lines, voids, restocks and receipts take their business from their parent
-- record, so even today's functions (which never name a business) file them correctly.
CREATE FUNCTION public.bar_child_business() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE parent uuid; item_business uuid;
BEGIN
 -- pos_tab_items and pos_voids: the tab's business. A menu item must match it.
 SELECT business_id INTO parent FROM public.pos_tabs WHERE id = NEW.tab_id;
 IF parent IS NOT NULL THEN NEW.business_id := parent; END IF;
 IF NEW.pos_item_id IS NOT NULL THEN
  SELECT business_id INTO item_business FROM public.pos_items WHERE id = NEW.pos_item_id;
  IF item_business IS NOT NULL AND item_business <> NEW.business_id THEN
   RAISE EXCEPTION 'This item belongs to another business';
  END IF;
 END IF;
 RETURN NEW;
END; $$;
CREATE FUNCTION public.bar_purchase_business() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE parent uuid;
BEGIN
 SELECT business_id INTO parent FROM public.pos_items WHERE id = NEW.pos_item_id;
 IF parent IS NOT NULL THEN NEW.business_id := parent; END IF;
 RETURN NEW;
END; $$;
-- Receipts: tab_id holds the tab, or the item for a restock.
CREATE FUNCTION public.bar_receipt_business() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE parent uuid;
BEGIN
 SELECT business_id INTO parent FROM public.pos_tabs WHERE id = NEW.tab_id;
 IF parent IS NULL THEN SELECT business_id INTO parent FROM public.pos_items WHERE id = NEW.tab_id; END IF;
 IF parent IS NOT NULL THEN NEW.business_id := parent; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER pos_tab_items_business BEFORE INSERT ON public.pos_tab_items FOR EACH ROW EXECUTE FUNCTION public.bar_child_business();
CREATE TRIGGER pos_voids_business BEFORE INSERT ON public.pos_voids FOR EACH ROW EXECUTE FUNCTION public.bar_child_business();
CREATE TRIGGER pos_stock_purchases_business BEFORE INSERT ON public.pos_stock_purchases FOR EACH ROW EXECUTE FUNCTION public.bar_purchase_business();
CREATE TRIGGER bar_operation_receipts_business BEFORE INSERT ON public.bar_operation_receipts FOR EACH ROW EXECUTE FUNCTION public.bar_receipt_business();

-- A tab's saved regular must belong to the same business.
CREATE FUNCTION public.pos_tab_regular_same_business() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF NEW.regular_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM public.bar_regulars WHERE id = NEW.regular_id AND business_id = NEW.business_id) THEN
  RAISE EXCEPTION 'This regular belongs to another business';
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER pos_tabs_regular_business BEFORE INSERT OR UPDATE OF regular_id ON public.pos_tabs
 FOR EACH ROW EXECUTE FUNCTION public.pos_tab_regular_same_business();

-- Gaming only where the business allows it (never at Fola Village Bar or the salon).
CREATE FUNCTION public.game_session_business_allows_gaming() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.businesses WHERE id = NEW.business_id AND allows_gaming) THEN
  RAISE EXCEPTION 'Gaming is not offered at this business';
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER game_sessions_gaming_allowed BEFORE INSERT ON public.game_sessions
 FOR EACH ROW EXECUTE FUNCTION public.game_session_business_allows_gaming();

-- ── Existing staff keep exactly today's access, now filed under Flames Lounge ─
-- Every current bar-staff account (bartenders, and artists with bar access)
-- gets a Flames Lounge row: active unless the sign-in is deactivated (banned).
-- Read through to_jsonb so this also runs where auth.users has no ban column.
INSERT INTO public.business_staff(business_id, user_id, job, is_active, activated_at, deactivated_at, deactivation_reason)
SELECT 'b0000000-0000-4000-8000-000000000001', p.id, 'bar_staff', NOT banned, CASE WHEN banned THEN NULL ELSE now() END,
 CASE WHEN banned THEN now() END, CASE WHEN banned THEN 'Sign-in was already deactivated when businesses were added' END
FROM public.profiles p
JOIN LATERAL (SELECT COALESCE((to_jsonb(u)->>'banned_until')::timestamptz > now(), false) AS banned
 FROM auth.users u WHERE u.id = p.id) b ON true
WHERE p.role = 'bartender' OR (p.role = 'artist' AND p.is_bartender)
ON CONFLICT (business_id, user_id) DO NOTHING;

-- Keep the old bar flag/role and the new rows in step, so today's staff
-- screens (promote, revoke) still work before and after the new code is live.
CREATE FUNCTION public.profiles_bar_access_in_step() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE was_bar boolean; now_bar boolean;
BEGIN
 was_bar := TG_OP = 'UPDATE' AND (OLD.role = 'bartender' OR (OLD.role = 'artist' AND OLD.is_bartender));
 now_bar := NEW.role = 'bartender' OR (NEW.role = 'artist' AND NEW.is_bartender);
 -- Gaining bar access the old way (no active bar row yet) means Flames Lounge, as today.
 IF now_bar AND NOT was_bar AND NOT EXISTS (
  SELECT 1 FROM public.business_staff s JOIN public.businesses b ON b.id = s.business_id
  WHERE s.user_id = NEW.id AND b.kind = 'bar' AND s.is_active) THEN
  INSERT INTO public.business_staff(business_id, user_id, job, activated_at)
  VALUES ('b0000000-0000-4000-8000-000000000001', NEW.id, 'bar_staff', now())
  ON CONFLICT (business_id, user_id) DO UPDATE SET is_active = true, activated_at = now(),
   deactivated_by = NULL, deactivated_at = NULL, deactivation_reason = NULL;
 ELSIF was_bar AND NOT now_bar THEN
  UPDATE public.business_staff SET is_active = false, deactivated_at = COALESCE(deactivated_at, now()),
   deactivation_reason = COALESCE(deactivation_reason, 'Bar access removed')
  WHERE user_id = NEW.id AND job = 'bar_staff' AND is_active;
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER profiles_bar_access_in_step AFTER INSERT OR UPDATE OF role, is_bartender ON public.profiles
 FOR EACH ROW EXECUTE FUNCTION public.profiles_bar_access_in_step();

-- ── Database access rules: bar staff see only their businesses ───────────────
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
-- bar_regulars stays service-only (policy USING false) and bar_operation_receipts has no browser grants.

-- ── Till functions: the person must have access to the record's own business ─
-- Same signatures and bodies as 20261018000002 plus the business checks, so the
-- current live code keeps working once existing staff have their Flames rows.
CREATE OR REPLACE FUNCTION public.bar_apply_operation(p_request_id uuid, p_actor uuid, p_tab_id uuid, p_operation text, p_payload jsonb DEFAULT '{}')
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t public.pos_tabs; l public.pos_tab_items; i public.pos_items; stock public.pos_items;
 receipt public.bar_operation_receipts; qty int; units int; source_id uuid; unit_cost int; price int;
BEGIN
 IF p_request_id IS NULL OR p_actor IS NULL OR p_tab_id IS NULL THEN RAISE EXCEPTION 'Missing operation identity'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=p_actor AND (role IN ('admin','bartender') OR is_bartender)) THEN RAISE EXCEPTION 'Staff access required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_request_id::text,0));
 SELECT * INTO receipt FROM public.bar_operation_receipts WHERE request_id=p_request_id;
 IF FOUND THEN
  IF receipt.actor_id<>p_actor OR receipt.tab_id<>p_tab_id OR receipt.operation<>p_operation OR receipt.payload<>p_payload THEN RAISE EXCEPTION 'Operation identifier was already used'; END IF;
  RETURN;
 END IF;
 SELECT * INTO t FROM public.pos_tabs WHERE id=p_tab_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Tab not found'; END IF;
 IF NOT public.actor_has_business_access(p_actor, t.business_id) THEN RAISE EXCEPTION 'No access to this business'; END IF;
 IF t.status NOT IN ('open','away') THEN RAISE EXCEPTION 'Tab is already closed'; END IF;
 IF p_operation NOT IN ('close','void','reopen') AND t.status<>'open' THEN RAISE EXCEPTION 'Reopen this tab first'; END IF;
 IF p_operation='add' THEN
  SELECT * INTO i FROM public.pos_items WHERE id=(p_payload->>'item_id')::uuid FOR UPDATE;
  IF NOT FOUND OR NOT i.is_active THEN RAISE EXCEPTION 'Item is no longer available'; END IF;
  IF i.business_id<>t.business_id THEN RAISE EXCEPTION 'This item belongs to another business'; END IF;
  source_id:=COALESCE(i.bottle_parent_id,i.id);
  SELECT * INTO stock FROM public.pos_items WHERE id=source_id FOR UPDATE;
  IF stock.business_id<>t.business_id THEN RAISE EXCEPTION 'This item belongs to another business'; END IF;
  units:=CASE WHEN i.bottle_parent_id IS NULL THEN 1 ELSE stock.bottle_yield END;
  IF units IS NULL OR units<=0 THEN RAISE EXCEPTION 'Bottle is not set up for sale'; END IF;
  IF stock.stock_quantity IS NOT NULL AND (stock.stock_quantity<units OR (i.bottle_parent_id IS NOT NULL AND stock.stock_quantity<=units)) THEN RAISE EXCEPTION 'Not enough stock; keep the last bottle for shots'; END IF;
  UPDATE public.pos_items SET stock_quantity=stock_quantity-units WHERE id=source_id AND stock_quantity IS NOT NULL;
  unit_cost:=CASE WHEN i.bottle_parent_id IS NULL THEN i.cost_jmd ELSE stock.cost_jmd*units END;
  INSERT INTO public.pos_tab_items(tab_id,pos_item_id,name,price_jmd,cost_jmd,quantity,stock_source_id,stock_units)
  VALUES(p_tab_id,i.id,i.name,i.price_jmd,unit_cost,1,source_id,units);
 ELSIF p_operation='custom' THEN
  price:=(p_payload->>'price')::int;
  IF price IS NULL OR price<=0 THEN RAISE EXCEPTION 'Enter a positive whole-dollar amount'; END IF;
  INSERT INTO public.pos_tab_items(tab_id,name,price_jmd,quantity) VALUES(p_tab_id,left(COALESCE(NULLIF(p_payload->>'name',''),'Other'),200),price,1);
 ELSIF p_operation IN ('increment','decrement','remove') THEN
  SELECT * INTO l FROM public.pos_tab_items WHERE id=(p_payload->>'tab_item_id')::uuid AND tab_id=p_tab_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Item no longer exists on this tab'; END IF;
  qty:=CASE WHEN p_operation='remove' THEN l.quantity ELSE 1 END;
  units:=COALESCE(l.stock_units,1)*qty;
  IF l.stock_source_id IS NOT NULL THEN
   SELECT * INTO stock FROM public.pos_items WHERE id=l.stock_source_id FOR UPDATE;
   IF p_operation='increment' AND stock.stock_quantity IS NOT NULL AND
    (stock.stock_quantity<units OR (l.stock_units>1 AND stock.stock_quantity<=units)) THEN RAISE EXCEPTION 'Not enough stock'; END IF;
   UPDATE public.pos_items SET stock_quantity=stock_quantity+CASE WHEN p_operation='increment' THEN -units ELSE units END
    WHERE id=l.stock_source_id AND stock_quantity IS NOT NULL;
  END IF;
  IF p_operation='increment' THEN UPDATE public.pos_tab_items SET quantity=quantity+1 WHERE id=l.id;
  ELSE
   INSERT INTO public.pos_voids(tab_id,pos_item_id,name,quantity,price_jmd,cost_jmd,reason,voided_by)
   VALUES(p_tab_id,l.pos_item_id,l.name,qty,l.price_jmd,l.cost_jmd,left(p_payload->>'reason',500),p_actor);
   IF p_operation='remove' OR l.quantity=1 THEN DELETE FROM public.pos_tab_items WHERE id=l.id;
   ELSE UPDATE public.pos_tab_items SET quantity=quantity-1 WHERE id=l.id; END IF;
  END IF;
 ELSIF p_operation='close' THEN
  IF p_payload->>'payment_method' NOT IN ('cash','comp') OR p_payload->>'payment_method' IS NULL THEN RAISE EXCEPTION 'Select a payment method'; END IF;
  price:=COALESCE((p_payload->>'tip_jmd')::int,0);
  IF price<0 THEN RAISE EXCEPTION 'Tip cannot be negative'; END IF;
  UPDATE public.pos_tabs SET status='closed',payment_method=p_payload->>'payment_method',tip_jmd=price,closed_by=p_actor,closed_at=now() WHERE id=p_tab_id;
 ELSIF p_operation='void' THEN
  FOR l IN SELECT * FROM public.pos_tab_items WHERE tab_id=p_tab_id ORDER BY stock_source_id FOR UPDATE LOOP
   UPDATE public.pos_items SET stock_quantity=stock_quantity+COALESCE(l.stock_units,1)*l.quantity WHERE id=l.stock_source_id AND stock_quantity IS NOT NULL;
   INSERT INTO public.pos_voids(tab_id,pos_item_id,name,quantity,price_jmd,cost_jmd,reason,voided_by)
    VALUES(p_tab_id,l.pos_item_id,l.name,l.quantity,l.price_jmd,l.cost_jmd,'Tab voided',p_actor);
  END LOOP;
  UPDATE public.pos_tabs SET status='voided',closed_by=p_actor,closed_at=now() WHERE id=p_tab_id;
 ELSIF p_operation='away' THEN UPDATE public.pos_tabs SET status='away' WHERE id=p_tab_id;
 ELSIF p_operation='reopen' THEN
  IF t.status<>'away' THEN RAISE EXCEPTION 'Only an away tab can be reopened'; END IF;
  UPDATE public.pos_tabs SET status='open' WHERE id=p_tab_id;
 ELSE RAISE EXCEPTION 'Unknown bar operation'; END IF;
 UPDATE public.pos_tabs SET total_jmd=(SELECT COALESCE(sum(price_jmd::bigint*quantity),0) FROM public.pos_tab_items WHERE tab_id=p_tab_id) WHERE id=p_tab_id;
 INSERT INTO public.bar_operation_receipts(request_id,actor_id,tab_id,operation,payload) VALUES(p_request_id,p_actor,p_tab_id,p_operation,p_payload);
END; $$;

CREATE OR REPLACE FUNCTION public.bar_record_purchase(p_request_id uuid,p_actor uuid,p_item_id uuid,p_qty int,p_unit_cost int,p_total_cost int,p_containers int,p_container_cost int,p_note text)
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE result int; payload jsonb; receipt public.bar_operation_receipts; item_business uuid;
BEGIN
 IF p_request_id IS NULL OR p_actor IS NULL OR NOT EXISTS(SELECT 1 FROM profiles WHERE id=p_actor AND (role IN ('admin','bartender') OR is_bartender)) THEN RAISE EXCEPTION 'Staff access required'; END IF;
 IF p_qty IS NULL OR p_qty<=0 OR p_unit_cost IS NULL OR p_unit_cost<0 OR p_total_cost IS NULL OR p_total_cost<0 THEN RAISE EXCEPTION 'Invalid stock purchase'; END IF;
 SELECT business_id INTO item_business FROM public.pos_items WHERE id=p_item_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Item not found'; END IF;
 IF NOT public.actor_has_business_access(p_actor, item_business) THEN RAISE EXCEPTION 'No access to this business'; END IF;
 payload:=jsonb_build_object('item',p_item_id,'qty',p_qty,'unit',p_unit_cost,'total',p_total_cost,'containers',p_containers,'container_cost',p_container_cost,'note',p_note);
 PERFORM pg_advisory_xact_lock(hashtextextended(p_request_id::text,0));
 SELECT * INTO receipt FROM public.bar_operation_receipts WHERE request_id=p_request_id;
 IF FOUND THEN
  IF receipt.actor_id<>p_actor OR receipt.operation<>'purchase' OR receipt.payload<>payload THEN RAISE EXCEPTION 'Operation identifier was already used'; END IF;
  SELECT stock_quantity INTO result FROM public.pos_items WHERE id=p_item_id; RETURN result;
 END IF;
 UPDATE public.pos_items SET stock_quantity=COALESCE(stock_quantity,0)+p_qty,cost_jmd=p_unit_cost WHERE id=p_item_id RETURNING stock_quantity INTO result;
 IF NOT FOUND THEN RAISE EXCEPTION 'Item not found'; END IF;
 INSERT INTO public.pos_stock_purchases(pos_item_id,quantity_added,unit_cost_jmd,total_cost_jmd,containers,container_cost_jmd,added_by,note)
 VALUES(p_item_id,p_qty,p_unit_cost,p_total_cost,p_containers,p_container_cost,p_actor,p_note);
 INSERT INTO public.bar_operation_receipts(request_id,actor_id,tab_id,operation,payload,created_at) VALUES(p_request_id,p_actor,p_item_id,'purchase',payload,now());
 RETURN result;
END; $$;

-- New: open a tab for a named business. The old five-argument version opens a
-- Flames Lounge tab, exactly as today, and now also checks Flames access.
CREATE FUNCTION public.bar_open_tab(p_request_id uuid,p_actor uuid,p_name text,p_notes text,p_regular uuid,p_business uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE receipt public.bar_operation_receipts; result uuid; payload jsonb;
BEGIN
 IF p_request_id IS NULL OR p_actor IS NULL OR p_business IS NULL OR length(btrim(p_name)) NOT BETWEEN 1 AND 200 OR length(COALESCE(p_notes,''))>2000 THEN RAISE EXCEPTION 'Invalid tab details'; END IF;
 IF NOT EXISTS(SELECT 1 FROM profiles WHERE id=p_actor AND (role IN ('admin','bartender') OR (role='artist' AND is_bartender))) THEN RAISE EXCEPTION 'Staff access required'; END IF;
 IF NOT EXISTS(SELECT 1 FROM businesses WHERE id=p_business AND kind='bar') THEN RAISE EXCEPTION 'Not a bar'; END IF;
 IF NOT public.actor_has_business_access(p_actor, p_business) THEN RAISE EXCEPTION 'No access to this business'; END IF;
 payload:=jsonb_build_object('name',p_name,'notes',p_notes,'regular',p_regular);
 -- Flames Lounge keeps the exact receipt shape older code wrote.
 IF p_business<>'b0000000-0000-4000-8000-000000000001' THEN payload:=payload||jsonb_build_object('business',p_business); END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_request_id::text,0));
 SELECT * INTO receipt FROM bar_operation_receipts WHERE request_id=p_request_id;
 IF FOUND THEN
  IF receipt.actor_id<>p_actor OR receipt.operation<>'open' OR receipt.payload<>payload THEN RAISE EXCEPTION 'Operation identifier was already used'; END IF;
  RETURN receipt.tab_id;
 END IF;
 INSERT INTO pos_tabs(name,notes,regular_id,opened_by,business_id) VALUES(btrim(p_name),p_notes,p_regular,p_actor,p_business) RETURNING id INTO result;
 INSERT INTO bar_operation_receipts(request_id,actor_id,tab_id,operation,payload,created_at) VALUES(p_request_id,p_actor,result,'open',payload,now());
 RETURN result;
END; $$;
CREATE OR REPLACE FUNCTION public.bar_open_tab(p_request_id uuid,p_actor uuid,p_name text,p_notes text,p_regular uuid) RETURNS uuid
LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
 SELECT public.bar_open_tab(p_request_id,p_actor,p_name,p_notes,p_regular,'b0000000-0000-4000-8000-000000000001'::uuid);
$$;
CREATE OR REPLACE FUNCTION public.bar_save_regular(p_tab uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t public.pos_tabs; result uuid;
BEGIN
 SELECT * INTO t FROM pos_tabs WHERE id=p_tab FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Tab not found'; END IF;
 IF t.regular_id IS NOT NULL THEN RETURN t.regular_id; END IF;
 INSERT INTO bar_regulars(name,business_id) VALUES(t.name,t.business_id) RETURNING id INTO result;
 UPDATE pos_tabs SET regular_id=result WHERE id=p_tab;
 RETURN result;
END; $$;
REVOKE ALL ON FUNCTION public.bar_open_tab(uuid,uuid,text,text,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bar_open_tab(uuid,uuid,text,text,uuid,uuid) TO service_role;
REVOKE ALL ON FUNCTION public.bar_open_tab(uuid,uuid,text,text,uuid),public.bar_save_regular(uuid),
 public.bar_apply_operation(uuid,uuid,uuid,text,jsonb),public.bar_record_purchase(uuid,uuid,uuid,int,int,int,int,int,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bar_open_tab(uuid,uuid,text,text,uuid),public.bar_save_regular(uuid),
 public.bar_apply_operation(uuid,uuid,uuid,text,jsonb),public.bar_record_purchase(uuid,uuid,uuid,int,int,int,int,int,text) TO service_role;
-- Trigger helpers are not callable directly.
REVOKE ALL ON FUNCTION public.business_staff_job_matches(), public.business_id_is_fixed(), public.bar_child_business(),
 public.bar_purchase_business(), public.bar_receipt_business(),
 public.pos_tab_regular_same_business(), public.game_session_business_allows_gaming(), public.profiles_bar_access_in_step() FROM PUBLIC, anon, authenticated;
COMMIT;
