import Link from "next/link";
import { getAdminSalon } from "@/lib/business";
import { salonPaymentsInPeriod } from "@/lib/salon-data";
import BusinessBand from "@/components/BusinessBand";
import SalonActionForm from "../SalonActionForm";
import { correctSalonPayment } from "../actions";
import { jamaicaDateTime } from "@/lib/bar/pos";
import {
  formatJmdWhole, isIsoDate, isSalonPeriod, jamaicaToday, shiftPeriod, SALON_METHOD_LABELS, type SalonMethod, type SalonPeriod,
} from "@/lib/salon";

export const dynamic = "force-dynamic";

const STATUS: Record<string, string> = { paid: "Paid", cancelled: "Cancelled", refunded: "Refunded" };

/** Owner: salon payments for a period, with owner-only cancel and refund. */
export default async function AdminSalonPaymentsPage({ searchParams }: { searchParams: Promise<{ period?: string; day?: string }> }) {
  const { business } = await getAdminSalon();
  const params = await searchParams;
  const period: SalonPeriod = isSalonPeriod(params.period) ? params.period : "day";
  const day = isIsoDate(params.day) ? params.day : jamaicaToday();
  const { rows, firstDay, lastDay } = await salonPaymentsInPeriod(business.id, period, day);
  const href = (p: SalonPeriod, d: string) => `/admin/salon/payments?period=${p}&day=${d}`;

  return (
    <div className="space-y-8 max-w-4xl">
      <BusinessBand business={business} />
      <div>
        <p className="studio-label mb-1">Petttrice Hair Care</p>
        <h1 className="studio-page-title">Payments</h1>
        <p className="text-[15px] text-muted mt-2">{firstDay === lastDay ? firstDay : `${firstDay} to ${lastDay}`}. A cancellation or refund keeps the payment and records who, when and why.</p>
      </div>
      <nav className="flex flex-wrap gap-2" aria-label="Period">
        {(["day", "week", "month"] as SalonPeriod[]).map((p) => (
          <Link key={p} href={href(p, day)} aria-current={p === period ? "page" : undefined}
            className={`studio-btn studio-btn-sm ${p === period ? "studio-btn-primary" : ""}`}>{p[0].toUpperCase() + p.slice(1)}</Link>
        ))}
        <Link className="studio-btn studio-btn-sm" href={href(period, shiftPeriod(day, period, -1))}>← Earlier</Link>
        <Link className="studio-btn studio-btn-sm" href={href(period, shiftPeriod(day, period, 1))}>Later →</Link>
      </nav>

      {!rows.length ? <div className="studio-empty"><p className="studio-empty-title">No payments</p></div> : (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r.id} className="studio-card space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-[15px] text-paper">{r.serviceName} · {r.stylist}</p>
                <p className="studio-money">{formatJmdWhole(r.amount)} {SALON_METHOD_LABELS[r.method as SalonMethod] ?? r.method}</p>
              </div>
              <p className="text-[13px] text-muted">
                {jamaicaDateTime(r.paidAt)} · entered by {r.enteredBy} · {STATUS[r.status] ?? r.status}
                {r.amount !== r.listPrice && <> · price list {formatJmdWhole(r.listPrice)}: {r.note}</>}
                {r.statusReason && <> · {r.statusReason}</>}
              </p>
              {r.status === "paid" && (
                <details>
                  <summary className="studio-link cursor-pointer min-h-[44px] inline-flex items-center">Cancel or refund</summary>
                  <SalonActionForm action={correctSalonPayment} submitLabel="Record correction" danger className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input type="hidden" name="payment_id" value={r.id} />
                    <div>
                      <label htmlFor={`action-${r.id}`} className="studio-field-label">What happened</label>
                      <select id={`action-${r.id}`} name="action" className="studio-field" defaultValue="refunded">
                        <option value="refunded">Money given back (refund)</option>
                        <option value="cancelled">Entered by mistake (cancel)</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor={`amount-${r.id}`} className="studio-field-label">Refund amount (J$)</label>
                      <input id={`amount-${r.id}`} name="amount" inputMode="numeric" defaultValue={r.amount} className="studio-field" />
                    </div>
                    <div>
                      <label htmlFor={`method-${r.id}`} className="studio-field-label">Refund paid by</label>
                      <select id={`method-${r.id}`} name="method" className="studio-field" defaultValue={r.method}>
                        <option value="cash">Cash</option>
                        <option value="bank_transfer">Bank transfer</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor={`reason-${r.id}`} className="studio-field-label">Why *</label>
                      <input id={`reason-${r.id}`} name="reason" required minLength={3} maxLength={500} className="studio-field" />
                    </div>
                  </SalonActionForm>
                </details>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
