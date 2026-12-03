# Current architecture notes — October 18, 2026

All five migrations are applied. [Release receipt](audits/2026-10-18-release/report.md).

## October 18 repair release — applied live

The five `20261018*` migrations are applied release work, tested against the migration history in an isolated engine:

- Access hardening: safe registration role, MFA-aware administrator/bar helpers, service-only internal functions and sensitive writes, public artist column allowlist, bucket limits.
- Atomic bar operations: request receipts, stock snapshots and locked tab/stock/purchase/regular operations. Stable request IDs reject changed payload reuse and prevent repeated successful operations.
- Workflow recovery: approval leases and saved provisioning IDs; signed upload reservations and completion; transactional asset deletion plus cleanup queue; bounded public forms and active QR checks.
- Newsletter delivery: hashed confirmation tokens, persistent audience snapshot and per-recipient results, claim leases, provider idempotency window and aggregate progress recovery.
- YouTube recovery: saved request identities and provider receipts; ambiguous external outcomes require review rather than blind repeat upload.

New private tables and functions are service-only. Server actions must still authorize the current user before service access. Admin second-step checks apply when a verified factor is enrolled; enrollment itself remains an owner action. Client browser uploads use short-lived authorized storage paths; server completion checks size/type/owner/path before storing references. Deleted private files are removed by the registered hourly storage-cleanup worker only after the record deletion commits.

Public catalog changes invalidate affected cached pages. Database errors throw rather than become cached empty catalogs; growing releases/videos are read in bounded pages. Security headers preserve static caching; broader resource policy starts in report-only mode. See the repair report for verification limits and release ordering.

## Historical reference

The retained schema reference below predates the whole-JMD conversion and full October 8 Studio retirement. Use current migration history/types and the notes above for implementation. Campaign/image/copy/generation workers and gamer screens are retired; saved data/media remain. [October 8 release receipt](session-handoffs/2026-10-08-total-studio-removal.md).

# Architecture

Reference document. Update in the same commit as any schema, route, or RLS change.

## Stack rationale

See `decisions.md` for the why. This doc covers the how.

## Data model

All tables use `uuid` primary keys (default `gen_random_uuid()`) and `created_at` / `updated_at` timestamps with a trigger to keep `updated_at` fresh.

### `profiles`
Mirrors `auth.users` with role and link to artist if applicable. One row per user, created via a trigger on `auth.users` insert.

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | FK → `auth.users.id` |
| `role` | `text` | `'admin'` or `'artist'` — default `'artist'` |
| `artist_id` | `uuid` nullable | FK → `artists.id`, set after approval |
| `created_at` | `timestamptz` | |

### `artists`
The roster. Public reads, admin writes (except the artist editing their own row).

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `slug` | `text` unique | URL-safe stage name |
| `stage_name` | `text` | Display name |
| `legal_name` | `text` nullable | Internal only |
| `bio` | `text` | Markdown allowed |
| `photo_url` | `text` nullable | Supabase Storage public URL |
| `hometown` | `text` nullable | |
| `genres` | `text[]` | e.g. `{reggae, dancehall}` |
| `socials` | `jsonb` | `{instagram, tiktok, twitter, youtube}` |
| `streaming` | `jsonb` | `{spotify_id, apple_id, soundcloud_url}` |
| `status` | `text` | `'pending'`, `'active'`, `'archived'` |
| `featured_order` | `int` nullable | Lower = higher on homepage; null = not featured |

### `releases`
Albums, EPs, singles. Public reads.

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `artist_id` | `uuid` | FK → `artists.id` |
| `title` | `text` | |
| `slug` | `text` unique | |
| `type` | `text` | `'single'`, `'ep'`, `'album'`, `'mixtape'` |
| `release_date` | `date` | |
| `cover_url` | `text` | Supabase Storage URL |
| `description` | `text` nullable | |
| `streaming_links` | `jsonb` | `{spotify, apple, youtube, soundcloud, tidal}` |
| `featured` | `boolean` | Default false |

### `videos`
Music videos, lyric videos, behind-the-scenes. Can be YouTube-embedded or a direct upload (`storage_url`). Public reads.

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `artist_id` | `uuid` | FK → `artists.id` |
| `release_id` | `uuid` nullable | FK → `releases.id` |
| `title` | `text` | |
| `youtube_id` | `text` nullable | The 11-char YouTube ID. Set manually when linking an existing YouTube video, or automatically after a YouTube upload via the admin panel. |
| `storage_url` | `text` nullable | Public URL of a video file uploaded to Supabase Storage (`public-media/videos/...`). |
| `youtube_upload_status` | `text` nullable | `'uploading'` \| `'done'` \| `'failed'`. Tracks YouTube API upload triggered from `/admin/videos`. |
| `kind` | `text` | `'music_video'`, `'lyric'`, `'live'`, `'behind_scenes'`, `'generated'` |
| `published_at` | `timestamptz` | |
| `featured` | `boolean` | |

