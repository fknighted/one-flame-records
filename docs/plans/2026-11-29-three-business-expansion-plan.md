# Plan: one app, three businesses — Flames Lounge, Fola Village Bar, Petttrice Hair Care

Date: November 29, 2026. Status: **plan only, waiting for Frank's approval.** Nothing has been built yet. No code, database, account or published page has changed.
Work record: `Delegations/expand-the-one-flame-bar-system-into-three-businesses-flames.md` (Claude OS root).

## The short version

The bar till today knows about one business only. Every menu item, tab, sale, stock count, game session and staff permission belongs to "the bar", and that means Flames Lounge. The plan adds a **business** label to every bar record. All existing records get the Flames Lounge label without being copied. Each person is given access to particular businesses. Fola Village Bar and Petttrice Hair Care are then built on that base.

The work runs in four stages, each tested on this computer before the next starts:

1. **Business separation, staff and branding.** Add the three businesses and per-business staff access. The device remembers the chosen business. Every screen shows which business you are working in.
2. **Bar menus, prices, stock and tabs.** Fola gets its own menu, prices, stock and tabs. Common items can be copied from Flames, but stock, tabs and sales are never copied. Gaming is blocked at Fola on the screens, on the server and in the database.
3. **Salon.** Salon staff get their own accounts. Owners can manage services. Recording a payment goes: service → stylist → full payment → method → save. Reports show collections by service and by stylist.
4. **Cash and reports.** Opening float, cash expenses, owner handovers and counted closing cash, with the difference shown. The bar day runs 5 a.m. to 5 a.m. and the salon day runs midnight to midnight. There are per-business reports and a combined owner overview.

After that, a reviewer who did not build it checks everything, and Frank gets a local preview.

Things the code shows that Frank should know before approving:

- **Late-night sales will move to the night they belong to.** Today the bar's "today" starts at midnight Jamaica time, so a sale paid at 2 a.m. counts toward the next calendar day. After stage 4, payments made between midnight and 4:59 a.m. count toward the previous trading day. Past days in reports will regroup the same way. No stored figure changes, because daily totals are calculated when a report is viewed, not saved. The code cannot say how much money moves. That depends on how much is paid after midnight, which only the live data shows.
- **The bar's reports do not agree with each other today.** The bartender home screen counts a tab on the day it was paid. The owner overview counts a tab on the day it was opened. "This week" and "this month" are the last 7 and 30 days, not calendar weeks and months. The game-sessions page uses calendar weeks and months. Stage 4 makes them all use payment time and the same day boundary.
- **Gaming money is in two places.** Each game session stores a list price (J$300 or J$600). The real charge is a separate "Game Time" item that the bartender adds to a tab. The game-sessions page adds up the list prices as "revenue", so gaming can look counted twice. The plan counts gaming money only once, through the tab payment.
- **The bar takes cash and "comp" only** ("comp" means given free). Card was removed deliberately in an earlier change. Comp tabs are currently counted in sales totals even though no money comes in.
- **Some changes do not record who made them.** These are: the owner's direct stock overwrite, menu edits and deletes, ending a game session, and individual items added to a tab. (Items added to a tab are recorded only in a separate request log, not on the item itself.) The plan adds who-and-why to each.

Six decisions change what gets built. They are at the end, each with a recommendation.

---

## 1. What exists today (checked in the code)

### Who can do what

| Role | Today's access | Where this is checked |
|---|---|---|
| Owner (`admin`) | Everything, after the second sign-in step if one is set up | `requireAdmin()` in `src/lib/auth.ts`, `is_admin()` in the database |
| Bartender (`bartender`) | The till at `/bar` | `requireBarStaff()`, `src/proxy.ts`, `is_bar_staff()` in the database |
| Artist with bar access (`artist` + `is_bartender`) | Artist portal and the till | Same three checks |
| Artist | Artist portal only | Proxy |
| Partner | Flames Partner pages only | Proxy |

- **Inviting a bartender** (`src/app/admin/bar/staff/actions.ts`): the owner enters a name and email. The sign-in provider sends its own invitation email. The account becomes `bartender` and the person sets a password at `/auth/set-password`. A resent invitation uses the managed "staff-invitation" email, which currently says "One Flame bar account".
- **Deactivating** blocks the whole account (a long sign-in ban). It is not limited to one business. "Active bartender" today means bar access and no ban.
- **New sign-ups** always become `artist`. Only the owner's server actions can grant staff roles. This protection stays.

