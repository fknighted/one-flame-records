## Website facts update — December 10, 2026, live

Frank asked (Chief chat) for every business website to be reviewed before each gets
a customer service agent. Released `72c32b0f` on Frank's yes (Dec 10): the Contact
intro uses Frank's approved wording naming all form reasons, the Contact search
description lists them, the Flames Partner "All tiers" link returns to
`/flames-partner`, and nine knowledge-base pages match the live site. Production
deployment `dpl_HvcM7sPPD3NnTuDmAe1RmVyK5Znn` serves www/apex; the undo target was
`dpl_Db33dgmcn1AwGP63YBPwDbGfAhNH` (Dec 6). Live checks at desktop and 390px passed.
Open: Lounge hours, address and phone (only Frank can supply); the Next.js security
update is a separate decision. [Release receipt](session-handoffs/2026-12-10-website-facts-release.md);
[review handoff](session-handoffs/2026-12-10-website-facts-review.md);
[sole work record](../../../Delegations/review-and-update-the-one-flame-public-website-facts-before.md).

## Staff password setup repair — December 6, 2026, local

Frank reported setup links still reaching ordinary sign-in and requested a code
repair. The original expired-link redirect was reproduced. Shared setup now owns
one verification attempt, new resent staff links wait for a confirmation click,
invalid/reused links explain replacement, and saving verifies the recipient before
selecting their destination on the server. Actual local browser tests with a fully
synthetic provider passed password creation/save and bar destination, plus phone/
desktop expiry guidance. No real password, account, mailbox, email, hosted setting
or website release changed. Initial provider-sent invitation transport is retained;
the real user's completion and exact link rejection cause remain unverified.
[Repair evidence](audits/2026-12-06-password-setup/report.md). Current checks, source
checkpoint and separate release approval belong to the
[sole work record](../../../Delegations/fix-one-flame-staff-password-setup-so-valid-links-reach-pass.md).

## Pardy’s Earthstrong event live — December 3, 2026

