import Link from "next/link";
import * as Sentry from "@sentry/nextjs";
import { createServiceClient } from "@/lib/supabase/server";
import { formatJmd, CATEGORY_LABELS as BASE_CATEGORY_LABELS, jamaicaDateTime } from "@/lib/bar/pos";
import { currentTradingDate, periodBounds } from "@/lib/trading-day";
import AdminBarPicker from "@/components/AdminBarPicker";
import { getAdminBar } from "@/lib/business";
import { adminBarHref } from "@/lib/business-choice";

const CATEGORY_LABELS: Record<string, string> = {
  ...BASE_CATEGORY_LABELS,
  drink: "Drinks (Alcoholic)",
  other: "Other",
};

const PERIOD_OPTIONS = [
  { value: "today", label: "Today" },
  { value: "week",  label: "This Week (Mon–Sun)" },
  { value: "month", label: "This Month" },
  { value: "all",   label: "All Time" },
];

/**
 * Stage 4: the bar's own trading days (5 a.m. to just before 5 a.m. Jamaica
 * time), Monday–Sunday weeks and calendar months; [start, end) by payment time.
 */
function periodRange(period: string, dayEndHour: number): { start: string | null; end: string | null } {
  if (period !== "today" && period !== "week" && period !== "month") return { start: null, end: null };
  const b = periodBounds(period === "today" ? "day" : period, currentTradingDate(dayEndHour), dayEndHour);
  return { start: b.start.toISOString(), end: b.end.toISOString() };
}