### `assets`
Artist uploads — instrumentals, demos, reference clips. Private storage, signed URLs only. Artists see only their own.

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `artist_id` | `uuid` | FK → `artists.id` |
| `kind` | `text` | `'instrumental'`, `'demo'`, `'reference_video'`, `'reference_image'` |
| `title` | `text` | |
| `storage_path` | `text` | Path in Supabase Storage |
| `mime_type` | `text` | |
| `size_bytes` | `bigint` | |
| `duration_seconds` | `int` nullable | For audio/video |
| `notes` | `text` nullable | Artist-provided notes |
| `is_public` | `boolean` | Default false. When true, asset appears on the public artist page (admin/artist can toggle). Signed URL generated at render time via service client. |

### `signup_codes`
The QR signup tokens. Admin-only access.

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `code` | `text` unique | URL-safe random string |
| `label` | `text` | e.g. "Business card v1" |
| `is_active` | `boolean` | Default true |
| `rotated_at` | `timestamptz` nullable | When superseded |

### `signup_applications`
Submitted via QR scan, awaiting approval.

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `code_id` | `uuid` | FK → `signup_codes.id` |
| `stage_name` | `text` | |
| `legal_name` | `text` | |
| `email` | `text` | |
| `phone` | `text` nullable | |
| `genres` | `text[]` | |
| `socials` | `jsonb` | |
| `message` | `text` nullable | Free-text "tell us about yourself" |
| `status` | `text` | `'pending'`, `'approved'`, `'rejected'` |
| `reviewed_by` | `uuid` nullable | FK → `profiles.id` |
| `reviewed_at` | `timestamptz` nullable | |

### `video_jobs`
Phase 4 — state machine for an automated video request.

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `artist_id` | `uuid` | FK → `artists.id` |
| `source_asset_id` | `uuid` | FK → `assets.id` (the instrumental) |
| `inngest_run_id` | `text` nullable | For looking up in Inngest dashboard |
| `status` | `text` | `'queued'`, `'analyzing'`, `'prompting'`, `'generating'`, `'assembling'`, `'complete'`, `'failed'` |
| `params` | `jsonb` | `{ stylePreset, aspectRatio, model }` |
| `output_url` | `text` nullable | Final video URL once complete |
| `error` | `text` nullable | If failed |
| `cost_estimate_usd` | `numeric` nullable | Written by pipeline on complete |
| `is_public` | `boolean` | Default false. When true, video appears on public artist page and `/videos` page (admin/artist can toggle). |
| `youtube_id` | `text` nullable | Set after admin uploads the completed video to YouTube via the admin panel. |
| `youtube_upload_status` | `text` nullable | `'uploading'` \| `'done'` \| `'failed'`. Tracks the Inngest `upload-to-youtube` job. |
| `started_at`, `completed_at` | `timestamptz` | |

### `news_posts`
Label news and announcements. Public can read published posts; admin full access.

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `slug` | `text` unique | URL-safe identifier |
| `title` | `text` | |
| `excerpt` | `text` nullable | Short summary for cards/listings |
| `body` | `text` | Full post in Markdown |
| `cover_url` | `text` nullable | Supabase Storage public URL (`public-media` bucket, `news/{id}/...`) |
| `category` | `text` | `'label'`, `'release'`, `'event'` — default `'label'` |
| `published_at` | `timestamptz` nullable | When to show publicly |
| `is_published` | `boolean` | Default false. Must be true AND `published_at <= now()` for public access. |
| `created_at`, `updated_at` | `timestamptz` | |

### Bar POS — inventory cost & profit (migration `20260716000001`)

Cost capture added on top of the existing `pos_items` / `pos_tabs` / `pos_tab_items` bar tables so the label can see profit (revenue − cost of goods sold).

- **`pos_items`** new columns:
  - `cost_jmd` (`int` nullable) — current unit cost of this sellable SKU (whole JMD dollars), updated to the latest purchase's per-unit cost. `NULL` = unknown (treated as $0 in profit, so profit is overstated until set).
  - `bottle_group` (`text` nullable) — optional: SKUs sharing a value render together with an output picker. Left NULL for the current rum items (two brands stocked independently; the half-flask pours from either).
  - `bottle_yield` (`int` nullable) — set → the item is stocked **by the bottle**. Holds the *default* units per bottle; the actual yield is editable at add-time (750ml ≈ 16 × 1.5oz shots, 1L ≈ 22). Live shot defaults: Rum / J B Rum / Kingston 62 / Fever / Campari Shot = 16; half-flasks = 4.
  - `bottle_parent_id` (`uuid` nullable → `pos_items.id`) — set → this is a **whole-bottle** SKU that draws from its shot parent's pool. Selling one deducts `parent.bottle_yield` shots (via `decrement_pos_item_stock_by`); its cost snapshot = `parent.cost_jmd × bottle_yield`. Offered on the tab screen only while `parent.stock > bottle_yield` (more than one bottle's worth left) — otherwise greyed/disabled. The five bottle SKUs (Rum, J B Rum, Kingston 62, Fever $7,500; Campari $6,000) have no own stock and are hidden from the inventory *add* lists (you restock the shots).
  - `menu_section` (`text` nullable) — inventory-page display grouping: `rum` / `beer` / `other` / `cigarette` (cigarettes render last). NULL falls back to `category`. Independent of the POS `category`.
