"use server";
import { createClient } from "@/lib/supabase/server";

/** The signed-in account determines its destination; link parameters never do. */
export async function passwordSetupDestination(): Promise<string> {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return "/login";
  const { data: profile } = await supabase.from("profiles").select("role, is_bartender").eq("id", user.id).single();
  if (profile?.role === "admin") return "/admin";
  if (profile?.role === "bartender" || (profile?.role === "artist" && profile.is_bartender)) return "/bar";
  if (profile?.role === "staff") return "/salon";
  if (profile?.role === "partner") return "/flames-partner/dashboard";
  if (profile?.role === "artist") return "/portal";
  return "/login";
}
