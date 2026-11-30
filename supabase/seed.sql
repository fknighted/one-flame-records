-- LOCAL PREVIEW DATA ONLY. Made-up people and sales for `supabase db reset` on a
-- local Supabase. Never run this against the hosted database. No real staff,
-- customers or prices from the live bar.
--
-- Local sign-ins (password for all: local-preview-only):
--   owner@example.test        owner (admin)
--   both-bars@example.test    bartender at Flames Lounge and Fola Village Bar
--   second-bartender@example.test  second bartender, both bars
--   artist-bar@example.test   artist with bar access (both bars)
--   deactivated@example.test  bartender whose sign-in is deactivated
--   artist@example.test       artist, no bar access
--   flames-only@example.test  bartender, Flames Lounge only (after stage 1)
--   fola-only@example.test    bartender, Fola Village Bar only (after stage 1)
--   stylist@example.test      salon staff account, Petttrice Hair Care only (after stage 3)
--   second-stylist@example.test  second stylist, Petttrice Hair Care only (after stage 3)
--   salon-and-bar@example.test   bartender at Flames Lounge who is also a stylist (after stage 3)
--
-- After stage 4: a counted previous trading day (float, supplies, owner
-- handover, J$200 short) at Flames Lounge and a balanced one at the salon.
--
-- It works before and after the stage 1 business migrations, so the same data
-- can be counted on both sides of them.
-- Temporary helper: a local sign-in with the preview password.
CREATE FUNCTION public.seed_local_user(p_email text, p_banned boolean) RETURNS uuid LANGUAGE plpgsql AS $f$
DECLARE uid uuid := gen_random_uuid();
BEGIN
 INSERT INTO auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,banned_until,
  raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
 VALUES ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', p_email,
  extensions.crypt('local-preview-only', extensions.gen_salt('bf')), now(), CASE WHEN p_banned THEN '2999-01-01'::timestamptz END,
  '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
 INSERT INTO auth.identities(id,user_id,provider_id,identity_data,provider,last_sign_in_at,created_at,updated_at)
 VALUES (gen_random_uuid(), uid, uid::text, jsonb_build_object('sub',uid::text,'email',p_email,'email_verified',true), 'email', now(), now(), now());
 RETURN uid;
END $f$;
-- One block, because the seeding tool sends statements separately.
DO $$
DECLARE
 people text[][] := ARRAY[
  ['owner@example.test','admin','false','false'],
  ['both-bars@example.test','bartender','false','false'],
  ['second-bartender@example.test','bartender','false','false'],
  ['artist-bar@example.test','artist','true','false'],
  ['deactivated@example.test','bartender','false','true'],
  ['artist@example.test','artist','false','false']];
 i int; uid uuid; staff uuid; other uuid; beer uuid := gen_random_uuid(); rum uuid := gen_random_uuid();
 regular uuid := gen_random_uuid(); tab uuid; line uuid; n int;