- **`pos_tab_items`** new column `cost_jmd` (`int` nullable) — the item's `cost_jmd` **snapshotted at time of sale** (mirrors `price_jmd`). Profit is locked to sale time: editing an item's cost later never rewrites past profit.
- **`pos_stock_purchases`** — append-only inventory-addition ledger: `pos_item_id`, `quantity_added`, `unit_cost_jmd`, `total_cost_jmd`, `containers` (bottles, nullable), `container_cost_jmd` (nullable), `added_by`, `note`, `created_at`. RLS: select = `is_bar_staff()`; no insert/update/delete policy — all writes go through the service client / RPC (add-only, no remove path).
- **`add_pos_item_stock(p_item_id, p_qty, p_unit_cost_jmd)`** — `SECURITY DEFINER` RPC; atomically adds `p_qty` to `stock_quantity` (NULL→0) and sets `cost_jmd`. Add-only (rejects non-positive qty). Companion to the existing `decrement_pos_item_stock`.

Permissions: bartenders can only **add** stock (`/bar/inventory`, server-guarded positive-qty, confirmation step); admin retains the absolute "Set" overwrite (`updateStock`) to lower/remove and edits price + cost via the item form. Cost, margin, and profit are **admin-only** — never shown on `/bar`. Profit = `Σ(closed-tab total_jmd) − Σ(pos_tab_items.quantity × cost_jmd)`; gaming session revenue (`game_sessions.price_jmd`) is a separate stream, excluded from this COGS calc.

### Money representation

All money is stored as **whole JMD dollars** in `int` columns — owner decision 2026-08-09, migration `20260809000001_money_cents_to_dollars.sql`, rationale in `decisions.md`. There are no `_cents` columns and no ×100 / ÷100 conversion anywhere in the money path. `formatJmd()` in `src/lib/bar/pos.ts` is the single display helper (it replaced `formatCents`).

Money inputs are `step="1"` and the server-side parsers **reject** a fractional amount rather than rounding it — silently rounding is how sub-dollar values entered the ledger before the conversion (`CustomItemForm` shipped with `step="0.01"`). One deliberate exception: a bottle cost that does not divide evenly by its `bottle_yield` rounds to the nearest dollar per unit, so unit × units can differ slightly from the bottle total; the recorded total is authoritative.

## Row-Level Security

RLS is **on** for every table. Default-deny, then grant explicit policies.

### Public read tables
`artists` (where `status = 'active'`), `releases`, `videos` — anyone can `SELECT`. No public `INSERT/UPDATE/DELETE`.

`news_posts` — public can `SELECT` where `is_published = true AND published_at <= now()`.

`assets` — public can `SELECT` where `is_public = true`. Signed URLs are generated server-side at render time via `createServiceClient()` so the underlying `private-assets` bucket stays inaccessible.

`video_jobs` — public can `SELECT` where `is_public = true AND status = 'complete'`.

### Admin-only tables
`signup_codes`, `signup_applications`, `profiles` — only users where `profiles.role = 'admin'` can read or write.

### Artist-scoped tables
`assets`, `video_jobs` — an authenticated artist can only see rows where `artist_id` equals their own `profiles.artist_id`. Admin can see all.

### Artist self-edit on `artists`
An artist can `UPDATE` their own row in `artists` (the one matching `profiles.artist_id`), but only specified columns: `bio`, `photo_url`, `socials`, `streaming`. Admin can update anything.

All policies are defined in numbered SQL migrations in `supabase/migrations/`. Never write a policy in the dashboard UI — it won't be tracked in git.

## Storage buckets

- **`public-media`** — artist photos, release covers, news covers. Public reads. Paths: `photos/{artist_id}/...`, `covers/{release_id}/...`, `news/{post_id}/...`.
- **`private-assets`** — instrumentals, demos, reference clips. No public access. Signed URLs only, **24h expiry when passed into the Inngest pipeline** (pipeline can run 2+ hours); 1h expiry for portal download links. Path: `{artist_id}/{asset_id}.{ext}`.
- **`generated-videos`** — final outputs from the video pipeline. Stored at `videos/{job_id}.mp4`. Signed URLs generated at render time (1h TTL). Admin/artist can mark `is_public` to surface on the public site.

## Routes

App Router structure. Route groups in parentheses don't appear in URLs.

