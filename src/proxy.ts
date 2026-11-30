import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

// Inline service client — avoids importing next/headers in Edge Runtime
function serviceClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

function roleHome(role: string | undefined): string {
  if (role === "admin")      return "/admin";
  if (role === "bartender")  return "/bar";
  if (role === "partner")    return "/flames-partner/dashboard";
  // Salon staff accounts: what they can open comes only from their business rows.
  if (role === "staff")      return "/salon";
  if (role === "artist")     return "/portal";
  // No profiles row or unrecognised role (including the retired "gamer" role) — send to login to break any redirect loop
  return "/login";
}

export async function proxy(request: NextRequest) {
  const { supabaseResponse, user, supabase } = await updateSession(request);
  const { pathname } = request.nextUrl;

  const isAdminRoute  = pathname.startsWith("/admin");
  const isPortalRoute = pathname.startsWith("/portal");
  const isBarRoute    = pathname.startsWith("/bar");
  const isSalonRoute  = pathname === "/salon" || pathname.startsWith("/salon/");

  if (!isAdminRoute && !isPortalRoute && !isBarRoute && !isSalonRoute) {
    return supabaseResponse;
  }

  if (!user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const { data: profile } = await serviceClient()
    .from("profiles")
    .select("role, is_bartender")
    .eq("id", user.id)
    .single();
  const role         = profile?.role as string | undefined;
  const isBartender  = role === "artist" && profile?.is_bartender === true;

  function redirect(path: string) {
    const url = request.nextUrl.clone();
    url.pathname = path;
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (role === "admin") {
    const { data: assurance, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error || !assurance) return redirect("/login");
    if (assurance.nextLevel === "aal2" && assurance.currentLevel !== "aal2") return redirect("/auth/mfa");
  }

  if (isAdminRoute  && role !== "admin")                                           return redirect(roleHome(role));
  if (isPortalRoute && role !== "artist")                                          return redirect(roleHome(role));
  if (isBarRoute    && role !== "admin" && role !== "bartender" && !isBartender)   return redirect(roleHome(role));
  if (isSalonRoute  && role !== "admin") {
    // Salon access is a separate active stylist row; bar access never grants it.
    const { count } = await serviceClient()
      .from("business_staff")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("job", "stylist")
      .eq("is_active", true);
    if (!count) return redirect(role === "staff" ? "/login" : roleHome(role));
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
