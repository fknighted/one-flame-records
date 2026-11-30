import Link from "next/link";
import { requireSalonAccess } from "@/lib/business";
import { salonPaymentsInPeriod } from "@/lib/salon-data";
import { formatJmdWhole, isIsoDate, jamaicaToday, shiftPeriod, SALON_METHOD_LABELS, type SalonMethod } from "@/lib/salon";
import { jamaicaTime } from "@/lib/bar/pos";

export const dynamic = "force-dynamic";

const STATUS: Record<string, string> = { paid: "Paid", cancelled: "Cancelled", refunded: "Refunded" };

/** One day's payments at this salon (midnight to midnight, Jamaica time). */
export default async function SalonPaymentsPage({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const { business } = await requireSalonAccess();
  const { day: asked } = await searchParams;
  const today = jamaicaToday();
  const day = isIsoDate(asked) ? asked : today;
  const { rows } = await salonPaymentsInPeriod(business.id, "day", day);
  const kept = rows.filter((r) => r.status !== "cancelled");
  const total = kept.reduce((sum, r) => sum + r.amount, 0);

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <p className="studio-label mb-1">{business.name}</p>
        <h1 className="studio-page-title">Payments {day === today ? "today" : day}</h1>
        <p className="text-[15px] text-muted mt-2">{kept.length} {kept.length === 1 ? "payment" : "payments"}, {formatJmdWhole(total)}. Only the owner can cancel or refund a payment.</p>
      </div>
      <nav className="flex gap-3" aria-label="Day">
        <Link className="studio-btn studio-btn-sm" href={`/salon/payments?day=${shiftPeriod(day, "day", -1)}`}>← Previous day</Link>
        {day !== today && <Link className="studio-btn studio-btn-sm" href={`/salon/payments?day=${shiftPeriod(day, "day", 1)}`}>Next day →</Link>}
      </nav>
      {!rows.length ? (
        <div className="studio-empty"><p className="studio-empty-title">No payments</p></div>
      ) : (
        <div className="studio-table-wrap">
          <table className="studio-table w-full min-w-[640px]">
            <thead><tr><th>Time</th><th>Service</th><th>Stylist</th><th>Amount</th><th>Paid by</th><th>Status</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{jamaicaTime(r.paidAt)}</td>
                  <td>{r.serviceName}{r.note && <span className="block text-[13px] text-muted">{r.note}</span>}</td>
                  <td>{r.stylist}</td>
                  <td className="studio-money">{formatJmdWhole(r.amount)}</td>
                  <td>{SALON_METHOD_LABELS[r.method as SalonMethod] ?? r.method}</td>
                  <td>{STATUS[r.status] ?? r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