```
src/app/
├── (public)/                          ← Sound System public layout (black, yellow, red, paper blocks)
│   ├── page.tsx                       / (hero, artists, releases, videos, news, CTA)
│   ├── artists/
│   │   ├── page.tsx                   /artists
│   │   └── [slug]/page.tsx            /artists/<slug> (Spotify embed, releases, generated videos, photos, music)
│   ├── releases/
│   │   ├── page.tsx                   /releases
│   │   └── [slug]/page.tsx            /releases/<slug> (Spotify album embed)
│   ├── videos/page.tsx                /videos (music videos + generated videos)
│   ├── news/
│   │   ├── page.tsx                   /news (published post cards)
│   │   └── [slug]/page.tsx            /news/<slug> (markdown body via marked)
│   ├── sign/page.tsx                  /sign (A&R intake)
│   ├── about/page.tsx                 /about
│   └── contact/page.tsx               /contact
├── portal/                            ← studio look, requires artist auth
│   ├── page.tsx                       /portal (dashboard)
│   ├── profile/page.tsx               /portal/profile
│   ├── assets/page.tsx                /portal/assets (public/private toggle)
│   ├── assets/new/page.tsx            /portal/assets/new
│   └── videos/
│       ├── page.tsx                   /portal/videos (job library, public/private toggle)
│       ├── [job_id]/page.tsx          /portal/videos/<id> (detail, pipeline progress)
│       └── new/page.tsx               /portal/videos/new
├── admin/                             ← studio look, requires admin auth
│   ├── layout.tsx
│   ├── page.tsx                       /admin (overview)
│   ├── artists/
│   │   ├── page.tsx                   /admin/artists
│   │   ├── [id]/edit/page.tsx         /admin/artists/<id>/edit
│   │   ├── [id]/assets/page.tsx       /admin/artists/<id>/assets (upload, public/private toggle)
│   │   └── [id]/videos/page.tsx       /admin/artists/<id>/videos (generated jobs, public/private toggle)
│   ├── releases/                      /admin/releases (CRUD)
│   ├── videos/                        /admin/videos (CRUD — YouTube videos)
│   ├── news/
│   │   ├── page.tsx                   /admin/news (post list)
│   │   ├── new/page.tsx               /admin/news/new
│   │   └── [id]/edit/page.tsx         /admin/news/<id>/edit
│   ├── applications/                  /admin/applications (review pending)
│   ├── codes/                         /admin/codes (manage QR codes)
│   ├── jobs/                          /admin/jobs (video pipeline observability)
│   └── settings/
│       ├── page.tsx                   /admin/settings (monthly budget, MFA)
│       └── brand/page.tsx             /admin/settings/brand (intro/outro clip upload)
├── signup/[code]/page.tsx             /signup/<code> (QR landing)
├── login/page.tsx                     /login (shared admin + artist)
└── api/
    ├── inngest/route.ts               Inngest webhook
    └── ...
```

## Auth flow

Single Supabase Auth instance handles both admin and artist roles. After login, the user is redirected based on `profiles.role`: admins to `/admin`, artists to `/portal`.

Route protection (`src/proxy.ts`) protects `/admin/*` and `/portal/*`. Unauthenticated → redirect to `/login` with the original destination as `?next=`. Wrong role → redirect to the appropriate dashboard.

## Environment variables

See `.env.example`. Phase notes:

| Variable | Phase | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | 1 | |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 1 | Safe to expose |
| `SUPABASE_SERVICE_ROLE_KEY` | 1 | **Server-only.** Used for admin actions and Inngest functions. Never import into a Client Component. |
| `RESEND_API_KEY` | 3 | |
| `RESEND_FROM_EMAIL` | 3 | e.g. `noreply@oneflamerecords.com` |
| `INNGEST_EVENT_KEY` | 4 | |
| `INNGEST_SIGNING_KEY` | 4 | |
| Retired generation-provider variables | Historical | Not required by the current application |
| `NEXT_PUBLIC_SITE_URL` | 1 | `https://oneflamerecords.com` in prod, `http://localhost:3000` local |

## Customer Email Studio — October 18, 2026 (local candidate)

`/admin/email-studio` uses the existing administrator and second-step sign-in guards. `email_studio_templates` contains plain subject/opening/body overrides, version, editor and timestamp. The service-only `save_email_studio_template` routine checks the actor’s current administrator role and expected version; stale writes fail. Direct anonymous/authenticated table access and routine calls are denied. Live application approval/rejection, staff invitation resend and subscription confirmation/unsubscribe senders load overrides through `renderManagedEmail`; missing rows use defaults, lookup errors stop the send. Secure app links, names and required expiry notices are rendered separately and escaped.

`email_studio_tests` keeps fixed administrator recipient, payload and attempt identity. A trigger protects identity/content/creation time and accepted receipts. The service-only preparation routine checks the administrator and their own sign-in email, rate limits new tests, and quarantines unresolved retries after 23 hours. Server code also checks verified sign-in email and current sign-in assurance. Provider acceptance requires a receipt ID; retries use the same provider idempotency key. The test renders synthetic details/non-working sample links. No provider-managed authentication template is changed.

Newsletters keep the existing immutable run/recipient snapshot and resume functions. Preview sanitizes the unsaved Markdown; review signing binds exact subject/body to the current administrator. The send action requires that proof plus explicit review approval. Editing invalidates client approval, and crafted stale proofs fail server-side before creating a run. Subject/body whitespace is preserved consistently. Test sends use the same fixed-attempt mechanism and synthetic unsubscribe links. Existing saved sends remain read-only; their prior receipts are not relabelled as delivery.

