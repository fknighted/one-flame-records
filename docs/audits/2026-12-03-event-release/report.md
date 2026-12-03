# Pardy’s Earthstrong — live release, December 3, 2026

Frank explicitly authorized this release with **“Put it live.”** in the One Flame
chat after reviewing the clickable event page and final flyer. The later request
for a WhatsApp Status companion is separately tracked in the same work record.

[Pardy’s Earthstrong — live event](https://www.oneflamerecords.com/events/57f85b9e-37cc-4ddd-99ba-bff803b8fc1c)

## Released result

The Lounge event card opens a dedicated public page with the final selected flyer,
full Friday December4 2026 date,7PM YAAD TIME, Flames Lounge venue, admission
“Buy out the bar” and the complete menu. The title and opening description both
say Pardy’s Earthstrong. Open full flyer links to the exact approved PNG.

Only the reviewed additive`20261203000001_event_artwork.sql` was applied to the
verified existing One Flame database. Dry run listed exactly that migration; the
CLI applied and recorded it. Existing event count and prior fields remained intact.
The existing event was saved through the new authenticated admin form, setting
19:00Jamaica (`2026-12-05T00:00:00Z`) and the final flyer path/description. It was
not duplicated. Title, venue, plain-text copy, menu, type and public visibility stayed
unchanged; date/image/alt/updated_at are the intended differences. No financial or
staff records, credentials, access policies, dependencies or social posts changed.

## Source and hosting proof

Reviewed runtime source `640d8d180587a0d4ac5b504db36c21c2c8792722` was fast-forwarded
from prepared`codex/pardy-earthstrong-event-page` to existing owner GitHub`main`.
Actual prior GitHub and Vercel production both matched baseline`eebc7e9f` first.
The public source excludes local creative history and unselected flyer options.

Vercel deployment`dpl_6LCnYFPpCnokTpHjRpEsS68Uqy18` is READY/production, built the
exact runtime commit above and serves`www.oneflamerecords.com` and the apex domain.
GitHub application checks run`47146047749` completed successfully for the same commit.
[Deployment receipt](deployment-verification.json), [GitHub checks](github-checks.json).
A maintained-notes-only source follow-up may be recorded below; runtime bytes are
unchanged and must be compared before any such source checkpoint.

## Verification

- Actual public browser: opened Lounge, clicked the event card, reached its page
  and saw the correct title, full details, final flyer and7PM time. Phone390×844
  and default desktop screenshots inspected; no phone horizontal overflow.
  [Phone proof](live-phone.jpg), [desktop proof](live-desktop.jpg),
  [browser receipt](browser-verification.json).
- Public detail/Lounge/sitemap/original flyer all returned200. Sitemap and Lounge
  contain the exact event URL. Invalid/missing event paths returned404without details.
- Original flyer download SHA256 exactly
  `78b94f1825349543ae18c4722d36e17ac880f3db9ff71c98337049a2fba3ba56`.
  Actual Next optimized image returned200,1122×1402PNG. [Live checks](live-verification.json).
- [Migration preservation](migration-verification.json) and [applied history](migration-history.json).
- Reused unchanged code/unit/database/private-event evidence from the
  [implementation report](../2026-12-03-event-pages/report.md): full tests,
  typecheck, lint/build and separate source/phone/desktop review passed.
- `/root/event_review` independently fetched live event/Lounge/sitemap/flyer,
  verified exact flyer hash, viewed actual screenshots, checked Vercel READY domain
  and exact source, GitHub success and remote ref: PASS. Negative404 and optimizer
  receipts checked. No independent mutations or Studio changes.

## Limits and continuity

Existing dependency security findings remain as recorded in the prior reports;
this release neither upgrades packages nor claims those findings resolved.
No real handset, screen reader or field performance measurement. Actual private
records were not created for a live test; unchanged isolated privacy tests cover
private-page and metadata protection.

The Content Studio feed post was already uploaded and preserved. The newly requested
Status companion has its own review/upload phase; website publication does not
publish any social-platform post. Current acceptance belongs to the sole
[work record](../../../../../Delegations/show-event-artwork-and-descriptions-on-one-flame-and-create.md).

Do not push the local authoring`main`, which contains private creative variants.
Use the clean release branch and recheck remote changes; raw browser captures and
private Studio packets remain outside public source checkpoints.
