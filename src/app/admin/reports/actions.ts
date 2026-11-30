"use server";

import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { getAdminBusinesses } from "@/lib/business";
import { cashErrorMessage } from "@/lib/cash";
import {
  cancelCashMovement, correctCashFloat, countCashDay, openCashDay, recordCashMovement, type CashActor, type CashState,
} from "@/lib/cash-server";

/** Owner cash actions from the business reports. The owner may act for any business and any day that has started. */
async function owner(businessId: string): Promise<CashActor> {
  const { userId, businesses } = await getAdminBusinesses();
  const business = businesses.find((b) => b.id === businessId);
  if (!business) throw new Error("Forbidden");
  return { userId, isAdmin: true, business };
}

async function run(businessId: string, step: (a: CashActor, f: FormData) => Promise<CashState>, formData: FormData): Promise<CashState> {
  const result = await step(await owner(businessId), formData);
  revalidatePath("/admin/reports", "layout");
  return result;
}

export async function ownerOpenCashDay(businessId: string, _prev: CashState, formData: FormData): Promise<CashState> { return run(businessId, openCashDay, formData); }
export async function ownerRecordCashMovement(businessId: string, _prev: CashState, formData: FormData): Promise<CashState> { return run(businessId, recordCashMovement, formData); }
export async function ownerCancelCashMovement(businessId: string, _prev: CashState, formData: FormData): Promise<CashState> { return run(businessId, cancelCashMovement, formData); }
export async function ownerCorrectCashFloat(businessId: string, _prev: CashState, formData: FormData): Promise<CashState> { return run(businessId, correctCashFloat, formData); }
export async function ownerCountCashDay(businessId: string, _prev: CashState, formData: FormData): Promise<CashState> { return run(businessId, countCashDay, formData); }

/**
 * Owner only (Frank, 29 November): reopen a counted day so a missed entry can
 * be added. The count is kept, marked reopened with who, when and why.
 */
export async function ownerReopenCashDay(_prev: CashState, formData: FormData): Promise<CashState> {
  const businessId = String(formData.get("business_id") ?? "");
  const actor = await owner(businessId);
  const day = String(formData.get("trading_date") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return { error: "Choose a day." };
  const reason = String(formData.get("reason") ?? "").trim();
  if (reason.length < 3) return { error: "Give a short reason." };
  const { error } = await createServiceClient().rpc("cash_reopen_day", {
    p_actor: actor.userId, p_business: actor.business.id, p_date: day, p_reason: reason.slice(0, 500),
  });
  if (error) return { error: cashErrorMessage(error.message) };
  revalidatePath("/admin/reports", "layout");
  return { ok: "Day reopened. The earlier count is kept." };
}
