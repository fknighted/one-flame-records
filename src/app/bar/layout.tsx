import { redirect } from "next/navigation";
import { createServiceClient } from "@/lib/supabase/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentBusiness } from "@/lib/business";
import InkShell from "@/components/InkShell";
import "@/app/studio.css";

export default async function BarLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const serviceClient = createServiceClient();
  const { data: profile } = await serviceClient
    .from("profiles")
    .select("role, is_bartender")
    .eq("id", user.id)
    .single();

  if (!profile || (profile.role !== "bartender" && profile.role !== "admin" && !profile.is_bartender)) {
    redirect("/login");
  }

  // The band shows which bar this device is working for. Pages re-check access.
  const bar = await getCurrentBusiness("bar");

  return (
    <InkShell
      displayName={user.email ?? "Bartender"}
      mode="bar"
      business={bar?.current ?? null}
      canSwitchBusiness={(bar?.choices.length ?? 0) > 1}
      otherArea={profile.role !== "admin" && bar?.access.businesses.some((b) => b.kind === "salon") ? { href: "/salon", label: "Salon →" } : null}
    >
      <div className="p-4 sm:p-6 lg:p-8">{children}</div>
    </InkShell>
  );
}
