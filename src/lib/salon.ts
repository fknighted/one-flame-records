/**
 * Pure salon rules shared by the salon screens, server actions and tests.
 * No imports, so it can be unit-tested without Next.js or Supabase.
 *
 * Money is whole Jamaican dollars. The salon day ends at midnight Jamaica
 * time (Jamaica has no daylight saving: midnight = 05:00 UTC). Weeks run
 * Monday to Sunday and months are calendar months (Frank, 29 November).
 */
export const SALON_METHODS = ["cash", "bank_transfer"] as const;
export type SalonMethod = (typeof SALON_METHODS)[number];
export const SALON_METHOD_LABELS: Record<SalonMethod, string> = { cash: "Cash", bank_transfer: "Bank transfer" };

export const SALON_PERIODS = ["day", "week", "month"] as const;
export type SalonPeriod = (typeof SALON_PERIODS)[number];

export function isSalonMethod(value: unknown): value is SalonMethod {
  return typeof value === "string" && (SALON_METHODS as readonly string[]).includes(value);
}

export function isSalonPeriod(value: unknown): value is SalonPeriod {
  return typeof value === "string" && (SALON_PERIODS as readonly string[]).includes(value);
}

/** A whole, positive number of dollars typed by a person ("4,000" is fine), or null. */
export function parseWholeJmd(input: unknown): number | null {
  const text = String(input ?? "").replace(/[,\s]/g, "").replace(/^J?\$/i, "");
  if (!/^\d{1,7}$/.test(text)) return null;
  const n = Number(text);
  return n > 0 ? n : null;
}

/** A changed price needs a short note (at least three characters). */
export function priceNoteMissing(amount: number, listPrice: number, note: string | null | undefined): boolean {
  return amount !== listPrice && (note ?? "").trim().length < 3;
}

export function formatJmdWhole(amount: number): string {
  return `J$${Math.round(amount).toLocaleString("en-US")}`;
}

/** The confirm button: "Save J$4,000 — Cash — Knotless braids — Stylist". */
export function paymentConfirmLabel(amount: number, method: SalonMethod, service: string, stylist: string): string {
  return `Save ${formatJmdWhole(amount)} — ${SALON_METHOD_LABELS[method]} — ${service} — ${stylist}`;
}

/** Today's salon date (YYYY-MM-DD) in Jamaica. */
export function jamaicaToday(now: Date = new Date()): string {
  return new Date(now.getTime() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** The same kind of period before (-1) or after (+1) the one containing `day`. */
export function shiftPeriod(day: string, period: SalonPeriod, direction: -1 | 1): string {
  const d = new Date(`${day}T00:00:00Z`);
  if (period === "day") d.setUTCDate(d.getUTCDate() + direction);
  else if (period === "week") d.setUTCDate(d.getUTCDate() + 7 * direction);
  else { d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + direction); }
  return d.toISOString().slice(0, 10);
}

/** Friendly wording for errors raised by the salon database functions. */
export function salonErrorMessage(message: string | undefined | null): string {
  const m = message ?? "";
  const known = [
    "No access to this business",
    "Only a full payment for a completed service can be saved",
    "Service not found",
    "This service is no longer offered",
    "Choose a stylist who works here",
    "Enter a positive whole-dollar amount",
    "Add a short note when the amount differs from the price list",
    "Choose cash or bank transfer",
    "Only the owner can change the price list",
    "Only the owner can cancel or refund a payment",
    "Give a short reason for a price change or deactivation",
    "Give a short reason",
    "This payment was already cancelled or refunded",
    "A refund must be between J$1 and the amount paid",
    "Choose how the money was given back",
    "Enter a positive whole-dollar price",
  ];
  const hit = known.find((k) => m.includes(k));
  if (hit) return `${hit}.`;
  if (m.includes("Operation identifier was already used")) return "This screen was already used for a different payment. Refresh and try again.";
  if (m.includes("salon_services_name_per_business") || m.includes("duplicate key")) return "There is already a service with that name.";
  return "Could not save. Please try again.";
}
