import { createServiceClient } from "@/lib/supabase/server";
import type { Business } from "@/lib/business-choice";
import type { Period } from "@/lib/trading-day";

/**
 * Server-only reads for the cash drawer and the business reports. Callers
 * check access to the business first; these use the service client.
 */
export type CashFigures = {
  tradingDate: string; periodStart: string; periodEnd: string; hasFloat: boolean; cashDayId: string | null;
  opening: number; cashSales: number; cashTips: number; cashAdded: number;
  expenses: number; supplies: number; ownerHandover: number; otherRemoval: number; tipsPaidOut: number;
  cashRemoved: number; cashRefunds: number; expected: number;
  isClosed: boolean; counted: number | null; countedExpected: number | null; difference: number | null;
};
export type CashMovementRow = {
  id: string; kind: string; amount: number; reason: string; occurredAt: string; enteredBy: string;
  cancelledAt: string | null; cancelledBy: string | null; cancelReason: string | null;
};
export type CashCountRow = {
  id: string; counted: number; expected: number; difference: number; note: string | null; countedAt: string; countedBy: string;
  reopenedAt: string | null; reopenedBy: string | null; reopenReason: string | null;
};
export type CashDayView = {
  figures: CashFigures;
  day: { id: string; opening: number; suggested: number | null; note: string | null; openedAt: string; openedBy: string;
    correctedAt: string | null; correctedBy: string | null; correctionReason: string | null } | null;
  movements: CashMovementRow[];
  counts: CashCountRow[];
  suggestedFloat: number | null;
};

/** Names for the people who entered cash records: never email addresses. */
export async function peopleNames(ids: string[], businessId: string): Promise<Map<string, string>> {
  const unique = Array.from(new Set(ids.filter(Boolean)));
  const names = new Map<string, string>();
  if (!unique.length) return names;
  const service = createServiceClient();
  const [{ data: staff }, { data: profiles }] = await Promise.all([
    service.from("business_staff").select("user_id, display_name").eq("business_id", businessId).in("user_id", unique),
    service.from("profiles").select("id, role").in("id", unique),
  ]);
  for (const s of staff ?? []) if (s.display_name) names.set(s.user_id, s.display_name);
  const roles = new Map((profiles ?? []).map((p) => [p.id, p.role]));
  await Promise.all(unique.filter((id) => !names.has(id)).map(async (id) => {
    if (roles.get(id) === "admin") { names.set(id, "Owner"); return; }
    const { data } = await service.auth.admin.getUserById(id);
    const shown = data?.user?.user_metadata?.display_name;
    names.set(id, typeof shown === "string" && shown.trim() ? shown.trim().slice(0, 60) : "Staff member");
  }));
  return names;
}

type FigureRow = {
  trading_date: string; period_start: string; period_end: string; cash_day_id: string | null; has_float: boolean;
  opening_float_jmd: number; cash_sales_jmd: number; cash_tips_jmd: number; cash_added_jmd: number; expenses_jmd: number;
  supplies_jmd: number; owner_handover_jmd: number; other_removal_jmd: number; tips_paid_out_jmd: number;
  cash_removed_jmd: number; cash_refunds_jmd: number; expected_jmd: number; is_closed: boolean;
  counted_jmd: number | null; counted_expected_jmd: number | null; difference_jmd: number | null;
};
function toFigures(r: FigureRow): CashFigures {
  return {
    tradingDate: r.trading_date, periodStart: r.period_start, periodEnd: r.period_end, hasFloat: r.has_float, cashDayId: r.cash_day_id,
    opening: Number(r.opening_float_jmd), cashSales: Number(r.cash_sales_jmd), cashTips: Number(r.cash_tips_jmd),
    cashAdded: Number(r.cash_added_jmd), expenses: Number(r.expenses_jmd), supplies: Number(r.supplies_jmd),
    ownerHandover: Number(r.owner_handover_jmd), otherRemoval: Number(r.other_removal_jmd), tipsPaidOut: Number(r.tips_paid_out_jmd),
    cashRemoved: Number(r.cash_removed_jmd), cashRefunds: Number(r.cash_refunds_jmd), expected: Number(r.expected_jmd),
    isClosed: r.is_closed, counted: r.counted_jmd == null ? null : Number(r.counted_jmd),
    countedExpected: r.counted_expected_jmd == null ? null : Number(r.counted_expected_jmd),
    difference: r.difference_jmd == null ? null : Number(r.difference_jmd),
  };
}

