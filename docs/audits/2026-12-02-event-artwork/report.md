# Pardy birthday event artwork and flyer — December 2, 2026

## Result

Local event update and posting flyer complete and independently reviewed. Nothing
from this implementation is deployed; the existing live text-only event remains.
The sole work record is [the event delegation](../../../../../Delegations/show-event-artwork-and-descriptions-on-one-flame-and-create.md).

The new event card shows optional artwork, venue and the saved plain-text description.
The editor accepts supported image links, an accessible image description and preview.
Saving, editing and displaying times explicitly uses Jamaica time. The existing
Pardy record was created by the old form at19:00Z; release must correct this single
record to December5 00:00Z, representing Friday December4 at7PM in Jamaica.

Artwork: `/events/pardy-birthday-2026.png`, exact single-pose crop of the existing
cartoon Pardy. Flyer: [posting PNG](../../../creative/events/pardy-birthday-2026/pardy-birthday-flyer.png),
1080×1350. [Creative source/receipt](../../../creative/events/pardy-birthday-2026/README.md).
No paid generation, new provider, dependency upgrade, social post or scheduling.

## Checks and independent review

- Node24.15.0: full `npm test` PASS, `npm run typecheck` PASS, full lint exit0
  (24 existing warnings elsewhere); affected source lint clean.
- Production build compiled, typed and prerendered successfully, then the installed
  Next CLI stopped with its existing security-upgrade notification. Repeating the
  unchanged build as documented by that CLI completed exit0. No package changed.
- Actual action/card tests exercise supported/unsafe image links, optional clearing,
  preservation from older forms, admin authorization, failed saves, escaped plain
  descriptions, and Jamaica conversion/calendar validation. Actual additive migration
  tested on isolated PostgreSQL with existing public/private events and access rules.
- Full tests found a cash rollback harness bug: it undid only cash but replayed all
  later migrations. Corrected its reapply selection to the cash migration only.
  Independent reviewer reran the full affected cash test; all assertions pass.
- Actual EventCard rendered with existing built CSS at320/390/768/1280/1440/1920.
  Only Next Image is replaced with a fill-positioned image for isolated rendering;
  no database fixture route is shipped. No horizontal overflow or broken images;
  keyboard reaches the ticket link; enlarged200% text has no horizontal overflow.
  [Phone](preview-390.png), [desktop](preview-1440.png), [checks](browser-checks.json).
- `/root/event_review` independently checked code/actions/schema/rollback fix plus
  actual320/390/1440 images: PASS. Runtime/test/migration fingerprint
  `fdb3872b6042195e07d37ddc8ae607c46906ff4092bee0f8d701a635793c46c6`.
- `/root/flyer_review` independently checked final flyer facts/identity/margins/layout:
  PASS. PNG SHA256`7c6d2d616c9547e97fef807913abd2d74dc5285c43e45373cf26b664466a0dda`.
- React component check: public card remains server-rendered; editor owns only
  interactive image state, labels and inline errors; admin checks precede writes;
  no client database access or new libraries. Source brand preserved.

## Existing security finding

Read-only `npm audit --omit=dev` reports8 affected installed packages:7 moderate,
1 high. Next16.4.1 has moderate advisories; minimatch has high advisories; related
bundler dependencies and terser also appear. No claim of exploitation or proof that
each vulnerable path is exercised in this hosted app. An upgrade is recommended as
separate scoped work, preserving the current task's dependency versions.

Primary confirmation: [Next image optimizer advisory](https://github.com/vercel/next.js/security/advisories/GHSA-7qx7-33qx-rqx2)
(affected through16.4.4; patched16.4.5). This advisory describes self-hosted image
optimization; the application uses Vercel. Other advisory exposure needs its own
focused assessment. The audit evidence is local at `/tmp/one-flame-event-security-audit.json`.

## Release boundary and limits

Project CLAUDE.md / operations require explicit production release approval.
Public GitHub repository `fknighted/one-flame-records`; main and feature pushes can
trigger hosted deployments, so no safe nondeploying destination was established.
Source checkpoint is local only pending that release approval. No remote push,
hosted schema change, live time/artwork update or social publication was performed.
The current main remote was verified at`eebc7e9f6b003455044ec6d2f3da40b10cf7a91d`.

Concrete release: save exact checked source in owner GitHub, apply only
`20261203000001_event_artwork.sql` before deploying the new app, then use the new
admin form to set the existing Pardy event to December4 19:00 Jamaica and image
`/events/pardy-birthday-2026.png`. Recheck current record first; preserve description,
visibility and unrelated fields. Saving invalidates the public event cache. Verify
public artwork, admission/menu and Friday7PM on phone/desktop after release.

Known record as read on December2 Jamaica time: id`57f85b9e-37cc-4ddd-99ba-bff803b8fc1c`,
updated_at`2026-12-03T02:28:49.240291+00:00`, event_date`2026-12-04T19:00:00+00:00`.

Not verified: hosted migration/deployment, actual Next image optimization for the
new asset, live editor save with new fields, actual social upload, real handset,
screen reader or field performance. Unrelated old audit screenshots remain untouched.
