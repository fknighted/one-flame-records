# Clickable Earthstrong event — December 3, 2026

Frank requested that the website event open a dedicated page with all details and
its flyer, and that the title be Pardy’s Earthstrong. Guarded live title/opening-copy
corrections are complete; actual public listing shows the new title. All other
record fields preserved.

Whole-card links and generic public `/events/[id]` page are implemented locally:
full date/year, YAAD TIME, venue, admission/menu, final selected flyer, full-flyer
link and back navigation. Private/missing/invalid events do not expose body or share
metadata. The page checks public status per request; sitemap/cache behavior covered.

Full tests, clean typecheck, lint and production build pass. Separate code and actual
phone/desktop route review pass. New route/artwork/schema are not released; existing
security findings remain, no dependencies changed. The exact final flyer is
`public/events/pardy-earthstrong-2026.png`. [Report and previews](../audits/2026-12-03-event-pages/report.md).

Actual release branch`codex/pardy-earthstrong-event-page` excludes private creative
history/unselected flyers, retaining reviewed app code and selected public asset.
No deployment, hosted migration or Content Studio change. The sole
[work record](../../../../Delegations/show-event-artwork-and-descriptions-on-one-flame-and-create.md)
owns the release approval and remaining live checks.