/** Everything about one business's drawer on one trading day. */
export async function getCashDay(business: Business, tradingDate: string): Promise<CashDayView> {
  const service = createServiceClient();
  const [{ data: fig, error: figError }, { data: day }, { data: moves }, { data: counts }, { data: last }] = await Promise.all([
    service.rpc("cash_day_figures", { p_business: business.id, p_date: tradingDate }),
    service.from("cash_days").select("*").eq("business_id", business.id).eq("trading_date", tradingDate).maybeSingle(),
    service.from("cash_movements").select("*").eq("business_id", business.id).eq("trading_date", tradingDate).order("occurred_at"),
    service.from("cash_counts").select("*").eq("business_id", business.id).eq("trading_date", tradingDate).order("counted_at"),
    service.from("cash_counts").select("counted_jmd").eq("business_id", business.id).lt("trading_date", tradingDate)
      .is("reopened_at", null).order("trading_date", { ascending: false }).limit(1),
  ]);
  if (figError || !fig?.[0]) throw new Error("Cash figures could not be loaded");
  const names = await peopleNames([
    day?.opened_by, day?.float_corrected_by,
    ...(moves ?? []).flatMap((m) => [m.entered_by, m.cancelled_by]),
    ...(counts ?? []).flatMap((c) => [c.counted_by, c.reopened_by]),
  ].filter((x): x is string => !!x), business.id);
  const who = (id: string | null | undefined) => (id ? names.get(id) ?? "Staff member" : null);
  return {
    figures: toFigures(fig[0] as FigureRow),
    day: day ? {
      id: day.id, opening: day.opening_float_jmd, suggested: day.suggested_float_jmd, note: day.float_note,
      openedAt: day.opened_at, openedBy: who(day.opened_by) ?? "Staff member",
      correctedAt: day.float_corrected_at, correctedBy: who(day.float_corrected_by), correctionReason: day.float_correction_reason,
    } : null,
    movements: (moves ?? []).map((m) => ({
      id: m.id, kind: m.kind, amount: m.amount_jmd, reason: m.reason, occurredAt: m.occurred_at, enteredBy: who(m.entered_by) ?? "Staff member",
      cancelledAt: m.cancelled_at, cancelledBy: who(m.cancelled_by), cancelReason: m.cancel_reason,
    })),
    counts: (counts ?? []).map((c) => ({
      id: c.id, counted: c.counted_jmd, expected: c.expected_jmd, difference: c.difference_jmd, note: c.note,
      countedAt: c.counted_at, countedBy: who(c.counted_by) ?? "Staff member",
      reopenedAt: c.reopened_at, reopenedBy: who(c.reopened_by), reopenReason: c.reopen_reason,
    })),
    suggestedFloat: last?.[0]?.counted_jmd ?? null,
  };
}

export type BusinessReport = {
  business: Business; periodStart: string; periodEnd: string; firstDay: string; lastDay: string;
  paidCount: number; sales: number; cashSales: number; bankSales: number; otherSales: number;
  givenFreeCount: number; givenFree: number; tips: number; refunds: number; cashRefunds: number;
  expenses: number; supplies: number; ownerHandover: number; tipsPaidOut: number; otherRemoval: number; cashAdded: number;
  cost: number; gameSessions: number; unpaidCount: number; unpaid: number;
};

/** One business's report for the day, Monday–Sunday week or month containing `day` (default: its own today). */
export async function getBusinessReport(business: Business, period: Period, day: string | null): Promise<BusinessReport> {
  const { data, error } = await createServiceClient().rpc("business_report", { p_business: business.id, p_period: period, p_day: day });
  const r = data?.[0];
  if (error || !r) throw new Error("Report could not be loaded");
  const n = (v: number | null | undefined) => Number(v ?? 0);
  return {
    business, periodStart: r.period_start, periodEnd: r.period_end, firstDay: r.first_day, lastDay: r.last_day,
    paidCount: n(r.paid_count), sales: n(r.sales_jmd), cashSales: n(r.cash_sales_jmd), bankSales: n(r.bank_sales_jmd),
    otherSales: n(r.other_sales_jmd), givenFreeCount: n(r.given_free_count), givenFree: n(r.given_free_jmd), tips: n(r.tips_jmd),
    refunds: n(r.refunds_jmd), cashRefunds: n(r.cash_refunds_jmd), expenses: n(r.expenses_jmd), supplies: n(r.supplies_jmd),
    ownerHandover: n(r.owner_handover_jmd), tipsPaidOut: n(r.tips_paid_out_jmd), otherRemoval: n(r.other_removal_jmd),
    cashAdded: n(r.cash_added_jmd), cost: n(r.cost_jmd), gameSessions: n(r.game_sessions), unpaidCount: n(r.unpaid_count), unpaid: n(r.unpaid_jmd),
  };
}

/** Cash days (float, count, difference) for a business between two trading dates. */
export async function cashDaysBetween(businessId: string, firstDay: string, lastDay: string) {
  const service = createServiceClient();
  const [{ data: days }, { data: counts }] = await Promise.all([
    service.from("cash_days").select("id, trading_date, opening_float_jmd").eq("business_id", businessId)
      .gte("trading_date", firstDay).lte("trading_date", lastDay).order("trading_date", { ascending: false }),
    service.from("cash_counts").select("trading_date, counted_jmd, expected_jmd, difference_jmd, reopened_at").eq("business_id", businessId)
      .gte("trading_date", firstDay).lte("trading_date", lastDay),
  ]);
  return (days ?? []).map((d) => {
    const standing = (counts ?? []).find((c) => c.trading_date === d.trading_date && !c.reopened_at) ?? null;
    const reopened = (counts ?? []).filter((c) => c.trading_date === d.trading_date && c.reopened_at).length;
    return {
      tradingDate: d.trading_date, opening: d.opening_float_jmd,
      counted: standing?.counted_jmd ?? null, expected: standing?.expected_jmd ?? null, difference: standing?.difference_jmd ?? null,
      reopenedCount: reopened,
    };
  });
}