export default async function SalesPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string; bar?: string }>;
}) {
  const { period = "today", bar } = await searchParams;
  const { business, bars } = await getAdminBar(bar);
  const supabase = createServiceClient();

  const { start, end } = periodRange(period, business.dayEndHour);
  const staleTabBefore=new Date().getTime()-30*86400000;

  // ── Aggregated sales figures for the period (grouped in Postgres) ──────────
  const [
    { data: paymentRows, error: payError },
    { data: categoryData, error: catError },
    { data: topItemData, error: topError },
  ] = await Promise.all([
    // One bar only. Category and item figures leave comp tabs out (comps are given free, not sales).
    supabase.rpc("bar_sales_payment_summary_between", { p_business: business.id, p_start: start, p_end: end }),
    supabase.rpc("bar_sales_by_category_between", { p_business: business.id, p_start: start, p_end: end }),
    supabase.rpc("bar_sales_top_items_between", { p_business: business.id, p_start: start, p_end: end, p_limit: 10 }),
  ]);

  // ── Still-open / away tabs (outstanding money, independent of the period) ──
  const { data: openTabsData, error: openError } = await supabase
    .from("pos_tabs")
    .select("id, name, total_jmd, status, created_at")
    .eq("business_id", business.id)
    .in("status", ["open", "away"])
    .order("created_at", { ascending: true });
  const openTabs = openTabsData ?? [];
  const openTotal = openTabs.reduce((sum, t) => sum + (t.total_jmd ?? 0), 0);

  // ── Canceled sales (voids) in the period ──────────────────────────────────
  let voidQuery = supabase
    .from("pos_voids")
    .select("name, quantity, price_jmd, reason, created_at")
    .eq("business_id", business.id)
    .order("created_at", { ascending: false });
  if (start) voidQuery = voidQuery.gte("created_at", start);
  if (end) voidQuery = voidQuery.lt("created_at", end);
  const { data: voidsData } = await voidQuery;
  const voids = voidsData ?? [];
  const voidCount = voids.reduce((sum, v) => sum + (v.quantity ?? 1), 0);
  const voidValue = voids.reduce((sum, v) => sum + (v.price_jmd ?? 0) * (v.quantity ?? 1), 0);

  // Surface (don't swallow) money-query failures rather than rendering $0 as real.
  const loadError = payError || catError || topError || openError;
  if (loadError) {
    Sentry.captureException(loadError, { tags: { area: "bar-sales" }, extra: { period } });
  }

  const {count:missingMenuCosts,error:menuCostError}=await supabase.from("pos_items").select("id",{head:true,count:"exact"}).eq("business_id",business.id).eq("is_active",true).is("cost_jmd",null);
  let missingQuery=supabase.from("pos_tab_items").select("id,pos_tabs!inner(status,closed_at)",{head:true,count:"exact"}).eq("business_id",business.id).eq("pos_tabs.status","closed").neq("pos_tabs.payment_method","comp").is("cost_jmd",null);
  if(start) missingQuery=missingQuery.gte("pos_tabs.closed_at",start);
  if(end) missingQuery=missingQuery.lt("pos_tabs.closed_at",end);
  const {count:missingSaleCosts,error:saleCostError}=await missingQuery;
  const incompleteCosts=!!menuCostError||!!saleCostError||(missingMenuCosts??0)>0||(missingSaleCosts??0)>0;

  // ── Derive view models from the aggregated rows ───────────────────────────
  const payments = paymentRows ?? [];
  const categories = categoryData ?? [];
  const items = topItemData ?? [];

  // Revenue is the sum of closed-tab totals (tip excluded, as before); cost of
  // goods is the sum of line-item cost snapshots. Missing cost counts as 0.
  // Comps are "given free" on their own line, not sales (Frank, 29 November).
  const paid           = payments.filter((p) => p.payment_method !== "comp");
  const comp           = payments.find((p) => p.payment_method === "comp");
  const totalRevenue   = paid.reduce((sum, p) => sum + (p.revenue_jmd ?? 0), 0);
  const tabsClosed     = payments.reduce((sum, p) => sum + (p.tab_count ?? 0), 0);
  const tabsPaid       = paid.reduce((sum, p) => sum + (p.tab_count ?? 0), 0);
  const compJmd        = comp?.revenue_jmd ?? 0;
  const compTabs       = comp?.tab_count ?? 0;
  const totalItemsSold = categories.reduce((sum, c) => sum + (c.qty ?? 0), 0);
  const totalCost      = categories.reduce((sum, c) => sum + (c.cost_jmd ?? 0), 0);
  const totalProfit    = totalRevenue - totalCost;
  const totalMargin    = totalRevenue > 0 ? Math.round((totalProfit / totalRevenue) * 100) : null;

  // By category, sorted by revenue (matches the previous Object.entries order).
  const categoryRows = categories
    .map((c): [string, { qty: number; jmd: number; cost: number }] => [
      c.category,
      { qty: c.qty, jmd: c.revenue_jmd, cost: c.cost_jmd },
    ])
    .sort(([, a], [, b]) => b.jmd - a.jmd);

  // Top items already arrive sorted by revenue (limit 10).
  const topItems = items.map(
    (it): [string, { category: string; qty: number; jmd: number; cost: number }] => [
      it.name,
      { category: it.category, qty: it.qty, jmd: it.revenue_jmd, cost: it.cost_jmd },
    ]
  );

  // Payment-method split.
  const byPayment: Record<string, { count: number; jmd: number }> = {};
  for (const p of payments) {
    byPayment[p.payment_method] = { count: p.tab_count, jmd: p.revenue_jmd };
  }

  return (
    <div className="space-y-8 max-w-4xl">
      {/* Header */}
      <div>
        <p className="studio-label mb-1">{business.name}</p>
        <h1 className="studio-page-title">Sales</h1>
      </div>

      <AdminBarPicker bars={bars} current={business} path="/admin/bar/sales" extra={{ period: period === "today" ? undefined : period }} />

      {loadError && (
        <div role="alert" className="studio-error">
          Some sales data couldn&apos;t be loaded, so the totals below may be incomplete. Refresh to try again.
        </div>
      )}

      {incompleteCosts && <div role="alert" className="studio-error">Profit is an estimate: {missingMenuCosts??"unknown"} active menu items and {missingSaleCosts??"unknown"} sale lines in this period lack costs. Enter menu costs for future sales; historical missing costs need separate review.</div>}
      {openTabs.some(t=>Date.parse(t.created_at)<staleTabBefore) && <p role="status" className="studio-error">Some unpaid tabs are more than 30 days old. Review their settlement with the owner.</p>}
      {/* Period filter */}
      <div className="flex flex-wrap gap-2">
        {PERIOD_OPTIONS.map((p) => (
          <Link
            key={p.value}
            href={adminBarHref("/admin/bar/sales", business, { period: p.value === "today" ? undefined : p.value })}
            className={[
              "studio-focus inline-flex min-h-[44px] items-center px-4 text-[14px] font-semibold",
              period === p.value
                ? "bg-raised text-paper border border-muted"
                : "text-muted border border-line hover:text-paper",
            ].join(" ")}
          >
            {p.label}
          </Link>
        ))}
      </div>

      {/* Open tabs — outstanding now, independent of the period filter */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="studio-label">Open Tabs ({openTabs.length})</h2>
          <span className="text-[15px] text-muted">
            Outstanding <span className="studio-money">{formatJmd(openTotal)}</span>
          </span>
        </div>
        {openTabs.length === 0 ? (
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
                {openTabs.map((tab) => (
                  <tr key={tab.id} className="is-link">
                    <td className="font-semibold [overflow-wrap:anywhere]">
                      <Link href={`/bar/tabs/${tab.id}`} className="studio-link inline-flex min-h-[44px] items-center">{tab.name}</Link>
                    </td>
                    <td className="studio-figures text-muted">{jamaicaDateTime(tab.created_at)}</td>
                    <td>
                      <span className={tab.status === "away" ? "studio-chip studio-chip-neutral" : "studio-chip studio-chip-ok"}>
                        {tab.status === "away" ? "Away" : "Open"}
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

      {/* Canceled sales (voids) — un-sold items, stock restored, logged here */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="studio-label">Canceled ({voidCount})</h2>
          <span className="text-[15px] text-muted">
            Value <span className="studio-money">{formatJmd(voidValue)}</span>
          </span>
        </div>
        {voids.length === 0 ? (
          <p className="text-[15px] text-muted">No canceled items for this period.</p>
        ) : (
          <div className="studio-table-wrap">
            <table className="studio-table min-w-[480px]">
              <thead>
                <tr>
                  <th>Item</th>
                  <th className="is-num">Qty</th>
                  <th>Reason</th>
                  <th>When</th>
                  <th className="is-num">Value</th>
                </tr>
              </thead>
              <tbody>
                {voids.map((v, i) => (
                  <tr key={i} className="is-link">
                    <td className="font-semibold [overflow-wrap:anywhere]">{v.name}</td>
                    <td className="is-num"><span className="studio-count">{v.quantity ?? 1}</span></td>
                    <td className="text-muted">{v.reason || "—"}</td>
                    <td className="studio-figures text-muted">{jamaicaDateTime(v.created_at)}</td>
                    <td className="is-num"><span className="studio-money">{formatJmd((v.price_jmd ?? 0) * (v.quantity ?? 1))}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {tabsClosed === 0 ? (
        <p className="text-[15px] text-muted">No closed tabs for this period.</p>
      ) : (
        <>
          {/* Summary row */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {[
              { label: "Paid sales",     value: formatJmd(totalRevenue), money: true },
              { label: "Cost of Goods",  value: formatJmd(totalCost),    money: true },
              { label: incompleteCosts ? "Estimated profit" : "Profit",         value: formatJmd(totalProfit),  money: true, sub: incompleteCosts ? "Costs incomplete" : totalMargin != null ? `${totalMargin}% margin` : undefined },
              { label: "Items Sold",     value: totalItemsSold.toString(), money: false },
              { label: "Tabs Paid",      value: tabsPaid.toString(), money: false },
              { label: "Given free (comp)", value: formatJmd(compJmd), money: true, sub: `${compTabs} tab${compTabs !== 1 ? "s" : ""}, not counted in sales` },
            ].map((card) => (
              <div key={card.label} className="studio-stat">
                <p className="studio-stat-label">{card.label}</p>
                <p className={`studio-stat-value text-[32px] ${card.money ? "is-money" : ""}`}>{card.value}</p>
                {card.sub && <p className="text-[13px] text-muted">{card.sub}</p>}
              </div>
            ))}
          </div>
          <p className="-mt-4 studio-hint">
            Periods use this bar&apos;s trading day, 5 a.m. to 5 a.m. Jamaica time, and count tabs by when they were paid. Paid sales leave out comp tabs and tips. Profit uses cost captured at time of sale. Missing costs count as zero in this estimate. Actual profit is unknown until those costs are reviewed.
          </p>

          {/* Revenue by category */}
          {categoryRows.length > 0 && (
            <section className="space-y-3">
              <h2 className="studio-label">By Category</h2>
              <div className="studio-table-wrap">
                <table className="studio-table min-w-[520px]">
                  <thead>
                    <tr>
                      <th>Category</th>
                      <th className="is-num">Qty Sold</th>
                      <th className="is-num">Revenue</th>
                      <th className="hidden sm:table-cell is-num">Cost</th>
                      <th className="is-num">Estimated profit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categoryRows.map(([cat, data]) => {
                      const profit = data.jmd - data.cost;
                      return (
                        <tr key={cat} className="is-link">
                          <td className="font-semibold">{CATEGORY_LABELS[cat] ?? cat}</td>
                          <td className="is-num"><span className="studio-count">{data.qty}</span></td>
                          <td className="is-num"><span className="studio-money">{formatJmd(data.jmd)}</span></td>
                          <td className="hidden sm:table-cell is-num studio-figures text-muted">{formatJmd(data.cost)}</td>
                          <td className="is-num"><span className="studio-money">{formatJmd(profit)}</span></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Top items */}
          {topItems.length > 0 && (
            <section className="space-y-3">
              <h2 className="studio-label">Top Items</h2>
              <div className="studio-table-wrap">
                <table className="studio-table min-w-[520px]">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th className="hidden sm:table-cell">Category</th>
                      <th className="is-num">Qty</th>
                      <th className="is-num">Revenue</th>
                      <th className="is-num">Estimated profit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topItems.map(([name, data]) => {
                      const profit = data.jmd - data.cost;
                      return (
                        <tr key={name} className="is-link">
                          <td className="font-semibold [overflow-wrap:anywhere]">{name}</td>
                          <td className="hidden sm:table-cell text-muted">{CATEGORY_LABELS[data.category] ?? data.category}</td>
                          <td className="is-num"><span className="studio-count">{data.qty}</span></td>
                          <td className="is-num"><span className="studio-money">{formatJmd(data.jmd)}</span></td>
                          <td className="is-num"><span className="studio-money">{formatJmd(profit)}</span></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Payment method split */}
          {Object.keys(byPayment).length > 0 && (
            <section className="space-y-3">
              <h2 className="studio-label">Payment Methods</h2>
              <div className="flex flex-wrap gap-2">
                {Object.entries(byPayment).map(([method, data]) => (
                  <div key={method} className="studio-stat min-w-[140px]">
                    <p className="studio-stat-label capitalize">{method === "comp" ? "Comp (given free)" : method}</p>
                    <p className="studio-money">{formatJmd(data.jmd)}</p>
                    <p className="text-[13px] text-muted">{data.count} tab{data.count !== 1 ? "s" : ""}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
