"use server";

import { revalidatePath } from "next/cache";
import { getCurrentBusiness } from "@/lib/business";
import {
  cancelCashMovement, correctCashFloat, countCashDay, openCashDay, recordCashMovement, type CashActor, type CashState,
} from "@/lib/cash-server";

/**
 * Cash drawer actions for the salon screens. The business is the one this
 * person may use on this device, re-checked on every request; never taken
 * from the form.
 */
async function actor(): Promise<CashActor> {
  const result = await getCurrentBusiness("salon");
  if (!result) throw new Error("Unauthorized");
  if (!result.current) throw new Error("Forbidden");
  return { userId: result.access.userId, isAdmin: result.access.isAdmin, business: result.current };
}

async function run(step: (a: CashActor, f: FormData) => Promise<CashState>, formData: FormData): Promise<CashState> {
  const result = await step(await actor(), formData);
  revalidatePath("/salon/cash");
  return result;
}

export async function salonOpenCashDay(_prev: CashState, formData: FormData): Promise<CashState> { return run(openCashDay, formData); }
export async function salonRecordCashMovement(_prev: CashState, formData: FormData): Promise<CashState> { return run(recordCashMovement, formData); }
export async function salonCancelCashMovement(_prev: CashState, formData: FormData): Promise<CashState> { return run(cancelCashMovement, formData); }
export async function salonCorrectCashFloat(_prev: CashState, formData: FormData): Promise<CashState> { return run(correctCashFloat, formData); }
export async function salonCountCashDay(_prev: CashState, formData: FormData): Promise<CashState> { return run(countCashDay, formData); }
