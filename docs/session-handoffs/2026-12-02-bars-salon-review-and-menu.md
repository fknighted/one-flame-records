# Bars/salon review and shorter admin menu — December 2, 2026

Update: Frank authorized the repair and combined release. Checked runtime source `cdf4a70b` addresses the stale forms. Full checks and independent review passed; current publication and live verification are recorded in `/Users/frankknight/Claude OS/Delegations/fix-stale-bar-switching-forms-and-publish-with-the-grouped-a.md`. See [repair report](../audits/2026-12-02-bar-switch-release/report.md). Older local-only statements below describe the earlier audit stage.

Reviewed Claude's published three-business source `aa32910a`, confirmed by Vercel's current domain lookup. Full isolated test suite passed. Signed-in owner browser pages were checked without submitting transactions or invitations. The main agreed feature set is implemented, but actual server-action reproductions confirmed stale bar forms can file new tabs, opening cash, expenses and closing counts under a bar selected in another browser tab. A repair must bind the displayed business and recheck access; current tests miss this scenario.

Live setup: Fola menu empty; Petttrice has no services or staff. Current bar screen shows two active and two deactivated accounts, whereas November 30 release evidence documented three active; no access was changed.

Frank additionally requested a shorter organized admin sidebar. Implemented only in `work/admin-menu-review`, branch `codex/admin-menu-groups`, based on published source. Six native disclosure groups, current section opens, one group at a time, direct overview/reports/settings, badges preserved, all destinations retained. Separate reviewer passed source; component fixture checks passed on phone/tablet/desktop and keyboard. TypeScript, focused lint and whitespace checks passed. Not published; no live records or database settings changed.

Full findings and limits: [review report](../audits/2026-12-02-bars-salon-review/report.md). Existing build/release work record: `/Users/frankknight/Claude OS/Delegations/expand-the-one-flame-bar-system-into-three-businesses-flames.md`. Its original release history must remain intact.

Checkpoint: local reviewed commit to be recorded in final receipt. A GitHub push has not been made because the available deployment lookup did not establish that a new branch push cannot trigger a deployment. Release approval remains separate. No changes were made to the older parent checkout or Claude's build worktree.
