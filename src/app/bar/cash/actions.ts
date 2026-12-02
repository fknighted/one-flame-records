"use server";

import { revalidatePath } from "next/cache";
import { getBarFormAccess } from "@/lib/business";
import {
  cancelCashMovement, correctCashFloat, countCashDay, openCashDay, recordCashMovement, type CashActor, type CashState,
} from "@/lib/cash-server";

/** Every rendered cash form is bound to its displayed bar on the server. */
async function run(businessId: string, step: (a: CashActor, f: FormData) => Promise<CashState>, formData: FormData): Promise<CashState> {
  const access = await getBarFormAccess(businessId);
  if ("error" in access) return access;
  const result = await step(access, formData);
  revalidatePath("/bar/cash");
  return result;
}

export async function barOpenCashDay(businessId: string, _prev: CashState, formData: FormData): Promise<CashState> { return run(businessId, openCashDay, formData); }
export async function barRecordCashMovement(businessId: string, _prev: CashState, formData: FormData): Promise<CashState> { return run(businessId, recordCashMovement, formData); }
export async function barCancelCashMovement(businessId: string, _prev: CashState, formData: FormData): Promise<CashState> { return run(businessId, cancelCashMovement, formData); }
export async function barCorrectCashFloat(businessId: string, _prev: CashState, formData: FormData): Promise<CashState> { return run(businessId, correctCashFloat, formData); }
export async function barCountCashDay(businessId: string, _prev: CashState, formData: FormData): Promise<CashState> { return run(businessId, countCashDay, formData); }
