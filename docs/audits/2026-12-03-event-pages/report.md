# Clickable Earthstrong event page — December 3, 2026

## What changed

The existing live event was renamed to **Pardy’s Earthstrong**, and the opening
sentence now says “Celebrate Pardy’s Earthstrong at Flames Lounge.” Both updates
used the existing event ID and an updated_at guard, changing only the requested
copy. Time, venue, admission, menu and visibility were preserved. The actual public
Lounge listing was fetched and confirmed to show the corrected title without the
old Birthday Party wording after its normal cache refresh.

Local implementation: the whole event card links to `/events/[id]`. Its dedicated
page displays the full date/year,7PM YAAD TIME, venue, complete plain-text description,
final flyer and an Open full flyer link. It also links back to the Lounge events.
Ticket links stay separate from the card link. Existing no-image events remain valid.
The final selected flyer asset is `public/events/pardy-earthstrong-2026.png`:
SHA256`78b94f1825349543ae18c4722d36e17ac880f3db9ff71c98337049a2fba3ba56`.

This is a generic event route; no Pardy-specific data is hardcoded into application
runtime. The flyer is assigned to the existing event at release. All prior artwork
options remain local; they are excluded from the prepared public release source.

## Privacy and update behavior

The server-only lookup validates event IDs before querying and explicitly filters
`is_public=true`, including share metadata. Missing, invalid and private events return
not found. Detail pages run per request instead of retaining previously public
content. No event IDs are enumerated during build. Edits/deletion invalidate the
Lounge, detail route and sitemap; the sitemap includes public events only.
Descriptions render as escaped plain text. Existing image/ticket URL checks remain.

## Checks

- Node24.15.0: full`npm test` PASS, clean`npm run typecheck` PASS, affected-file lint
  PASS, full lint0errors/24existing unrelated warnings.
- Initial typecheck encountered stale generated Next route types; after the build
  regenerated them, the unchanged source passed. Avoid parallel type/build checks
  when adding a route.
- Production build PASS on the documented unchanged retry. The installed Next CLI
  first stopped after compilation to report existing dependency security issues.
  Dependencies were preserved; the earlier [security finding](../2026-12-02-event-artwork/report.md)
  remains unresolved, not newly introduced or claimed fixed by this feature.
- New actual route/metadata/helper tests verify public/missing/private/invalid cases,
  immediate privacy changes, safe links, escaped descriptions, old/no-art events,
  public sitemap and invalidation. Existing event action/schema tests also pass.
- Actual card→route fixture at320/390/768/1280/1440/1920: correct title/date/details,
  loaded full1122×1402flyer, no horizontal overflow or broken images. Keyboard focus
  and Enter open the page; Open full flyer opens the exact asset; return link works;
  enlarged200% text reflows; invalid/private/missing requests return404without details.
  [Browser checks](browser-checks.json), [phone](detail-390.png), [desktop](detail-1440.png).
- Fixture uses the actual card/page/server lookup/helpers and built CSS/fonts.
  Privileged database calls and Next Link/Image transports are isolated. The fixture
  is not a production route. A font-variable scoping mistake in the fixture was
  corrected and all screenshots/checks rerun with real loaded app fonts.
- `/root/event_review` independently inspected code, ran focused tests and viewed
  final320/390/1440images: PASS, no actionable findings. Runtime/test fingerprint:
  `48e461174d6bc1196d9c85307159920e97c11e60e1acc7fc6717cd6a20fba016`.

## Release and source

The project requires explicit release approval. The public event title correction
is live; the new clickable route, flyer field and pending schema migration are not
released. Prepared branch: `codex/pardy-earthstrong-event-page`, based on the verified
owner remote main. It contains only reviewed website source/tests, maintained notes
and the selected public flyer. Private creative working files and unselected options
from the local chat history are excluded. No remote push or deployment was performed.

Apply only pending additive`20261203000001_event_artwork.sql` before the new app.
After deployment use the new event editor on the existing record to set Friday
December4 2026 at19:00 Jamaica and the final flyer path. This also refreshes the public
cache. Existing old instant19:00Z must become December5 00:00Z for Friday7PM Jamaica.
Do not duplicate the event. Preserve title/description/menu/venue/public status.
Latest copy-update guard observed: event ID`57f85b9e-37cc-4ddd-99ba-bff803b8fc1c`,
updated_at`2026-12-03T15:47:21.789646+00:00`; re-read before a future mutation.

Not yet checked: serving new route on production, hosted schema application,
actual Next image optimization for the flyer, live card→page path and share previews,
real handset/screen reader or field performance. No Studio post/caption/schedule was
changed by this website work. The sole [work record](../../../../../Delegations/show-event-artwork-and-descriptions-on-one-flame-and-create.md)
owns release approval and remaining verification.
