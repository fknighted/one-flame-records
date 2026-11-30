"use server";

import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { requireSalonAccess } from "@/lib/business";
import {
  formatJmdWhole, isSalonMethod, parseWholeJmd, priceNoteMissing, salonErrorMessage, SALON_METHOD_LABELS,
} from "@/lib/salon";

export type PaymentState = { error: string } | { ok: string } | null;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Save one completed service, paid in full: service → stylist → full
 * payment received → method → save. The salon comes from the person's own
 * access, never from the form. The request number makes a repeated tap save
 * once; the database enforces it again with a unique request number.
 */
export async function recordSalonPayment(_prev: PaymentState, formData: FormData): Promise<PaymentState> {
  const { userId, business } = await requireSalonAccess();

  const requestId = String(formData.get("request_id") ?? "");
  const serviceId = String(formData.get("service_id") ?? "");
  const stylistId = String(formData.get("stylist_id") ?? "");
  const method = String(formData.get("payment_method") ?? "");
  const note = String(formData.get("price_note") ?? "").trim() || null;
  const amount = parseWholeJmd(formData.get("amount"));

  if (!UUID.test(requestId)) return { error: "Refresh this page before saving a payment." };
  if (!UUID.test(serviceId)) return { error: "Choose a service." };
  if (!UUID.test(stylistId)) return { error: "Choose a stylist." };
  if (formData.get("full_payment") !== "yes") return { error: "Only a full payment for a completed service can be saved." };
  if (amount === null) return { error: "Enter the amount as whole Jamaican dollars." };
  if (!isSalonMethod(method)) return { error: "Choose cash or bank transfer." };

  const service = createServiceClient();
  const { data: item } = await service
    .from("salon_services")
    .select("id, name, price_jmd, is_active")
    .eq("id", serviceId)
    .eq("business_id", business.id)
    .single();
  if (!item) return { error: "Service not found." };
  if (priceNoteMissing(amount, item.price_jmd, note)) {
    return { error: `Add a short note: the price list says ${formatJmdWhole(item.price_jmd)}.` };
  }

  const { error } = await service.rpc("salon_record_payment", {
    p_request_id: requestId, p_actor: userId, p_business: business.id, p_service: serviceId,
    p_stylist: stylistId, p_amount: amount, p_method: method, p_note: note, p_full_payment: true,
  });
  if (error) return { error: salonErrorMessage(error.message) };

  revalidatePath("/salon/payments");
  return { ok: `Saved ${formatJmdWhole(amount)} — ${SALON_METHOD_LABELS[method]} — ${item.name}.` };
}