Frank approved publication. The Lounge card now opens the event’s own page with
all details and the final flyer, correctly Friday December4 at7PM YAAD TIME.
Exact reviewed source is saved in GitHub; hosting and application checks passed.
Only the additive artwork migration and existing-event time/flyer assignment were
applied. Actual public click-through, phone/desktop, flyer hashes and separate live
review pass. [Live event](https://www.oneflamerecords.com/events/57f85b9e-37cc-4ddd-99ba-bff803b8fc1c),
[release proof/limits](audits/2026-12-03-event-release/report.md),
[handoff](session-handoffs/2026-12-03-earthstrong-live.md).
The [sole work record](../../../Delegations/show-event-artwork-and-descriptions-on-one-flame-and-create.md)
owns the separately requested Campaign Studio Status companion. Earlier local-only
notes below are historical. Existing dependency security findings remain unchanged.
Do not push local authoring main/private creative history; use the reviewed clean
release branch and current remote baseline.

## Clickable Earthstrong event — December 3, 2026, checked locally

The public event name is now Pardy’s Earthstrong; the opening description matches.
Whole-card links and the dedicated event page with full details/final flyer are
implemented and separately checked on phone/desktop. Full tests/typecheck/lint/build
pass; existing software security warnings remain. New route/image schema not yet
released. [Report and previews](audits/2026-12-03-event-pages/report.md);
[continuity](session-handoffs/2026-12-03-clickable-earthstrong-event.md).
Prepared release source excludes private creative history and unused flyer options.
The [sole work record](../../../Delegations/show-event-artwork-and-descriptions-on-one-flame-and-create.md)
owns current release approval and verification.

## Pardy birthday event and flyer — December 2, 2026, checked locally

Frank confirmed Friday December4 at7PM, Flames Lounge, admission “Buy out the bar”
and the supplied menu. Live text event already exists. New optional event artwork,
public descriptions and explicit Jamaica time handling plus the posting flyer are
implemented and independently checked. Full tests/typecheck/lint/build pass;
existing software security findings recorded, no dependencies changed. No hosted
migration or website release. [Report and limits](audits/2026-12-02-event-artwork/report.md);
[continuity](session-handoffs/2026-12-02-pardy-birthday-event.md).
The sole [work record](../../../Delegations/show-event-artwork-and-descriptions-on-one-flame-and-create.md)
owns current release status; source checkpoint local pending release authority.

> Coordination: [Chief of Staff procedure](../../../Operations/SOPs/chief-of-staff-coordination.md). This project’s current documents own its facts; the root `Delegations/` ledger owns commitments.

## Checked bar-switch repair and menu — December 2, 2026, release authorized

Frank authorized fixing the stale-bar bug and publishing it with the grouped admin menu after checks. Runtime candidate `cdf4a70b` binds the displayed bar in new-tab, regular, game and cash forms, rechecks current access/selection, and refuses stale submissions before writes. Actual original actions reproduced the wrong-bar failure; new action/page regressions, full tests, lint, production build and separate review pass. No migration, dependency, staff or financial-data change. [Repair and checks](audits/2026-12-02-bar-switch-release/report.md). Current publication identity and live-check receipt are owned by `/Users/frankknight/Claude OS/Delegations/fix-stale-bar-switching-forms-and-publish-with-the-grouped-a.md`; consult that record rather than older local-only notes below.

## Bars/salon acceptance review and shorter admin menu — December 2, 2026, local menu only

Reviewed published three-business source `aa32910a` (current live identity independently confirmed). The full isolated test suite passes, but new-tab and bar cash forms can silently follow a bar selected in another browser tab; confirmed by actual server-action reproductions. Fola's menu and Petttrice services/staff are still unconfigured. No live records changed. Frank requested grouped admin dropdowns; the isolated menu change passed separate review, TypeScript/lint and interactive phone/tablet/desktop fixture checks. Not published. [Review, findings and limits](audits/2026-12-02-bars-salon-review/report.md); [handoff](session-handoffs/2026-12-02-bars-salon-review-and-menu.md). Build acceptance/history remains in the existing root work record.

## Three businesses, pre-release fixes — November 30, 2026, local only

Cash-drawer timing fix (cancel and float correction now wait for a closing count on the same day), new migration `20261130000005_revoke_browser_truncate.sql` (browser roles can no longer empty tables), neutral set-password wording. Read-only hosted checks: 3 active bar staff; old gaming tables empty with access rules on; TRUNCATE held by browser roles on 26 of 47 tables. Next.js 16.4.1 has 7 moderate advisories fixed in 16.4.5+; upgrade not done (separate decision). Salon resend-invite not built (needs new email wording). Not committed; needs independent review before release. Details: `docs/architecture.md`, stage 4 section.

## Three businesses, stage 4 built — November 30, 2026, local only

Same branch and copy, not committed, not yet independently reviewed. Cash per business: opening float, cash expenses and supplies, owner handovers, tips paid out, other cash out, cash added, and the counted closing cash, each with who and when and a database-unique request number; expected = float + cash collected + cash tips + cash added − cash removed − cash refunds, with the difference in words ("J$250 short"). Counted days lock; only the owner reopens, keeping the old count with who and why. Bars run 5 a.m. to 5 a.m., the salon midnight to midnight, in daily, Monday–Sunday weekly and monthly reports and closing; money counts by payment time. Per-business reports and a combined owner overview at `/admin/reports`. The old owner overview's tab-opened and rolling 7/30-day figures are replaced, so Flames figures will shift once (payments after midnight move to the previous evening). Stage 3 invite order fixed for salon and bar. Migration `20261130000004_cash_and_reports.sql`. Tests: `scripts/test-cash-and-days.mjs`, `scripts/local-stage4-probe.sql`. Details: `docs/architecture.md`. Not released.

## Three businesses, stage 3 built — November 30, 2026, local only

Same branch and copy, not committed. Petttrice Hair Care: salon staff accounts (new `staff` role plus a salon row; salon and bar access never imply each other, and the owner adds a bartender to the salon or a stylist to a bar only on purpose); owner price list for services and hairstyles; payments go service → stylist → full payment → cash or bank transfer → save, with the price pre-filled and a note when changed; repeated taps save once (unique request number); owner-only cancel or refund with who/what/why; collections by day, Monday–Sunday week and calendar month, by service and stylist, midnight Jamaica time. Stage 1 note (c) fixed: bar tables need a bar business. Migration `20261130000003_salon.sql`. Tests: `scripts/test-salon.mjs`, `scripts/local-stage3-probe.sql`. Details: `docs/architecture.md`. Not released; stage 4 not started.

## Three businesses, stage 2 built — November 30, 2026, local only

Same branch and copy, not committed. Each bar has its own menu rows, prices and stock; the owner copies common items from Flames at `/admin/bar/items/copy` (no stock, tabs or sales; repeat adds nothing); no Game Time at Fola in screens, server and database; game sessions check their linked tab line; owner bar pages have a bar picker; comps shown on their own line where those pages total sales. The retired gamer tables are locked in their own migration `20261130000002_gamer_tables_lock.sql`, pending a read-only live check at release. Tests: `scripts/test-bar-businesses.mjs`, `scripts/local-stage2-probe.sql`. Details: `docs/architecture.md`. Not released; stages 3–4 not started.

## Three businesses, stage 1 built — November 30, 2026, local only

On branch `feature/three-businesses` in `work/three-businesses`, not committed. Added the three businesses, per-person per-business bar access (server code and database rules), a business on every bar record (existing records read as Flames Lounge, nothing copied), the remembered bar with a deliberate chooser, and the business band. Current active bar staff get both bars through migration `20261129000002`; re-run its read-only count at release (expected 3). Tests: `scripts/test-business-separation.mjs`. Details: `docs/architecture.md`. Not released; stages 2–4 not started.

## Petttrice navigation repaired — November 29, 2026

Frank approved publishing the link fix. Production runtime `772bb592` now connects `/haircare` → Hair care → `/haircare/styles`, with the family page brand returning home. Actual browser clicks in both directions passed; separate reviewer independently checked published destinations/content. Exact source is saved in owner GitHub and existing host deployment is READY. [Release evidence](audits/2026-11-29-haircare-navigation/report.md). No design or unrelated navigation changes.

## Flames Partner menu change live — November 29, 2026

The public One Flame desktop and phone menus no longer show Flames Partner. The [direct programme page](https://www.oneflamerecords.com/flames-partner) still loads. The production release `39d7de3d` removes one entry from the shared menu. The GitHub checks passed, and Vercel confirmed the exact commit is serving the public domain.

An independent reviewer checked the scope before release. The live browser check at 1440 and 390 pixels confirmed Flames Lounge and Fola Village still appear and Flames Partner is absent from both menus. The direct page displayed the Flames Partner heading and membership tiers. The release made no database changes. [Vercel release](https://vercel.com/fknighteds-projects/one-flame-records/BNyWK6kWkDg9ya1HXUCze73asAQz).

## Petttrice pages published — November 23, 2026

Both Petttrice pages are live at `https://www.oneflamerecords.com/haircare` and `/haircare/styles`. Runtime source71d9cd72 is saved in owner GitHub; Vercel READY production build and full GitHub checks passed. A different reviewer confirmed actual phone/desktop designs, loaded images, facts/contact targets and no One Flame body/title/share-site wording. The unrelated local main-navigation change is excluded. [Release and limits](audits/2026-11-23-haircare-release/report.md). The sole [release work record](../../../Delegations/publish-the-approved-petttrice-hair-care-pages-and-verify-li.md) owns final serving identity. Earlier local-only haircare notes are history; other holds remain.

## Petttrice Hair Care — November 23, 2026, local only

Frank requested removal of One Flame Records from **both** hair-care pages. Both now use Petttrice-only visible branding, absolute browser titles and share-site names; brand/home links stay within the hair-care pages. No publication.

Frank clarified that `/haircare/styles` should be a full page, keeping the 12-look family collage. It now includes a Petttrice header/navigation, family braiding introduction, services, from J$3,000 pricing, phone booking, Creek Street address/directions and footer. The original `/haircare` gallery page remains unchanged. [Full-page result and checks](audits/2026-11-23-haircare/family-page-report.md). [Sole work record](../../../Delegations/turn-separate-hairstyle-collage-into-a-complete-petttrice-ha.md).

Frank supplied the exact desired screenshot after rejecting the cream editorial interpretation. The selected design is **FIND YOUR NEXT LOOK**: black gallery page, cream name strip, red braids left, two curl photos center, yellow twists right, cream LET’S PLAN YOUR LOOK contact panel. The screenshot, saved locally as `docs/audits/2026-11-23-haircare/owner-gallery-reference.png`, overrides earlier option-number assumptions and earlier visual-acceptance claims. Current implementation follows that gallery reference, not the cream editorial version.

Confirmed services: adult/kids braiding, extensions, washing/blow-drying. Prices from J$3,000. Booking: 876-782-2736. Address: 5 Creek Street, Montego Bay. Four illustrative images reconstructed from the reference are clearly disclosed. Social profiles remain uncreated and postponed. [Current gallery report and checks](audits/2026-11-23-haircare/gallery-report.md). Preview: http://127.0.0.1:3203/haircare . No publishing or main push authorized. [Sole work record](../../../Delegations/build-petttrice-hair-care-at-haircare-using-owner-selected-s.md).

## Contact enquiries saved, with types and auto-reply — November 16, 2026, local only

Frank approved the build. `/contact` now offers Studio session, Event and Private hire alongside the existing choices. Each valid message is saved in the new `contact_enquiries` table (admin-only read) and listed at `/admin/enquiries`; the label email still sends and the sender gets one editable Email Studio confirmation. Tests, types, lint (0 errors, 25 existing warnings) and build pass. Not released: migration `20261116000001_contact_enquiries.sql` must be applied before the code is deployed. Details in `docs/architecture.md`; acceptance and release in [the work record](../../../Delegations/save-one-flame-contact-enquiries-add-studio-event-private-hi.md).

## Public-page design alignment — November 15, 2026, local only

The local candidate aligns six public page openings and the Lounge hero with the approved combined homepage, adds the genuine known-video poster across player uses, and fixes the public confirmation button styling. Existing copy, queries, forms, cards and Fola/Partner/staff identities remain. [Scope, before/after review, checks and limits](audits/2026-11-15-public-consistency/report.md). Local comparison: http://127.0.0.1:3198/. The approved homepage is still live; these further changes are NOT published. Do not push main without publishing authority. [The sole work record](../../../Delegations/match-the-remaining-one-flame-public-pages-to-the-approved-h.md) owns acceptance and continuation.

## Combined homepage published — November 15, 2026

Frank approved and published the selected combination: first-trial hero/video/artist cards with poster Lounge/signing sections; existing Stay in the Loop form remains. Approved runtime source `02f9eeb8` is saved in GitHub and live at https://www.oneflamerecords.com/. Hosted Node24 build/checks and desktop/phone safe browser checks passed. [Release evidence and limits](audits/2026-11-15-combined-release/report.md); [sole release work record](../../../Delegations/publish-the-approved-combined-one-flame-homepage-and-verify.md). The earlier local-only notes below are history for those trial stages; publishing this approved combination does not approve later redesigns or customer-data changes.

## Owner-selected homepage combination — November 15, 2026, local only

The current local candidate uses the exact FIRST TRIAL upper page, video placement and artist-card scroller, plus only the POSTER REDESIGN Lounge and Sign with One Flame sections. Stay in the Loop is the same shared footer/form in both saved versions and remains untouched. Full Taste is not the base. Earlier candidates remain available. [Exact sources, checks and limits](audits/2026-11-14-design-trial/combined/report.md). Actual preview: http://127.0.0.1:3196/; comparison: http://127.0.0.1:3197/. Do not push or publish. The [sole work record](../../../Delegations/combine-one-flame-first-trial-homepage-with-the-selected-pos.md) owns acceptance and continuation. Earlier candidate entries below are historical.

## Full Taste homepage trial — November 14, 2026, local only

The current local homepage is the fourth design, using the installed Taste film layout and native tools while preserving the One Flame brand. Video leads, the roster sits beside a real performance photo and the Lounge has four offering rows. All earlier versions remain in the local comparison at http://127.0.0.1:3197/; working preview is http://127.0.0.1:3196/. [Results and limits](audits/2026-11-14-design-trial/v3/report.md). Taste’s house-style checker is not green; brand exceptions and diagnostic limits are explicit. Do not push or publish this candidate. Acceptance is owned by [the root work record](../../../Delegations/build-and-compare-a-local-one-flame-version-using-the-full-i.md). Earlier design entries below are history.

## Shared direction: people helping people to help themselves — November 14, 2026

Frank: "this is exactly where we're going." This business shares the philosophy of people helping people to help themselves: help that leaves someone able to stand on their own, who then helps the next person. The ladder is learn (free) → do it yourself → do it with help (paid) → pass it on. The brands stay separate, and the philosophy has no name. One Flame is the creative and community pillar and the media house. Flames Partner is its clearest real example. Little Moonhead stays under Frankly Being as its kids' section. **One Flame Studios and KnightOps** produce and create the videos for all the businesses (Frank, 2026-11-14). New work should move toward this direction, not away from it. This approves no public copy, offer, price or publishing change; those keep their normal approvals. [Decision record](</Users/frankknight/Claude OS/Decisions/2026-11-14-people-helping-people-help-themselves.md>).

## Substantial homepage redesign — November 14, 2026, local only

Frank requested a stronger exploration after the first trial. The local homepage now uses a large black/yellow location masthead, red music feature, typographic artist line-up and yellow/red Lounge split. Existing brand, real content and public/business logic remain. [Design intent, comparison and checks](audits/2026-11-14-design-trial/v2/report.md). The comparison retains the original and first trial. Frank explicitly requested local only; do not push or publish this candidate. Current acceptance belongs to [the root work record](../../../Delegations/create-a-substantial-local-one-flame-homepage-redesign-while.md).

## Updated design skills trial — November 14, 2026, local only

The homepage candidate brings the published Speechless video ahead of the roster, uses a real still from that upload, and keeps all nine artist links in a compact keyboard-accessible row. Sound System branding and public-data logic remain. Independent review, types/lint and six-width image/overflow checks passed. This is a local design comparison, not a release or a measured listening improvement. [Report and comparison](audits/2026-11-14-design-trial/report.md). Acceptance and any continuation remain in [the root ledger](../../../Delegations/try-updated-design-skills-on-the-one-flame-homepage-with-a-l.md). Main pushes deploy; the trial's project source checkpoint is local only.

## Remaining Humanizer wording — live November 11, 2026

5 approved interface wording proposals (H23, H24, H25, H26, H28) are published on the existing service/site. Behavior, prices and safeguards are preserved. [Release, checks and limits](</Users/frankknight/Claude OS/Projects/campaign-workbench/docs/session-handoffs/2026-11-11-remaining-humanizer-live-release.md>). The root Humanizer release work record owns acceptance. Preserve unrelated work.

## Nine-decision Humanizer release — live November 11, 2026

Frank approved publishing H22/H27/H29 contract qualification, Spark application and submission response wording. Exact serving source `ce58f57fe3eb`, release `dpl_8DaD2DWgtJ59mxGZdwebKPzkwCdx`. Live wording and independent checks passed. No customer-data or behaviour change. [Central release receipt and limits](</Users/frankknight/Claude OS/Sessions/2026-11-11-nine-humanizer-live-releases.md>); acceptance stays in the root release task. Earlier local-only notes below are historical.

## Approved Humanizer wording — November 11, local only

About preserves the artist-ownership principle and explicitly refers ownership, royalties and signing to a separate written contract, matching public Terms. No signed artist agreement was inspected or certified. Spark says Apply to join Spark. Music submissions no longer promise a reply within two weeks. No release or production-data change. [Checks and limits](session-handoffs/2026-11-11-approved-humanizer-copy.md); acceptance remains in the linked root work record. Preserve unrelated work.

## Development parser dependency repair — November 11, 2026

A targeted @typescript-eslint/typescript-estree matcher override removes the development warning chain. Every production lock version/integrity is unchanged. Locked installation, full existing tests, types and lint pass (24 existing lint warnings); a separate reviewer confirmed them. The current package scan has zero warnings. This is local source only, not a new release. Root work: Delegations/repair-shared-moderate-development-dependency-warnings-in-bu.md.

## Local installation restored — November 9, 2026

The audit found installed Zod copies differing from this repository's existing lockfile. A script-enabled `npm ci` restored the locked installation without changing package files or application source. SDK and root now resolve Zod 4.6.7; the parser safeguard and all six runtime-safety tests pass. Full application/Partner tests, types and production build pass; lint has zero errors and 24 existing warnings. A different reviewer confirmed the local repair. This is not a live release or verification of deployed installed libraries.

Evidence and current work: root `Audits/evidence/2026-11-09-live-project-repairs/one-flame-independent-review.md` and `Delegations/fix-november-9-live-project-audit-findings-starting-with-one.md`. No dependency upgrade, database write, customer communication or deployment occurred.

## Personal Ops Work connection checked — November 6, 2026

Personal Ops now connects `/project one-flame ...` to this existing folder. A real app request, full preview and approval added only [the local help note](personal-ops-work.md); its bytes and one successful apply were verified. The full npm test script passed, including the nested Partner checks. Telegram accepted result and apply notices; phone receipt remains unknown. Older local review files were preserved. [Execution and preservation receipt](session-handoffs/2026-11-06-personal-ops-work.md). Frank has now separately authorized pushing the checked source and its automatic website deployment. The root Work-connection ledger records the actual push and serving verification.

# Project summary as of November 3, 2026 — history

Superseded: the November 11 Humanizer release named at the top of this file and in `docs/next-session-prompt.md` is serving now. The deployment IDs below are history and rollback context, not the current release.

## Security update released — November3

The approved refreshed update is live at `dpl_3rRQ3L8qWvoFGhSHAXagYYSSnyru` on both existing domains. All Fola source/artwork remains exact. [Release receipt](../work/review-files-preserved-20261106/docs/audits/2026-11-03-security-release.md) owns exact463-file source, retained Gj2 rollback, safe live page/access/asset/font checks, native background-job registration and separate acceptance. Production dependency audit reports zero warnings;25 existing lint style warnings remain disclosed. Hosted build passed with original configuration.

Released frozen source is `work/security-release-20261103/stage/`. Parent application/dependency source and earlier candidates remain untouched. Earlier proposal-only/not-deployed statements below are dated history, superseded by this release.

## Historical first Fola-preserving security proposal — November 3, 2026

The first local proposal at `work/security-release-proposal-20261103/candidate/` preserved the complete Fola Village release and applied only the four original security files. It was superseded as proposed source by the newer-warning refresh above. Its locked install, tests, types and build passed, with then-outstanding dependency warnings recorded in its dated receipt. [Proposal receipt](../work/review-files-preserved-20261106/docs/session-handoffs/2026-11-03-security-release-proposal.md) links the exact cross-project plan and existing ledger. No release approved/performed.

Status: November 15 approved combined homepage is live; the later public-page consistency candidate is independently reviewed locally only and not published. Current release and candidate receipts above own the exact source and verification limits.

Phase: Operating label, bar and village site; Studio/gamer tools retired.

[Fola release](fola-village/release-2026-10-27/report.md),
[Email Studio closeout](session-handoffs/2026-10-19-email-studio-session-closeout.md)
and [audit-repair release](audits/2026-10-18-release/report.md) own dated proof.
The [October 26 candidate](session-handoffs/2026-10-26-runtime-security-candidate.md)
was not deployed by that preparation. Preserve whole-Jamaican-dollar money,
`pos_items.cost_jmd`, retained media and Sound System branding. July suggestions
to convert game prices to cents are superseded. Owner cost/content decisions,
provider delivery and monitoring limits in the receipts remain separate.

Current customer knowledge and related memory were rechecked against local source. [Documentation renewal](session-handoffs/2026-11-03-documentation-renewal.md) records the corrections, source/serving boundaries and independent-review evidence; no live business outcome was newly tested.

Newer relevant receipts supersede earlier local-only and pending-release notes below.
The later November3 security receipt adds bounded live checks; the earlier documentation renewal itself was read-only.
Current work and independent acceptance stay in Claude OS Delegations.

## Knight Rida mix parked — November 3, 2026

Frank parked the two mix passes and authorized archiving their chat. [Restart note](../mix-exports/KNIGHT-RIDA-RESUME.md) links both passes, all three Logic projects and preservation limits; [receipt](../work/review-files-preserved-20261106/docs/session-handoffs/2026-11-03-knight-rida-mix-parked.md). No finished-mix approval or new mixing scope.

## Dated evidence and earlier summaries

# Fola Village is live — October 27, 2026

Frank authorized publication and added supporting community/drumming artwork with One Flame fonts. The village page is live at https://www.oneflamerecords.com/fola-village on the existing Vercel project. Approved logo and drum-only favicon are unchanged. The final scoped production build passed, source inventory matches exactly, and live phone/desktop/logo/icon/artwork checks passed. No commit, push, migration or email send occurred; unrelated local work remains preserved.

[Release receipt](fola-village/release-2026-10-27/report.md) · [Canonical acceptance](</Users/frankknight/Claude OS/Delegations/publish-the-approved-fola-village-page-on-one-flame.md>). This live receipt supersedes the local-only Fola notes below. Current task state is held only in Delegations.

# Security source candidate independently reviewed — October26,2026

A narrow isolated repair now passes production dependency checks, relevant tests and build. It is **not deployed**; existing serving releases below remain unchanged. Parent application/dependency source and unrelated peer work were preserved. [Candidate receipt](</Users/frankknight/Claude OS/Projects/one flame app/docs/session-handoffs/2026-10-26-runtime-security-candidate.md>) and its linked root Delegations record own exact evidence and release state.

# Fola Village official branding and local website — October 26, 2026

Frank approved option 11 with a green rim as the official village logo. The complete branding pack and `/fola-village` landing page are built locally. Production build, affected-file lint, existing tests and independent desktop/mobile/asset review passed. Drum-only favicon excludes dots and lettering. Existing providers and One Flame design remain in use. No deployment, commit, push or email send occurred.

[Delivery evidence](fola-village/implementation-2026-10-26.md) · [Official brand rules](../design-system/fola-village.md) · [Canonical work record](</Users/frankknight/Claude OS/Delegations/create-official-fola-village-brand-kit-and-build-the-village.md>). Real village photographs and detailed visitor arrangements are not invented. Historical release notes below describe earlier work.

# Email studio session closed — October 19, 2026

The deployed studio, final branding/provider checks, owner-sample receipts and recovery limits are consolidated in [the final project handoff](</Users/frankknight/Claude OS/Projects/one flame app/docs/session-handoffs/2026-10-19-email-studio-session-closeout.md>). Later receipts there supersede earlier preparation-only/no-send notes below. Live release: `dpl_8VTfnCFZX1LbH2nTczPMiJvWiXP4`. Inbox arrival remains unverified. Current commitments stay in root Delegations; no commit or push was made.

# Hosted account-email branding released — October19,2026

One Flame Records's hosted sign-in/account-email templates are branded with the approved company logo: 8 missing logo/HTML wrappers applied; 5 existing branded bodies preserved exactly. All 13 hosted body hashes match the reviewed after snapshot, and all subjects, message text, secure placeholders and original links remain unchanged. Only content fields and their expected provider-generated customization markers changed; mail-server, redirects, notification switches and other account settings stayed unchanged. No email was sent for this provider-template release, and no app deployment/schema/credential change was needed.

Separate source/script and phone/desktop sample reviews passed. The guarded apply reconciled every result through a fresh provider read, preserving the other apps' settings and One Flame's five prior branded bodies. [Provider release receipt](</Users/frankknight/Claude OS/Audits/2026-10-19-provider-account-email-branding-release.md>). Existing Stripe, app-release and rollback notes below are preserved. Inbox delivery and every mail client's appearance are unclaimed; root Delegations owns independent completion state.

# Email Studio — independently reviewed locally, October 18, 2026

## Email Studio production release — October 18, 2026

Email Studio is live at https://www.oneflamerecords.com/admin/email-studio. The required database update was applied. Live owner previews, edit/save/restoration and newsletter review checks passed; the original empty override state was restored. No email was sent. [Release receipt](../work/review-files-preserved-20261106/docs/audits/2026-10-18-email-studio/release.md). Earlier local-only notes below describe the pre-release state. Root has already communicated these changes to Frank, satisfying the project rule against silent changes. Independent release acceptance remains recorded only in the root Delegations ledger. No commit or push was made.

The reviewed email editing, preview and sender changes are integrated into this main local checkout. Separate review and tested feature-file matching completed; earlier awaiting-review notes below describe preparation. No email-studio migration, production deployment, real email, commit or push occurred. See [docs/audits/2026-10-18-email-studio/independent-review.md](<../work/review-files-preserved-20261106/docs/audits/2026-10-18-email-studio/independent-review.md>) for evidence and release limits. The root Delegations record owns completion state. Existing unrelated work is preserved.

# Customer Email Studio — October 18, 2026 (local candidate)

Customer email wording controls, live draft previews and safe self-tests are implemented in the isolated email-studio candidate. Newsletters now require exact-draft review and preserve saved-send recovery. No hosted changes or real emails occurred. Evidence and release dependencies are in [the implementation report](../work/review-files-preserved-20261106/docs/audits/2026-10-18-email-studio/report.md). Current work status is recorded only in [the delegation](</Users/frankknight/Claude OS/Delegations/build-customer-email-studio-controls-in-one-flame-app.md>). Earlier release entries below describe prior work.

# Security release — October 18, 2026

Frank approved the reviewed dependency release. Next.js16.4.1 is live on the existing provider; separate review confirmed deployed source, website responses and protection against signed-out access. Vercel dpl_BKaHmTkvcRX19R6uyKChmZRpMaQZ supersedes dpl_Bjox227JxBSft4mrjN8SgL5QzU5U. The earlier October18 application/migration repairs remain included.

Reviewed package/checking files are now copied into this parent checkout after baseline fingerprint checks; unrelated owner changes remain. No commit or push was made. Parent node_modules was not replaced: run npm ci before the next local build. The tested isolated candidate remains at work/portfolio-security-20261018. Production package scans report zero known findings; development-tool notices and real customer/payment/email/publishing proof remain separate.

[Full release receipt](</Users/frankknight/Claude OS/Audits/2026-10-18-portfolio-repairs.md>) · [Canonical work](</Users/frankknight/Claude OS/Delegations/resolve-the-october-18-portfolio-audit-findings.md>). Earlier release statements below are historical.

# Audit repairs released — October 18, 2026

Frank approved deployment. Main is pushed at 8bddad3; serving Git release is dpl_Bjox227JxBSft4mrjN8SgL5QzU5U. All five migrations and the reviewed website are live; the separate live reviewer found no blocker. Fresh database/media exports passed isolated restore checks. Controlled sign-in, till, regular edit and upload/cleanup checks passed; synthetic records removed and original public business records preserved. Provider/source-map and owner-content limits remain in the [October 18 release receipt](audits/2026-10-18-release/report.md). The delegation owns remaining work. Earlier local-only entries below are historical.

# Audit repairs — October 18, 2026 (local only)

Frank authorized fixing the audit recommendations. Local access, transaction, recovery, upload, newsletter, form, metadata and maintenance repairs are implemented and independently reviewed. Five migrations remain unapplied; production is unchanged. Real costs, old-tab decisions, approved content/business hours, provider delivery and backup restoration are not invented or claimed complete. [Repair report](audits/2026-10-18-repairs/report.md). Current status belongs in [the delegation](</Users/frankknight/Claude OS/Delegations/fix-all-recommendations-from-the-october-18-one-flame-full-s.md>). Earlier audit-only and release entries below are historical.

# Full-site audit — October 18, 2026

Report-only audit completed against the October 9 production deployment, matching application HEAD d87e115. No application code, hosted settings, existing business data, emails or deployment changed. Live checks confirm anonymous access to internal bar-changing database functions and public access to artist legal names. Source also contains a potentially critical self-selected registration role; live public registration is enabled, but current trigger verification was blocked by rejected management credentials. Admin second-step enforcement, bar transaction safety, approval/upload recovery and newsletter defects need work. All current tab totals match line items; public speed samples look good but are sparse. Build/typecheck/retirement checks pass; lint fails. Full prioritized findings, evidence and verification limits: [October 18 audit](audits/2026-10-18-full-site/report.md). These are findings and suggestions, not an authorized repair or release.

# Full legacy studio removal — October 8, 2026

All legacy studio navigation, production pages/actions/workers and contextual AI buttons are removed. Saved media and normal catalog/upload/YouTube functions remain. Independent source review, offline checks, type checking and build passed. Removal commit807859f is pushed and live in production deployment dpl_CcwWUZi6Ezs3jSrC1SPuaKfT15Xr. Signed-in menu and retired URLs checked; One Flame background functions resynced and old generation workers absent. Release evidence: [receipt](session-handoffs/2026-10-08-total-studio-removal.md). Current state belongs in [Delegations](/Users/frankknight/Claude OS/Delegations/remove-all-remaining-one-flame-studio-navigation-and-tools-a.md).

# Current security release — October 6, 2026

One Flame is live with the reviewed security fixes. A separate reviewer confirmed the serving release, website availability and sign-in protection. Production dependency checks for the reviewed candidate reported no findings.

The hosted build uses Next.js 16.3.8; the reviewed lockfile includes Sharp 0.35.5. Public pages and the sharing image respond; signed-out admin access redirects to login. The hosted native image-processing binary was not separately inspected. The hosting command refreshed an ignored local login token without changing hosted credential settings.

Five high development-tool warnings and seven pre-existing lint errors remain. This release does not claim a clean all-dependency or lint check. Real payments, trades, emails, customer submissions and paid generation were not tested.

Recorded release: Vercel dpl_BM8C1XY7GTeB8ybot9jrry9Gtdfs. No commit or push was made for this release. Previous release recovery instructions are saved in the release receipt.

[Release and rollback receipt](../work/review-files-preserved-20261106/docs/audits/2026-10-06-security-release.md) · [Independent live review](../work/review-files-preserved-20261106/docs/audits/2026-10-06-security-release-independent-review.md)

Completion and any continuing commitments belong only in [Delegations](</Users/frankknight/Claude OS/Delegations/deploy-the-independently-reviewed-october-6-security-fixes-f-2.md>). This release does not renew authorization for later deployments or business actions.

# Progress

This is the living state of the build. Update at the end of every session.

---

## Earlier product summary

- **Phase:** Bar POS operational + ongoing content + post-launch hardening/perf
- **Status:** Phases 1–5 complete. Bar POS live with cost/profit tracking. A full-site audit (2026-07-16/17) shipped all Critical+High security/design/perf fixes; public-page caching and admin count-aggregation RPCs landed 2026-07-17. **Recent detailed session history lives in `docs/session-handoffs/` (2026-07-16, 2026-07-17, 2026-07-17-2) and the auto-memory index** — the session log below jumps from session 41 to 2026-07-17.
- **Last updated:** 2026-10-06 (security release); July product summary below is historical.

## Historical July focus

Post-launch performance + correctness cleanup. Remaining backlog is small; see Next session.

## Historical July blockers

- **TikTok auto-posting** — Make.com has no TikTok video upload module. Manual for now.
- **Flames Lounge gallery / logos / hero** — gallery grid + logo assets still placeholder; needs owner-provided assets. Since 2026-10-05 the hero has no photo at all (the stock Unsplash bar photo was removed) — a real Lounge photo is needed.
- **`pos_items.cost_cents`** — most items have no cost entered → bar profit overstated until the owner enters costs (data entry, not code).

## Historical July next-session suggestions

These are historical suggestions, not current commitments. Current decisions in decisions.md and the root Delegations ledger take precedence, including the later whole-dollar money decision.

### Priority 1 — `game_sessions.price_jmd` → cents
- Last remaining break of the "money is cents" invariant (currently stored in whole dollars, compensated with ×100 shims). Migrate the column to cents, remove the shims, update reads/writes. Money change — verify against prod (the service-role verification-script approach from 2026-07-17 works well).

### Priority 2 — Optional / when wanted
- **Tag-based cache invalidation** — replace the 120s public-page revalidate with `revalidateTag` in admin actions for instant content updates.
- **Enter `pos_items.cost_cents`** (owner data entry) — bar profit reads $0 / overstated until done; the Sales aggregation is ready for it.

### Priority 3 — Content entry + housekeeping (ongoing, via admin)
- Add artists/releases/news via `/admin`.
- Set `MAX_CAMPAIGN_IMAGES` env var in the Vercel dashboard; Flames Lounge gallery + logo SVGs when owner assets exist.

_Done 2026-07-17 (see session log): session-41 code-review bugs; whole-dollar money display; bar sales aggregation RPCs (verified vs prod)._

## Phase progress

- [x] **Phase 1** — Admin foundation _(complete)_
- [x] **Phase 2** — Public site _(complete)_
- [x] **Phase 3** — QR onboarding + artist portal _(complete)_
- [x] **Phase 4** — Video automation _(complete)_
- [x] **Phase 5** — Polish, hardening & content _(complete)_

---

## Session log

### Historical October 6 release-preparation receipt — superseded by confirmed release above

Frank authorized production deployment. Reviewed dependency patches were released directly through Vercel; website aliases now serve the Ready release recorded in [security release receipt](../work/review-files-preserved-20261106/docs/audits/2026-10-06-security-release.md). Public pages and sharing image respond; signed-out admin/bar/portal redirect to login. No payment, generation, messaging or database operation was tested. Existing lint errors and unpatched development tooling warnings remain. No commit or push; deployed package provenance is recorded by manifest hashes. Root release delegation owns separate review and completion.


### Historical October 6 local candidate — superseded by confirmed release above

Updated Next and its lint package to16.3.8, Sharp to0.35.5, and refreshed package dependencies within the existing allowed ranges. The production-only security scan is clear. The full scan retains five linked, development-only warnings from unpatched braces. Type checking and an isolated production build pass. Lint still fails with the seven known errors and43 warnings. No application source, database, hosted release or account setting changed. Detailed versions, checks and limits: [security-remediation-2026-10-06.md](security-remediation-2026-10-06.md). The root Delegations ledger holds the remaining review/release work; this is not a completed live fix.


Append a new entry at the top of this section after every session. Date, summary, files touched, what's next. Keep it tight — full reasoning belongs in `decisions.md`.

> **Note:** Sessions 2026-07-16 through 2026-07-17-2 (bar cost/profit, full-site audit, public-page caching) were logged in `docs/session-handoffs/` and the auto-memory index rather than here. This log resumes at 2026-07-17.

### 2026-10-05 (Delegated: Lounge "vibes" line rewritten, stock photo deleted)

**Did:** Dispatched implementer for delegation `replace-the-one-flame-lounge-vibes-line-and-delete-the-unuse`. Uncommitted — awaiting review, commit and deploy. Gaming Lounge pillar copy "…or just here for the vibes." → "…or just here to hang out." (breaks the brand's "Vibes only" ban; no new claim). Deleted `public/flames-lounge-hero.jpg` (Unsplash stock photo of another bar, unused since earlier today) with Frank's approval. `design-system/brand-book.md` (lines 32, 98) and `design-system/assets.md` updated so they no longer describe the old line as live or the file as still present.
**Touched:** `src/app/(public)/flames-lounge/page.tsx`, `public/flames-lounge-hero.jpg` (deleted), `design-system/brand-book.md`, `design-system/assets.md`, this file.
**Verified:** `npm run typecheck` exit 0; `npm run build` exit 0 (82 pages), built `/flames-lounge` HTML contains "here to hang out" and no "vibes" or `flames-lounge-hero`; `npm run lint` 7 errors / 31 warnings, same as before the change. `grep -rni vibe src knowledge-base` leaves only the brand rule itself.
**NOT verified:** the live site (needs deploy). The claude.ai artifact copy of the design system was not updated.

### 2026-10-05 (Delegated: false About timeline removed, Lounge stock photo removed, contrast + form focus fixes)

**Did:** Dispatched implementer for delegation `remove-the-false-about-page-timeline-and-fix-the-one-flame-s` (all five phases). Uncommitted — awaiting Frank's review, commit and deploy. (1) **About page** — Frank confirmed 2026-10-05 the founding story and "ten million combined streams" are not true. Removed the whole `TIMELINE` (founded 2018, first release + radio 2019, distribution deal 2020, studio expansion, video production, roster growth, ten million streams 2024) and its section, plus the body sentence "Distribution is worldwide." No replacement copy — nothing new is claimed. Knowledge base cleaned to match (founding year out of `glossary.md` and `faq.md`; streams line in `releases-and-videos.md` now a do-not-say; `_sources.md` questions 13–16 marked resolved). (2) **Flames Lounge hero** — `public/flames-lounge-hero.jpg` (Unsplash photo of another bar) no longer rendered; hero is now the brand-palette ground + existing flame glow + a faint `FlameGlyph` mark. **A real Lounge photo is still needed.** The jpg file itself was left in `public/` (deleting needs Frank's say-so). (3) **Handles** — `@oneflamerecords` (Instagram, YouTube) recorded as the label's in the knowledge base, `@flamesmobay` as the Lounge's. (4) **Contrast** — `SectionHeader` dark eyebrow forest → sage (2.34 → 6.52:1); oxblood buttons hover to ochre now switch text to ink (2.69 → 5.72:1) on About and Contact; Lounge pillar icons and menu labels oxblood → rose `#E0907F` (2.29/2.22 → 7.92/7.68:1); Lounge "Contact us" hover text bone → ink (2.69 → 5.72:1). (5) **Form fields** — all 69 field class strings that used `focus:outline-none` now show a 2px focus outline (ochre on ink 5.72:1, oxblood on cream 6.65:1); field borders raised to 3:1 (ink world `bone/15|20` → `bone/45`, `bone/50` for `bg-bone/10` fills; cream world `ink/15|20` → `ink/50`, then `ink/60` in the phase 5 send-back because `ink/50` measured under 3:1 against the cream page on white and bone fields (gamer-signup 2.65, contact ~3.0, login 2.96); filter selects `oxblood/20` → `oxblood/65`; portal read-only fields `bone/8` → `bone/45`).
**Touched:** `src/app/(public)/about/page.tsx`, `src/app/(public)/flames-lounge/page.tsx`, `src/components/SectionHeader.tsx`, `src/components/ContactForm.tsx`, 39 further form files (class strings only; 43 `src/` files in all), `knowledge-base/` (7 files), `docs/brand.md` (primary button recipe), `docs/audits/evidence/` (7 screenshots, new).
**Verified:** `npm run typecheck` exit 0; `npm run build` exit 0 (82 pages); `npm run lint` exit 1 with 7 errors / 31 warnings — identical before and after on every changed file (pre-existing: `react-hooks/set-state-in-effect`, `react/no-unescaped-entities`). Local `next start` + headless Chromium with all non-localhost requests blocked: `/about` text has no "ten million", "Distribution deal", 2018, radio or Timeline; `/flames-lounge` HTML has no `flames-lounge-hero`; computed colours re-measured in the browser match the offline ratios. Full before/after table in `docs/session-handoffs/2026-10-05.md`.
**NOT verified:** the live site — the delegation's curl checks on www.oneflamerecords.com need a deploy. Admin/portal/bar forms were not rendered (need logins); their fixes are class-string changes checked in the built CSS only.
**Next:** Frank reviews the diff, commits, deploys; then curl the live `/about` and `/flames-lounge`. Supply a real Lounge photo. Remaining contrast failures outside this delegation are listed in the handoff.

### 2026-07-17 (Session-41 bug fixes, whole-dollar money, bar sales RPCs)

**Did:** Three tracks. (1) **Session-41 code-review bugs** (all verified still open, now fixed) — new `src/lib/inngest/send.ts` `sendVideoGenerateRequest()` helper tolerates a missing Inngest event key but re-throws real failures; portal `requestVideo` now deletes the job row + shows an inline retry instead of a zombie row + 500; admin `regenerateClip` uses the helper (no more `catch {}` swallowing everything) and throws a clear error when a pre-scenes job would fork a fresh scene list. Commit `b2855be`. (2) **Whole-dollar money display** — `formatCents` rounds to whole JMD dollars with thousands separators (display-only; storage stays cents); consistent everywhere via the shared formatter. Commit `b3c20cf`. (3) **Bar sales aggregation RPCs** — migration `20260717000002` (3 STABLE RPCs, service_role-only) replaces the unbounded closed-tab + line-item scan on `/admin/bar/sales`; **verified against prod** with an independent paginated-fetch + JS-reduce script (exact match on revenue/cost/items/tabs/category/payment across today/week/month/all) before merging. Commit `2d087ed`.
**Touched:** `src/lib/inngest/send.ts` (new), `src/app/portal/videos/new/actions.ts`, `src/app/admin/jobs/[id]/actions.ts`, `src/lib/bar/pos.ts`, `src/app/admin/bar/sales/page.tsx`, `supabase/migrations/20260717000002_bar_sales_aggregation_rpcs.sql` (new), `src/types/supabase.ts`.
**Verified:** typecheck + lint + build clean throughout. Bar sales RPCs verified against production data (see `decisions.md`). NOT exercised live: the two auth-gated Inngest server actions (no artist/admin creds) — logic compiles and is straightforward.
**Decided:** RPC aggregation + independent-reduction verification for money SQL; whole-dollar display. See `decisions.md` (2026-07-17).
**Next:** `game_sessions.price_jmd` → cents (last money-invariant break). Optional: tag-based cache invalidation. Owner: enter `pos_items.cost_cents`.

### 2026-07-17 (Admin count aggregation RPCs)

**Did:** Replaced the two remaining unbounded whole-table pulls behind admin list counts with Postgres aggregation. Migration `20260717000001` adds `admin_artist_counts(p_artist_ids)` → per-artist `(asset_count, job_count)` and `admin_campaign_piece_counts()` → per-campaign `(total, approved, published)`; both `LANGUAGE sql STABLE`, counts cast to int, EXECUTE revoked from PUBLIC and granted to `service_role` (grouping columns already indexed by `…0009`). Rewired `admin/artists/page.tsx` and `admin/campaigns/page.tsx` to `supabase.rpc(...)`. Also fixed a correctness bug: the dashboard "Active Jobs" stat card read `activeJobs?.length` off a `.limit(5)` list (could never show >5) → now a real head count. Migration pushed to prod first (`npx supabase db push --linked`), then code committed — order matters so admin pages never call a missing function.
**Touched:** `supabase/migrations/20260717000001_admin_count_rpcs.sql` (new), `src/app/admin/artists/page.tsx`, `src/app/admin/campaigns/page.tsx`, `src/app/admin/page.tsx`, `src/types/supabase.ts`. Commit `1cb2ae1`.
**Verified:** typecheck + lint (no new problems) + build clean; admin routes confirmed `ƒ` (dynamic, not prerendered at build). NOT verified: live admin page load (no admin creds) — RPC read path unproven in a live session, though the push succeeded and the SQL is straight `GROUP BY` over indexed columns.
**Decided:** RPC aggregation over views (no view precedent; artists page needs an id-array param) and over per-row head counts. See `decisions.md` (2026-07-17). Establishes the pattern for the still-deferred bar profit/COGS RPC.
**Next:** Session-41 code-review bugs (verified still open). Bar profit/COGS aggregation RPC. `game_sessions.price_jmd` → cents.

### 2026-06-30 (session 41 — Code review: video pipeline + transcription upgrade)

**Did:** (1) **Code review** — 8-angle `/code-review` on sessions 38–40's video pipeline changes (editable scene prompts, per-clip regeneration, parallel clip polling). 6 findings survived verification: 2 CONFIRMED bugs — (a) portal `requestVideo` calls `inngest.send()` without try/catch, so a bad Inngest key inserts a zombie job row and 500s the artist; (b) `regenerateClip` wraps the whole `inngest.send()` in a silent `catch {}` that swallows ALL errors (not just missing key), leaving the job stuck at "queued" with no feedback. 1 PLAUSIBLE bug — `regenerateClip` on pre-scenes jobs (no `params.scenes`) re-generates a completely new scene list, making the replacement clip visually inconsistent with the rest of the video. 3 cleanup/efficiency findings (excessive DB reads in save-clip, batchOpts redundancy, setEditableScenes copy-paste). (2) **Transcription upgrade** — swapped `whisper-1` for `gpt-4o-transcribe` in `src/lib/audio/transcribe.ts` to improve accuracy on Jamaican Patois vocabulary. (3) **Creative Systems Overview.md** — created a 1,142-line comprehensive reference doc (design, stack, routes, auth, DB schema, RLS, storage, all 5 portals, AI pipelines, bar POS, Inngest, Sentry, Vercel, security) for uploading to ChatGPT / Claude Web.
**Touched:** `src/lib/audio/transcribe.ts`, `Creative Systems Overview.md` (new)
**Decided:** gpt-4o-transcribe over whisper-1 for Patois accuracy — see DECISIONS.md.
**Blocked on:** 3 code review bugs not yet fixed (see next session priorities). TikTok auto-posting. Flames Lounge gallery placeholder. `MAX_CAMPAIGN_IMAGES` env var.
**Next:** Fix 3 code review bugs. Content entry (artists, releases, news). Set `MAX_CAMPAIGN_IMAGES` in Vercel.

### 2026-06-29 (session 40 — Code review: delete button bug fixes)

**Did:** `/code-review` on session 39's changes. 8 finder angles → 7 findings (3 CONFIRMED-HIGH, 3 CONFIRMED-MEDIUM, 1 PLAUSIBLE-LOW). Applied 3 bug fixes: (1) **C1 — unsafe `startTransition`** — all three delete buttons (`DeleteJobButton`, `DeleteNewsPostButton`, `DeleteVideoButton`) updated from `startTransition(() => action(id))` to `startTransition(async () => { try { await action(id); } catch { alert(...); } })`. Non-async callback drops rejected Promises silently in React 19. (2) **C2 — silent Supabase delete failures** — `deleteJob`, `deleteVideo`, `deleteNewsPost` now destructure `{ error }` from the Supabase delete call and throw if it fails. Previously `revalidatePath` fired even on FK constraint violations or RLS blocks. (3) **C4 — fragile import path** — `deleteNewsPost` moved to canonical `src/app/admin/news/actions.ts` (was only in `[id]/edit/actions.ts`). `DeleteNewsPostButton` imports from the sibling `./actions`. A re-export attempt in `[id]/edit/actions.ts` caused a Turbopack build failure (`"use server"` files may only export async functions, not re-exports) — fixed by importing directly in `[id]/edit/page.tsx` from `"../../actions"`. Build passes clean (83 routes).
**Touched:** `src/app/admin/jobs/DeleteJobButton.tsx`, `src/app/admin/jobs/actions.ts`, `src/app/admin/news/DeleteNewsPostButton.tsx`, `src/app/admin/news/actions.ts` (new), `src/app/admin/news/[id]/edit/actions.ts`, `src/app/admin/news/[id]/edit/page.tsx`, `src/app/admin/videos/DeleteVideoButton.tsx`, `src/app/admin/videos/actions.ts`
**Decided:** Turbopack enforces that `"use server"` files may only export async functions — `export { x } from "..."` re-exports are not allowed and cause build failures. Documented in CLAUDE.md (already noted).
**Blocked on:** Content entry still pending. Flames Lounge gallery still placeholder.
**Next:** Content entry via admin UI (artists with photos, releases with cover art, first news post). Set `MAX_CAMPAIGN_IMAGES` in Vercel.

### 2026-06-28 (session 39 — First live bar session + video style expansion)

**Did:** (1) **First live bar POS session** — all 6 steps completed end-to-end (promoted artist to bartender, opened tab, added items incl. custom charge, closed with cash + tip, verified Jamaica timezone totals in admin). Test data cleaned up via Supabase SQL (deleted Frank/$1,000 test tab, reversed stock quantities). (2) **Production bug fix — admin onClick crashes** — Videos, News, and Video Jobs admin list pages had `onClick` with `confirm()` directly on buttons in Server Components (same crash pattern fixed in session 38 for artists + menu items). Fixed by creating `DeleteVideoButton`, `DeleteNewsPostButton`, `DeleteJobButton` as client components. (3) **Video style presets** — expanded from 5 to 16 options in both `VideoRequestForm` and `AdminVideoRequestForm`: added Lovers rock romance, Spiritual roots mystic, Kingston street life, Bashment party / club, Black and white timeless, VHS nostalgia, Tropical beach escape, Fashion editorial, Lyric video, Abstract visualizer, Festival / carnival. (4) **Cultural authenticity directive** — added mandatory constraint to Claude system prompt in `prompt-scenes.ts`: all human subjects must be Black Jamaican people across full spectrum of skin tones; no non-Black subjects; authentic Jamaican clothing/settings. Style-specific hints added for Lyric video and Abstract visualizer formats.
**Touched:** `src/app/admin/videos/DeleteVideoButton.tsx` (new), `src/app/admin/videos/page.tsx`, `src/app/admin/news/DeleteNewsPostButton.tsx` (new), `src/app/admin/news/page.tsx`, `src/app/admin/jobs/DeleteJobButton.tsx` (new), `src/app/admin/jobs/page.tsx`, `src/components/VideoRequestForm.tsx`, `src/components/AdminVideoRequestForm.tsx`, `src/lib/video/prompt-scenes.ts`
**Decided:** Cultural authenticity directive lives in Claude system prompt (not per-style or per-request) so it applies universally to every video generation regardless of style selected. See DECISIONS.md.
**Blocked on:** Nothing new. Content entry still pending.
**Next:** Content entry (artists, releases, news). Set MAX_CAMPAIGN_IMAGES in Vercel.

### 2026-06-25 (session 38 — Bar POS improvements + code review fixes)

**Did:** (1) **Carryover open tabs** — bar dashboard now shows ALL open tabs (no date filter) + today's settled tabs filtered by `closed_at`. (2) **Close tab confirmation** — added `showConfirm` intermediate state before the payment screen. (3) **Bar regulars** — new `bar_regulars` table; `/bar/regulars` management page; autocomplete datalist on new tab form; `regular_id` FK on `pos_tabs`; "Save as regular" button on tab detail page with error display and rollback on orphaned insert. (4) **Inventory delete** — delete button added to admin inventory page. (5) **Artist delete UI** — `DeleteArtistButton` on artist list and edit pages; `deleteArtist` now nullifies `profiles.role` before deleting to prevent dangling portal sessions. (6) **`is_active` checkbox fix** — `formData.getAll("is_active").includes("true")` so checked state saves correctly. (7) **Server Component `onClick` fixes** — extracted `DeleteMenuItemButton` and `DeleteArtistButton` as client components (production crash fix). (8) **Bartender restock list** — "Needs Restocking" panel at bottom of `/bar/inventory` showing items below reorder threshold. (9) **Code review** — 8 findings fixed: `bar_regulars` RLS migration, `deleteArtist` session leak (nullify profile role), error surfacing in `SaveAsRegularButton` + `RegularsClient`, orphan rollback in `saveTabAsRegular`, threshold `<=` → `<`, `<a>` → `<Link>` in `OpenTabForm`, `type="button"` on edit/remove buttons, edit form auto-close on save. (10) **Custom item on tab** — `addCustomItem` server action + `CustomItemForm` client component; bartenders can enter an optional description and a JMD price to add any ad-hoc charge to an open tab; form auto-resets on success; placeholder shows `J$0.00`; page scrolls naturally (`pb-16`) — removed fixed height constraint.
**Touched:** `src/app/bar/page.tsx`, `src/app/bar/tabs/[id]/TabControls.tsx`, `src/app/bar/tabs/[id]/page.tsx`, `src/app/bar/tabs/[id]/actions.ts`, `src/app/bar/tabs/[id]/SaveAsRegularButton.tsx` (new), `src/app/bar/tabs/[id]/CustomItemForm.tsx` (new), `src/app/bar/tabs/new/OpenTabForm.tsx`, `src/app/bar/tabs/new/actions.ts`, `src/app/bar/regulars/` (new — page, actions, RegularsClient), `src/app/admin/bar/items/DeleteMenuItemButton.tsx` (new), `src/app/admin/bar/items/page.tsx`, `src/app/admin/bar/items/actions.ts`, `src/app/admin/bar/inventory/page.tsx`, `src/app/bar/inventory/page.tsx`, `src/app/admin/artists/DeleteArtistButton.tsx` (new), `src/app/admin/artists/actions.ts`, `src/app/admin/artists/page.tsx`, `src/app/admin/artists/[id]/edit/page.tsx`, `src/components/InkShell.tsx`, `src/types/supabase.ts`, `supabase/migrations/20260625000001_bar_regulars.sql` (new), `supabase/migrations/20260625000002_bar_regulars_rls.sql` (new)
**Decided:** `saveTabAsRegular` rolls back orphaned `bar_regular` row if the `pos_tabs` link update fails. `deleteArtist` nullifies `profiles.role` before deleting the artist row to prevent dangling portal sessions. Restock threshold uses `<` not `<=` — items at exactly the reorder level are not yet understocked.
**Blocked on:** Nothing new.
**Next:** First live bar session. Content entry.

### 2026-06-23 (session 37 — Tier 3)

**Did:** Full Tier 3 audit (10 items). (1) **Unimplemented video providers** — runway/pika now throw immediately with a clear error message; removed dead imports. (2) **Per-item reorder_level** — migration adds `reorder_level integer` to `pos_items`; inventory page uses `item.reorder_level ?? 5` as threshold; `MenuItemForm` has reorder_level input; create/update actions persist it. (3) **News pagination** — 9 posts per page, `count: "exact"`, `searchParams` offset, prev/next controls. (4) **News next/prev** — parallel prev/next queries on detail page; 3-column footer nav (← prev | back to news | next →). (5) **Global search** — `/search?q=` Server Component; parallel `ilike` queries for artists (stage_name), releases (title), news (title/excerpt); ink banner + cream results by section; magnifying glass icon added to `PublicHeader`. (6) **JSON-LD structured data** — `MusicAlbum` on release detail (already existed on artist pages); `NewsArticle` on news detail; `LocalBusiness`+`EntertainmentBusiness`+`FoodEstablishment` on Flames Lounge; all 4 pages XSS-safe (`.replace(/</g, "\\u003c")`). (7) **Campaign image cap** — `cappedPlan` in `generate-campaign.ts` limits images to `MAX_CAMPAIGN_IMAGES` env var (default 10) before the parallel generation step. (8) **Inngest job cancellation** — `cancelOn` in `generate-video` function config (`video/cancel.requested` event matching `jobId`); `cancelJob` server action sends event + marks job failed; `JobActions` component shows "✕ Cancel" + "Reset" buttons on active jobs. (9) **Toast notifications** — `ToastProvider` context (3s auto-dismiss, forest success / oxblood error); wired into admin layout; `BudgetForm` and `MemberAdminActions` show toasts on save success using `useRef`/`useEffect` pending→success detection. (10) **TOTP 2FA enrollment** — `MFASection` client component on admin settings: lists enrolled factors, enroll flow (QR code SVG from Supabase + 6-digit verify input), unenroll button; added below budget card in settings page.
**Touched:** `src/lib/video/index.ts`, `supabase/migrations/20260623000004_pos_items_reorder_level.sql` (new), `src/types/supabase.ts`, `src/app/admin/bar/inventory/page.tsx`, `src/components/MenuItemForm.tsx`, `src/app/admin/bar/items/actions.ts`, `src/app/(public)/news/page.tsx`, `src/app/(public)/news/[slug]/page.tsx`, `src/app/(public)/search/page.tsx` (new), `src/components/PublicHeader.tsx`, `src/app/(public)/flames-lounge/page.tsx`, `src/app/(public)/releases/[slug]/page.tsx`, `src/app/(public)/artists/[slug]/page.tsx`, `src/lib/inngest/functions/generate-campaign.ts`, `src/lib/inngest/functions/generate-video.ts`, `src/app/admin/jobs/actions.ts`, `src/components/RetryButton.tsx`, `src/components/ToastProvider.tsx` (new), `src/app/admin/layout.tsx`, `src/app/admin/settings/BudgetForm.tsx`, `src/app/admin/bar/members/[id]/MemberAdminActions.tsx`, `src/app/admin/settings/MFASection.tsx` (new), `src/app/admin/settings/page.tsx`
**Decided:** XSS fix for JSON-LD: escape `<` → `<` in all `dangerouslySetInnerHTML` script tags. TOTP enrollment only (not login challenge) — login MFA enforcement would require modifying the auth flow and is out of scope for this pass. Toast pending→success detection via `useRef` tracking previous pending state (since `useActionState` returns `null` for both initial and success states).
**Blocked on:** 1 pending migration (`reorder_level`). `MAX_CAMPAIGN_IMAGES` Vercel env var not yet set.
**Next:** Apply migration. First live bar session. Content entry.

### 2026-06-23 (session 37)

**Did:** Full site audit (session 36 read-only pass) then implemented all 7 Tier 2 items. (1) **Events admin** — already existed with full CRUD + nav link; confirmed done. (2) **Campaign deletion** — `deleteCampaign` server action + `DeleteCampaignButton` client component; restructured campaign cards from full-Link wrapper to overlay-Link pattern (button is now a sibling, not nested inside `<a>`, fixing invalid HTML). (3) **Bar POS qty controls** — `incrementTabItem` + `decrementTabItem` server actions; new `QuantityControls` client component replaces `RemoveItemButton`; two new atomic SQL RPCs (`increment_tab_item_quantity`, `decrement_tab_item_quantity`). (4) **Bar POS tip field** — `pos_tabs.tip_cents` migration; `closeTab` now accepts tip; `TabControls` shows JMD dollar tip input that converts to cents via hidden field. (5) **Portal audio player** — `<audio controls preload="none">` row inserted below each audio asset (instrumental/demo) using React.Fragment; no client component needed. (6) **Portal asset edit/delete** — `updateAsset` + `deleteAsset` server actions with ownership checks; `[id]/edit/page.tsx` server page; `EditAssetForm` + `DeleteAssetButton` client components; Edit link added to assets table; table scrollability fixed (`overflow-x-auto` + `min-w-[600px]`). (7) **Gamer balance ledger** — `gamer_balance_transactions` migration + types; `adjustBalance` and `endSession` now insert transaction records; Balance History section added to admin member detail; Recent Transactions card added to gamer dashboard. Also fixed: `"correction"` type for admin deductions, oxblood color for debit amounts.
**Touched:** `src/app/admin/campaigns/[id]/actions.ts`, `src/app/admin/campaigns/DeleteCampaignButton.tsx` (new), `src/app/admin/campaigns/page.tsx`, `src/app/bar/tabs/[id]/actions.ts`, `src/app/bar/tabs/[id]/QuantityControls.tsx` (new), `src/app/bar/tabs/[id]/page.tsx`, `src/app/bar/tabs/[id]/TabControls.tsx`, `src/app/bar/tabs/[id]/RemoveItemButton.tsx` (deleted), `src/app/portal/assets/actions.ts`, `src/app/portal/assets/page.tsx`, `src/app/portal/assets/[id]/edit/page.tsx` (new), `src/app/portal/assets/[id]/edit/EditAssetForm.tsx` (new), `src/app/portal/assets/[id]/edit/DeleteAssetButton.tsx` (new), `src/app/admin/bar/members/[id]/actions.ts`, `src/app/admin/bar/members/[id]/page.tsx`, `src/app/bar/sessions/actions.ts`, `src/app/gamer/page.tsx`, `supabase/migrations/20260623000001_tab_item_quantity_rpcs.sql` (new), `supabase/migrations/20260623000002_pos_tabs_tip_cents.sql` (new), `supabase/migrations/20260623000003_gamer_balance_transactions.sql` (new), `src/types/supabase.ts`
**Decided:** Overlay-Link pattern for campaign cards (absolute inset-0 link + relative z-10 siblings) — valid HTML, no button-inside-anchor. Documented campaign delete flow; no separate DECISIONS entry needed.
**Blocked on:** 3 migrations need `npx supabase db push --linked`. Flames Lounge gallery photos (placeholder). TikTok auto-posting (no Make.com module).
**Next:** Apply migrations. First live bar session (tab, items, tip, close). Content entry.

### 2026-06-22 (session 36)

**Did:** Four items. (1) **Bar staff UX** — `ResendInviteButton` client component; sends Supabase `magiclink` (not `recovery` — recovery fails after ban/unban cycles) via Resend with `redirectTo: /auth/callback`. `reactivateBartender` action (sets `ban_duration: "none"`). `set-password` page now role-routes after password set instead of always redirecting to `/admin` (bartenders → `/bar`, artists → `/portal`, etc.). (2) **Physical inventory count** — Migration `20260622175257_update_stock_quantities.sql` sets stock for all items from physical count; inserts three new items: Smirnoff, Rum Cream, Matterhorn (Single). Zero-stock items already disabled in `MenuGrid.tsx`. (3) **Mobile layout sweep** — Fixed layout across all admin and bar pages: collapsed `overflow-hidden`+inner `overflow-x-auto` table wrappers to single `overflow-x-auto` on the outer div (iOS Safari touch-scroll fix); applied to 9 table containers across 7 pages. Changed `grid-cols-3` → `grid-cols-1 sm:grid-cols-3` on admin stats grids (bar overview ×2, sales, member detail); kept `grid-cols-3` on bartender dashboard (intentional compact design). Added `flex-wrap justify-end` to campaigns page header. Added `overflow-x-auto + min-w-[480px]` to codes history table. Hidden Price/Sold Today columns on mobile in inventory. (4) **Code-review pass** — `/code-review` found 5 issues; fixed all: `items-end` → `items-start` on campaigns header (title was sliding down when buttons wrapped); 4 more pages with old overflow pattern fixed (admin/bar/members, admin/bar/tabs, admin/bar/items, bar/sessions); stock input restored to `w-16` (browser spinners clip at w-14); bar dashboard stats reverted to `grid-cols-3`.
**Touched:** `src/app/admin/bar/staff/ResendInviteButton.tsx` (new), `src/app/admin/bar/staff/actions.ts`, `src/app/admin/bar/staff/page.tsx`, `src/app/auth/set-password/page.tsx`, `supabase/migrations/20260622175257_update_stock_quantities.sql` (new, applied), `src/app/admin/bar/inventory/page.tsx`, `src/app/admin/bar/page.tsx`, `src/app/admin/bar/sales/page.tsx`, `src/app/admin/bar/members/[id]/page.tsx`, `src/app/admin/bar/members/page.tsx`, `src/app/admin/bar/tabs/page.tsx`, `src/app/admin/bar/items/page.tsx`, `src/app/admin/campaigns/page.tsx`, `src/app/admin/codes/page.tsx`, `src/app/bar/page.tsx`, `src/app/bar/sessions/page.tsx`
**Decided:** `type: "magiclink"` for resend invite (not `"recovery"` — recovery fails after ban/unban cycles with session_not_found). Bar dashboard stat cards stay `grid-cols-3` — compact by design for bartender phones.
**Blocked on:** First live bar session still pending. Flames Lounge gallery photos (placeholder). TikTok auto-posting (no Make.com module).
**Next:** First live bar session — promote an artist to bartender, open real tab, add items, close as cash, verify Jamaica timezone totals. Content entry: artists with photos, releases with cover art, first news post.

### 2026-06-22 (session 35)

**Did:** Two code-review passes + type system restoration. Session started mid-review (second `/code-review` from session 34 was interrupted by context compaction). Completed Phase 2 verification of 7 candidates, all CONFIRMED except sessions-page caching (REFUTED — already dynamic via cookies()). Fixed all 7 findings: (1) `sessions/page.tsx` today's sessions query switched from `gte("started_at", ...)` to `gte("ended_at", ...)` so overnight sessions (started before midnight, ended after) appear correctly. (2) `admin/bar/items/page.tsx` local `CATEGORY_LABELS` was missing `snack` — removed the local copy, now imports from `pos.ts` (snack items display "Snacks" correctly). (3) `actions.ts` stock decrement now checks the update result and returns an error on failure. (4) Full TOCTOU fix for stock and tab total: new migration `20260622000001_atomic_stock_and_tab_total.sql` adds three Postgres functions (`decrement_pos_item_stock`, `increment_tab_total`, `decrement_tab_total`); `addItemToTab` captures the inserted row ID, calls the atomic stock RPC and rolls back the insert if it races to zero; tab total now uses SQL arithmetic via RPCs in both add and remove paths. (5) `elapsed()` extracted to `pos.ts`, local copies removed from `bar/page.tsx` and `sessions/page.tsx`. (6) `gamer_members` display_name resolution extracted to `getName()` helper in sessions page, deduplicating two identical inline blocks. (7) `Array.isArray` dead code removed from `portal/layout.tsx` (to-one FK always returns object). Also restored Supabase types (file had been empty) — generated 1083-line types file using new PAT, removed `as any` casts from RPC calls in `actions.ts`.
**Touched:** `src/app/bar/sessions/page.tsx`, `src/app/bar/page.tsx`, `src/app/bar/tabs/[id]/actions.ts`, `src/app/portal/layout.tsx`, `src/app/admin/bar/items/page.tsx`, `src/lib/bar/pos.ts`, `supabase/migrations/20260622000001_atomic_stock_and_tab_total.sql`, `src/types/supabase.ts`
**Decided:** Atomic RPCs for stock decrement and tab total — logged in DECISIONS.md.
**Blocked on:** Flames Lounge gallery photos. TikTok auto-posting.
**Next:** First live bar POS session. Content entry via admin.

### 2026-06-21 (session 34)

**Did:** One bug fix before first live bar session. Discovered that artist-bartenders (role=artist, is_bartender=true) had no navigation link to `/bar` from the portal — they'd need to type the URL manually, which is a blocker for the live test. Fixed: (1) Added `isBartender?: boolean` prop to `InkShell`. When `mode="portal"` and `isBartender=true`, a "Bar POS →" nav group is appended to the portal sidebar nav. (2) Updated `portal/layout.tsx` to select `is_bartender` alongside `artist_id` from profiles and pass it down. Typecheck clean.
**Touched:** `src/components/InkShell.tsx`, `src/app/portal/layout.tsx`
**Decided:** Nothing new architecturally — follows existing `InkShell` mode/prop pattern.
**Blocked on:** Flames Lounge gallery photos (still placeholder). Content entry pending real artists/releases/news.
**Next:** First live bar session — promote an artist, open tab, add items, close as cash, verify admin overview totals. Content entry via admin UI.

### 2026-06-21 (session 33)

**Did:** Full bar POS polish pass + dual-access bartender system. (1) **Inventory consolidation** — Admin inventory page now shows all items (inactive at `opacity-40`) with Edit links and "+ Add Item" button; removed "Menu Items" from ADMIN_NAV (redundant); added "Inventory" to BAR_NAV for read-only bartender view. (2) **Bartender dashboard** — rewritten to show 3 stat chips (Today's Sales / Open Running / Tabs Closed), open tabs grid, and "Settled Today" table with day total. (3) **Shared bar lib** (`src/lib/bar/pos.ts`) — extracted `formatCents`, `CATEGORY_LABELS`, `CATEGORY_ORDER`, `jamaicaMidnight(daysAgo)`, `jamaicaTime()`, `jamaicaDateTime()` used across 7+ files; eliminated duplicate `fmt()` copies and UTC midnight timezone bugs. (4) **Jamaica timezone fix** — all "today" queries now use `jamaicaMidnight()` (Jamaica midnight = 05:00 UTC); all time display uses `timeZone: "America/Jamaica"`. (5) **Snacks category** — extended `pos_items_category_check` constraint; seeded 8 snack items (YardWorks chips x3, Big Foot x2, Sausage x2, Cup Soup). (6) **is_bartender dual-access** — `profiles.is_bartender BOOLEAN DEFAULT FALSE` migration applied; proxy + `requireBarStaff()` accept `is_bartender = true` alongside `role = 'bartender'`; admin bar staff page shows both types with "Artist + Bar" badge and context-appropriate revoke vs deactivate actions; `assignBartenderFlag` action looks up by email and flips flag; `PromoteBartenderForm` client component; `revokeBartenderFlag` just unsets flag (does not ban artist). Also seeded drinks during this session: Campari/Kingston 62/Red Label/Magnum/Boom (small+large)/Craven A single.
**Touched:** `supabase/migrations/20260621000007_add_snack_items.sql` (new), `supabase/migrations/20260621000008_is_bartender_flag.sql` (new), `src/lib/bar/pos.ts` (new), `src/types/supabase.ts`, `src/proxy.ts`, `src/lib/auth.ts`, `src/app/admin/bar/staff/actions.ts`, `src/app/admin/bar/staff/page.tsx`, `src/app/admin/bar/staff/PromoteBartenderForm.tsx` (new), `src/app/bar/page.tsx`, `src/app/bar/inventory/page.tsx` (new), `src/app/admin/bar/page.tsx`, `src/app/admin/bar/inventory/page.tsx`, `src/app/admin/bar/sales/page.tsx`, `src/app/admin/bar/tabs/page.tsx`, `src/components/InkShell.tsx`, `src/components/MenuGrid.tsx`, `src/components/MenuItemForm.tsx`
**Decided:** `is_bartender` boolean flag (not a second role or junction table) for artist dual-access — artist keeps portal access while gaining bar access. Logged in DECISIONS.md.
**Blocked on:** Nothing.
**Next:** First live bar session — promote an artist to bartender, open first real tab.

### 2026-06-17 (session 32)

**Did:** (1) Wrote `regenerateCampaignPiece` Inngest function (`src/lib/inngest/functions/regenerate-campaign-piece.ts`) to handle the previously unregistered `campaign/regenerate-piece.requested` event. Since `angle` and `image_needed` are ephemeral plan outputs not stored in `content_pieces`, the handler derives a fresh creative angle via Claude (Step 3: "derive-angle") and infers `image_needed` from `content_type` (true for `image_post`/`story`, false otherwise). Runs full content pipeline: caption+hashtags, video script (if `video_mode` is "script" or "generated"), AI image (if `image_needed`). Fires `campaign/video.requested` after completion if `video_mode === "generated"`. Registered in `src/app/api/inngest/route.ts`. (2) Fixed lint error in `ShareToggle.tsx` — replaced two `useEffect` setState calls (which triggered cascade-render lint rule) with render-time prop sync using `prevIsPublic` state pattern + derived `effective` value when error is present.
**Touched:** `src/lib/inngest/functions/regenerate-campaign-piece.ts` (new), `src/app/api/inngest/route.ts`, `src/app/portal/videos/[job_id]/ShareToggle.tsx`
**Decided:** `regenerateCampaignPiece` generates a fresh angle rather than reading a stored one (angle was never persisted to DB). `image_needed` inferred from `content_type` — `image_post`/`story` need images; video and text types do not.
**Next:** Bar POS operations: add menu items at `/admin/bar/items`, invite bartender at `/admin/bar/staff`, test core POS loop.

### 2026-06-17 (session 31)

**Did:** (1) Confirmed POS migration already applied to production (`Remote database is up to date`). (2) Fixed campaign video generation gap — `generate-campaign.ts` now generates a Claude video script for `video_mode === "generated"` pieces (same as "script" mode; required because `generate-campaign-video` reads the script to make scene prompts). After `mark-review`, fires `campaign/video.requested` events in batch for all generated-mode piece IDs to trigger the `generate-campaign-video` Inngest function. Existing stale pieces can be re-triggered via `triggerCampaignVideo` from the admin campaign detail page.
**Touched:** `src/lib/inngest/functions/generate-campaign.ts`
**Decided:** Cleared the campaign video generation gap blocker. Stale pieces need manual admin re-trigger.
**Next:** Bar POS operations: add menu items at `/admin/bar/items`, invite bartender at `/admin/bar/staff`, test core POS loop.

### 2026-06-17 (session 30)

**Did:** Phase 5 complete. (1) **Code review fixes on share toggle** — added `revalidatePath` for `/portal/videos` list, `/videos` public page, and `/artists` layout so all affected pages update after a visibility toggle; added explicit `artist_id` filter on UPDATE as belt-and-suspenders beyond RLS; normalised raw Postgres error to generic message; fixed stale `isPublic` prop with `useState` optimistic flip on submit + `useEffect` revert on error. (2) **Mobile QA** — bar POS tab page height now uses `dvh` with correct breakpoint calculations accounting for InkShell header (`h-16`/`h-20`) + bar layout padding (`p-4`/`p-6`/`p-8`); added `min-h-0` to tab items list and MenuGrid grid so `overflow-y-auto` actually triggers on mobile flex containers. Public pages audited — all responsive, no changes needed.
**Touched:** `src/app/portal/videos/[job_id]/actions.ts`, `src/app/portal/videos/[job_id]/ShareToggle.tsx`, `src/app/bar/tabs/[id]/page.tsx`, `src/components/MenuGrid.tsx`
**Decided:** Phase 5 "content pass" is an ongoing admin data-entry task (roster, releases, cover art), not a code task. Pages are all database-driven and will populate when content is entered via `/admin`.
**Next:** `npx supabase db push --linked` → add menu items → invite bartender → test POS loop.

### 2026-06-17 (session 29 cont.)

**Did:** Phase 5 Task 1 — portal video public/private share toggle. Added `toggleVideoPublic` Server Action (`src/app/portal/videos/[job_id]/actions.ts`) using session client (RLS enforces artist can only update own jobs); guards status === "complete" before toggling. `ShareToggle` client component (`ShareToggle.tsx`) uses `useActionState`, renders green-pill if public / gray if private. Wired into the video detail page right column sidebar inside a "Visibility" card, only shown for completed jobs.
**Touched:** `src/app/portal/videos/[job_id]/actions.ts` (new), `src/app/portal/videos/[job_id]/ShareToggle.tsx` (new), `src/app/portal/videos/[job_id]/page.tsx`
**Next:** Content pass + mobile QA (Phase 5 remaining). Bar POS launch: `npx supabase db push --linked` → add menu items → invite bartender.

### 2026-06-17 (sessions 28–29)

**Did:** Full Bar POS + Gaming Membership system. (1) **Database migration** (`20260617000001_pos_and_gaming.sql`) — extended `profiles_role_check` to include `bartender` and `gamer`; updated `handle_new_user()` trigger to read `raw_user_meta_data->>'role'` so invites with a role payload land correctly; added `is_bar_staff()` SECURITY DEFINER helper; added `current_gamer_member_id()` function; created 5 tables: `pos_items`, `pos_tabs`, `pos_tab_items`, `gamer_members`, `game_sessions`; full RLS policies on all tables using `is_admin()` and `is_bar_staff()`. (2) **Auth layer** — `requireBarStaff()` added to `src/lib/auth.ts`; `src/proxy.ts` rewritten with `roleHome()` helper mapping roles to home routes; `/bar` and `/gamer` route groups added; `src/app/auth/set-password/page.tsx` now redirects to `/admin` so proxy routes each role correctly. (3) **InkShell** — `mode="bar"` and `mode="gamer"` added; `BAR_NAV` and `GAMER_NAV` constants; "Bar" group added to `ADMIN_NAV`. (4) **Admin bar** — `/admin/bar` overview (stat cards + open tabs); `/admin/bar/items` CRUD (create/edit/deactivate/delete menu items); `/admin/bar/tabs` order history with revenue totals; `/admin/bar/members` gamer member list + detail with balance adjust and suspend/reactivate; `/admin/bar/staff` invite/deactivate bartenders. (5) **Bartender `/bar` POS** — layout + active tabs dashboard; open tab form (`pos_tabs` insert + redirect); tab view (item list + `MenuGrid` touch grid + `TabControls` close/void modal); sessions page (start/end game sessions, deducts member balance); members search + invite gamer + member detail. (6) **Gamer portal** — `/gamer` layout (fetches `gamer_members` for display name); dashboard (balance, active session); session history. (7) **Public gamer signup** — `/gamer-signup` page with self-serve form; `gamerSignup` action invites via `auth.admin.inviteUserByEmail` with `{ role: "gamer" }`, creates `gamer_members` row; CTA added to Flames Lounge public page. Supabase types manually extended for all 5 new tables. Typecheck 0 errors, lint 0 errors.
**Touched:** `supabase/migrations/20260617000001_pos_and_gaming.sql` (new), `src/types/supabase.ts`, `src/lib/auth.ts`, `src/proxy.ts`, `src/app/auth/set-password/page.tsx`, `src/components/InkShell.tsx`, `src/components/MenuGrid.tsx` (new), `src/app/admin/bar/` (all new), `src/app/bar/` (all new), `src/app/gamer/` (all new), `src/app/(public)/gamer-signup/` (new), `src/app/(public)/flames-lounge/page.tsx`
**Decided:** Single `roleHome()` helper in proxy consolidates all role-to-home-route logic. `is_bar_staff()` SECURITY DEFINER avoids exposing `profiles` table directly in RLS. `gamer_members` created immediately on invite (before password set) so bartender can add notes/balance before first login. Prices stored as cents throughout.
**Blocked on:** Migration not yet applied to production. Bartender accounts not yet invited.
**Next:** `npx supabase db push --linked` → add menu items → invite bartender → test core POS loop.

### 2026-06-08 (session 27)

**Did:** Comprehensive site audit — security hardening, code-review bug fixes, Vercel Analytics, and full lint cleanup. (1) **Code-review fixes** — 10 bugs fixed: `onFailure` status set to `"failed"` (was `"approved"`), `downloadFile` HTTP status check, JSON parse `indexOf('[')` guard, `try/finally` cleanup for `/tmp` in assemble-upload, `fs.createReadStream` for upload, duplicate video generation guard, Resend batch error checked, `deleteEvent` error propagated, flames-lounge swapped to `createClient()`, CampaignPiecesClient error display added. (2) **Vercel Analytics + Speed Insights** — `@vercel/analytics` and `@vercel/speed-insights` added to root layout. (3) **Admin action auth** — `requireAdmin()` added to 13 files that were missing it (jobs, codes, settings, releases, videos, artists, news new/edit, applications, artist assets, artist videos, artist videos/new including `generateScriptAction`). (4) **ESLint clean to zero errors** — all `react/no-unescaped-entities` fixed across 10 files; `no-html-link-for-pages` fixed in `releases/page.tsx`; `NavLinks` extracted from `InkShell` render to module-level component (fixes `cannot-create-components-during-render`); `VideoForm` `useEffect` removed in favour of derived state; `kling.ts`/`higgsfield.ts` `require()` calls suppressed. Typecheck passes clean throughout.
**Touched:** `src/lib/inngest/functions/generate-campaign-video.ts`, `src/app/admin/campaigns/[id]/actions.ts`, `src/app/admin/campaigns/[id]/CampaignPiecesClient.tsx`, `src/app/admin/subscribers/actions.ts`, `src/app/admin/events/actions.ts`, `src/app/admin/events/[id]/edit/DeleteEventButton.tsx`, `src/app/(public)/flames-lounge/page.tsx`, `src/app/(public)/page.tsx`, `src/app/(public)/releases/page.tsx`, `src/app/(public)/sign/page.tsx`, `src/app/admin/ai-studio/images/ImageGeneratorForm.tsx`, `src/app/admin/applications/actions.ts`, `src/app/admin/artists/[id]/assets/actions.ts`, `src/app/admin/artists/[id]/videos/actions.ts`, `src/app/admin/artists/[id]/videos/new/actions.ts`, `src/app/admin/artists/[id]/videos/page.tsx`, `src/app/admin/artists/actions.ts`, `src/app/admin/campaigns/ideas/IdeasClient.tsx`, `src/app/admin/campaigns/ideas/page.tsx`, `src/app/admin/codes/actions.ts`, `src/app/admin/jobs/actions.ts`, `src/app/admin/news/[id]/edit/actions.ts`, `src/app/admin/news/new/actions.ts`, `src/app/admin/releases/actions.ts`, `src/app/admin/settings/actions.ts`, `src/app/admin/videos/actions.ts`, `src/app/portal/profile/page.tsx`, `src/app/portal/videos/new/page.tsx`, `src/components/InkShell.tsx`, `src/components/PortalProfileForm.tsx`, `src/components/VideoForm.tsx`, `src/lib/video/providers/higgsfield.ts`, `src/lib/video/providers/kling.ts`, `package.json`, `src/app/layout.tsx`
**Decided:** Server Actions bypass Next.js middleware route protection — `requireAdmin()` must be called inside each exported async Server Action, not just at the middleware level.
**Blocked on:** TikTok auto-post. Flames Lounge gallery photos. Campaign video generation gap (pieces with video_mode="generated" produce script but no video_url).
**Next:** Phase 5 remaining — portal share toggle, content pass, mobile QA on real device.

### 2026-06-06 (session 26)

**Did:** Major bug-fix + feature session. (1) **Campaign ideas** — fixed `PILLARS` exported from `"use server"` file (production crash); moved to `constants.ts`. Fixed markdown code fences in Claude JSON responses. Fixed `suggested_platforms.join` null crash in IdeaCard. Replaced `window.location.reload()` with `router.refresh()`. Added `→ News post` button — creates a draft `news_posts` from an idea and redirects to edit. Pre-select all platforms when starting campaign from idea. (2) **Campaign pipeline** — added `"news"` as a platform: `news_post` content type; Inngest generates article (title + markdown body via Claude); DB migrations to allow `news_post` in content_type and platform check constraints (applied via SQL editor). News pieces render as article cards in campaign review; platform picker hidden for news pieces; publish action creates draft `news_posts`. (3) **News edit page** — fixed `onClick` in Server Component (production crash); extracted `DeletePostButton` Client Component. (4) **Draft news leak** — public news queries now have explicit `.eq("is_published", true)` + `.or("published_at.is.null,published_at.lte.${now}")` filters so admin session doesn't leak drafts. (5) **Admin logo** — top bar and sidebar logos now link to `/` (public homepage). (6) **Sentry + Make.com** — `NEXT_PUBLIC_SENTRY_DSN` added to Vercel (active). `SOCIAL_WEBHOOK_URL` added to Vercel. Meta credentials obtained (`FACEBOOK_PAGE_ID`, `FACEBOOK_PAGE_ACCESS_TOKEN`, `INSTAGRAM_BUSINESS_ACCOUNT_ID`). All social posting routed through Make.com webhook. Inngest synced, `generate-campaign` function now runs in production.
**Touched:** `src/app/admin/campaigns/ideas/constants.ts` (new), `src/app/admin/campaigns/ideas/actions.ts`, `src/app/admin/campaigns/ideas/IdeasClient.tsx`, `src/app/admin/campaigns/ideas/page.tsx`, `src/app/admin/campaigns/new/CampaignForm.tsx`, `src/lib/inngest/functions/generate-campaign.ts`, `src/app/admin/campaigns/[id]/actions.ts`, `src/app/admin/campaigns/[id]/CampaignPiecesClient.tsx`, `src/app/admin/news/[id]/edit/DeletePostButton.tsx` (new), `src/app/admin/news/[id]/edit/page.tsx`, `src/app/(public)/news/page.tsx`, `src/app/(public)/news/[slug]/page.tsx`, `src/app/(public)/page.tsx`, `src/components/InkShell.tsx`, `src/lib/social/meta.ts`, `src/lib/social/tiktok.ts`, `supabase/migrations/20260606000001_content_pieces_news_type.sql` (new, applied), `src/app/admin/error.tsx` (new)
**Decided:** Make.com over direct social APIs (no TikTok module, avoids FB auth complexity). `router.refresh()` over `window.location.reload()` after server actions. News posts from campaigns store title in `caption`, body in `video_script`. Null `published_at` treated as immediately visible.
**Blocked on:** TikTok auto-post. Flames Lounge gallery. Campaign video generation gap.
**Next:** Phase 5 remaining — portal share toggle, content pass, mobile QA.

### 2026-06-06 (session 25)

**Did:** Social posting infrastructure + Sentry activation. (1) **Make.com webhook** — Replaced all direct Meta Graph API and TikTok API calls with a single `SOCIAL_WEBHOOK_URL` webhook. `src/lib/social/meta.ts` and `src/lib/social/tiktok.ts` now fire JSON payloads (`platform`, `content_type`, `caption`, `image_url`, `video_url`, `piece_id`) to Make.com. Make.com handles the actual platform posting via native modules. `SOCIAL_WEBHOOK_URL` added to Vercel. (2) **Meta credentials obtained** — Walked through Facebook Developer App setup: retrieved `FACEBOOK_PAGE_ID` (463635280167554), never-expiring `FACEBOOK_PAGE_ACCESS_TOKEN`, and `INSTAGRAM_BUSINESS_ACCOUNT_ID` (17841457606500034) — stored in Vercel for reference even though the app now uses Make.com. (3) **TikTok** — Make.com has no TikTok video upload module; manual posting for now. Publer evaluated as best third-party option if TikTok automation is needed later ($12/month, direct TikTok video publish, native webhooks). (4) **Sentry live** — `NEXT_PUBLIC_SENTRY_DSN` added to Vercel; error tracking now active in production.
**Touched:** `src/lib/social/meta.ts`, `src/lib/social/tiktok.ts`, `.env.example`, `PROGRESS.md`
**Decided:** Make.com over direct API for social posting — avoids Facebook developer app complexity and TikTok approval delays. Single `SOCIAL_WEBHOOK_URL` for all platforms; Make.com Router branches on `platform` field.
**Blocked on:** TikTok auto-post (no Make.com module). Flames Lounge gallery photos.
**Next:** First real news post. Phase 5 wrap-up review.

### 2026-06-05 (session 24)

**Did:** Three items. (1) **Flames Lounge hero** — Downloaded full-res Unsplash outdoor bar at dusk photo (Daesun Kim, `photo-1763872625791`), saved as `public/flames-lounge-hero.jpg` (1.2 MB). Replaced placeholder gradient in the hero section with `next/image fill + object-cover` + a 65% dark overlay + the existing flame glow on top. Removed the flame watermark placeholder. (2) **Portal download button** — Added "Download MP4 ↓" anchor with `download` attribute alongside the existing "Watch video →" button on `/portal/videos/[job_id]` for complete jobs. Button styled as ghost/outlined vs. the filled ochre Watch button. (3) **Sentry** — Installed `@sentry/nextjs@10.56.0`. Created `sentry.client.config.ts`, `sentry.server.config.ts`, `sentry.edge.config.ts` at project root. Created `src/instrumentation.ts` (Next.js App Router hook that imports Sentry for nodejs/edge runtimes). Created `src/app/global-error.tsx` (root error boundary that calls `Sentry.captureException`). Wrapped `next.config.ts` with `withSentryConfig`. Added `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` to `.env.example`. **Sentry will not activate until `NEXT_PUBLIC_SENTRY_DSN` is added to Vercel env vars.** Typecheck clean throughout.
**Touched:** `public/flames-lounge-hero.jpg` (new), `src/app/(public)/flames-lounge/page.tsx`, `src/app/portal/videos/[job_id]/page.tsx`, `sentry.client.config.ts` (new), `sentry.server.config.ts` (new), `sentry.edge.config.ts` (new), `src/instrumentation.ts` (new), `src/app/global-error.tsx` (new), `next.config.ts`, `.env.example`
**Decided:** Used Unsplash CDN URL directly (q=85, w=3000) — royalty-free under Unsplash License. `NEXT_PUBLIC_SENTRY_DSN` prefix so it's available both server-side and in client bundle (required for `sentry.client.config.ts`). `tracesSampleRate: 0.1` in production to avoid trace quota burn.
**Blocked on:** Sentry DSN not in Vercel yet. Meta + TikTok API keys not set. Gallery photos still placeholder.
**Next:** Add Sentry DSN to Vercel → verify. Add Meta/TikTok keys. Create first real news post.

### 2026-06-05 (session 23)

**Did:** Major build session — admin overhaul, AI content pipeline, security hardening, and the Flames Lounge page. (1) **Admin videos** — Watch links, video player on edit page, storage_url passed to VideoForm. (2) **Admin artist section revamp** — card grid with photo strips, status filter chips, asset/job counts, genre pills; edit page gets breadcrumb, live photo, counts, and public profile link. (3) **Admin redesign** — InkShell nav grouped into Catalog / AI Studio / Onboarding; overview rebuilt as operational dashboard (stats, quick actions, spend bar, active jobs, pending apps). (4) **AI Studio** — hub page, Image Generator (gpt-image-1, replaces dall-e-3 which is deprecated), Copy Generator (Claude), reference image support (from artist assets or upload), image library table + gallery page. (5) **Content campaigns** — `content_campaigns` + `content_pieces` tables; `/admin/campaigns` list and new form; Inngest `generate-campaign` pipeline (Claude plan → parallel piece generation with captions + images + video scripts); campaign detail page with per-piece approve/reject/regenerate; `publishApproved` action posts to Instagram, Facebook, TikTok via their APIs. (6) **Campaign ideas** — `campaign_ideas` table; `/admin/campaigns/ideas` gallery grouped by 6 content pillars; `generateIdeas` reads roster/releases/news for context; "Start Campaign" pre-fills the form. (7) **Security hardening** — `src/lib/auth.ts` `requireAdmin()` applied to all admin server actions; `<source>` delimiters around user content in AI prompts; Facebook token moved to Authorization header; file type/size validation on uploaded reference images; HTTPS-only validation on social posting URLs; lazy SDK init to fix build failure. (8) **Flames Lounge** — `/flames-lounge` public page: atmospheric dark hero, about section, four-pillar grid, outdoor studio feature card, Jamaican fritters menu, events grid, photo gallery placeholder, oxblood CTA band; `@flamesmobay` Instagram + TikTok links; added to PublicHeader nav and sitemap. (9) **Sitemap** — extended with `/news`, `/news/[slug]`, `/flames-lounge`, `/sign`.
**Touched:** `src/app/admin/videos/page.tsx`, `src/app/admin/videos/[id]/edit/page.tsx`, `src/components/VideoForm.tsx`, `src/app/admin/artists/page.tsx`, `src/app/admin/artists/[id]/edit/page.tsx`, `src/app/admin/artists/actions.ts`, `src/components/InkShell.tsx`, `src/app/admin/layout.tsx`, `src/app/portal/layout.tsx`, `src/app/admin/page.tsx`, `src/app/admin/news/page.tsx`, `src/app/admin/videos/actions.ts`, `src/components/ArtistForm.tsx`, `src/components/ReleaseForm.tsx`, `src/components/NewsForm.tsx`, `src/app/admin/ai-studio/` (all new), `src/app/admin/campaigns/` (all new), `src/lib/inngest/functions/generate-campaign.ts`, `src/lib/social/meta.ts`, `src/lib/social/tiktok.ts`, `src/lib/auth.ts`, `src/app/(public)/flames-lounge/page.tsx`, `src/components/PublicHeader.tsx`, `src/app/sitemap.ts`, `supabase/migrations/20260604000001_campaigns_and_image_library.sql`, `supabase/migrations/20260604000002_campaign_ideas.sql`, `src/types/supabase.ts`
**Decided:** gpt-image-1 over dall-e-3 (deprecated for most accounts). `requireAdmin()` for defense-in-depth on server actions (middleware alone insufficient). `<source>` XML delimiters for prompt injection mitigation. Inngest for campaign generation pipeline (same pattern as video pipeline). See DECISIONS.md.
**Blocked on:** Meta + TikTok API keys not yet in Vercel. Flames Lounge hero photo still placeholder.
**Next:** Flames Lounge hero photo → portal download button → Sentry → social API keys.

### 2026-06-04 (session 22)

**Did:** Phase 4 sign-off + Phase 5 start. (1) Admin videos list polish — added `storage_url` to the select query; replaced broken YouTube thumbnail URL with a film-icon placeholder for uploaded (non-YouTube) videos; subtitle now shows "Uploaded" instead of null `youtube_id`. Typecheck clean. (2) Phase 4 marked complete (all 11 tasks done, pipeline live end-to-end in production). (3) Phase 5 scoped and documented at `phase-5-polish-hardening.md` — 10 tasks covering news content, portal download button, public share toggle, Sentry, image domain audit, sitemap freshness, content pass, and mobile QA.
**Touched:** `src/app/admin/videos/page.tsx`, `PROGRESS.md`, `phase-5-polish-hardening.md` (new)
**Decided:** Phase 4 complete. Phase 5 is polish + hardening, not new features.
**Blocked on:** Nothing.
**Next:** Create first real news post (manual, admin UI). Portal generated-video download button. Sentry setup.

### 2026-06-04 (session 21)

**Did:** Major pipeline and UI session. (1) kie.ai endpoint bugs fixed — correct path `/api/v1/jobs/createTask`, body wrapped in `input` object, `task_id`/`resultJson.resultUrls[0]` response fields. (2) `updateJobStatus` now throws on Supabase error so Inngest surfaces failures instead of silently completing. (3) Retry resilience — each generated clip saved to `video_jobs.params.generatedClips[i]`; retries skip already-done clips. (4) Reset button for stuck jobs — marks active-state jobs as failed so Retry becomes available. (5) Beat-aligned scene cuts — `buildSections` snaps to 4-beat multiples of BPM; ffmpeg `trim+setpts` per clip. (6) Opening title card — artist name (oxblood, 72pt) + track title (bone, 40pt) prepended via ffmpeg lavfi + drawtext; Inter Bold downloaded to /tmp. (7) Admin jobs UX — Cost column, Duration renamed to Process time, falsy-zero cost fix in portal detail. (8) Logos enlarged — square logo.png (w-36) added to desktop sidebar above nav; header logo bumped to h-14/h-20. (9) Video file upload — presigned URL flow (browser → Supabase direct), source toggle in VideoForm, VideoEmbed handles storage_url with native `<video controls>`. Bug fixes: kind constraint values aligned, VideoEmbed controls fix (removed object-cover).
**Touched:** `src/lib/video/providers/kie.ts`, `src/lib/inngest/functions/generate-video.ts`, `src/app/admin/jobs/actions.ts`, `src/app/admin/jobs/page.tsx`, `src/components/RetryButton.tsx`, `src/components/JobsAutoRefresh.tsx`, `src/components/ArtistPickerDropdown.tsx`, `src/lib/audio/analyze.ts`, `src/lib/video/assemble.ts`, `src/components/InkShell.tsx`, `src/components/VideoForm.tsx`, `src/components/VideoEmbed.tsx`, `src/app/admin/videos/actions.ts`, `src/app/(public)/videos/page.tsx`, `src/app/(public)/page.tsx`, `src/app/(public)/releases/[slug]/page.tsx`, `src/app/(public)/artists/[slug]/page.tsx`, `supabase/migrations/20260604000000_videos_storage_url.sql`, `src/app/icon.png` (favicon)
**Decided:** kie.ai over Higgsfield (image-to-video only, incompatible pipeline). Presigned upload URL pattern for video files (no large body through Vercel). Beat-grid section alignment via BPM metadata.
**Blocked on:** Nothing critical.
**Next:** Admin videos list thumbnail fallback for uploaded videos. News post test. Phase 4 sign-off.

### 2026-06-01 (session 20)

**Did:** Three improvements. (1) kie.ai video provider — `src/lib/video/providers/kie.ts` implements `ClipGenerator` against kie.ai's unified API (Kling 2.1 Standard, ~$0.125/5s vs $0.14 direct); plain Bearer token auth replaces hand-rolled JWT; `DEFAULT_VIDEO_MODEL=kie` in `.env.example`; all prod keys confirmed in Vercel. (2) Admin jobs UX — auto-refresh every 30s while jobs active (`JobsAutoRefresh`), one-click ↺ Retry on failed jobs (`RetryButton` + `retryJob` action clones job + re-fires Inngest), "+ Request video" artist picker dropdown in header (`ArtistPickerDropdown`), cost estimate updated to kie.ai pricing. (3) Flame-only favicon — cropped flame mark from `public/logo.png` using sharp (512×512 transparent PNG), saved as `src/app/icon.png`, removed old `favicon.ico`.
**Touched:** `src/lib/video/providers/kie.ts` (new), `src/lib/video/index.ts`, `.env.example`, `src/app/admin/jobs/actions.ts`, `src/app/admin/jobs/page.tsx`, `src/components/JobsAutoRefresh.tsx` (new), `src/components/RetryButton.tsx` (new), `src/components/ArtistPickerDropdown.tsx` (new), `src/components/AdminVideoRequestForm.tsx`, `src/app/icon.png`, `src/app/favicon.ico` (deleted)
**Decided:** kie.ai over Higgsfield — Higgsfield is image-to-video only and incompatible with pipeline's submit/check pattern. kie.ai uses identical async API, simpler auth, and proxies multiple models.
**Blocked on:** E2E pipeline test.
**Next:** E2E test → Phase 4 complete.

### 2026-05-27 (session 19 cont.)

**Did:** Admin artist generated-videos list. Created `src/app/admin/artists/[id]/videos/page.tsx` — shows all `video_jobs` for an artist with style preset, status (color-coded pill), dates, and a Public/Private toggle on complete jobs. `toggleJobPublic` server action in co-located `actions.ts` uses service client (admin, no ownership check needed). Added "Videos →" link to artist edit page header alongside "Assets →". Added "Generated Videos →" crosslink to assets page.
**Touched:** `src/app/admin/artists/[id]/videos/page.tsx` (new), `src/app/admin/artists/[id]/videos/actions.ts` (new), `src/app/admin/artists/[id]/edit/page.tsx`, `src/app/admin/artists/[id]/assets/page.tsx`
**Decided:** Nothing new.

### 2026-05-27 (session 19)

**Did:** "Public site richness" pass. (1) Spotify embeds — `src/lib/spotify.ts` `buildSpotifyEmbedUrl()` helper; album embed (352px) added to release detail page below description; compact artist embed (152px) added to artist page sidebar. (2) News/blog — `news_posts` Supabase table + RLS migration applied; admin CRUD at `/admin/news` (list, new, edit/delete); public pages `/news` (card grid) and `/news/[slug]` (markdown body via `marked`); "News" added to both PublicHeader and admin nav. (3) Generated videos — public `/videos` page now shows a "Generated Videos" section alongside music videos (signed URLs via service client). (4) Homepage — "Latest News" card row added (3 most-recent published posts). (5) Previously: public asset visibility toggles on admin + portal (is_public flag), Generated Videos / Photos / Music sections on artist detail page, transcript + scene-plan preview in admin video form, 24h signed URLs for pipeline audio, restructured Inngest polling (5-min initial sleep + 50×30s).
**Touched:** `src/lib/spotify.ts` (new), `src/app/(public)/releases/[slug]/page.tsx`, `src/app/(public)/artists/[slug]/page.tsx`, `src/app/(public)/videos/page.tsx`, `src/app/(public)/page.tsx`, `src/app/(public)/news/page.tsx` (new), `src/app/(public)/news/[slug]/page.tsx` (new), `src/app/admin/news/` (all new), `src/components/NewsForm.tsx` (new), `src/components/PublicHeader.tsx`, `src/app/admin/layout.tsx`, `supabase/migrations/20260527000001_news_posts.sql` (new, applied), `src/types/supabase.ts`
**Decided:** Used `marked` v18 for markdown → HTML. Chose `set_updated_at()` (not `handle_updated_at`) for news_posts trigger — consistent with initial schema.

### 2026-05-20 (session 18 cont. 3)

**Did:** Bug fixes + production polish. (1) Fixed portal video detail page `formatParams` — it was reading `p.style`, `p.mood`, `p.aspect_ratio` (design mockup keys) but `requestVideo` stores `stylePreset`, `aspectRatio`, `model`. Settings panel now shows "Visual style", "Format", "Model" correctly. (2) Removed hardcoded "Reviewer: Carlton" from video detail settings panel. (3) Fixed Inngest run URL in portal video detail — now uses localhost:8288 in dev and `app.inngest.com` in production. (4) Custom 404 page `src/app/not-found.tsx` — ink background, flame glyph, "Page not found." in display font, "Go home" + "Releases" CTAs.
**Touched:** `src/app/portal/videos/[job_id]/page.tsx`, `src/app/not-found.tsx` (new)
**Decided:** Nothing new.
**Blocked on:** End-to-end video pipeline test.
**Next:** E2E test is the last remaining build item before Phase 4 is complete.

### 2026-05-20 (session 18 cont. 2)

**Did:** Design consistency pass on the last two public catalog pages. `/artists` list — ink banner header with roster count and eyebrow, artist grid moved to cream section below. `/videos` — ink banner header, sticky cream filter bar (same pattern as `/releases`), clear-filters link on empty state. All public catalog pages (artists, releases, videos) now follow the same ink-banner + cream-grid structure.
**Touched:** `src/app/(public)/artists/page.tsx`, `src/app/(public)/videos/page.tsx`
**Decided:** No new decisions — pattern established by /releases redesign applied uniformly.
**Blocked on:** End-to-end video pipeline test.
**Next:** E2E test. Public site design is now fully consistent — all catalog pages match.

### 2026-05-20 (session 18 cont.)

**Did:** Two more pages. (1) Portal dashboard refresh — removed "coming in Phase 4" placeholder, all three action tiles now active (Upload / Request Video / Edit Profile with icons), 2-stat counter row (assets, video jobs — both live counts from Supabase), recent video jobs table with status pills (same colors as the jobs library), recent assets table, both tables have "View all →" links to the respective portal sections. (2) Release detail page redesign — ink header band with back arrow, cover thumbnail + title block (pill, title, artist link, date); cream body with description + video embed in left column, streaming service buttons in right sidebar; JSON-LD preserved; streaming services icons resized to 18px for tighter buttons.
**Touched:** `src/app/portal/page.tsx`, `src/app/(public)/releases/[slug]/page.tsx`
**Decided:** Nothing new — follows existing ink/cream split pattern.
**Blocked on:** End-to-end video pipeline test.
**Next:** E2E test.

### 2026-05-20 (session 18)

**Did:** Three deliverables. (1) Homepage hero image — DJI performance shot (outdoor Montego Bay venue, string lights, drums, audience) resized to 1920px, copied to `public/hero-bg.jpg`; homepage hero section now uses `next/image` with `fill` + `object-cover`, ink dark overlay at 72% opacity, oxblood radial glow on top. (2) `/sign` A&R intake page — new public page at `src/app/(public)/sign/page.tsx`; ink hero with "We're looking for artists who have something real to say" headline + CTAs; cream "What we look for" section with genre list and editorial copy; ink "How it works" 3-step process; oxblood final CTA. "Sign with us" added to public header (outlined oxblood button) and footer (Label section). (3) Public `/releases` redesign — ink banner header section with live catalog count; sticky cream filter bar; sort chips (Newest / Oldest / A–Z) added to `ReleasesFilter`; clear-filters link on empty state.
**Touched:** `src/app/(public)/page.tsx`, `public/hero-bg.jpg` (new), `src/app/(public)/sign/page.tsx` (new), `src/components/PublicHeader.tsx`, `src/components/PublicFooter.tsx`, `src/app/(public)/releases/page.tsx`, `src/components/ReleasesFilter.tsx`
**Decided:** DJI night performance photo used for hero (abstract vinyl/flag image not yet available). Sorting done client-side in the server component after fetching (not a DB ORDER BY) — keeps the filter logic in one place and the catalog is small enough that this is fine.
**Blocked on:** End-to-end video pipeline test (still never run with a real file).
**Next:** E2E test → portal dashboard refresh → release detail page editorial treatment.

### 2026-05-20 (session 17)

**Did:** Two features. (1) Admin asset upload — new route `/admin/artists/[id]/assets` where admin can upload MP3s, demos, reference videos/images on behalf of any artist. `uploadAssetForArtist` server action uses `createServiceClient()` for both storage and DB (bypasses RLS), accepts explicit `artistId`. `deleteAsset` removes from `private-assets` storage and `assets` table. `AdminAssetUploadForm` client component uses `.bind()` to curry `artistId` into the `useActionState` action, shows a dismissible success banner without redirecting so admin can upload multiple files. "Assets" link added to admin artists list and artist edit page header. (2) Mobile responsiveness — `InkShell` client component replaces the inline shell in both admin and portal layouts; handles hamburger nav, slide-in sidebar overlay with backdrop, `usePathname`-based active link highlighting, responsive header height and padding. Portal releases + videos pages now render a compact mobile card per row (cover/title/status pill stacked) on `< sm` and the existing multi-column grid on `≥ sm`. Status tile strip on releases scrolls horizontally on mobile. Admin assets table wrapped in `overflow-x-auto`. Filter chips get `flex-wrap` so they reflow instead of overflow. Typecheck clean. All committed and pushed.
**Touched:** `src/app/admin/artists/[id]/assets/actions.ts` (new), `src/app/admin/artists/[id]/assets/page.tsx` (new), `src/components/AdminAssetUploadForm.tsx` (new), `src/app/admin/artists/page.tsx`, `src/app/admin/artists/[id]/edit/page.tsx`, `src/components/InkShell.tsx` (new), `src/app/admin/layout.tsx`, `src/app/portal/layout.tsx`, `src/app/portal/releases/page.tsx`, `src/app/portal/videos/page.tsx`, `src/components/ReleasesManagerFilter.tsx`, `src/components/VideoLibraryFilter.tsx`
**Decided:** Admin asset upload uses service client for DB insert (not session client) — artists' RLS restricts `assets` inserts to their own `artist_id`, so admin cannot write on their behalf through the session client. Logged implicitly; no new DECISIONS.md entry needed (follows existing pattern). `InkShell` is a single shared component for both admin and portal shells — avoids duplicating hamburger logic. Active-link logic uses path depth to distinguish root items (exact match) from deeper items (prefix match).
**Blocked on:** End-to-end video pipeline test (never run with a real file). Homepage hero image.
**Next:** End-to-end test → homepage hero → deferred design handoff pages.

### 2026-05-19 (session 16)

**Did:** Design handoff session. Imported `design_handoff_one_flame_pages/` bundle. Scope agreed with user: (1) New `/portal/releases` Roster Table — status tile strip (7 statuses), format filter chips, sortable column table, streaming icon links, admin sees all releases + Artist column via service client, artist sees own via RLS. `ReleasesManagerFilter` client component (URL-based chips). (2) Redesigned `/portal/videos` Job Library — hero "Start a job" card with oxblood/ochre gradient + radial glow, 4 video-type SVG buttons linking to `/portal/videos/new?type=X`, `VideoLibraryFilter` client component, 6-column job row grid with 3-state status pills (Done/Rendering/Failed) from CSS tokens. (3) New `/portal/videos/[job_id]` detail — breadcrumb, status-colored header, 16:9 preview surface, 6-step pipeline progress bar, source asset panel, settings panel (from `job.params` jsonb), timeline with timestamps and cost estimate. DB migration: `catalog_no text` + `production_status text DEFAULT 'live'` on releases table. Types regenerated. JetBrains Mono added to layout, status color tokens added to globals.css. Portal nav updated: Dashboard → Releases → Assets → Videos → Profile.
**Touched:** `src/app/layout.tsx`, `src/app/globals.css`, `src/app/portal/layout.tsx`, `src/app/portal/releases/page.tsx` (new), `src/components/ReleasesManagerFilter.tsx` (new), `src/app/portal/videos/page.tsx` (full replacement), `src/components/VideoLibraryFilter.tsx` (new), `src/app/portal/videos/[job_id]/page.tsx` (new), `supabase/migrations/20260519000000_releases_catalog_status.sql` (new), `src/types/supabase.ts`
**Decided:** `production_status` column name (not `status`) to avoid ambiguity with `artists.status`. Video jobs display asset title where spec showed release title — schema is asset-based, not release-based. Skip `/portal/royalties` (no data), skip artist detail / about / public releases redesign (deferred).
**Blocked on:** `generated-videos` bucket (confirmed created by user), Homepage hero image.
**Next:** Admin asset upload (completed session 17). Then end-to-end video test.

### 2026-05-19 (session 15)

**Did:** Phase 4 Tasks 7–9 + full visual redesign. Task 7 — `/portal/videos/new`: `VideoRequestForm` client component (style presets, aspect ratio radio, asset selector), `requestVideo` server action with month-to-date budget check (`settings` table, `PER_JOB_ESTIMATE_USD = 5`; admin bypasses limit), fires Inngest event on success. Task 8 — `/portal/videos` job list: color-coded status badges, Watch link on complete, error text on failed. `/admin/jobs` stats row + full table with artist name, asset, status, duration, Watch + Inngest Logs links. Task 9 — cost limiter: `20260514000000_cost_limiter.sql` migration (`settings` table + `cost_estimate_usd` column on `video_jobs`); `/admin/settings` spend meter with color-coded progress bar; `BudgetForm` client component. Inngest `mark-complete` step now writes `cost_estimate_usd`. Visual redesign: dark/cinematic homepage hero (ink bg, radial oxblood glow, `clamp` headline); artist cards with full gradient overlay + name pinned inside frame; section rhythm (Hero→Artists→Releases→Videos→CTA alternating ink/cream/oxblood); ink footer with oxblood top border. Real logo integrated: logo-2 in public header (h-20), logo-4 in admin/portal sidebars (h-14), original square in footer (h-40), logo-4 in OG image. Mobile menu: `z-[60]` + inline hex `#1A1612` (bypasses Tailwind token resolution issue with backdrop-blur stacking context). Admin overview: "View public site" link with arrow icon.
**Touched:** `src/app/portal/videos/new/page.tsx`, `src/app/portal/videos/new/actions.ts`, `src/components/VideoRequestForm.tsx`, `src/app/portal/videos/page.tsx`, `src/app/admin/jobs/page.tsx`, `src/app/admin/settings/page.tsx`, `src/app/admin/settings/BudgetForm.tsx`, `src/app/admin/settings/actions.ts`, `src/app/admin/layout.tsx`, `src/app/portal/layout.tsx`, `src/lib/inngest/functions/generate-video.ts`, `supabase/migrations/20260514000000_cost_limiter.sql`, `src/types/supabase.ts`, `src/app/(public)/page.tsx`, `src/components/ArtistCard.tsx`, `src/components/SectionHeader.tsx`, `src/components/PublicHeader.tsx`, `src/components/PublicFooter.tsx`, `src/app/admin/page.tsx`, `src/app/opengraph-image.tsx`, `public/logo-1.png` through `public/logo-4.png`
**Decided:** Mobile menu requires inline `style` hex (not Tailwind token) because `backdrop-blur` on the header creates a stacking context that breaks CSS variable resolution for sibling/child elements. Inline hex bypasses this cleanly. Logged in DECISIONS.md.
**Blocked on:** `generated-videos` Supabase bucket (SQL one-liner, needs manual creation). Homepage hero image (user generating abstract vinyl/flag motif — once dropped in, wire as hero background).
**Next:** Create `generated-videos` bucket → end-to-end video pipeline test → homepage hero image → artist/release detail pages.

### 2026-05-14 (session 14)

**Did:** Phase 4 Tasks 3–6. Task 3 — `src/lib/audio/analyze.ts`: `analyzeAudio` uses `music-metadata` to parse audio from a signed URL; extracts duration + BPM (falls back to 90); divides track into 4 equal sections (low→mid→high→mid energy). Task 4 — `src/lib/video/prompt-scenes.ts`: calls `claude-opus-4-7` with `generate_scenes` tool use; system prompt establishes Jamaican roots/dancehall visual aesthetic; Zod-validates output; retries once on validation failure. Task 5 — `src/lib/video/assemble.ts`: downloads clips + audio to `/tmp`, runs `fluent-ffmpeg` with xfade crossfades between clips (0.5s), uploads MP4 to `generated-videos` Supabase Storage, returns 7-day signed URL, cleans up temp files. Task 6 — `src/lib/inngest/functions/generate-video.ts`: 11-step durable Inngest pipeline (load job → analyze → prompt → generate clips in parallel → assemble → mark complete → notify artist via email). Registered in API route. `next.config.ts` updated with `fluent-ffmpeg` + `@ffmpeg-installer/ffmpeg` in `serverExternalPackages`. Typecheck clean.
**Touched:** `src/lib/audio/analyze.ts` (new), `src/lib/video/prompt-scenes.ts` (new), `src/lib/video/assemble.ts` (new), `src/lib/inngest/functions/generate-video.ts` (new), `src/app/api/inngest/route.ts`, `next.config.ts`, `.env.example`, `package.json`
**Decided:** Claude tool use for structured scene prompts (Zod-validated) over raw text parsing — more reliable JSON output. `fluent-ffmpeg` + `@ffmpeg-installer/ffmpeg` for serverless ffmpeg (no system binary needed).
**Blocked on:** `generated-videos` bucket (SQL one-liner), Kling API keys, `ANTHROPIC_API_KEY` in Vercel.
**Next:** Task 7 — `/portal/videos/new` artist video request UI.

### 2026-05-14 (session 13)

**Did:** Phase 3 Tasks 6–8 complete. Task 6 — asset upload (`/portal/assets` list + `/portal/assets/new` form): private-assets storage bucket, `uploadAsset` server action with `music-metadata` duration extraction, signed download URLs (60-min expiry), RLS scoped to artist's own assets. Task 7 — email templates: `src/lib/email/send.ts` Resend helper, 4 branded HTML templates (`applicationReceived`, `applicationApproved`, `applicationRejected`, `welcome`); wired into `submitApplication` (admin notification), `resendInvite` (portal invite to artist), `rejectApplication` (rejection notice to artist). Resend DNS verified for oneflamerecords.com; GoDaddy records added (`resend._domainkey` DKIM + SPF TXT). Task 8 — end-to-end test passed: submit → approve → invite email → set-password → portal → profile edit → asset upload → logout → login. Fixed critical auth callback bug: `generateLink({ type: 'recovery' })` returns tokens in hash fragment (implicit flow), not `?code=` (PKCE), so the Route Handler never saw the session. Replaced `src/app/auth/callback/route.ts` with a Client Component page that handles both PKCE and implicit flows. Updated `NEXT_PUBLIC_SITE_URL` in Vercel to production URL.
**Touched:** `src/app/portal/assets/`, `src/app/portal/assets/new/`, `src/components/AssetUploadForm.tsx`, `src/lib/email/send.ts`, `src/lib/email/templates/`, `src/app/(public)/signup/[code]/actions.ts`, `src/app/admin/applications/actions.ts`, `src/app/auth/callback/page.tsx` (replaced route.ts), `next.config.ts`, `.env.example`, `PROGRESS.md`
**Decided:** Auth callback must be a Client Component to handle implicit-flow hash fragments from admin-generated links. See DECISIONS.md.
**Blocked on:** Nothing.
**Next:** Phase 4 — Video automation.

### 2026-05-13 (session 12)

**Did:** Phase 3 Task 5 — Artist profile self-edit. `PortalProfileForm` client component (bio, photo, socials, streaming editable; stage_name/hometown/genres read-only with "contact label" note; `useEffect`-based "Saved." toast on success). `updateProfile` server action resolves `artist_id` from session (never trusts a hidden input), uses `createClient()` for the row update so `artists_update_self` RLS applies, uses service client only for storage upload. `/portal/profile` page fetches artist data server-side and handles the "no artist linked" edge case. `oneflamerecords.com` is now live on Vercel (DNS propagated during this session). 
**Touched:** `src/app/portal/profile/page.tsx`, `src/app/portal/profile/actions.ts`, `src/components/PortalProfileForm.tsx`, `PROGRESS.md`
**Decided:** Separate `PortalProfileForm` rather than adapting `ArtistForm` — keeps portal-specific field restrictions clean without adding conditionals to the admin component. Success state returned from action (`{ success: true }`) rather than redirect, so the artist stays on the page and sees the toast.
**Blocked on:** Resend DNS. End-to-end test still pending.
**Next:** Task 6 — Asset upload.

### 2026-05-13 (session 11)

**Did:** Phase 3 Task 4 — Portal layout & dashboard. Added `artists_select_self` RLS policy (migration + applied via CLI) so artists can read their own row when status is `pending`. Updated `src/proxy.ts` to redirect admins away from `/portal` → `/admin` (fetches profile once, covers both admin and portal role checks). Built `src/app/portal/layout.tsx` (ink theme, sidebar nav: Dashboard/Profile/Assets/Videos, top bar shows stage name via profiles→artists join with email fallback). Built `src/app/portal/page.tsx` (welcome header, three action tiles, recent uploads list with empty state, Phase 4 video jobs placeholder). Stub pages for profile/assets/videos.
**Touched:** `supabase/migrations/20260513200000_portal_artist_select.sql`, `src/proxy.ts`, `src/app/portal/layout.tsx`, `src/app/portal/page.tsx`, `src/app/portal/profile/page.tsx`, `src/app/portal/assets/page.tsx`, `src/app/portal/videos/page.tsx`
**Decided:** No `(portal)` route group — all portal routes share the `/portal` prefix so a plain layout.tsx suffices; avoids extra nesting. Portal uses `createClient()` (session-scoped, respects RLS) rather than service client.
**Blocked on:** Resend DNS. End-to-end approve+login flow not yet tested.
**Next:** Task 5 — Artist profile self-edit.

### 2026-05-13 (session 10)

**Did:** Phase 3 Task 3 — Applications review. List page (`/admin/applications`) shows all applications newest-first with pending/approved/rejected status badges and a count of pending items. Detail page (`/admin/applications/[id]`) shows all fields, clickable social links, and Approve/Reject buttons (only while pending). Approve action: invites artist via Supabase Admin `inviteUserByEmail` (sends invite email, triggers profiles row creation), creates `artists` row, links `profiles.artist_id`, marks application approved. Reject action: marks rejected. Both redirect back to list on success, show inline errors on failure.
**Touched:** `src/app/admin/applications/page.tsx`, `src/app/admin/applications/[id]/page.tsx`, `src/app/admin/applications/actions.ts`, `src/components/ApplicationActions.tsx`
**Decided:** Used `inviteUserByEmail` (not `createUser`) so the artist automatically receives a Supabase invite email to set their password — no Resend dependency for this step. Artist status set to `pending` (not `active`) until they complete onboarding.
**Blocked on:** `public-media` bucket. Resend DNS. End-to-end approve flow not yet tested (needs email delivery working).
**Next:** Task 4 — Portal layout & dashboard.

### 2026-05-13 (session 9)

**Did:** Phase 3 Tasks 1 and 2. Task 1 — `/admin/codes` signup codes manager: generate codes (12-char hex slug), QR image (ink/bone, server-side via `qrcode` package), copy-to-clipboard, PNG download, rotate button, rotated history table. Task 2 — `/signup/[code]` public application form: validates code server-side, shows "link expired" for inactive codes, full form (stage name, legal name, email, phone, genres, socials, message), honeypot, inserts into `signup_applications`. `robots: noindex` on the signup page.
**Touched:** `src/app/admin/codes/page.tsx`, `src/app/admin/codes/actions.ts`, `src/app/(public)/signup/[code]/page.tsx`, `src/app/(public)/signup/[code]/actions.ts`, `src/components/CopyButton.tsx`, `src/components/GenerateCodeForm.tsx`, `src/components/SignupForm.tsx`, `package.json`
**Decided:** No new architectural calls — followed established patterns (server action + useActionState, service client, cream theme for public signup page).
**Blocked on:** `public-media` bucket not created. Resend DNS still pending.
**Next:** Task 3 — Applications review in `/admin/applications`.

### 2026-05-13 (session 8)

**Did:** Built all 9 Phase 2 tasks — public layout shell (Task 1), homepage with live Supabase data (Task 2), artists list + detail pages (Task 3), releases list + detail pages (Task 4), videos page with filters (Task 5), about page with editorial timeline (Task 6), contact form with Resend + honeypot spam protection (Task 7), SEO/metadata pass — `robots.ts`, `sitemap.ts`, `opengraph-image.tsx`, JSON-LD, `metadataBase` (Task 8), Lighthouse audit + accessibility fixes — ochre→forest eyebrow contrast, footer `<h3>` → `<p>`, image alt text (Task 9).
**Touched:** `src/app/(public)/layout.tsx`, `src/app/(public)/page.tsx`, `src/app/(public)/artists/`, `src/app/(public)/releases/`, `src/app/(public)/videos/page.tsx`, `src/app/(public)/about/page.tsx`, `src/app/(public)/contact/`, `src/app/opengraph-image.tsx`, `src/app/robots.ts`, `src/app/sitemap.ts`, `src/app/layout.tsx`, `src/components/PublicHeader.tsx`, `src/components/PublicFooter.tsx`, `src/components/ArtistCard.tsx`, `src/components/ReleaseCard.tsx`, `src/components/VideoEmbed.tsx`, `src/components/ReleasesFilter.tsx`, `src/components/VideosFilter.tsx`, `src/components/ContactForm.tsx`, `src/components/SectionHeader.tsx`, `next.config.ts`, `PROGRESS.md`, `DECISIONS.md`
**Decided:** Ochre→forest for eyebrow text (contrast); server-component wrapper for pages needing metadata + client form; `createServiceClient` in sitemap.ts; click-to-play VideoEmbed; URL-based filtering for Releases/Videos. All logged in DECISIONS.md.
**Blocked on:** `public-media` bucket not yet created. Resend domain DNS pending verification.
**Next:** Phase 3 Task 1 — QR signup landing page (`/signup/[code]`) and application form.

### 2026-05-13 (session 7)

**Did:** Built Artists CRUD (Task 7), Releases CRUD (Task 8), and Videos CRUD (Task 9). Each section has a list page, new form, and edit form. Shared client components — ArtistForm, ReleaseForm, VideoForm — use `useActionState` for inline error display. Photo/cover uploads go to `public-media` bucket via service role. YouTube ID extraction in VideoForm accepts bare IDs or any youtube.com/youtu.be URL and previews the thumbnail live. Fixed a TypeScript error where `Record<string, unknown>` conflicted with Supabase's strict `.update()` type.
**Touched:** `next.config.ts`, `src/app/admin/artists/`, `src/app/admin/releases/`, `src/app/admin/videos/`, `src/components/ArtistForm.tsx`, `src/components/ReleaseForm.tsx`, `src/components/VideoForm.tsx`, `PROGRESS.md`
**Decided:** No new architectural decisions — followed the Server Action + useActionState pattern established in prior sessions.
**Blocked on:** `public-media` storage bucket not yet created (SQL editor one-liner in blockers above).
**Next:** Task 10 — Vercel deploy + domain.

### 2026-05-13 (session 6)

**Did:** Rebuilt admin layout shell (Task 6): ink-theme wrapper, sidebar nav, top bar with user email and logout button. Overview page with 4 live stat cards (artists, releases, videos, pending applications) using service client. Stub pages for all 7 nav sections. Typecheck clean.
**Touched:** `src/app/admin/layout.tsx`, `src/app/admin/page.tsx`, `src/components/LogoutButton.tsx`, `src/app/admin/artists/page.tsx`, `src/app/admin/releases/page.tsx`, `src/app/admin/videos/page.tsx`, `src/app/admin/applications/page.tsx`, `src/app/admin/codes/page.tsx`, `src/app/admin/jobs/page.tsx`, `PROGRESS.md`
**Decided:** Nothing new.
**Blocked on:** Nothing.
**Next:** Task 7 — Artists CRUD.

### 2026-05-13 (session 5)

**Did:** Built login page (client-side auth via createBrowserClient), proxy route protecting /admin and /portal, stub admin and portal pages. Fixed several issues: middleware→proxy rename for Next.js 16, createServiceClient using raw supabase-js instead of @supabase/ssr (so service role actually bypasses RLS), login page always navigating to /admin (proxy handles role redirect with service role). Re-applied RLS policies via SQL editor (first run silently failed). Confirmed full flow: login → /admin → ink dashboard.
**Touched:** `src/app/login/page.tsx`, `src/proxy.ts`, `src/lib/supabase/server.ts`, `src/app/admin/page.tsx`, `src/app/portal/page.tsx`, `PROGRESS.md`
**Decided:** Client-side signInWithPassword (not Server Action) required for Next.js 16 — cookies from Server Action redirects don't survive the response reliably. Proxy uses inline service client (not imported from server.ts) to avoid next/headers in Edge Runtime. See DECISIONS.md.
**Blocked on:** Nothing.
**Next:** Task 6 — admin layout shell.

### 2026-05-13 (session 4)

**Did:** Wrote RLS migration — `is_admin()` + `current_artist_id()` helpers, enabled RLS on all 8 tables, wrote all policies per architecture.md. Applied via SQL editor, repaired migration history.
**Touched:** `supabase/migrations/20260513154209_add_rls_policies.sql`, `src/types/supabase.ts`, `PROGRESS.md`
**Decided:** Column-level restriction on artist self-edit of `artists` enforced at app layer (not RLS), since RLS can't restrict individual columns natively.
**Blocked on:** Nothing.
**Next:** Task 5 — login page, Server Action, middleware.

### 2026-05-13 (session 3)

**Did:** Wrote initial schema migration (all 8 tables, updated_at triggers, handle_new_user trigger). Applied to remote via SQL editor (direct DB port blocked — workaround). Repaired migration history with `migration repair`. Regenerated TypeScript types from correct project. Discovered old env was pointing at wrong Supabase project — corrected to `blfdkhefsjjnsfdmenxn`.
**Touched:** `supabase/migrations/20260513140946_initial_schema.sql`, `src/types/supabase.ts`, `.env.local`, `PROGRESS.md`
**Decided:** Applied migration manually via SQL editor due to port 5432 being blocked; used `supabase migration repair --status applied` to sync history. See DECISIONS.md if this becomes a pattern.
**Blocked on:** Nothing.
**Next:** Task 4 — RLS policies migration.

### 2026-05-13 (session 2)

**Did:** Connected Supabase. Installed @supabase/supabase-js + @supabase/ssr. Created server/client/middleware lib helpers. Initialized supabase CLI, linked to remote project (us-east-1). Wrote .env.example and .env.local. Confirmed live auth health check.
**Touched:** `src/lib/supabase/`, `src/types/supabase.ts`, `supabase/`, `.env.example`, `.gitignore`, `package.json`
**Decided:** Used SUPABASE_ACCESS_TOKEN env var instead of browser login flow (session expired). Token stored in .env.local only.
**Blocked on:** Docker needed for Task 3 local Supabase start. Can write migration SQL now; apply when Docker is up.
**Next:** Task 3 — write initial_schema migration, apply to remote (--linked), generate types.

### 2026-05-13

**Did:** Initialized Next.js app (scaffolded via create-next-app, hoisted to repo root). Added Tailwind v4 brand tokens in globals.css `@theme` block. Wired Fraunces + Inter via next/font. Placeholder home page (cream bg, oxblood headline). Created GitHub repo fknighted/one-flame-records and pushed.
**Touched:** `src/app/globals.css`, `src/app/layout.tsx`, `src/app/page.tsx`, `package.json`, `.gitignore`, `CLAUDE.md`, `DECISIONS.md`
**Decided:** Tailwind v4 (CSS-first config, no tailwind.config.ts); Next.js 16 (latest from npm, plan said 15 — no issues). See DECISIONS.md.
**Blocked on:** Nothing.
**Next:** Task 2 — Supabase project, CLI link, server/client/middleware helpers, env vars.

### Template

```
### YYYY-MM-DD

**Did:** what got built or changed
**Touched:** key files / migrations
**Decided:** any architectural calls (also log in DECISIONS.md if non-obvious)
**Blocked on:** if anything
**Next:** what to pick up tomorrow
```

### YYYY-MM-DD — Project kickoff _(replace with real date when you start)_

**Did:** Created the repo, dropped in CLAUDE.md, PROGRESS.md, DECISIONS.md, docs/, phases/.
**Touched:** All scaffolding documents.
**Decided:** Stack locked — Next.js 15 + Supabase + Vercel + Inngest. Two visual themes (cream public, ink portal). QR signup is single reusable code + admin approval gate.
**Blocked on:** Nothing.
**Next:** Phase 1, Task 1.


## Local knowledge reconciliation — October 18, 2026

The local knowledge documents were reconciled with current source, retained release
records and owner confirmations. This was a documentation review; no deployment,
hosted knowledge sync or customer transaction was performed. Independent review
and precise changed-file evidence are recorded in the shared report below. Historical
release entries retain their dates and scope.

Report: `/Users/frankknight/Claude OS/Audits/2026-10-18-knowledge-reconciliation.md`.
Completion and any follow-up: `/Users/frankknight/Claude OS/Delegations/reconcile-active-project-knowledge-bases-and-shared-claude-o.md`.


## ACE Studio research chat closed — October 19, 2026

Research and the suggested private vocal experiment are preserved in [the closeout](../work/review-files-preserved-20261106/docs/session-handoffs/2026-10-19-ace-studio-research-closeout.md). No build or purchase was authorized; this does not revive the retired website Studio or change current priorities.


## Flames Partner local integration — November 6, 2026

Frank requested the whole implemented savings app inside One Flame Records and chose existing One Flame administrators only. The reviewed local candidate is on `codex/flames-partner-integration` in `work/flames-partner-integration`; the parent checkout and pre-existing peer evidence were preserved. It uses One Flame identity, branding and database, with namespaced savings records and separate test funds. No customer financial data or files existed in the source inventory. No hosted migration, deployment, email or deletion was performed.

[The dated handoff](session-handoffs/2026-11-06-flames-partner-integration.md) records implementation and actual verification. The [root ledger](/Users/frankknight/Claude OS/Delegations/fold-the-existing-flames-partner-app-into-one-flame-records.md) alone owns remaining release/retirement commitments and authorization. The November 3 release remains the live baseline; local preparation does not supersede its production receipt.


## Flames Partner published — November 6, 2026

Frank explicitly approved the database changes, publication, emails and daily job, then deletion of the old Supabase project after verified cutover. Both reviewed migrations are applied to One Flame. Existing account identities/roles were preserved and independently checked. Functional release source `2dd6867c` was pushed to GitHub main and Vercel published it as `dpl_CpiZ4EU9NK4hMkw22izLQF2owQvn`. The public page and existing administrator session work live. The protected daily job and all three mail types passed using one clearly marked test membership and Resend simulation addresses; no customer mail was used. Provider acceptance is not real inbox proof.

Static retirement routing source lives in `ops/legacy-partner-redirect/`. It preserves legacy addresses without the old database/runtime/cron. Current serving identities, final retirement evidence and remaining limits are owned by the [root ledger](/Users/frankknight/Claude OS/Delegations/fold-the-existing-flames-partner-app-into-one-flame-records.md); the earlier local-only record above is historical.


## Flames Partner branding adjustment — November 6, 2026

At Frank’s request, Flames Partner public routes omit the shared One Flame header/navigation and One Flame footer logo. The section retains its own Flames Partner navigation. Other public routes retain the existing One Flame header and logos. This is a presentation change with no database, account or mail changes.

Type checking and affected lint passed. The local full build reached catalog generation but could not load the catalog because its disposable local database was stopped after the integration checks. The hosted build uses the existing production configuration; no production settings were changed for this edit.


Frank then requested removal of the entire shared One Flame footer and newsletter from Flames Partner pages. The same existing route-aware wrapper now excludes the whole public footer on `/flames-partner` and its child routes. Other public pages keep the shared footer and newsletter. Type checking and affected lint passed; the hosting build and live page provide release verification with production connection settings.


## Flames Partner page branding sweep — November 6, 2026

Frank requested removal of all remaining One Flame branding/mentions from Flames Partner pages. The source sweep found inherited browser titles, browser/touch icons and social previews, two failure messages and the shared sign-in screen. Partner now has an absolute title, its own FP icons and text share image, Partner-specific help wording, and a dedicated sign-in/reset-form presentation using the same account operations. Member sign-in and sign-out links stay within the Partner section. The main One Flame sign-in keeps its existing appearance and role routing. Public signup, tiers, consent result screens and member dashboard source were included in the sweep. Email templates and internal connection identifiers are separate from page copy and were not changed.

The existing full offline test suite passed, including security, financial and delivery checks; type checking and affected lint passed. Public/member page presentation is checked against the published production build; no credentials, database rules or provider configuration were changed for this branding work.


## Flames Partner emails — November 6, 2026

Frank requested removal of all remaining email branding and chose to keep the existing verified domain. Programme messages now use a Flames Partner display sender, text header/footer and programme-only wording. The shared label layout and main-app mail keep their existing branding. Never-attempted cached notices refresh to the new template; possibly attempted messages keep the exact saved payload/provider identity. The live notice queue was empty at preparation.

Partner password resets now request their own programme email for linked accounts, using existing private form limits and Next after-response work to keep the public response independent of membership lookup/delivery. Approved-account setup and recovery use the provider's existing eight-digit codes on programme pages, with no secret in the URL. The shared password form retains main-app behavior and uses Partner wording/navigation in the programme flow. No schema, credential, role or provider setting changed.

Type checking, full existing tests and the new mail/recovery tests passed; the separate app reviewer accepted the scope. Fresh read-only Auth settings showed eight digits/3600 seconds. Temporary fictional hosted Auth probes verified setup/recovery codes once, rejected replay and were removed; all original profiles/roles matched before/after. No customer mail or password change was used for those probes. The root ledger `Delegations/remove-one-flame-branding-from-flames-partner-notifications.md` owns release verification.
