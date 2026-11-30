import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminBusinesses } from "@/lib/business";
import { cashDaysBetween, getBusinessReport } from "@/lib/cash-data";
import { differenceWords, formatJ } from "@/lib/cash";
import { isIsoDate } from "@/lib/salon";
import {
  currentTradingDate, dayBoundaryWords, isPeriod, shiftTradingPeriod, tradingDateLabel, type Period,
} from "@/lib/trading-day";
import { ReopenDayForm } from "@/components/CashDrawerForms";
import { ownerReopenCashDay } from "../actions";

export const dynamic = "force-dynamic";

const PERIOD_LABELS: Record<Period, string> = { day: "Day", week: "Week (Mon–Sun)", month: "Month" };

function Line({ label, amount, note, strong }: { label: string; amount: number; note?: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between items-baseline gap-3 ${strong ? "text-[17px] font-semibold border-t border-line pt-2" : "text-[15px]"}`}>
      <span className={strong ? "text-paper" : "text-muted"}>{label}{note && <span className="text-[13px]"> — {note}</span>}</span>
      <span className="studio-figures">{formatJ(amount)}</span>
    </div>
  );
}

/** One business's report for a trading day, Monday–Sunday week or calendar month, with its cash days. */
export default async function BusinessReportPage({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ period?: string; day?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const { businesses } = await getAdminBusinesses();
  const business = businesses.find((b) => b.slug === slug);
  if (!business) notFound();
  const period: Period = isPeriod(sp.period) ? sp.period : "day";
  const today = currentTradingDate(business.dayEndHour);
  const day = isIsoDate(sp.day) && sp.day <= today ? sp.day : today;
  const r = await getBusinessReport(business, period, day);
  const cashDays = await cashDaysBetween(business.id, r.firstDay, r.lastDay);
  const href = (p: Period, d: string) => `/admin/reports/${business.slug}?period=${p}&day=${d}`;
  const isBar = business.kind === "bar";
  const removed = r.expenses + r.supplies + r.ownerHandover + r.tipsPaidOut + r.otherRemoval;
  const next = shiftTradingPeriod(day, period, 1);

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <p className="studio-label mb-1"><Link href="/admin/reports" className="studio-link">Business reports</Link></p>
        <h1 className="studio-page-title">{business.name}</h1>
        <p className="text-[15px] text-muted mt-2">
          {r.firstDay === r.lastDay ? `Trading day ${tradingDateLabel(r.firstDay)}` : `${tradingDateLabel(r.firstDay)} to ${tradingDateLabel(r.lastDay)}`}.
          {" "}Each day runs {dayBoundaryWords(business.dayEndHour)}, Jamaica time. Money counts when it was paid.
        </p>
      </div>

      <nav className="flex flex-wrap gap-2" aria-label="Period">
        {(Object.keys(PERIOD_LABELS) as Period[]).map((p) => (
          <Link key={p} href={href(p, day)} aria-current={p === period ? "page" : undefined}
            className={`studio-btn studio-btn-sm ${p === period ? "studio-btn-primary" : "studio-btn-secondary"}`}>{PERIOD_LABELS[p]}</Link>
        ))}
        <Link href={href(period, shiftTradingPeriod(day, period, -1))} className="studio-btn studio-btn-sm studio-btn-secondary">← Earlier</Link>
        {next <= today && <Link href={href(period, next)} className="studio-btn studio-btn-sm studio-btn-secondary">Later →</Link>}
        {day !== today && <Link href={href(period, today)} className="studio-btn studio-btn-sm studio-btn-secondary">Today</Link>}
      </nav>

      <section className="studio-card space-y-2">
        <h2 className="studio-section-title">Sales collected</h2>
        <Line label="Cash" amount={r.cashSales} />
        {!isBar && <Line label="Bank transfer" amount={r.bankSales} />}
        {isBar && r.otherSales > 0 && <Line label="Other methods (older card tabs)" amount={r.otherSales} />}
        <Line label={`Collected from ${r.paidCount} ${isBar ? "paid tabs" : "payments"}`} amount={r.sales} strong />
        {isBar && <Line label={`Given free (${r.givenFreeCount} comp tabs)`} amount={r.givenFree} note="not sales" />}
        {isBar && <Line label="Tips" amount={r.tips} note="not sales; counted in the drawer" />}
        {!isBar && <Line label="Refunds given back" amount={r.refunds} note={`shown apart; ${formatJ(r.cashRefunds)} in cash`} />}
        {!isBar && <Line label="Collected less refunds" amount={r.sales - r.refunds} strong />}
        {isBar && (
          <>
            <Line label="Cost of goods sold" amount={r.cost} note="owner only; cost saved at the sale" />
            <Line label="Estimated profit" amount={r.sales - r.cost} />
          </>
        )}
        {isBar && business.allowsGaming && (
          <p className="text-[14px] text-muted pt-1">
            Game sessions finished: {r.gameSessions}. Their money is already in the Game Time line on each paid tab, so it is counted once.
          </p>
        )}
        {isBar && (
          <p className="text-[14px] text-muted">
            Unpaid tabs now (open or customer left), not collected: {r.unpaidCount} owing {formatJ(r.unpaid)}.
          </p>
        )}
      </section>

      <section className="studio-card space-y-2">
        <h2 className="studio-section-title">Cash in and out of the drawer</h2>
        <p className="text-[14px] text-muted">Shown apart from sales. Expenses never reduce the sales figure. Restocks on the stock screen are not drawer cash.</p>
        <Line label="Cash expenses" amount={r.expenses} />
        <Line label="Supplies bought from the till" amount={r.supplies} />
        <Line label="Handed to the owner" amount={r.ownerHandover} />
        {isBar && <Line label="Tips paid out to staff" amount={r.tipsPaidOut} />}
        <Line label="Other cash taken out" amount={r.otherRemoval} />
        <Line label="Total taken out" amount={removed} strong />
        <Line label="Cash added" amount={r.cashAdded} />
      </section>

      <section className="space-y-3">
        <h2 className="studio-label">Cash days</h2>
        {cashDays.length === 0 ? (
          <p className="text-[15px] text-muted">No opening float was recorded in this period.</p>
        ) : (
          <div className="studio-table-wrap">
            <table className="studio-table min-w-[640px]">
              <thead>
                <tr><th>Trading day</th><th className="is-num">Float</th><th className="is-num">Expected</th><th className="is-num">Counted</th><th>Difference</th><th>Owner</th></tr>
              </thead>
              <tbody>
                {cashDays.map((d) => (
                  <tr key={d.tradingDate}>
                    <td><Link className="studio-link" href={`/admin/reports/${business.slug}/cash?day=${d.tradingDate}`}>{tradingDateLabel(d.tradingDate)}</Link></td>
                    <td className="is-num studio-figures">{formatJ(d.opening)}</td>
                    <td className="is-num studio-figures">{d.expected == null ? "—" : formatJ(d.expected)}</td>
                    <td className="is-num studio-figures">{d.counted == null ? "Not counted" : formatJ(d.counted)}</td>
                    <td>{d.difference == null ? "—" : differenceWords(d.difference)}{d.reopenedCount > 0 ? ` (reopened ${d.reopenedCount}×)` : ""}</td>
                    <td>{d.counted != null && <ReopenDayForm action={ownerReopenCashDay} businessId={business.id} tradingDate={d.tradingDate} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Link href={`/admin/reports/${business.slug}/cash?day=${day}`} className="studio-link inline-flex min-h-[44px] items-center">
          Open the cash drawer for {tradingDateLabel(day)} →
        </Link>
      </section>
    </div>
  );
}