### Bar tables

| Table | What it holds | Who-entered today |
|---|---|---|
| `pos_items` | Menu items, price, cost, stock, reorder level, bottle/shot link (`bottle_parent_id`), section, category (`drink`, `beverage`, `food`, `snack`, `game_time`) | None |
| `pos_tabs` | Customer tabs: open, away (customer left unpaid), closed, voided; total, tip, payment method, `closed_at` (= payment time) | `opened_by`, `closed_by` |
| `pos_tab_items` | Lines on a tab, with price and cost saved at the moment of sale | None on the line itself |
| `pos_voids` | Record of each cancelled line or voided tab, with reason | `voided_by` |
| `pos_stock_purchases` | Record of each restock | `added_by` |
| `game_sessions` | Walk-in game timer, duration and list price | `started_by` only |
| `bar_regulars` | Saved regular customers | None |
| `bar_operation_receipts` | One row per till action, keyed by a one-time request number, so a repeated tap does nothing | `actor_id` |
| `gamer_members`, `gamer_balance_transactions` | Retired gamer accounts. The tables are kept but unused. | — |

- **Database access rules** (RLS, meaning row-level security: the database itself decides which rows a signed-in person may see). Bar tables allow reading by anyone who is bar staff. Direct writes from the browser are switched off. All writes go through server code, using a server-only key that skips those rules, and through locked database functions: `bar_apply_operation`, `bar_open_tab`, `bar_record_purchase`, `bar_save_regular`.
- **So the real gate is the server code**, plus the staff check inside each database function. Both need a business check, not just the access rules.
- **Duplicate taps.** Till actions carry a one-time request number (`useRetryableAction` plus `bar_operation_receipts`). Starting a game session does not, so a double tap can start two sessions.
- **Money.** Whole Jamaican dollars (`*_jmd` columns), decided August 9. Sale lines save the price and cost at the time of sale, so history survives later price changes.
- **Payment methods.** The `pos_tabs` table allows `cash`, `card` and `comp`. The close-tab function and screen accept only `cash` and `comp`; card was removed in commit `107dd79f`. Bank transfer does not exist anywhere.
- **Tips** are saved on the tab (`tip_jmd`) and left out of sales totals.

### The "today" boundary

- `jamaicaMidnight()` in `src/lib/bar/pos.ts` returns **midnight Jamaica time** (05:00 UTC; Jamaica has no daylight saving). Every bar "today" uses it.
- Bartender home (`src/app/bar/page.tsx`): today = tabs **paid** (`closed_at`) since midnight.
- Owner overview (`src/app/admin/bar/page.tsx`): today = tabs **opened** (`created_at`) since midnight and now closed. A tab opened before midnight and paid after it is missing. Week and month are rolling windows (`jamaicaMidnight(7)` and `jamaicaMidnight(30)`).
- Sales page (`src/app/admin/bar/sales/page.tsx`): payment time, rolling windows, using the aggregation functions in `20260717000002`.
- Game sessions page: list prices by end time, calendar week (Monday start) and calendar month.
- `jamaicaMonthStart()` exists but the bar does not use it.

### Fola Village and Petttrice today

- `/fola-village` is the village's public page, with its own approved logo files in `public/brand/fola-village/` (drum, emblem, wordmark) and guidance in `design-system/fola-village.md`. There is no Fola bar, menu or staff yet.
- `/haircare` and `/haircare/styles` are the live Petttrice public pages: black page, cream name strip, yellow and red blocks, poster lettering. Petttrice has a text name but no logo file. There is no salon data in the database.

### Tests and local setup

- `npm test` runs Node scripts. The database tests (`scripts/test-audit-repairs.mjs`, `test-flames-partner.mjs`, `test-contact-enquiries.mjs`, `test-partner-delivery.mjs`) build a throwaway Postgres database in memory (PGlite). They run **every migration in order**, then test real permissions and functions with made-up data. No network, no credentials, no customer data.
- Code tests load TypeScript files directly with stand-in services (`test-security-boundaries.mjs`).
- There is no browser test framework in the repository. Earlier reviews used the session's browser tools and saved results under `docs/audits/`.
- Local Supabase (`npx supabase start`) needs Docker. Docker and Colima are now installed on this Mac. Older notes say "no local Docker". Whether local Supabase actually starts has **not** been tried.
- **Caution:** the project memory says `.env.local` was set up against the hosted database. I did not open it. A local preview must use a separate settings file that points only at the local database. Otherwise preview clicks would change live data.

