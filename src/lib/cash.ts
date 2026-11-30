/**
 * Pure cash rules shared by the cash screens, server actions and tests.
 * No imports, so it can be unit-tested without Next.js or Supabase.
 *
 * Expected closing cash = opening float + cash collected + cash tips
 *   + cash added − cash removed − cash refunds.
 * The opening float is never income; it is only the starting point of the
 * drawer. Expenses are taken from the drawer once, as cash entries, and never
 * reduce sales. Cash tips count in the drawer on their own line; tips paid out
 * to staff are cash removed (Frank, 29 November). The database works out the
 * same figure in cash_day_figures; this copy is for display and tests.
 */
export const CASH_MOVEMENT_KINDS = [
  "expense", "supplies", "owner_handover", "tips_paid_out", "other_removal", "cash_added",
] as const;
export type CashMovementKind = (typeof CASH_MOVEMENT_KINDS)[number];

export const CASH_MOVEMENT_LABELS: Record<CashMovementKind, string> = {
  expense: "Cash expense",
  supplies: "Supplies bought from the till",
  owner_handover: "Cash handed to the owner",
  tips_paid_out: "Tips paid out to staff",
  other_removal: "Other cash taken out",
  cash_added: "Cash added to the drawer",
};

/** Hints shown under the reason box. */
export const CASH_MOVEMENT_HINTS: Record<CashMovementKind, string> = {
  expense: "What was it for? e.g. Ice delivery",
  supplies: "What was bought? e.g. Limes and cups",
  owner_handover: "e.g. Handed to the owner at 11 p.m.",
  tips_paid_out: "Who was paid? e.g. Tips to the evening bartender",
  other_removal: "Why was cash taken out?",
  cash_added: "Where did it come from? e.g. Change from the bank",
};

export function isCashMovementKind(value: unknown): value is CashMovementKind {
  return typeof value === "string" && (CASH_MOVEMENT_KINDS as readonly string[]).includes(value);
}

export function cashMovementAddsCash(kind: CashMovementKind): boolean {
  return kind === "cash_added";
}

export type DrawerFigures = {
  opening: number; cashSales: number; cashTips: number; cashAdded: number; cashRemoved: number; cashRefunds: number;
};

export function expectedCash(f: DrawerFigures): number {
  return f.opening + f.cashSales + f.cashTips + f.cashAdded - f.cashRemoved - f.cashRefunds;
}

export function formatJ(amount: number): string {
  return `J$${Math.abs(Math.round(amount)).toLocaleString("en-US")}`;
}

/** Counted minus expected, in plain words: "J$500 short", "J$200 over", "Exactly right". */
export function differenceWords(difference: number): string {
  if (difference === 0) return "Exactly right";
  return difference < 0 ? `${formatJ(difference)} short` : `${formatJ(difference)} over`;
}

/** A whole number of dollars, 0 or more ("12,500" is fine), or null. Used for floats and counts. */
export function parseWholeJmdOrZero(input: unknown): number | null {
  const text = String(input ?? "").replace(/[,\s]/g, "").replace(/^J?\$/i, "");
  if (!/^\d{1,7}$/.test(text)) return null;
  return Number(text);
}

/** Friendly wording for errors raised by the cash database functions. */
export function cashErrorMessage(message: string | undefined | null): string {
  const m = message ?? "";
  const known = [
    "No access to this business",
    "That trading day has not started yet",
    "Only the owner can record cash for an earlier day",
    "Enter the opening float as whole dollars (0 or more)",
    "The opening float for this day is already recorded",
    "Choose what the cash was for",
    "Enter a positive whole-dollar amount",
    "Give a short reason",
    "Record the opening float first",
    "This day is closed. Only the owner can reopen it",
    "This day is already counted. Only the owner can reopen it",
    "Enter the counted cash as whole dollars (0 or more)",
    "Only the owner can reopen a counted day",
    "This day is not closed",
    "This entry was already cancelled",
    "Cash entry not found",
    "Cash day not found",
  ];
  const hit = known.find((k) => m.includes(k));
  if (hit) return `${hit}.`;
  if (m.includes("Operation identifier was already used")) return "This screen was already used for a different entry. Refresh and try again.";
  return "Could not save. Please try again.";
}