Release dependency: apply `20261018000006_email_studio.sql` with separate approved migration/release steps before deploying sender changes. Migration has only new tables/routines/triggers and leaves existing historical customer records intact. Until applied, saved-template lookups fail closed. No remote migration was applied for this candidate.

## Fola Village (26 October 2026)

`src/app/(public)/fola-village/page.tsx` is the village landing page inside the existing public layout. Assets and route-specific icons/share metadata use `public/brand/fola-village/`. Shared header/footer and sitemap expose the page. No new database, form, runtime package or visitor booking system is introduced.


## Flames Partner integration — released November 6, 2026

Public section `/flames-partner` contains tiers, Spark applications, guarantor response and the member dashboard. `/admin/partner` contains member administration, weekly payments, tier/test queues, draw scheduling/payment and audit history. Partner-specific `/flames-partner/login` presentation reuses the shared account operations and `/auth/callback`; savings-only accounts cannot enter artist or bar areas. Existing artists with approved savings memberships can use both their artist area and savings dashboard.

Migrations `20261106000001_flames_partner.sql` and `20261106000002_partner_delivery.sql` add namespaced savings data, service-only transactional operations, immutable audit/operation receipts and a private durable email queue. Member reads use the authenticated Supabase client and owner-only row permissions; private guarantor tokens are not exposed to members. Monetary amounts are whole JMD and derived server-side. Queue order and draw funds are isolated by tier and test status.

`src/lib/partner/delivery.ts` reuses One Flame Resend, email layout and Auth. Delivery requires explicit `PARTNER_EMAIL_TRANSPORT=resend`; local verification uses disabled transport. Saved payloads and provider identities support bounded retries. Each claimed job has a lease identity, so a stale worker cannot overwrite a newer result. Ambiguous old sends stop for reconciliation. Approved new accounts recover interrupted provisioning without elevating existing artists.

`GET /api/partner/daily` requires the standard private Vercel `CRON_SECRET` bearer header before any database work. `vercel.json` retains the standalone daily schedule, `0 11 * * *` (06:00 Jamaica), to run late/default/expiry maintenance and retry saved mail. Existing Inngest workers are unchanged. The approved hosted migrations, configuration and daily job were applied on November 6; see `project-memory.md` and `operations.md` for the dated release, account boundaries and remaining delivery limits. Earlier local-disabled verification is not evidence of a real customer email.

## Database guards on privileged columns (carried from chat memory, November 13, 2026)

Migration `20260716000007_lock_privileged_columns.sql` adds `BEFORE UPDATE` triggers
(`guard_*_privileged_columns`) that refuse changes unless the caller is the service role or
an admin. Without them, any signed-in user could patch their own row through the public API and
make themselves admin.

- `profiles`: `role`, `is_bartender` and `artist_id` are frozen.
- `artists`: `status` and `slug` are frozen; bio, socials, streaming and photo stay self-editable.
- `video_jobs`: everything except `is_public` is frozen.

Code that must change these columns uses `createServiceClient()` in a server action or runs as
admin. Never loosen the triggers to make a user-scoped update work.

Migrations go straight to the live database (there is no staging database). Apply an approved
migration and verify it **before** pushing code that reads new columns, because a push to `main`
deploys.

## Contact enquiries — November 16, 2026 (local candidate, not released)

`/contact` offers General enquiry, Studio session, Event, Private hire, Press & media, Sync licensing and Artist submission (`src/lib/contact-enquiries.ts`). After the existing honeypot, validation and per-IP/per-email rate limit, `submitContact` saves the enquiry to `contact_enquiries` with the service client. If the save fails, the sender sees the existing "Failed to send your message" error and no email is sent. After a save, the existing label notification goes to `ADMIN_EMAIL` and one automatic confirmation goes to the sender through `sendEmail` and the editable Email Studio template `contact-confirmation`. Both use provider idempotency keys tied to the enquiry ID. The confirmation never repeats the sender's name or message, so the form cannot be used to relay content to another address. Email results are recorded in `admin_email_status` and `reply_email_status` (`pending`, `sent` = accepted by the provider, `failed`); a failed email after saving does not ask the sender to resend.

Access: row-level security is on. Anonymous users have no table rights. Authenticated users have `SELECT` only, limited by the `contact_enquiries_admin_read` policy to `is_admin()` (administrator role plus the second sign-in step when an authenticator is enrolled). Nobody but the service role can insert, update or delete. The app is single-tenant, so there is no workspace column. `/admin/enquiries` (Community → Enquiries) calls `requireAdmin()` and reads through the signed-in session, so the database rule applies as well.

Release dependency: apply `20261116000001_contact_enquiries.sql` with separate approved migration/release steps **before** deploying the code, otherwise every contact submission fails at the save step. The migration adds one table, two indexes, one policy, and widens the Email Studio template key check; it changes no existing rows. Tests: `scripts/test-contact-enquiries.mjs` (isolated database and mocked provider).

