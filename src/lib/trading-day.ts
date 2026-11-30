/**
 * Trading days, weeks and months for each business (stage 4).
 * No imports, so it can be unit-tested without Next.js or Supabase.
 *
 * Jamaica is UTC-5 all year (no daylight saving). A business's trading day
 * ends at its `dayEndHour` Jamaica time: 5 for the bars (5 a.m. to just before
 * 5 a.m., so a 2 a.m. payment belongs to the previous evening), 0 for the
 * salon (midnight to midnight). Weeks run Monday to Sunday and months are
 * calendar months, each built from that business's own trading days
 * (Frank, 29 November). The database has the same rule in
 * business_trading_date and business_period_bounds.
 *
 * Money counts by payment time (closed_at / paid_at), never by when a tab
 * was opened.
 */
export const JAMAICA_OFFSET_HOURS = 5;
export const PERIODS = ["day", "week", "month"] as const;
export type Period = (typeof PERIODS)[number];

export function isPeriod(value: unknown): value is Period {
  return typeof value === "string" && (PERIODS as readonly string[]).includes(value);
}

const HOUR = 60 * 60 * 1000;

/** The trading date (YYYY-MM-DD) that a moment belongs to. */
export function tradingDate(at: Date, dayEndHour: number): string {
  return new Date(at.getTime() - (JAMAICA_OFFSET_HOURS + dayEndHour) * HOUR).toISOString().slice(0, 10);
}

/** Today's trading date for a business. */
export function currentTradingDate(dayEndHour: number, now: Date = new Date()): string {
  return tradingDate(now, dayEndHour);
}

/** The moment a trading date starts (its day-end hour in Jamaica), as UTC. */
export function tradingDayStart(day: string, dayEndHour: number): Date {
  return new Date(Date.parse(`${day}T00:00:00Z`) + (JAMAICA_OFFSET_HOURS + dayEndHour) * HOUR);
}

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/**
 * The day, Monday–Sunday week or calendar month containing `day`, as
 * [start, end) moments plus its first and last trading dates.
 */
export function periodBounds(period: Period, day: string, dayEndHour: number): { start: Date; end: Date; firstDay: string; lastDay: string } {
  let first = day;
  let next: string;
  if (period === "day") next = addDays(day, 1);
  else if (period === "week") {
    const weekday = new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 = Sunday
    first = addDays(day, -((weekday + 6) % 7));
    next = addDays(first, 7);
  } else {
    first = `${day.slice(0, 7)}-01`;
    const d = new Date(`${first}T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + 1);
    next = d.toISOString().slice(0, 10);
  }
  return { start: tradingDayStart(first, dayEndHour), end: tradingDayStart(next, dayEndHour), firstDay: first, lastDay: addDays(next, -1) };
}

/** The same kind of period before (-1) or after (+1) the one containing `day`. */
export function shiftTradingPeriod(day: string, period: Period, direction: -1 | 1): string {
  if (period === "day") return addDays(day, direction);
  if (period === "week") return addDays(day, 7 * direction);
  const d = new Date(`${day.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + direction);
  return d.toISOString().slice(0, 10);
}

export function previousTradingDate(day: string): string {
  return addDays(day, -1);
}

/** "Mon 30 Nov 2026" for a trading date. */
export function tradingDateLabel(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  });
}

/** Plain wording for a business's day boundary. */
export function dayBoundaryWords(dayEndHour: number): string {
  if (dayEndHour === 0) return "midnight to midnight";
  const h = dayEndHour % 12 === 0 ? 12 : dayEndHour % 12;
  const ampm = dayEndHour < 12 ? "a.m." : "p.m.";
  return `${h} ${ampm} to ${h} ${ampm}`;
}
