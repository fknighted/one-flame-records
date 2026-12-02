# Bars and salon acceptance review — December 2, 2026

> Follow-up: the stale-bar defect below is repaired in independently checked runtime candidate `cdf4a70b`. Frank authorized publication with the menu. See [the repair report](../2026-12-02-bar-switch-release/report.md) and its linked sole work record for the current release result. This document retains the original audit evidence.

## Result

The published three-business build covers the main agreed features, but it has a confirmed defect that can put new tabs and cash entries under the wrong bar after a business switch in another browser tab. Do not call business separation fully accepted until this is repaired and checked.

A separate, requested admin-menu improvement is implemented locally and reviewed. It is not published. No application repairs, live transactions, invitations, staff changes, database writes or releases were performed during this review.

## Version and evidence

- Reviewed source: `work/three-businesses`, commit `aa32910af6dc20d6345c56928101d43ad5ca1ffa`.
- Vercel's current deployment lookup for `www.oneflamerecords.com` independently confirmed the same commit, production target, READY, deployment `dpl_3sNtj2ZL4ePGWupbwrZBxnQycYvL`.
- The parent checkout remains at `3a545838`; it is older than the published build. It was not changed or substituted as the review target.
- Existing release/database evidence: `/Users/frankknight/Claude OS/Delegations/expand-the-one-flame-bar-system-into-three-businesses-flames.md`, November 30 release and independent live-check entries. Those entries document three businesses, original staff assignments, unchanged Flames history and matching deployed database definitions. They are prior evidence, not a fresh database inspection.
- Fresh full `npm test` passed against the reviewed source, using isolated in-memory PostgreSQL and mocked external services. No hosted database reset or writes.
- Separate read-only reviewers inspected bar separation and salon/cash logic, reran the four focused suites, and executed the actual affected server actions with isolated dependency mocks to reproduce the defect.
- Fresh signed-in owner browser observations: `/admin/bar/staff`, `/admin/reports`, `/admin/bar/items?bar=fola-village-bar`, `/salon`, `/admin/salon/staff`, `/salon/cash`, and `/bar` (the business chooser). No live forms were submitted.

## Confirmed defect — high priority

### Old bar forms silently follow a different bar chosen elsewhere

Scenario:

1. A person assigned to both bars opens Flames Lounge's new-tab or cash screen in browser tab A.
2. In browser tab B, on the same device/browser profile, the person switches to Fola Village Bar.
3. Returning to A, the person submits the screen still labelled Flames Lounge.
4. The action reads the updated device cookie at submission and files the operation under Fola.

The separate reviewers reproduced this with the actual server actions and business helpers, mocked database calls and made-up values. The new customer tab and each of the following operations targeted Fola despite originating on the old Flames screen:

- J$400 cash expense.
- J$5,000 opening float.
- J$4,000 closing count.

Practical effect: staff can open a tab, record spending or close the wrong bar's drawer while looking at a different business name. This violates the agreed requirement that transactions stay with the business displayed to staff. It is an accidental misfiling problem for people assigned to both bars; it does not demonstrate access to an unassigned business.

Evidence:

- `src/app/bar/tabs/new/actions.ts:13-24`: resolves the current cookie, then passes its business to `bar_open_tab`.
- `src/app/bar/tabs/new/page.tsx:23` and `OpenTabForm.tsx`: form gets a business name, without binding its original business to submission.
- `src/app/bar/cash/actions.ts:14-22`: resolves the current cookie before cash actions.
- `src/components/CashDrawerForms.tsx`: opening, movement and count forms carry the trading date but no original business binding.
- `src/app/bar/regulars/actions.ts:23`: new regular creation uses the same cookie-based pattern and should be included in the repair review.

Recommended repair: bind each form to the business shown when rendered; recheck the person's access on submission; refuse a changed selection with a clear refresh message, or deliberately retain the displayed business. A browser-supplied ID is never authority without that access check. Add regressions for two browser tabs and both switch directions, including new tabs, regular customers, opening float, expenses and closing counts. Keep existing duplicate-submission safeguards.

Existing-record tab operations, stock changes and cash corrections use or verify their record's business and do not have the same silent relocation in the paths reviewed. Owner reopening already includes and validates a business ID.

## Agreement checklist

