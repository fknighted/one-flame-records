/**
 * Pure business-choice rules, shared by server code and tests. No imports, so
 * it can be unit-tested without Next.js or Supabase.
 *
 * The device remembers the chosen business in an http-only cookie (one per
 * kind of work area). The cookie is only a preference: it is re-checked
 * against the person's current access on every request, and a business they
 * cannot use is ignored.
 */
export type BusinessKind = "bar" | "salon";

export type Business = {
  id: string;
  slug: string;
  name: string;
  kind: BusinessKind;
  allowsGaming: boolean;
  accentColor: string;
  dayEndHour: number;
  sortOrder: number;
};

export const FLAMES_LOUNGE_ID = "b0000000-0000-4000-8000-000000000001";

export function businessCookieName(kind: BusinessKind): string {
  return `of_business_${kind}`;
}

/**
 * Work out which business this device is working in.
 * - Only businesses of the requested kind that the person may use are choices.
 * - One choice: that business, with no chooser.
 * - Several: the remembered one if it is still allowed; otherwise none, so the
 *   person must choose deliberately.
 */
export function resolveCurrentBusiness(
  allowed: Business[],
  remembered: string | undefined | null,
  kind: BusinessKind,
): { current: Business | null; choices: Business[] } {
  const choices = allowed
    .filter((b) => b.kind === kind)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  if (choices.length === 1) return { current: choices[0], choices };
  const current = choices.find((b) => b.id === remembered) ?? null;
  return { current, choices };
}

type BusinessRow = {
  id: string; slug: string; name: string; kind: string; allows_gaming: boolean;
  accent_color: string; day_end_hour: number; sort_order: number;
};

export function toBusiness(row: BusinessRow): Business {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    kind: row.kind === "salon" ? "salon" : "bar",
    allowsGaming: row.allows_gaming,
    accentColor: row.accent_color,
    dayEndHour: row.day_end_hour,
    sortOrder: row.sort_order,
  };
}

type StaffRow = { business_id: string; job: string };
type ProfileFlags = { role: string | null; is_bartender: boolean | null } | null;

/**
 * The businesses a person may use, mirroring has_business_access() in the
 * database: the owner gets all; others need an active row, and bar rows also
 * need the existing bar role or flag.
 */
export function allowedBusinesses(
  all: Business[],
  profile: ProfileFlags,
  activeRows: StaffRow[],
): Business[] {
  if (!profile) return [];
  if (profile.role === "admin") return all;
  const hasBarFlag = profile.role === "bartender" || (profile.role === "artist" && profile.is_bartender === true);
  const ids = new Set(
    activeRows.filter((r) => r.job !== "bar_staff" || hasBarFlag).map((r) => r.business_id),
  );
  return all.filter((b) => ids.has(b.id));
}

/** Address parameter that picks the bar on the owner's bar pages. */
export const ADMIN_BAR_PARAM = "bar";

/**
 * Owner bar pages show one bar at a time, picked in the page address
 * (?bar=<slug>). Anything unknown, or a business that is not a bar, falls back
 * to Flames Lounge, so the owner never sees two bars mixed together.
 */
export function pickAdminBar(all: Business[], slug: string | undefined | null): { business: Business | null; bars: Business[] } {
  const bars = all.filter((b) => b.kind === "bar").sort((a, b) => a.sortOrder - b.sortOrder);
  const business = bars.find((b) => b.slug === slug) ?? bars.find((b) => b.id === FLAMES_LOUNGE_ID) ?? bars[0] ?? null;
  return { business, bars };
}

/** A link to an owner bar page for one bar, keeping any other address values. */
export function adminBarHref(path: string, bar: Pick<Business, "slug">, extra: Record<string, string | undefined> = {}): string {
  const params = new URLSearchParams();
  params.set(ADMIN_BAR_PARAM, bar.slug);
  for (const [k, v] of Object.entries(extra)) if (v) params.set(k, v);
  return `${path}?${params.toString()}`;
}