BEGIN
 PERFORM set_config('request.jwt.claims', '{"role":"service_role"}', true);
 FOR i IN 1..array_length(people, 1) LOOP
  uid := public.seed_local_user(people[i][1], people[i][4]::boolean);
  UPDATE public.profiles SET role = people[i][2], is_bartender = people[i][3]::boolean WHERE id = uid;
 END LOOP;
 staff := (SELECT id FROM auth.users WHERE email = 'both-bars@example.test');
 other := (SELECT id FROM auth.users WHERE email = 'artist-bar@example.test');

 -- Made-up Flames Lounge history through today's till functions.
 INSERT INTO public.pos_items(id,name,category,menu_section,price_jmd,cost_jmd,stock_quantity,reorder_level,sort_order)
 VALUES (beer,'Preview Lager','drink','beer',600,250,48,12,1);
 INSERT INTO public.pos_items(id,name,category,menu_section,price_jmd,cost_jmd,stock_quantity,sort_order)
 VALUES (rum,'Preview Rum Shot','drink','rum',400,150,64,2);
 INSERT INTO public.pos_items(name,category,price_jmd,cost_jmd,sort_order) VALUES ('Game Time (Preview)','game_time',600,0,3);
 INSERT INTO public.bar_regulars(id,name) VALUES (regular,'Preview Regular');
 FOR n IN 1..8 LOOP
  tab := public.bar_open_tab(gen_random_uuid(), staff, 'Preview tab ' || n, NULL, CASE WHEN n = 1 THEN regular END);
  PERFORM public.bar_apply_operation(gen_random_uuid(), CASE WHEN n % 2 = 0 THEN other ELSE staff END, tab, 'add', jsonb_build_object('item_id', beer));
  PERFORM public.bar_apply_operation(gen_random_uuid(), staff, tab, 'add', jsonb_build_object('item_id', rum));
  PERFORM public.bar_apply_operation(gen_random_uuid(), staff, tab, 'custom', jsonb_build_object('price', 250 + n, 'name', 'Preview extra'));
  IF n = 2 THEN
   SELECT id INTO line FROM public.pos_tab_items WHERE tab_id = tab LIMIT 1;
   PERFORM public.bar_apply_operation(gen_random_uuid(), staff, tab, 'remove', jsonb_build_object('tab_item_id', line, 'reason', 'Preview mistake'));
  END IF;
  IF n <= 5 THEN PERFORM public.bar_apply_operation(gen_random_uuid(), staff, tab, 'close',
   jsonb_build_object('payment_method', CASE WHEN n = 5 THEN 'comp' ELSE 'cash' END, 'tip_jmd', n * 50));
  ELSIF n = 6 THEN PERFORM public.bar_apply_operation(gen_random_uuid(), staff, tab, 'void');
  ELSIF n = 7 THEN PERFORM public.bar_apply_operation(gen_random_uuid(), staff, tab, 'away');
  END IF;
 END LOOP;
 PERFORM public.bar_record_purchase(gen_random_uuid(), staff, beer, 24, 250, 6000, NULL, NULL, 'Preview restock');
 INSERT INTO public.game_sessions(started_by, station, duration_type, price_jmd) VALUES (staff, 'Preview console', 'one_hour', 600);

 -- After stage 1 only: one-bar staff and a small Fola menu, to show separation.
 IF to_regclass('public.business_staff') IS NOT NULL THEN
  -- A deactivated sign-in keeps an inactive Flames row, as the stage 1 migration does.
  EXECUTE 'UPDATE public.business_staff SET is_active = false, deactivated_at = now(),
   deactivation_reason = ''Sign-in was already deactivated when businesses were added''
   WHERE user_id = (SELECT id FROM auth.users WHERE email = ''deactivated@example.test'')';
  -- When seeded after stage 1, give current active bar staff both bars, as
  -- migration 20261129000002 does for people who existed before it.
  EXECUTE 'INSERT INTO public.business_staff(business_id, user_id, job, activated_at)
   SELECT $1, user_id, ''bar_staff'', now() FROM public.business_staff WHERE business_id = $2 AND is_active
   ON CONFLICT (business_id, user_id) DO NOTHING'
   USING 'b0000000-0000-4000-8000-000000000002'::uuid, 'b0000000-0000-4000-8000-000000000001'::uuid;
  -- The old-style role grant gives Flames Lounge only.
  uid := public.seed_local_user('flames-only@example.test', false);
  UPDATE public.profiles SET role = 'bartender' WHERE id = uid;
  -- An explicit Fola grant first, then the role: Fola only.
  uid := public.seed_local_user('fola-only@example.test', false);
  EXECUTE 'INSERT INTO public.business_staff(business_id, user_id, job, activated_at) VALUES ($1, $2, ''bar_staff'', now())'
   USING 'b0000000-0000-4000-8000-000000000002'::uuid, uid;
  UPDATE public.profiles SET role = 'bartender' WHERE id = uid;
  EXECUTE 'INSERT INTO public.pos_items(name,category,menu_section,price_jmd,cost_jmd,stock_quantity,sort_order,business_id)
   VALUES (''Fola Preview Lager'',''drink'',''beer'',550,250,24,1,$1)' USING 'b0000000-0000-4000-8000-000000000002'::uuid;
 END IF;

 -- After stage 3 only: salon staff, a small price list and two made-up payments.
 IF to_regclass('public.salon_services') IS NOT NULL THEN
  DECLARE salon uuid := 'b0000000-0000-4000-8000-000000000003'; owner uuid; a uuid; b uuid; c uuid; braids uuid; wash uuid;
  BEGIN
   owner := (SELECT id FROM auth.users WHERE email = 'owner@example.test');
   a := public.seed_local_user('stylist@example.test', false);
   EXECUTE 'INSERT INTO public.business_staff(business_id, user_id, job, activated_at, display_name) VALUES ($1, $2, ''stylist'', now(), ''Preview Stylist A'')' USING salon, a;
   UPDATE public.profiles SET role = 'staff' WHERE id = a;
   b := public.seed_local_user('second-stylist@example.test', false);
   EXECUTE 'INSERT INTO public.business_staff(business_id, user_id, job, activated_at, display_name) VALUES ($1, $2, ''stylist'', now(), ''Preview Stylist B'')' USING salon, b;
   UPDATE public.profiles SET role = 'staff' WHERE id = b;
   -- A bartender added to the salon on purpose: Flames bar row first, then the role, then the salon row.
   c := public.seed_local_user('salon-and-bar@example.test', false);
   EXECUTE 'INSERT INTO public.business_staff(business_id, user_id, job, activated_at) VALUES ($1, $2, ''bar_staff'', now())'
    USING 'b0000000-0000-4000-8000-000000000001'::uuid, c;
   UPDATE public.profiles SET role = 'bartender' WHERE id = c;
   EXECUTE 'INSERT INTO public.business_staff(business_id, user_id, job, activated_at, display_name) VALUES ($1, $2, ''stylist'', now(), ''Preview Stylist C'')' USING salon, c;
   EXECUTE 'SELECT public.salon_save_service($1, $2, NULL, ''hairstyle'', ''Preview Knotless Braids'', NULL, 4000, true, 1, NULL)' INTO braids USING owner, salon;
   EXECUTE 'SELECT public.salon_save_service($1, $2, NULL, ''service'', ''Preview Wash and Blow-dry'', NULL, 3000, true, 2, NULL)' INTO wash USING owner, salon;
   EXECUTE 'SELECT public.salon_save_service($1, $2, NULL, ''hairstyle'', ''Preview Kids Cornrows'', NULL, 3000, true, 3, NULL)' USING owner, salon;
   EXECUTE 'SELECT public.salon_record_payment($1, $2, $3, $4, $5, 4000, ''cash'', NULL, true)' USING gen_random_uuid(), a, salon, braids, a;
   EXECUTE 'SELECT public.salon_record_payment($1, $2, $3, $4, $5, 3500, ''bank_transfer'', ''Preview: extra-long hair'', true)' USING gen_random_uuid(), c, salon, wash, b;
  END;
 END IF;

 -- After stage 4 only: a counted previous trading day at Flames Lounge and the
 -- salon, so today's screens suggest an opening float. Today is left open.
 IF to_regclass('public.cash_days') IS NOT NULL THEN
  DECLARE owner uuid; flames uuid := 'b0000000-0000-4000-8000-000000000001'; salon uuid := 'b0000000-0000-4000-8000-000000000003'; d date;
  BEGIN
   owner := (SELECT id FROM auth.users WHERE email = 'owner@example.test');
   d := public.business_trading_date(flames, now()) - 1;
   PERFORM public.cash_open_day(gen_random_uuid(), owner, flames, d, 5000, 'Preview float');
   PERFORM public.cash_record_movement(gen_random_uuid(), owner, flames, d, 'supplies', 500, 'Preview limes and ice');
   PERFORM public.cash_record_movement(gen_random_uuid(), owner, flames, d, 'owner_handover', 2000, 'Preview handover');
   PERFORM public.cash_count_day(gen_random_uuid(), owner, flames, d, 2300, 'Preview: J$200 short');
   d := public.business_trading_date(salon, now()) - 1;
   PERFORM public.cash_open_day(gen_random_uuid(), owner, salon, d, 3000, 'Preview float');
   PERFORM public.cash_count_day(gen_random_uuid(), owner, salon, d, 3000, NULL);
  END;
 END IF;
END $$;
DROP FUNCTION public.seed_local_user(text, boolean);