| Agreed requirement | Review result |
|---|---|
| One application, three named work areas | Implemented; current owner overview shows all three |
| Distinct branding and visible working business | Implemented in shared business band; live salon branding observed |
| Device remembers a deliberately chosen bar | Implemented; live chooser observed; stale-form defect above remains |
| Separate bar menus, prices and stock | Passed source/database tests; live Fola menu exists but is empty |
| Copy common items without copying stock/sales | Passed; copying tracked stock starts it at zero and preserves each bar's own bottle links |
| Historical Flames records stay at Flames | Migration tests pass; November 30 independent release evidence supports live preservation |
| No gaming at Fola, permanently | UI, server and database checks pass; live Fola category list excludes Game Time |
| Current three bartenders assigned to both bars | Migration/release evidence confirms this at release; current live account status differs, noted below |
| Future staff assigned to one or both bars | Owner controls implemented; live staff controls observed |
| Salon staff invite/activate, separate access | Implemented and isolated tests pass; live salon currently has no staff |
| Owner-managed hairstyle/service prices | Implemented and tests pass; live salon has no services |
| Completed service, stylist, full payment, method, entering person/time | Implemented; isolated tests pass; live end-to-end entry not performed |
| No appointment booking/deposits/commissions | Confirmed in reviewed scope |
| Separate daily/weekly/monthly reports and combined owner overview | Implemented; live combined owner overview loads |
| Bars 5 a.m.; salon midnight, Jamaica time | Exact boundary, week/month/year tests pass; live report and salon cash text match |
| Opening float, supplies, expenses, owner handovers, closing count/difference | Implemented and isolated tests pass; stale-form defect affects bar attribution |
| Expected cash and payment-method separation | Worked database examples pass; gaming cash counted once through its paid tab |
| Duplicate prevention and historical price preservation | Real database function tests pass, including retries and price changes |
| Corrections retain who/what/why; only owner refunds/reopens | Tests pass in reviewed scope |
| Server/database enforce business access | Isolated permission tests pass; fresh hosted database permissions not probed |

## Live setup and remaining limits

- Fola currently has no menu items. Its menu and stock need to be entered or selected for copying before sales can be taken there.
- Petttrice currently has no services or salon staff. The payment screen correctly says setup is needed; this prevents a real service/payment walkthrough without creating live records.
- The live bar staff screen currently marks two accounts active and two deactivated. One deactivated account still has assignments to both bars. The release evidence documented three active people on November 30, so this is a current account-state difference, not proof the migration failed. Do not reactivate anyone automatically.
- The actual initial salon invitation email's hosted wording and delivery were not tested. A salon resend-invitation control remains absent; initial invitations are built. No email was sent in this review.
- Staff-only live sessions, real-device use, and real payment/closing submissions were not exercised. Source and isolated database checks support those paths; they do not prove live transaction delivery.
- The salon payment detail list has no pagination. Very large ranges could exceed the database API row cap; aggregate totals are calculated separately in database functions. This is a scale limitation, not a reproduced current totals error.
- A closing count preserves its original expected amount if payments arrive afterwards; the UI warns when the current expectation changes. It does not silently rewrite the saved count.
- Minor wording: Fola's owner dashboard has generic gaming-cash explanatory text even though gaming operations and statistics are blocked. Remove or condition that sentence in a later scoped repair.
- The installed framework emitted its existing security-update reminder during an attempted local app preview. No dependency was changed; the older project release ledger also lists that separate follow-up. This review did not research current advisories or verify an upgrade.

## Requested admin-menu improvement — local only

Branch/worktree: `codex/admin-menu-groups`, `work/admin-menu-review`, based on the exact published source.

Changed `src/components/InkShell.tsx`:

- Six admin disclosure groups: Music & artists; Community & email; Bars; Petttrice Hair Care; Flames Partner; Applications & codes.
- Overview, Business reports and Settings remain direct links.
- One group opens at a time. The current route's group opens automatically.
- Exactly one most-specific link is marked current, rather than both a section overview and its nested page.
- Pending application counts remain visible when the group is closed.
- All existing configured destinations are retained. Bar, salon and artist menus remain expanded.

Checks:

- TypeScript check, focused ESLint and whitespace checks passed.
- A different reviewer confirmed source/link preservation, route selection and admin-only disclosure behavior.
- Browser exercised the actual changed React component and current styles in a local fixture with routing/authentication mocked and no business records connected.
- Confirmed disclosure clicks, one-group behavior, Enter-key operation, current salon/bar links, phone menu opening and navigation, and no horizontal overflow at 390px, 768px and the desktop viewport.
- Preview screenshots: `menu-phone.jpg`, `menu-desktop.jpg` (local fixture, no private records).
- A full authenticated Next.js preview was not used for the changed shell: dummy authentication retried and blocked the first preview attempt, so verification used the isolated interactive component fixture. Temporary app preview files were removed.
- No additional financial test rerun was needed after this isolated menu change; the full reviewed-source suite passed earlier, and the changed component's affected checks were run.

Publishing is pending separate approval. This review does not approve or implement the money-attribution repair.
