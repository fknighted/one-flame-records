import Link from "next/link";
import { getAdminBusinesses } from "@/lib/business";
import { getBusinessReport, type BusinessReport } from "@/lib/cash-data";
import { formatJ } from "@/lib/cash";
import { dayBoundaryWords, tradingDateLabel, type Period } from "@/lib/trading-day";

export const dynamic = "force-dynamic";

const PERIODS: { period: Period; label: string }[] = [
  { period: "day", label: "Today" },
  { period: "week", label: "This week (Mon–Sun)" },
  { period: "month", label: "This month" },
];

function Row({ label, amount, muted }: { label: string; amount: number; muted?: boolean }) {
  return (
    <div className="flex justify-between items-baseline gap-3 text-[14px]">
      <span className="text-muted">{label}</span>
      <span className={`studio-figures ${muted ? "text-muted" : ""}`}>{formatJ(amount)}</span>
    </div>
  );
}

/**
 * Combined owner overview: one card per business for its own today, week and
 * month, and a combined line. Each business uses its own trading day.
 */
export default async function BusinessReportsPage() {
  const { businesses } = await getAdminBusinesses();
  const reports = await Promise.all(businesses.map(async (b) => ({
    business: b,
    periods: await Promise.all(PERIODS.map(async (p) => ({ ...p, report: await getBusinessReport(b, p.period, null) }))),
  })));
  const combined = PERIODS.map((p, i) => {
    const all = reports.map((r) => r.periods[i].report);
    const sum = (f: (r: BusinessReport) => number) => all.reduce((s, r) => s + f(r), 0);
    return {
      ...p,
      sales: sum((r) => r.sales), cash: sum((r) => r.cashSales), refunds: sum((r) => r.refunds),
      free: sum((r) => r.givenFree), expenses: sum((r) => r.expenses + r.supplies),
    };
  });

  return (
    <div className="space-y-8 max-w-5xl">
      <div>
        <p className="studio-label mb-1">All businesses</p>
        <h1 className="studio-page-title">Business reports</h1>
      </div>

      <div className="studio-card space-y-2" role="note">
        <h2 className="studio-section-title">Each business uses its own trading day</h2>
        <ul className="list-disc pl-5 text-[15px] space-y-1">
          {businesses.map((b) => (
            <li key={b.id}>{b.name}: {dayBoundaryWords(b.dayEndHour)}, Jamaica time.</li>
          ))}
        </ul>
        <p className="text-[14px] text-muted">
          So late at night the bars are still on the evening&apos;s trading day while the salon has already started the next one.
          A payment at 2 a.m. counts in the bars&apos; previous evening. Weeks run Monday to Sunday and months are calendar months, built from each
          business&apos;s own days. The combined figures below add up each business&apos;s own figures. Money counts when it was paid, not when a tab was opened.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="studio-label">Combined, all businesses</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {combined.map((c) => (
            <div key={c.period} className="studio-stat">
              <p className="studio-stat-label">{c.label}</p>
              <p className="studio-stat-value is-money text-[32px]">{formatJ(c.sales)}</p>
              <p className="text-[13px] text-muted">collected (sales)</p>
              <div className="pt-3 border-t border-line space-y-1">
                <Row label="of which cash" amount={c.cash} />
                <Row label="Refunds (apart)" amount={c.refunds} muted />
                <Row label="Given free (not sales)" amount={c.free} muted />
                <Row label="Cash expenses and supplies (apart)" amount={c.expenses} muted />
              </div>
            </div>
          ))}
        </div>
      </section>

      {reports.map(({ business, periods }) => (
        <section key={business.id} className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="studio-section-title">{business.name}</h2>
            <span className="text-[13px] text-muted">
              Today is trading day {tradingDateLabel(periods[0].report.firstDay)} ({dayBoundaryWords(business.dayEndHour)})
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {periods.map(({ period, label, report: r }) => (
              <Link key={period} href={`/admin/reports/${business.slug}?period=${period}`} className="studio-stat studio-focus hover:bg-raised">
                <p className="studio-stat-label">{label}</p>
                <p className="studio-stat-value is-money text-[28px]">{formatJ(r.sales)}</p>
                <p className="text-[13px] text-muted">collected from {r.paidCount} {business.kind === "salon" ? "payments" : "paid tabs"}</p>
                <div className="pt-3 border-t border-line space-y-1">
                  <Row label="Cash" amount={r.cashSales} />
                  {business.kind === "salon" && <Row label="Bank transfer" amount={r.bankSales} />}
                  {business.kind === "salon" && <Row label="Refunds (apart)" amount={r.refunds} muted />}
                  {business.kind === "bar" && <Row label="Given free (not sales)" amount={r.givenFree} muted />}
                  {business.kind === "bar" && <Row label="Tips (not sales)" amount={r.tips} muted />}
                  <Row label="Cash expenses and supplies" amount={r.expenses + r.supplies} muted />
                </div>
              </Link>
            ))}
          </div>
          {business.kind === "bar" && periods[0].report.unpaidCount > 0 && (
            <p className="text-[14px] text-muted">
              Unpaid tabs now, not counted as collected: {periods[0].report.unpaidCount} owing {formatJ(periods[0].report.unpaid)}.
            </p>
          )}
          <Link href={`/admin/reports/${business.slug}`} className="studio-link inline-flex min-h-[44px] items-center">Full {business.name} report →</Link>
        </section>
      ))}
    </div>
  );
}