## Three businesses, stage 1 — November 29–30, 2026 (local only, not released)

Plan: `docs/plans/2026-11-29-three-business-expansion-plan.md`. Migrations `20261129000001_three_businesses.sql` and `20261129000002_bar_staff_both_bars.sql`; undo scripts in `supabase/rollbacks/` (never run by tools).

- `businesses`: three fixed rows (Flames Lounge `b0000000-…0001`, Fola Village Bar `…0002`, Petttrice Hair Care `…0003`) with kind, day-end hour, gaming flag and accent colour.
- `business_staff`: one row per person per business (`bar_staff` or `stylist`), active or deactivated with who/when/why. Removing one business never touches the others or the sign-in.
- Every business-owned bar table (`pos_items`, `pos_tabs`, `pos_tab_items`, `pos_voids`, `pos_stock_purchases`, `game_sessions`, `bar_regulars`, `bar_operation_receipts`) has a required `business_id`, default Flames Lounge, so existing rows read as Flames without being rewritten. Lines, voids, restocks and receipts take their business from their tab or item by trigger; `business_id` can never change; gaming sessions are refused where the business does not allow gaming; a tab's regular must be from the same business.
- Access: `has_business_access(business)` (owner after second step, or an active row plus the existing bar role/flag) drives the bar read rules. The till functions check `actor_has_business_access(actor, record business)`. New `bar_open_tab(…, p_business)`; the old five-argument version opens Flames tabs as before. A profile trigger keeps the old bar role/flag and the rows in step.
- Server code: `src/lib/business.ts` (`requireBusinessAccess`, `requireBarAccess`, `getCurrentBusiness`, `rememberBusiness`) and pure rules in `src/lib/business-choice.ts`. The device remembers the bar in the http-only cookie `of_business_bar`; it is re-checked on every request. `/bar/business` is the deliberate chooser. Bar pages filter by the current bar; actions check the record's own business.
- `business_trading_date()` exists for stage 4 and is unused.
- Local preview: `supabase start -x vector,logflare` (installed CLI 2.105; the npx 3.x CLI rejects `config.toml`), `supabase db reset --local`, settings in the untracked `.env.development.local`, made-up accounts in `supabase/seed.sql`.

## Three businesses, stage 2 — November 30, 2026 (local only, not released)

Migrations (additive; undo scripts in `supabase/rollbacks/`, never run by tools):

