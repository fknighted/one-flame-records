import { createServiceClient } from "@/lib/supabase/server";
import type { Business } from "@/lib/business-choice";
import {
  CASH_MOVEMENT_LABELS, cashErrorMessage, differenceWords, formatJ, isCashMovementKind, parseWholeJmdOrZero,
} from "@/lib/cash";
import { parseWholeJmd } from "@/lib/salon";
import { currentTradingDate, previousTradingDate } from "@/lib/trading-day";

/**
 * Cash drawer writes, shared by the bar and salon cash screens. The caller
 * has already resolved the business from the person's own access (never the
 * form). Each entry carries a one-time request number; the database keeps it
 * unique, so a repeated tap records once. The database repeats every check.
 */
export type CashState = { error: string } | { ok: string } | null;
export type CashActor = { userId: string; isAdmin: boolean; business: Business };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Staff work on today's trading day or the one before (a late count); the owner on any day that has started. */
export function allowedTradingDate(actor: CashActor, value: unknown, now: Date = new Date()): string | null {
  const day = String(value ?? "");
  if (!DATE.test(day)) return null;
  const today = currentTradingDate(actor.business.dayEndHour, now);
  if (day > today) return null;
  if (!actor.isAdmin && day !== today && day !== previousTradingDate(today)) return null;
  return day;
}

function requestId(formData: FormData): string | null {
  const id = String(formData.get("request_id") ?? "");
  return UUID.test(id) ? id : null;
}

export async function openCashDay(actor: CashActor, formData: FormData): Promise<CashState> {
  const rid = requestId(formData);
  if (!rid) return { error: "Refresh this page before saving." };
  const day = allowedTradingDate(actor, formData.get("trading_date"));
  if (!day) return { error: "Only the owner can record cash for an earlier day." };
  const amount = parseWholeJmdOrZero(formData.get("amount"));
  if (amount === null) return { error: "Enter the opening float as whole dollars (0 or more)." };
  const note = String(formData.get("note") ?? "").trim().slice(0, 500) || null;
  const { error } = await createServiceClient().rpc("cash_open_day", {
    p_request_id: rid, p_actor: actor.userId, p_business: actor.business.id, p_date: day, p_float: amount, p_note: note,
  });
  if (error) return { error: cashErrorMessage(error.message) };
  return { ok: `Opening float ${formatJ(amount)} saved. The float is the drawer's starting cash, not income.` };
}

export async function recordCashMovement(actor: CashActor, formData: FormData): Promise<CashState> {
  const rid = requestId(formData);
  if (!rid) return { error: "Refresh this page before saving." };
  const day = allowedTradingDate(actor, formData.get("trading_date"));
  if (!day) return { error: "Only the owner can record cash for an earlier day." };
  const kind = String(formData.get("kind") ?? "");
  if (!isCashMovementKind(kind)) return { error: "Choose what the cash was for." };
  const amount = parseWholeJmd(formData.get("amount"));
  if (amount === null) return { error: "Enter a positive whole-dollar amount." };
  const reason = String(formData.get("reason") ?? "").trim();
  if (reason.length < 3) return { error: "Give a short reason." };
  const { error } = await createServiceClient().rpc("cash_record_movement", {
    p_request_id: rid, p_actor: actor.userId, p_business: actor.business.id, p_date: day,
    p_kind: kind, p_amount: amount, p_reason: reason.slice(0, 500),
  });
  if (error) return { error: cashErrorMessage(error.message) };
  return { ok: `Saved: ${CASH_MOVEMENT_LABELS[kind]} ${formatJ(amount)}.` };
}

/** Cancel a cash entry made in error. The entry's own business is checked, not the form's. */
export async function cancelCashMovement(actor: CashActor, formData: FormData): Promise<CashState> {
  const id = String(formData.get("movement_id") ?? "");
  if (!UUID.test(id)) return { error: "Cash entry not found." };
  const reason = String(formData.get("reason") ?? "").trim();
  if (reason.length < 3) return { error: "Give a short reason." };
  const service = createServiceClient();
  const { data: entry } = await service.from("cash_movements").select("business_id").eq("id", id).maybeSingle();
  if (!entry || entry.business_id !== actor.business.id) return { error: "Cash entry not found." };
  const { error } = await service.rpc("cash_cancel_movement", { p_actor: actor.userId, p_movement: id, p_reason: reason.slice(0, 500) });
  if (error) return { error: cashErrorMessage(error.message) };
  return { ok: "Entry cancelled. It stays on the list, marked cancelled." };
}

export async function correctCashFloat(actor: CashActor, formData: FormData): Promise<CashState> {
  const id = String(formData.get("cash_day_id") ?? "");
  if (!UUID.test(id)) return { error: "Cash day not found." };
  const amount = parseWholeJmdOrZero(formData.get("amount"));
  if (amount === null) return { error: "Enter the opening float as whole dollars (0 or more)." };
  const reason = String(formData.get("reason") ?? "").trim();
  if (reason.length < 3) return { error: "Give a short reason." };
  const service = createServiceClient();
  const { data: day } = await service.from("cash_days").select("business_id").eq("id", id).maybeSingle();
  if (!day || day.business_id !== actor.business.id) return { error: "Cash day not found." };
  const { error } = await service.rpc("cash_correct_float", { p_actor: actor.userId, p_day: id, p_float: amount, p_reason: reason.slice(0, 500) });
  if (error) return { error: cashErrorMessage(error.message) };
  return { ok: `Opening float corrected to ${formatJ(amount)}.` };
}

export async function countCashDay(actor: CashActor, formData: FormData): Promise<CashState> {
  const rid = requestId(formData);
  if (!rid) return { error: "Refresh this page before saving." };
  const day = allowedTradingDate(actor, formData.get("trading_date"));
  if (!day) return { error: "Only the owner can record cash for an earlier day." };
  const amount = parseWholeJmdOrZero(formData.get("amount"));
  if (amount === null) return { error: "Enter the counted cash as whole dollars (0 or more)." };
  const note = String(formData.get("note") ?? "").trim().slice(0, 500) || null;
  const service = createServiceClient();
  const { data: countId, error } = await service.rpc("cash_count_day", {
    p_request_id: rid, p_actor: actor.userId, p_business: actor.business.id, p_date: day, p_counted: amount, p_note: note,
  });
  if (error) return { error: cashErrorMessage(error.message) };
  const { data: saved } = await service.from("cash_counts").select("difference_jmd").eq("id", countId as string).maybeSingle();
  const words = saved ? differenceWords(saved.difference_jmd) : "";
  return { ok: `Count saved: ${formatJ(amount)}${words ? ` — ${words}` : ""}. The day is now closed.` };
}
