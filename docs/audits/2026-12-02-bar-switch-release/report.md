# Bar-switch form repair and grouped admin menu — December 2, 2026

## Scope and authority

Frank explicitly authorized: “Yes, fix the bar-switching bug and publish that along with the new menu once both have been checked.” This applies to the stale business selection repair and the already reviewed grouped admin menu. No database migration, staff access change, menu setup, real transaction or dependency upgrade is part of this release.

The sole work record owns current review, publication and serving identity:
`/Users/frankknight/Claude OS/Delegations/fix-stale-bar-switching-forms-and-publish-with-the-grouped-a.md`.

Baseline production source is `aa32910a`; grouped menu source was saved locally as `6b52785c`. Work is isolated in `work/admin-menu-review`, branch `codex/admin-menu-groups`; the older parent checkout and Claude's build worktree were preserved while preparing the candidate.

## Repair

New tab, cash drawer, regular-customer creation and game-session start forms capture their displayed bar in a server-bound action. On every submission, a shared check verifies the signed-in person's current business access and that the device still selects the same bar. A mismatch returns a clear refresh message before any write. A missing or invalid bound business fails safely. A hidden business field is not trusted for permissions or transaction attribution.

Cash cancellation and float correction also receive the bound bar, and retain their existing record-business checks. Existing transaction IDs, duplicate-submission request IDs and underlying database permissions remain intact. Fola still cannot start games.

No schema or stored financial data changed. The salon's midnight cutoff and the bars' 5 a.m. cutoff are unchanged.

## Checked candidate

Runtime source: `cdf4a70b48f6e88371bdc80d89f1f6e7e61948dd`, including the grouped menu from `6b52785c`. A different read-only reviewer confirmed this exact source. Parent full `npm test` passed; full lint had no errors and the same 24 pre-existing warnings. Production Webpack build passed, including TypeScript and static page generation. The local default Turbopack build could not follow the shared installation symlink; an initial Webpack launcher inherited an unsupported environment-file option. Loading existing settings before spawning the clean build fixed that local launch problem without changing application source or settings. Hosted deployment uses its existing default build.

Focused React component review found no additional changes needed: action references are bound in server pages, client forms keep their existing hooks and retry handling, types pass, no client-side database access or dependency was introduced. Menu review retains native keyboard controls.

## Regression evidence

The implementer ran `node scripts/test-bar-form-business.mjs` against the old valid action path before the fix. It failed with `stale Flames new-tab form must not create a tab at Fola`: one write call was observed where zero were expected. This was the original wrong-bar failure, not an argument/signature error.

The persistent regression executes the actual server actions and business-access helpers with isolated external-service mocks. It covers both switch directions, all affected creation paths, unchanged selections, missing/invalid/unbound IDs, forged hidden businesses, removed assignments, signed-out users, no selected bar and stable retry identities. Existing isolated PostgreSQL suites continue to check actual database isolation and duplicate prevention.

Fresh shared tests, type/lint/build results and the different reviewer's exact-version acceptance are recorded in the work record before publication. Earlier component-fixture phone/tablet/desktop and keyboard evidence for the unchanged menu is retained in [the acceptance review](../2026-12-02-bars-salon-review/report.md).

## Release and verification boundaries

Release destination is the existing `fknighted/one-flame-records` GitHub repository and Vercel `one-flame-records` project, production domain `www.oneflamerecords.com`. A normal fast-forward push saves reviewed source and triggers the existing deployment. No settings or provider change is required.

After publication, verify the domain's exact source, the hosted checks, signed-in grouped navigation and safe bar-form behavior without recording a real sale, opening float, expense or count. Inspect deployment-specific error logs. Record actual outcomes and any limits in the sole work record.

Fola's menu and Petttrice's service/staff setup remain separate. Existing staff activation differences, invitation email follow-ups and the framework update are outside this release. No simulated test result should be described as proof of a live payment or email delivery.