- `20261130000001_bar_menus_per_business.sql`: `pos_items.copied_from_item_id` with one copy per source item per bar; item rules (menu items belong to a bar, no Game Time where gaming is not allowed, a bottle and its stock item in the same bar); a Game Time sale line is refused where gaming is not allowed; a game session's `tab_item_id` must be a Game Time line on a tab of the same bar; owner-only `bar_copy_items(actor, source, target, item_ids)`; per-bar report functions `bar_sales_payment_summary_for`, `bar_sales_by_category_for`, `bar_sales_top_items_for` (category and item figures leave comp tabs out). The old `bar_sales_*` functions and all stage 1 functions are unchanged.
- `20261130000002_gamer_tables_lock.sql` (kept separate so it can be left out at release): retired gamer tables keep all data; browser roles lose all write rights; balances readable by the owner only, members by Flames Lounge staff and the owner (plus a member's own row).

Same product, different price and stock: each bar has its own menu rows. Sale lines keep the price and cost of the moment of sale, so menu price changes never alter history. Copying sets stock to 0 (or not tracked) and copies no tabs, sales, restocks or regulars.

Owner bar pages (`/admin/bar`, `/items`, `/items/new`, `/items/[id]/edit`, `/items/copy`, `/inventory`, `/sales`, `/tabs`) show one bar at a time, picked by `?bar=<slug>` (`getAdminBar()` in `src/lib/business.ts`; default Flames Lounge; the salon is never a bar choice). Comps are shown as "Given free" on their own line and left out of sales on the overview, sales and order history pages. Report day boundaries are unchanged until stage 4.

Tests: `scripts/test-bar-businesses.mjs` (in `npm test`); real local database probe `scripts/local-stage2-probe.sql` (rolled back; see its header).

Release checks (separate approval; read-only, before applying `20261130000002`):

```sql
SELECT (SELECT count(*) FROM public.gamer_members) AS members,
 (SELECT count(*) FROM public.gamer_balance_transactions) AS balances,
 (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.gamer_balance_transactions'::regclass) AS balance_rules_on,
 (SELECT string_agg(grantee || ':' || privilege_type, ',' ORDER BY grantee, privilege_type)
  FROM information_schema.role_table_grants
  WHERE table_schema = 'public' AND table_name IN ('gamer_members', 'gamer_balance_transactions')
   AND grantee IN ('anon', 'authenticated')) AS browser_rights,
 (SELECT string_agg(polname, ',') FROM pg_policy WHERE polrelid = 'public.gamer_members'::regclass) AS member_rules;
```

Expected locally before the lock: 0, 0, false, full browser rights, `gamer_members_bar_staff_all,gamer_members_select_self`. If the live copy differs, stop and check with Frank before applying the lock.

## Three businesses, stage 3: Petttrice Hair Care — November 30, 2026 (local only, not released)

Migration `20261130000003_salon.sql` (additive; undo `supabase/rollbacks/20261130000003_salon.down.sql`, which refuses while salon records, salon staff rows or staff accounts exist):

- New `staff` role (no portal or bar rights of its own; access comes only from business rows) and `business_staff.display_name` (the name shown on the till instead of an email).
- Stage 1 review fix (c): `has_business_access(business, kind)` and `actor_has_business_access(actor, business, kind)` also require the business kind and the matching job. Bar read rules on `pos_items`, `pos_tabs`, `pos_tab_items`, `game_sessions`, `pos_voids` and `pos_stock_purchases` now use the `'bar'` form; `pos_tabs`, `bar_regulars` and `game_sessions` refuse a non-bar business. The one-argument versions stay for older callers.
- `salon_services` (services and hairstyles, whole-dollar price, active flag, order), `salon_payments` (business, unique request number, service, service name and list price at that moment, amount, price note, stylist, cash or bank transfer, paid-at, entered-by, status with who/when/why), `salon_refunds` (owner corrections: cancelled = entered in error, refunded = money given back, one per payment) and an append-only `business_change_log`. Payments and corrections cannot be edited or deleted; only the status changes, once. A changed price needs a note (table check). Browser roles can read their own salon's rows; all writes are server-only functions.
- Server-only functions: `salon_save_service` (owner; price change or deactivation needs a reason; logged), `salon_record_payment` (salon access; full payment only; active service and an active stylist at that salon; repeated request number returns the same payment), `salon_correct_payment` (owner only), `business_period_bounds(business, 'day'|'week'|'month', date)` (calendar day ending at the business's day-end hour, Monday–Sunday week, calendar month, Jamaica time) and `salon_collections` (total, by service, by stylist; cash and bank transfer apart; cancelled left out; refunds apart in the period given back).

No booking, deposit, instalment or commission tables or fields.

Screens: `/salon` (service → stylist → full payment received, amount pre-filled and editable with a note → cash or bank transfer → "Save J$… — method — service — stylist"; one request number per payment), `/salon/payments` (a day's payments). Salon screens use the Petttrice Hair Care name strip and band, browser title "Petttrice Hair Care", and no bar or gaming links. Owner: `/admin/salon` (collections by day/week/month, by service and stylist), `/admin/salon/payments` (cancel or refund with reason), `/admin/salon/services`, `/admin/salon/staff` (invite with own email through the existing sign-in provider invite; add an existing account such as a bartender on purpose; remove or give back salon access with a reason). The Bar Staff "promote" form can add a salon staff account to a bar on purpose (the account becomes bar staff and keeps its salon row). `src/proxy.ts` sends `staff` accounts to `/salon` and requires an active stylist row (or the owner) for `/salon`.

Tests: `scripts/test-salon.mjs` (in `npm test`); real local database probe `scripts/local-stage3-probe.sql` (rolled back; see its header). `scripts/test-bar-businesses.mjs` now undoes and reapplies stage 2 on its own.

Open for release: the first invitation email uses the sign-in provider's hosted template (not inspected or changed); the salon "resend invite" is not offered because the managed staff-invitation wording is bar-branded; the set-password page still says "portal". Wording changes need Frank's approval.

## Three businesses, stage 4: cash, closing and reports — November 30, 2026 (local only, not released)

Migration `20261130000004_cash_and_reports.sql` (additive; undo `supabase/rollbacks/20261130000004_cash_and_reports.down.sql`, which refuses while any cash record exists):

- Trading days: the bars run 5 a.m. to just before 5 a.m. Jamaica time, the salon midnight to midnight (`businesses.day_end_hour`). Weeks run Monday to Sunday and months are calendar months built from each business's own days. The database uses `business_trading_date` and `business_period_bounds`; the code uses `src/lib/trading-day.ts` (same rule, unit-tested against the database). Money counts by payment time (`pos_tabs.closed_at`, `salon_payments.paid_at`).
- `cash_days` (one per business per trading day: opening float, suggested float = last standing count, who/when, float corrections with who/when/why and a change-log row), `cash_movements` (expense, supplies, owner handover, tips paid out, other removal, cash added; positive whole dollars, reason, who/when; cancel fields only, once), `cash_counts` (counted, expected and difference worked out by the database at the count, breakdown, note, who/when; reopen fields only, once; one standing count per day by a unique index). Every entry has a database-unique request number. Nothing is edited or deleted.
- Expected closing cash = float + cash collected (cash tabs; salon cash payments not cancelled) + cash tips (tabs paid cash or comp) + cash added − cash removed − salon cash refunds given back that day. Restocks on the stock screen are not drawer cash. Gaming money is only the Game Time line on a paid tab; session list prices are never added.
- Server-only functions: `cash_open_day`, `cash_correct_float`, `cash_record_movement`, `cash_cancel_movement`, `cash_count_day` (staff of that business for today's or the previous trading day; the owner for any started day; a counted day refuses entries), `cash_reopen_day` (owner only, reason, logged), `cash_day_figures`, `business_report(business, 'day'|'week'|'month', day)` (sales, cash/bank/other, given free, tips, refunds, cash expenses and handovers, cost, game session count, unpaid tabs now) and `bar_sales_*_between` (period versions for the sales page; the stage 2 `*_for` functions are unchanged). Browser roles can read cash rows only for businesses they work at (`has_cash_access`).

Screens: `/bar/cash` and `/salon/cash` (float, cash in/out, cancel with reason, count and close; today or the previous trading day). Owner: `/admin/reports` (three business cards and a combined line for each business's own today, week and month, with a plain note that each business uses its own trading day), `/admin/reports/[slug]` (one business's day/week/month report and its cash days, reopen with reason), `/admin/reports/[slug]/cash` (any started day's drawer). `/admin/bar`, `/admin/bar/sales`, `/admin/bar/inventory`, `/bar` and `/bar/sessions` now use the bar's trading day by payment time, calendar weeks and months (no midnight, tab-opened or rolling 7/30-day windows); sessions are shown as counts, not money.

Stage 3 review fix: salon and bar invitations set the `staff` role straight after the invite (only if still `artist`), so a later failure never leaves an invited account with portal access; the bar invite then writes the chosen bars and sets `bartender` last.

Tests: `scripts/test-cash-and-days.mjs` (in `npm test`); real local database probe `scripts/local-stage4-probe.sql` (rolled back). `scripts/test-salon.mjs` now undoes and reapplies stage 3 on its own.

Pre-release fixes (November 30, 2026, local, not yet re-reviewed):
- `cash_cancel_movement` and `cash_correct_float` take the same per-day lock as `cash_count_day` (advisory lock on business and trading day) before checking for a standing count, so neither can change a day being closed at the same moment. Amended in the unreleased `20261130000004`. Tests: `scripts/test-cash-and-days.mjs` section 5; real two-session race probe `scripts/local-cash-lock-probe.sh` (local only; keeps made-up cash rows, reset afterwards).
- `20261130000005_revoke_browser_truncate.sql`: removes TRUNCATE from `anon`, `authenticated` and `PUBLIC` on every public table and from postgres's future-table defaults. A read-only hosted check found the browser roles held it on 26 of 47 tables. Reading, writing, row rules and data unchanged; `service_role` keeps it. Undo restores only the future-table default. Test: `scripts/test-truncate-revoke.mjs`.
- Set-password page wording is neutral ("finish setting up your account", "Set password & continue") because salon and bar staff land there too.


## Event artwork and Jamaica times — December 2, 2026 (local candidate)

Migration `20261203000001_event_artwork.sql` adds nullable `events.image_url` and
`events.image_alt`. Existing rows, policies and media remain. Event artwork uses
existing `/events/` raster assets or HTTPS Supabase public-storage raster URLs,
validated in the server action and again before public rendering. No image uploads,
new storage bucket, HTML descriptions or external image domains were introduced.
The public Lounge event card now shows artwork without cropping, venue and the
saved plain-text description. Image description is editable for screen readers.

Event date inputs are Jamaica wall time, converted to an explicit UTC instant on
save. Edit, admin list and public displays use `America/Jamaica` (UTC-5 year-round).
No existing event dates are shifted by the schema migration. Pardy's known older
19:00Z record requires its separate, narrowly scoped correction to 00:00Z on
December 5 to represent December 4 at 7 PM in Jamaica; apply only with release
permission and a current-row guard. The new app requires the artwork migration
before deployment. Isolated tests: `node scripts/test-events.mjs`.

## Public event details — December 3, 2026 (local candidate)

`/events/[id]` is the stable public event URL. The Lounge event card opens this
page; ticket links remain separate so links are never nested. The detail page
shows the event title, full date including year, Jamaica time labelled “YAAD TIME”,
venue, saved plain-text description and optional complete flyer. Flyer display uses
`object-contain`; its original safe image URL is also available through “Open full
flyer”. No event-specific title, artwork or menu is hardcoded in the page.

`src/lib/public-event.ts` validates the UUID before creating a service client and
requires both the exact ID and `is_public = true`. Page rendering and share metadata
use this same lookup. Invalid IDs, missing rows and private events return not found;
database errors fail rather than render partial data. The route is `force-dynamic`,
with no static event enumeration or persistent detail cache, so a later request
checks current public status. Public past events remain reachable. No additional
migration is needed beyond the optional event artwork columns above.

Event changes invalidate the Lounge, `/events/[id]` pages and the sitemap. The
sitemap includes event IDs only from an explicitly public-filtered query. Tests in
`scripts/test-event-detail.mjs` exercise the actual lookup, page and metadata with
isolated service responses, including public-to-private transitions, safe image and
ticket links, escaped descriptions, missing artwork, past dates, route invalidation
and public-only sitemap selection. The test is included in `npm test`.
