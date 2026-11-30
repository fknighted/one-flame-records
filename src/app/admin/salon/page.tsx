import Link from "next/link";
import { createServiceClient } from "@/lib/supabase/server";
import { getAdminSalon } from "@/lib/business";
import BusinessBand from "@/components/BusinessBand";
import { formatJmdWhole, isIsoDate, isSalonPeriod, jamaicaToday, shiftPeriod, type SalonPeriod } from "@/lib/salon";

export const dynamic = "force-dynamic";

type Row = { dimension: string; key: string | null; label: string; payments: number; cash_jmd: number; bank_jmd: number; collected_jmd: number; refunded_jmd: number };
const PERIOD_LABEL: Record<SalonPeriod, string> = { day: "Day", week: "Week", month: "Month" };

function Breakdown({ title, column, rows }: { title: string; column: string; rows: Row[] }) {
  return (
    <section className="space-y-2">
      <h2 className="studio-section-title">{title}</h2>
      {!rows.length ? <p className="text-[15px] text-muted">No payments.</p> : (
        <div className="studio-table-wrap">
          <table className="studio-table w-full min-w-[560px]">
            <thead><tr><th>{column}</th><th>Payments</th><th>Cash</th><th>Bank transfer</th><th>Collected</th><th>Refunded</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key ?? r.label}>
                  <td>{r.label}</td><td>{r.payments}</td>
                  <td className="studio-money">{formatJmdWhole(Number(r.cash_jmd))}</td>
                  <td className="studio-money">{formatJmdWhole(Number(r.bank_jmd))}</td>
                  <td className="studio-money">{formatJmdWhole(Number(r.collected_jmd))}</td>
                  <td className="studio-money">{Number(r.refunded_jmd) ? formatJmdWhole(Number(r.refunded_jmd)) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/** Salon collections for a calendar day, Monday–Sunday week or calendar month, by service and by stylist. */
export default async function SalonCollectionsPage({ searchParams }: { searchParams: Promise<{ period?: string; day?: string }> }) {
  const { business } = await getAdminSalon();
  const params = await searchParams;
  const period: SalonPeriod = isSalonPeriod(params.period) ? params.period : "day";
  const day = isIsoDate(params.day) ? params.day : jamaicaToday();
  const service = createServiceClient();
  const [{ data }, { data: bounds }] = await Promise.all([
    service.rpc("salon_collections", { p_business: business.id, p_period: period, p_day: day }),
    service.rpc("business_period_bounds", { p_business: business.id, p_period: period, p_day: day }),
  ]);
  const rows = (data ?? []) as Row[];
  const total = rows.find((r) => r.dimension === "total");
  const byService = rows.filter((r) => r.dimension === "service").sort((a, b) => Number(b.collected_jmd) - Number(a.collected_jmd));
  const byStylist = rows.filter((r) => r.dimension === "stylist").sort((a, b) => Number(b.collected_jmd) - Number(a.collected_jmd));
  const b = bounds?.[0];
  const range = b ? (b.first_day === b.last_day ? b.first_day : `${b.first_day} to ${b.last_day}`) : day;
  const href = (p: SalonPeriod, d: string) => `/admin/salon?period=${p}&day=${d}`;

  return (
    <div className="space-y-8 max-w-4xl">
      <BusinessBand business={business} />
      <div>
        <p className="studio-label mb-1">Petttrice Hair Care</p>
        <h1 className="studio-page-title">Collections</h1>
        <p className="text-[15px] text-muted mt-2">{range}. Days end at midnight Jamaica time; weeks run Monday to Sunday. Cancelled payments are left out; refunds are shown apart.</p>
      </div>

      <nav className="flex flex-wrap gap-2" aria-label="Period">
        {(["day", "week", "month"] as SalonPeriod[]).map((p) => (
          <Link key={p} href={href(p, day)} aria-current={p === period ? "page" : undefined}
            className={`studio-btn studio-btn-sm ${p === period ? "studio-btn-primary" : ""}`}>{PERIOD_LABEL[p]}</Link>
        ))}
        <Link className="studio-btn studio-btn-sm" href={href(period, shiftPeriod(day, period, -1))}>← Earlier</Link>
        <Link className="studio-btn studio-btn-sm" href={href(period, shiftPeriod(day, period, 1))}>Later →</Link>
      </nav>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Collected", Number(total?.collected_jmd ?? 0)],
          ["Cash", Number(total?.cash_jmd ?? 0)],
          ["Bank transfer", Number(total?.bank_jmd ?? 0)],
          ["Refunded", Number(total?.refunded_jmd ?? 0)],
        ].map(([label, value]) => (
          <div key={label as string} className="studio-stat">
            <p className="studio-stat-label">{label}</p>
            <p className="studio-stat-value">{formatJmdWhole(value as number)}</p>
          </div>
        ))}
      </div>
      <p className="text-[15px] text-muted">{total?.payments ?? 0} payments. Collected less refunds: {formatJmdWhole(Number(total?.collected_jmd ?? 0) - Number(total?.refunded_jmd ?? 0))}.</p>

      <Breakdown title="By service" column="Service" rows={byService} />
      <Breakdown title="By stylist" column="Stylist" rows={byStylist} />
    </div>
  );
}
