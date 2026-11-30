import { createServiceClient } from "@/lib/supabase/server";
import type { SalonPeriod } from "@/lib/salon";

/** Server-only reads for the salon screens. Callers check access first. */
export type SalonPaymentRow = {
  id: string; paidAt: string; serviceName: string; listPrice: number; amount: number; note: string | null;
  method: string; status: string; statusReason: string | null; stylist: string; enteredBy: string;
};

/** Names given to people at this business (never email addresses). */
async function staffNames(businessId: string): Promise<Map<string, string>> {
  const { data } = await createServiceClient().from("business_staff")
    .select("user_id, display_name").eq("business_id", businessId);
  return new Map((data ?? []).map((r) => [r.user_id, r.display_name ?? "Staff"]));
}

/** Payments for one salon whose payment time falls in the period containing `day`. */
export async function salonPaymentsInPeriod(businessId: string, period: SalonPeriod, day: string): Promise<{ rows: SalonPaymentRow[]; firstDay: string; lastDay: string }> {
  const service = createServiceClient();
  const { data: bounds } = await service.rpc("business_period_bounds", { p_business: businessId, p_period: period, p_day: day });
  const b = bounds?.[0];
  if (!b) return { rows: [], firstDay: day, lastDay: day };
  const [{ data }, names] = await Promise.all([
    service.from("salon_payments")
      .select("id, paid_at, service_name, list_price_jmd, amount_jmd, price_note, payment_method, status, status_reason, stylist_id, entered_by")
      .eq("business_id", businessId).gte("paid_at", b.period_start).lt("paid_at", b.period_end)
      .order("paid_at", { ascending: false }),
    staffNames(businessId),
  ]);
  return {
    firstDay: b.first_day,
    lastDay: b.last_day,
    rows: (data ?? []).map((p) => ({
      id: p.id, paidAt: p.paid_at, serviceName: p.service_name, listPrice: p.list_price_jmd, amount: p.amount_jmd,
      note: p.price_note, method: p.payment_method, status: p.status, statusReason: p.status_reason,
      stylist: names.get(p.stylist_id) ?? "Stylist", enteredBy: names.get(p.entered_by) ?? "Owner",
    })),
  };
}
