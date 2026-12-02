import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import {
  allowedBusinesses,
  businessCookieName,
  pickAdminBar,
  resolveCurrentBusiness,
  toBusiness,
  type Business,
  type BusinessKind,
} from "@/lib/business-choice";

/**
 * Server-side business access. Every bar read and write goes through these
 * helpers, because the bar pages use the service client, which skips the
 * database access rules. The database repeats the same checks.
 */
export type StaffAccess = { userId: string; isAdmin: boolean; businesses: Business[] };

/** The signed-in person and the businesses they may use, or null when signed out. */
export async function getStaffAccess(): Promise<StaffAccess | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const service = createServiceClient();
  const [{ data: profile }, { data: rows }, { data: all }] = await Promise.all([
    service.from("profiles").select("role, is_bartender").eq("id", user.id).single(),
    service.from("business_staff").select("business_id, job").eq("user_id", user.id).eq("is_active", true),
    service.from("businesses").select("id, slug, name, kind, allows_gaming, accent_color, day_end_hour, sort_order").order("sort_order"),
  ]);
  const isAdmin = profile?.role === "admin";
  // The owner keeps the second sign-in step everywhere.
  if (isAdmin) await requireAdmin();
  return {
    userId: user.id,
    isAdmin,
    businesses: allowedBusinesses((all ?? []).map(toBusiness), profile ?? null, rows ?? []),
  };
}

/**
 * Require access to one business, taken from the record being read or
 * changed (never from the browser). Throws "Forbidden" otherwise.
 */
export async function requireBusinessAccess(businessId: string | null | undefined): Promise<{ userId: string; business: Business }> {
  const access = await getStaffAccess();
  if (!access) throw new Error("Unauthorized");
  const business = access.businesses.find((b) => b.id === businessId);
  if (!business) throw new Error("Forbidden");
  return { userId: access.userId, business };
}

/** The current business of one kind for this device, without redirecting. */
export async function getCurrentBusiness(kind: BusinessKind): Promise<{ access: StaffAccess; current: Business | null; choices: Business[] } | null> {
  const access = await getStaffAccess();
  if (!access) return null;
  const remembered = (await cookies()).get(businessCookieName(kind))?.value;
  return { access, ...resolveCurrentBusiness(access.businesses, remembered, kind) };
}

/**
 * For bar pages and actions that create records: the bar this device is
 * working in. Sends the person to the business chooser when none is chosen
 * (or the remembered one is no longer allowed).
 */
export async function requireBarAccess(): Promise<{ userId: string; business: Business; choices: Business[] }> {
  const result = await getCurrentBusiness("bar");
  if (!result) throw new Error("Unauthorized");
  if (!result.current) redirect("/bar/business");
  return { userId: result.access.userId, business: result.current, choices: result.choices };
}

/**
 * New-record forms are bound on the server to the bar shown when rendered.
 * A different tab may change the shared device cookie before submission.
 * Recheck both membership and the current selection, refusing stale forms
 * rather than silently filing a transaction at a different bar.
 */
export async function getBarFormAccess(businessId: unknown): Promise<
  { userId: string; isAdmin: boolean; business: Business } | { error: string }
> {
  if (typeof businessId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(businessId)) {
    return { error: "Refresh this page before saving." };
  }
  const result = await getCurrentBusiness("bar");
  if (!result) throw new Error("Unauthorized");
  const business = result.choices.find((bar) => bar.id === businessId);
  if (!business) throw new Error("Forbidden");
  if (result.current?.id !== business.id) {
    return { error: "The selected bar has changed. Refresh this page before saving." };
  }
  return { userId: result.access.userId, isAdmin: result.access.isAdmin, business };
}

/** Remember a business on this device after checking the person may use it. */
export async function rememberBusiness(businessId: string, kind: BusinessKind): Promise<Business> {
  const { business } = await requireBusinessAccess(businessId);
  if (business.kind !== kind) throw new Error("Forbidden");
  (await cookies()).set(businessCookieName(kind), business.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return business;
}

/**
 * Owner bar pages (/admin/bar/*): requires the owner, then returns the bar
 * picked in the address (Flames Lounge by default) and every bar for the picker.
 */
export async function getAdminBar(slug: string | undefined | null): Promise<{ business: Business; bars: Business[] }> {
  await requireAdmin();
  const { data } = await createServiceClient()
    .from("businesses")
    .select("id, slug, name, kind, allows_gaming, accent_color, day_end_hour, sort_order")
    .order("sort_order");
  const { business, bars } = pickAdminBar((data ?? []).map(toBusiness), slug);
  if (!business) throw new Error("No bars are set up");
  return { business, bars };
}

/**
 * For salon pages and actions: the salon this person works at. Access comes
 * only from an active stylist row (or being the owner); a bar row never
 * gives salon access. There is one salon, so no chooser is needed; if a
 * second salon is ever added, the person must have a remembered choice.
 */
export async function requireSalonAccess(): Promise<{ userId: string; isAdmin: boolean; business: Business; hasBarAccess: boolean }> {
  const result = await getCurrentBusiness("salon");
  if (!result) throw new Error("Unauthorized");
  if (!result.current) throw new Error("Forbidden");
  return {
    userId: result.access.userId,
    isAdmin: result.access.isAdmin,
    business: result.current,
    hasBarAccess: result.access.businesses.some((b) => b.kind === "bar"),
  };
}

/** Owner salon pages (/admin/salon/*): requires the owner, then returns the salon. */
export async function getAdminSalon(): Promise<{ userId: string; business: Business }> {
  await requireAdmin();
  const access = await getStaffAccess();
  const business = access?.businesses.find((b) => b.kind === "salon");
  if (!access || !business) throw new Error("No salon is set up");
  return { userId: access.userId, business };
}

/** Owner report pages (/admin/reports/*): requires the owner, then returns every business. */
export async function getAdminBusinesses(): Promise<{ userId: string; businesses: Business[] }> {
  await requireAdmin();
  const access = await getStaffAccess();
  if (!access?.isAdmin) throw new Error("Forbidden");
  const { data } = await createServiceClient()
    .from("businesses")
    .select("id, slug, name, kind, allows_gaming, accent_color, day_end_hour, sort_order")
    .order("sort_order");
  return { userId: access.userId, businesses: (data ?? []).map(toBusiness) };
}
