import Link from "next/link";
import * as Sentry from "@sentry/nextjs";
import { createServiceClient } from "@/lib/supabase/server";
import { formatJmd, jamaicaTime, jamaicaDateTime } from "@/lib/bar/pos";
import { getBusinessReport } from "@/lib/cash-data";
import { currentTradingDate, periodBounds } from "@/lib/trading-day";
import AdminBarPicker from "@/components/AdminBarPicker";
import { getAdminBar } from "@/lib/business";
import { adminBarHref } from "@/lib/business-choice";

const STATUS_LABELS: Record<string, string> = {
  open:   "Open",
  away:   "Away",
  closed: "Closed",
  voided: "Voided",
};

export default async function BarOverviewPage({ searchParams }: { searchParams: Promise<{ bar?: string }> }) {
  const { bar } = await searchParams;
  const { business, bars } = await getAdminBar(bar);
  const supabase = createServiceClient();
  const B = business.id;

  // Stage 4: one trading day per bar (5 a.m. to just before 5 a.m. Jamaica
  // time), Monday–Sunday weeks and calendar months built from those days.
  // Money counts by payment time (closed_at), never by when a tab was opened.
  const today = currentTradingDate(business.dayEndHour);
  const todayBounds = periodBounds("day", today, business.dayEndHour);
  const todayStartIso = todayBounds.start.toISOString();

  const [
    { data: todayAllTabs, error: e1 },
    { data: openTabs,      error: e2 },
    { count: totalItems },
    { count: activeSessions },
    { data: todayVoids },
    reportResults,
  ] = await Promise.all([
    // Tabs settled (paid, given free or voided) in today's trading day.
    supabase.from("pos_tabs").select("id, name, total_jmd, status, payment_method, created_at, closed_at").eq("business_id", B).in("status", ["closed", "voided"]).gte("closed_at", todayStartIso).lt("closed_at", todayBounds.end.toISOString()).order("closed_at", { ascending: false }),
    // All still-open / away (customer left, unpaid) tabs — outstanding money, regardless of day.
    supabase.from("pos_tabs").select("id, name, total_jmd, status, created_at").eq("business_id", B).in("status", ["open", "away"]).order("created_at", { ascending: true }),
    supabase.from("pos_items").select("id", { count: "exact", head: true }).eq("business_id", B).eq("is_active", true),
    supabase.from("game_sessions").select("id", { count: "exact", head: true }).eq("business_id", B).is("ended_at", null),
    supabase.from("pos_voids").select("quantity, price_jmd").eq("business_id", B).gte("created_at", todayStartIso).lt("created_at", todayBounds.end.toISOString()),
    Promise.allSettled((["day", "week", "month"] as const).map((p) => getBusinessReport(business, p, today))),
  ]);

  const openList = openTabs ?? [];
  const openTotal = openList.reduce((sum, t) => sum + (t.total_jmd ?? 0), 0);

  const voidsToday = todayVoids ?? [];
  const voidCountToday = voidsToday.reduce((sum, v) => sum + (v.quantity ?? 1), 0);
  const voidValueToday = voidsToday.reduce((sum, v) => sum + (v.price_jmd ?? 0) * (v.quantity ?? 1), 0);

  // Surface (don't swallow) failures on the money queries — otherwise a transient
  // error renders "$0 revenue / no open tabs" as if it were real.
  const reportError = reportResults.find((r) => r.status === "rejected");
  const loadError = e1 || e2 || (reportError ? (reportError as PromiseRejectedResult).reason : null);
  if (loadError) {
    Sentry.captureException(loadError, { tags: { area: "bar-overview" } });
  }
  const reports = reportResults.map((r) => (r.status === "fulfilled" ? r.value : null));

  // Comps are "given free" on their own line, not revenue (Frank, 29 November).
  const windows = [
    { label: "Today",              r: reports[0] },
    { label: "This Week (Mon–Sun)", r: reports[1] },
    { label: "This Month",         r: reports[2] },
  ].map(({ label, r }) => ({ label, revenue: r?.sales ?? 0, cost: r?.cost ?? 0, comp: r?.givenFree ?? 0 }));

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <p className="studio-label mb-1">{business.name}</p>
        <h1 className="studio-page-title">Overview</h1>
      </div>

      <AdminBarPicker bars={bars} current={business} path="/admin/bar" />

      {loadError && (
        <div role="alert" className="studio-error">
          Some figures below couldn&apos;t be loaded, so revenue, profit, and open-tab totals may be incomplete. Refresh to try again.
        </div>
      )}

      {/* Revenue + profit totals (admin only) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {windows.map((w) => {
          const profit = w.revenue - w.cost;
          const margin = w.revenue > 0 ? Math.round((profit / w.revenue) * 100) : null;
          return (
            <div key={w.label} className="studio-stat">
              <p className="studio-stat-label">{w.label}</p>
              <p className="studio-stat-value is-money text-[36px]">{formatJmd(w.revenue)}</p>
              <p className="text-[13px] text-muted">revenue</p>
              <div className="pt-3 border-t border-line space-y-1">
                <div className="flex justify-between items-baseline gap-3 text-[14px]">
                  <span className="text-muted">Cost</span>
                  <span className="studio-figures text-muted">{formatJmd(w.cost)}</span>
                </div>
                <div className="flex justify-between items-baseline gap-3 text-[15px]">
                  <span className="text-paper">Profit</span>
                  <span className="text-right">
                    <span className="studio-money text-[20px]">{formatJmd(profit)}</span>
                    {margin != null && <span className="text-muted font-normal studio-figures"> · {margin}%</span>}
                  </span>
                </div>
                <div className="flex justify-between items-baseline gap-3 text-[14px]">
                  <span className="text-muted">Given free (comp)</span>
                  <span className="studio-figures text-muted">{formatJmd(w.comp)}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <p className="-mt-4 studio-hint">
        Trading days run 5 a.m. to 5 a.m. Jamaica time; weeks are Monday to Sunday and months are calendar months. Money counts when a tab is paid. Profit = tab revenue − cost of goods sold (cost locked at time of sale). Comp tabs are given free and left out of revenue. Tips are not revenue. Items without a cost set count as pure profit until you add their cost. Gaming money is counted once, in the Game Time line on each paid tab.
      </p>

      {/* Secondary stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {[
          ...(business.allowsGaming ? [{ label: "Active Sessions", value: activeSessions ?? 0, href: "/bar/sessions", sub: undefined as string | undefined }] : []),
          { label: "Menu Items",      value: totalItems ?? 0,       href: adminBarHref("/admin/bar/inventory", business), sub: undefined as string | undefined },
          { label: "Canceled Today",  value: voidCountToday,        href: adminBarHref("/admin/bar/sales", business),     sub: formatJmd(voidValueToday) },
        ].map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className="studio-stat studio-focus hover:bg-raised"
          >
            <p className="studio-stat-label">{s.label}</p>
            <p className="studio-stat-value">{s.value}</p>
            {s.sub && <p className="studio-money text-[18px]">{s.sub}</p>}
          </Link>
        ))}
      </div>

      {/* Open tabs — outstanding money right now */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="studio-label">Open Tabs ({openList.length})</h2>
          <span className="text-[15px] text-muted">
            Outstanding <span className="studio-money">{formatJmd(openTotal)}</span>
          </span>
        </div>

        {openList.length === 0 ? (
          <p className="text-[15px] text-muted">No open tabs.</p>
        ) : (
          <div className="studio-table-wrap">
            <table className="studio-table min-w-[400px]">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Opened</th>
                  <th>Status</th>
                  <th className="is-num">Total</th>
                </tr>
              </thead>
              <tbody>
                {openList.map((tab) => (
                  <tr key={tab.id} className="is-link">
                    <td className="font-semibold [overflow-wrap:anywhere]">
                      <Link href={`/bar/tabs/${tab.id}`} className="studio-link inline-flex min-h-[44px] items-center">{tab.name}</Link>
                    </td>
                    <td className="studio-figures text-muted">{jamaicaDateTime(tab.created_at)}</td>
                    <td>
                      <span className={tab.status === "away" ? "studio-chip studio-chip-neutral" : "studio-chip studio-chip-ok"}>
                        {STATUS_LABELS[tab.status] ?? tab.status}
                      </span>
                    </td>
                    <td className="is-num"><span className="studio-money">{formatJmd(tab.total_jmd ?? 0)}</span></td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3} className="px-4 py-3 text-[13px] font-semibold text-muted border-t border-line">Outstanding</td>
                  <td className="is-num px-4 py-3 border-t border-line"><span className="studio-money">{formatJmd(openTotal)}</span></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      {/* Today's tabs */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="studio-label">Settled This Trading Day</h2>
          <Link href="/bar/tabs/new" className="studio-btn studio-btn-secondary studio-btn-sm">+ New Tab</Link>
        </div>

        {!todayAllTabs?.length ? (
          <p className="text-[15px] text-muted">No tabs paid or voided this trading day.</p>
        ) : (
          <div className="studio-table-wrap">
            <table className="studio-table min-w-[400px]">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Time</th>
                  <th>Status</th>
                  <th className="is-num">Total</th>
                </tr>
              </thead>
              <tbody>
                {todayAllTabs.map((tab) => (
                  <tr key={tab.id} className="is-link">
                    <td className="font-semibold [overflow-wrap:anywhere]">
                      {tab.status === "open" ? (
                        <Link href={`/bar/tabs/${tab.id}`} className="studio-link inline-flex min-h-[44px] items-center">{tab.name}</Link>
                      ) : tab.name}
                    </td>
                    <td className="studio-figures text-muted">
                      {jamaicaTime(tab.closed_at ?? tab.created_at)}
                    </td>
                    <td>
                      <span className={
                        tab.status === "closed" && tab.payment_method !== "comp"
                          ? "studio-chip studio-chip-ok"
                          : "studio-chip studio-chip-neutral"
                      }>
                        {tab.status === "closed" ? (tab.payment_method === "comp" ? "Given free" : "Paid") : STATUS_LABELS[tab.status] ?? tab.status}
                      </span>
                    </td>
                    <td className="is-num">
                      <span className="studio-money">{formatJmd(tab.total_jmd ?? 0)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Quick links */}
      <section className="flex flex-wrap gap-2">
        <Link href={`/admin/reports/${business.slug}`}               className="studio-btn studio-btn-secondary studio-btn-sm">Business Report &amp; Cash</Link>
        <Link href={adminBarHref("/admin/bar/sales", business)}     className="studio-btn studio-btn-secondary studio-btn-sm">Sales Report</Link>
        <Link href={adminBarHref("/admin/bar/inventory", business)} className="studio-btn studio-btn-secondary studio-btn-sm">Inventory</Link>
        <Link href={adminBarHref("/admin/bar/items", business)}     className="studio-btn studio-btn-secondary studio-btn-sm">Manage Menu</Link>
        <Link href={adminBarHref("/admin/bar/tabs", business)}      className="studio-btn studio-btn-secondary studio-btn-sm">Order History</Link>
      </section>
    </div>
  );
}
