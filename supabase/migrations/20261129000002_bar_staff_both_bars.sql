BEGIN;
-- Frank's decision (November 29, 2026): the current active bartenders work at
-- both bars. This gives every person with ACTIVE Flames Lounge bar access an
-- active Fola Village Bar row too. It names nobody: it reads who is active now.
-- Sign-ins, passwords, roles and the bar flag are not touched.
--
-- RELEASE STEP (still required before this file is applied live):
-- With Frank's go-ahead, run this read-only count on the hosted database:
--
--   SELECT count(*) FROM public.profiles p JOIN auth.users u ON u.id = p.id
--   WHERE (p.role = 'bartender' OR (p.role = 'artist' AND p.is_bartender))
--     AND (u.banned_until IS NULL OR u.banned_until <= now());
--
-- Expected: 3. An approved read-only look (reported by the coordinator on
-- Nov 29-30) found 3 active (2 bartender role, 1 artist with bar access) and
-- 1 more deactivated account, which this file excludes. If the count at
-- release is not 3, STOP: hold this file back (move it out of
-- supabase/migrations/) and confirm with Frank before anyone gets Fola access.
--
-- Undo: supabase/rollbacks/20261129000002_bar_staff_both_bars.down.sql
INSERT INTO public.business_staff(business_id, user_id, job, is_active, activated_at)
SELECT 'b0000000-0000-4000-8000-000000000002', s.user_id, 'bar_staff', true, now()
FROM public.business_staff s
WHERE s.business_id = 'b0000000-0000-4000-8000-000000000001' AND s.job = 'bar_staff' AND s.is_active
ON CONFLICT (business_id, user_id) DO NOTHING;
COMMIT;
