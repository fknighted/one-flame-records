import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentBusiness } from "@/lib/business";
import InkShell from "@/components/InkShell";
import "@/app/studio.css";
import type { Metadata } from "next";

export const metadata: Metadata = { title: { absolute: "Petttrice Hair Care" } };

/**
 * Petttrice Hair Care till. Open only to the owner and people with an active
 * stylist row at the salon; bar access never grants it. No bar products or
 * gaming appear here.
 */
export default async function SalonLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const salon = await getCurrentBusiness("salon");
  if (!salon?.current) redirect("/login");
  const hasBar = !salon.access.isAdmin && salon.access.businesses.some((b) => b.kind === "bar");

  return (
    <InkShell
      displayName={user.email ?? "Salon"}
      mode="salon"
      business={salon.current}
      otherArea={hasBar ? { href: "/bar", label: "Bar POS →" } : null}
    >
      <div className="p-4 sm:p-6 lg:p-8">{children}</div>
    </InkShell>
  );
}