---

## 2. Rules that apply to every stage

- **Additive database changes only.** New tables, new columns and new functions. No dropped tables or columns, and no rewriting of existing values. Access rules and functions may be replaced. Each replacement keeps the old definition in a matching undo script.
- **Undo scripts.** Each migration (a numbered database change file) gets a matching undo file in `supabase/rollbacks/`. That folder is deliberately outside `supabase/migrations/`, so no tool runs it automatically. Tests apply the change, undo it, apply it again, and confirm that today's Flames-only tests still pass after the undo.
- **Local only.** Migrations run only in the in-memory test database and, for the preview, a local Supabase. Nothing is applied to the hosted database. Applying the migrations live is a separate release that needs Frank's approval: backup first, migration before code, then the checks listed in each stage.
- **Safe order for the later release.** New columns default to Flames Lounge, and old database functions keep working alongside new ones under new names. So the live migration can be applied before the new code goes live without breaking the current till.
- **Every write checks the business on the server.** The business is taken from the record being changed (for example the tab's own business), never trusted from the browser. The person must have active access to that business, or be the owner.
- **Every new action carries a one-time request number.** This applies to salon payments, cash entries, closing counts, copying items and starting game sessions, so a repeated tap saves once.
- **Corrections are never silent edits.** They are cancellations or refunds that keep who, when, what and why. Paid records are never deleted.
- **Money stays in whole Jamaican dollars.** Prices saved on a sale never change afterwards.

---

## 3. Stage by stage

### Stage 1 — Business separation, staff and branding

**New tables**

- `businesses`: three fixed rows with known identifiers.
  - Fields: name, short slug (`flames-lounge`, `fola-village-bar`, `petttrice-hair-care`), kind (`bar` or `salon`), day-end hour (5 for the bars, 0 for the salon), whether gaming is allowed (Flames yes, Fola no, salon no), and brand settings.
- `business_staff`: one row per person per business.
  - Fields: active or inactive, job (`bar_staff` or `stylist`), invited by, activated at, deactivated by, when and why.
  - Turning off one business never touches the person's other businesses or their sign-in.

**Existing staff**

- The migration gives every bar-staff account that is not banned (bartenders, and artists with bar access) an active row for **both** Flames and Fola.
- Banned accounts get an inactive Flames row, so their history still has a business.
- Before the live release, the result must equal the three active bartenders Frank named. If it does not, stop and check. See 4(b).
- `is_bartender` and the `bartender` role stay and are kept in step, so old screens and the undo script still work.

**Database rules and functions**

- New `has_business_access(business)`: true for the owner (with the second sign-in step) or an active staff row for that business.
- New `business_trading_date(business, time)`: works out which trading day a moment belongs to. It is created now and used in stage 4.
- The owner keeps everything. Artist portal and Partner access do not change.

**Screens and server code**

- `src/lib/auth.ts`:
  - `requireBarStaff()` becomes `requireBusinessAccess(businessId)`.
  - New `requireBarAccess()` and `requireSalonAccess()`.
  - `src/proxy.ts` sends `/bar` and the new `/salon` to people with matching access.
- **Remembered business.** The device keeps the chosen business in a cookie (a small note the browser keeps; this one cannot be read by page scripts). It is re-checked against the person's access on every request.
  - People with one business never see a chooser.
  - Switching is a deliberate "Switch business" screen that lists only that person's businesses. It warns when the current business has open tabs.
- **Branding while working.** A coloured business band with the name sits on every till and salon screen. Page titles, confirmation buttons and receipts name the business, for example "Collect J$2,400 for Fola Village Bar".
  - Flames Lounge: flame red with the One Flame mark.
  - Fola Village Bar: the official Fola emblem and wordmark.
  - Petttrice Hair Care: the cream name strip from its public page; text only, because there is no logo file.
- **Staff screen** (`/admin/bar/staff` becomes `/admin/staff`): invite, give or remove access per business, with a reason for removal. Resend invitation as today.

**Local tests (new `scripts/test-business-separation.mjs`, added to `npm test`)**

| Frank's check | Test |
|---|---|
| Every business-owned table has a business | List the columns in the test database and fail if a bar table has no business |
| Existing records belong to Flames, no duplicates | Fill fake history, migrate, compare row counts and totals before and after; every row is Flames |
| Staff see and change only their businesses, enforced on the server and in database rules | A person with Flames access only tries to read and write Fola through direct database access and through every database function; all refused. Server actions tested with stand-in services |
| The current active bartenders get both bars with unchanged sign-ins | Fake bartenders (active, banned, artist-with-bar-access) get the right rows; accounts and passwords untouched |
| Owner and artist access unchanged | Existing tests still pass, plus explicit owner and artist cases |
| Device remembers the business; switching is deliberate | Unit test of cookie checking: a business the person cannot use is ignored and the chooser is shown |

### Stage 2 — Separate bar menus, prices, stock and tabs

**Tables that gain a business** (defaulting to Flames for every existing row):

- `pos_items`, `pos_tabs`, `pos_tab_items`, `pos_voids`, `pos_stock_purchases`, `game_sessions`, `bar_regulars`, `bar_operation_receipts`.
- For `pos_tab_items`, the business is filled automatically from its tab, and a check refuses a mismatch.

**New fields**

- `pos_items.copied_from_item_id`: remembers where a copied item came from, and blocks copying the same item twice.
- `pos_tab_items.entered_by`: who added the line.
- `game_sessions.ended_by` and a request number.
- New `stock_adjustments` table: the owner's direct stock overwrite becomes a recorded adjustment with who, before, after and why.
- Menu items that have sales are deactivated rather than deleted.

**How "same product, different price and stock" works**

- Each bar has its own menu rows. Fola's Red Stripe is a separate row from Flames' Red Stripe, with its own price, cost and stock.
- This keeps today's tested stock logic unchanged, including bottles and shots. A bottle and its shots must belong to the same business.

**Copying common items** (owner screen "Copy items from Flames Lounge")

- The owner picks items and sees a preview first.
- What is copied: name, category, section, description, bottle and shot settings, reorder level, and price and cost as starting values that can be edited.
- Stock starts at 0, or "not tracked" if the source item is not tracked.
- Nothing from tabs, sales, restocks or regulars is copied. Game Time items are never copied to Fola. Repeating the copy skips items already copied.

**No gaming at Fola**, enforced in three places:

- **Screens:** no Sessions link and no Game Time category at Fola.
- **Server:** the start-session action and the add-item action refuse.
- **Database:** checks refuse a `game_time` item or a game session for any business that does not allow gaming. `bar_apply_operation` refuses too.

**Database functions**

- New versions of the till functions take the business into account: the person must have access to the tab's business, and the item must belong to the same business as the tab.
- Old versions stay until the new ones are proven live, and are retired later in a separately approved migration.

**Screens**

- `/bar` (home, tabs, inventory, regulars, sessions) and `/admin/bar/*` (items, inventory, sales, tabs) show only the current business.
- The owner pages get a business picker.

**Local tests (`scripts/test-bar-businesses.mjs`)**

| Frank's check | Test |
|---|---|
| Same product, different prices and stock at each bar | Two rows with the same name; selling at Fola changes only Fola's stock and uses Fola's price |
| Selling or restocking affects only that bar | Restock at Fola; Flames stock and restock records unchanged. A Flames item cannot be added to a Fola tab |
| Copying to Fola copies no stock, tabs or sales | Copy, then compare tab, sale, restock and void counts; Fola stock is 0 or not tracked; copying twice adds nothing |
| No gaming at Fola on screen and server | Database and server refuse a Game Time item or a session at Fola; screen check in the browser preview |
| Flames history intact | All Flames totals, stock and voids are identical before and after |

### Stage 3 — Salon (Petttrice Hair Care)

**New tables** (all Petttrice-owned, all with access rules)

- `salon_services`: name, price, active flag, display order, created and updated by.
  - Every price change or deactivation is recorded in `business_change_log` (who, what, before, after, why).
  - A service that has payments can be deactivated but not deleted.
- `salon_payments`: one row per completed service.
  - It saves: business, service, service name and list price at that moment, amount paid, stylist, payment method, paid-at time, entered-by, and a request number that must be unique.
  - It also has status (paid, cancelled or refunded) with who, when and why.
- `salon_refunds`: amount, method, reason, who and when, linked to the payment.
- There are no tables or fields for bookings, deposits, part-payments or commissions.

**Salon staff accounts**

- The owner invites salon staff with their own email. They set their own password through the existing set-password page.
- A new `staff` role (an account with no portal or bar rights of its own) is added to the allowed role list. What a staff account can open comes only from its business rows.
- Salon access and bar access are separate rows, so giving one never gives the other. A bartender can be added to the salon, or a stylist to a bar, only on purpose.
- Invitation emails name the business. See risks about the sign-in provider's first email.

**Screens**

- **`/salon`**: choose service, then stylist, then the amount, which is pre-filled as the full price (see decision 2). Then cash or bank transfer, then confirm: "Save J$4,000 — Cash — Knotless braids — [stylist]". Saved once, and the screen goes back to the start.
- **`/admin/salon`**: services (create, edit, price, deactivate), staff, and reports.
- **Reports**: collections for a day, week or month, by service and by stylist, with cash shown apart from bank transfer. Refunds are shown separately.

**Local tests (`scripts/test-salon.mjs`)**

| Frank's check | Test |
|---|---|
| Salon staff invited and activated with own accounts; no automatic bar access, and the reverse | Fake stylist is refused at every bar function and screen; fake bartender is refused at the salon |
| Services created, edited, priced and deactivated | Change log written; a deactivated service cannot be paid for; old payments keep their old price |
| Payment records service, stylist, amount, method, time and who entered it, and appears once in the right report | Report totals by service and stylist equal the payment |
| Repeated taps do not double-collect | Same request number sent three times: one payment |
| No booking, deposits or commissions | Partial or second payment for one service visit refused; no such tables exist |

### Stage 4 — Cash movements, closing and reports

**Trading day**

- Each business has its own day: 5:00 a.m. to 4:59 a.m. Jamaica time for the bars, midnight to midnight for the salon.
- One shared calculation is used in code (replacing `jamaicaMidnight` in bar pages; the old helper stays for anything else) and one in the database (`business_trading_date`).
- Weeks and months are calendar periods built from trading days (see decision 6).
- A bar's month runs from 5 a.m. on the 1st to 4:59 a.m. on the 1st of the next month.

**Money rules in every report**

- Money counts by **payment time**. Tabs count on the day they were paid, not opened.
- Unpaid tabs (open or away) are listed separately as money still owed.
- Cash is shown apart from other methods.
- Expenses are shown apart from sales and never reduce the sales figure.
- Gaming money is counted once, through the tab payment. The session list price is shown only as a session count, not as money.

**New tables**

- `cash_days`: one per business per trading day.
  - Opening float (amount, who, when), closing count (amount, who, when), the expected amount worked out at the moment of counting, the difference, and a note.
  - The previous day's count is offered as the suggested opening float.
  - After the count, the day is locked. A later cash entry for that day needs the owner to reopen it, and the reason is recorded.
- `cash_movements`:
  - Kinds: cash expense (reason required), owner handover, cash added, and tips paid out (if decision 4 is accepted).
  - Each has a positive whole-dollar amount, who, when, a request number, and cancel fields (who, when, why). Entries are never edited.

**Expected closing cash** = opening float + cash collected (bar cash tabs paid and salon cash payments in that trading day) + cash added − cash removed (expenses, handovers, tips paid out) − cash refunds. The difference is counted minus expected, shown in plain words such as "J$500 short".

**Owner overview** (`/admin` business overview)

- Three business cards with today, week and month totals.
- A combined total, with a plain note that the bars' days run 5 a.m. to 5 a.m. and the salon's runs midnight to midnight.
- A link to each business's full report.

**Local tests (`scripts/test-cash-and-days.mjs` plus unit tests of the day calculation)**

| Frank's check | Test |
|---|---|
| Float, expenses, handovers and count recorded per business with person and time | Each entry saved under its business only, with who and when; a repeated tap saves once |
| Expected = opening + collected + added − removed − refunds, with difference | Worked example with every kind of movement; the difference is shown |
| Bar day 5 a.m. to 5 a.m., salon midnight to midnight, the same in daily, weekly and monthly reports and closing | Bar payment at 4:59 a.m. on Dec 1 counts in Nov 30 and in November; at 5:00 a.m. it counts in Dec 1 and December. Salon payment at 11:59 p.m. on Nov 30 counts in November; at 12:00 a.m. on Dec 1 it counts in December. Also year-end (Dec 31 to Jan 1) and a week boundary |
| Gaming cash counted once | Session plus Game Time tab paid in cash: drawer and sales include it once |
| Per-business and combined reports; combined report explains the day boundaries | Combined total equals the sum of the three; the note is present |
| Unpaid tabs separate; expenses apart from sales | Open tab is not in collected money; an expense leaves sales unchanged |

### Stage 5 — Independent review and local preview

- A reviewer who did not build any stage checks every stage against its acceptance line, especially that one business's records can never be seen or changed from another.
- **Local preview:**
  - Local Supabase on Docker or Colima, using made-up businesses, staff and sales only, and a settings file that cannot reach the hosted database.
  - Browser checks at phone and desktop widths: choosing a business, switching, Fola without gaming, a salon payment, closing cash.
  - Results go under `docs/audits/`.
- A plain-language report covers what works, what was tested and what gaps remain.
- No live database change and no publishing without Frank's release approval.

---

## 4. How existing Flames records are assigned

- Each new `business_id` column is added **with Flames Lounge as its default**. In Postgres, adding a column with a fixed default does not rewrite the table: every existing row simply reads as Flames.
  - No rows are copied and no values are rewritten.
  - The current live code, which does not know about businesses, keeps working and still writes Flames records.
- After the new code is live and checked, a later small migration removes the default, so new records must name their business. That migration has its own undo.
- **Undo:** the stage's undo script removes the new tables, columns and functions and restores the old functions and rules. The only data lost is data that belongs to the new businesses. The test suite proves this on the in-memory database.
- **Live release** (separate approval):
  - fresh backup
  - the read-only staff check in 4(b)
  - apply the migrations
  - deploy the matching code
  - controlled checks with made-up records, removed afterwards (as in the October 18 release)

---

## 5. Points checked against the code

**(a) Bar "today" uses Jamaica midnight — confirmed.**
- `jamaicaMidnight()` returns 00:00 Jamaica (05:00 UTC). The 5 a.m. boundary becomes 10:00 UTC.
- Effect: any Flames payment made between midnight and 4:59 a.m. moves from the new calendar day back to the previous trading day. That is the whole change. Payments from 5 a.m. to midnight stay where they are.
- Because totals are calculated when viewed, past days regroup too. Nothing stored changes.
- How much money moves depends on how much is paid after midnight. The code cannot tell; a live read could.
- Correction to the brief: the owner overview's "today" uses opening time, not payment time, and week and month are rolling 7 and 30 days. So Flames figures will shift for those reasons as well.

**(b) Checking the active bartender accounts needs a live read — confirmed.**
- `CLAUDE.md` says remote database commands need explicit release approval and must never be run as routine checks. `AGENTS.md` adds nothing on this.
- Neither file allows routine read-only access to the live database, so this needs **Frank's go-ahead**. Earlier read-only live checks were done under specific approvals.
- Nothing was run.
- Two options: Frank looks at Admin → Bar → Staff himself (it lists bar staff and shows who is deactivated), or he approves one read-only count at release preparation.

**(c) Salon payment methods.**
- The code uses only cash and comp. Card was deliberately removed from the till, and bank transfer does not exist.
- Recommended default: **cash and bank transfer.** No card, matching the bar's removal of it. No comp, because the salon records full payments only.
- This is decision 1.

**(d) Petttrice spelling — confirmed.**
- "Petttrice Hair Care", with three t's, appears 13 times in the source, with no other spelling.
- The plan keeps it. The internal short name is `petttrice-hair-care`; the public address stays `/haircare`.

---

## 6. Risks and unknowns

- **The preview could touch live data.** `.env.local` was set up against the hosted database. The preview must use a separate local-only settings file, and the first preview step proves it is pointing at the local database.
- **Local Supabase is untested here.** Docker and Colima are installed, but starting local Supabase has not been tried. If it does not work, the fallback is a separate hosted test project. That creates an account resource and may cost money, so it needs Frank's approval.
- **The bartender count may not be three.** If the release-time check finds more or fewer active bar-staff accounts, stop and confirm with Frank before giving anyone Fola access.
- **First invitation email wording.** The sign-in provider sends the first invitation using its own template, which was not inspected; it lives in hosted settings. Petttrice staff could get an email that mentions One Flame. Recommendation: send salon invitations through the app's own managed email with the business name, like the resend path already does. The wording is staff-facing text for Frank to approve. Changing the provider template would be a live settings change.
- **A shared device in the wrong business.** Two tabs open on one phone could act for different businesses. Every write checks the record's own business, and the band and confirmation text name the business, but staff still need to look.
- **Report figures will change once.** Payment-time counting, calendar weeks and months, the 5 a.m. boundary and comps shown separately (if decision 3 is accepted) will change Flames figures compared with what Frank sees today. The report should say so for the first weeks.
- **Database type file.** `src/types/supabase.ts` is normally generated from the live database, which is not allowed here. It will be regenerated from local Supabase, or hand-edited as before.
- **Size.** This is the largest bar change so far: about 10 new tables, about 9 changed tables, and new versions of 4 database functions. Each stage should be released on its own after approval rather than all at once.
- **Not determined from the code:** how much is paid after midnight; the exact active staff; whether Fola's bar has its own phone or tablet; whether tips are handed to staff on the spot.

---

## 7. Decisions for Frank

1. **Salon payment methods.** *Recommendation: cash and bank transfer.* Card stays off, as at the bar, and there is no comp. If card is wanted, it is one extra option and is reported as non-cash.
2. **Salon price at payment.** The public page says "from J$3,000", so prices vary. *Recommendation:* the service price is filled in, and staff can change it to the actual whole-dollar amount, with a short note when it differs. It is still one full payment per service. The alternative is a fixed price per service, which means more service entries, one for each length or style.
3. **Comps in reports.** *Recommendation:* show comps as "given free" on their own line, and leave them out of sales and money collected. Today they are counted in Flames sales, so Flames sales totals will drop by the comp value. The alternative keeps comps inside sales as today.
4. **Cash tips.** *Recommendation:* cash tips count in the expected drawer cash on their own line, and paying them out to staff is recorded as a cash removal. Then the count balances whether tips are paid nightly or later. The alternative leaves tips out of the drawer entirely, which only works if staff never put tip cash in the drawer.
5. **Who can refund, cancel a completed payment, or reopen a closed count.** *Recommendation: the owner only.* Staff keep today's rights: removing items and voiding open tabs, with a reason. The alternative adds a "manager" level per business, which means more screens and tests.
6. **What "week" and "month" mean.** *Recommendation:* calendar weeks from Monday to Sunday and calendar months, each built from that business's own trading days. This replaces the current rolling 7 and 30 days. The alternative keeps rolling windows, which do not line up with monthly cash closing.

Already decided and not reopened: one app with three work areas; bars end at 5 a.m. and the salon at midnight; never gaming at Fola; no deposits, booking or commissions.

## Approved — November 29, 2026

Frank approved this plan and all seven recommendations ("And you can approve all seven of the Business Agents' plan", relayed by the Chief of Staff). Salon methods are cash and bank transfer. The salon price is pre-filled and editable with a note. Comps sit on their own line. Cash tips are counted in the drawer, and tips paid out are recorded as cash removed. Refunds and reopening a closed count are owner only. Weeks run Monday to Sunday, with calendar months. The one-time read-only live database look waits for Frank's own go-ahead in the chat that runs it. Building is local only, in a separate working copy at `work/three-businesses` (branch `feature/three-businesses`). Live database changes and publishing need a separate release approval.

## Release prerequisites — added November 30, 2026

Frank, November 30: "Yes, add both to the release checklist" (relayed by the Chief of Staff).

1. **Old gaming tables.** Locally, `gamer_balance_transactions` has its database protection switched off, so any signed-in account could read or change it. `gamer_members` is readable by staff at either bar. Before release: a read-only check of the live copies, then a proposal to lock or remove them. Removing anything needs Frank's own approval at that point.
2. **Next.js security upgrade.** The framework showed a security-upgrade notice during local builds. Frank decides on the upgrade at release time, with the facts in front of him.
