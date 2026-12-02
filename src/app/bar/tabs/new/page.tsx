import { requireBarAccess } from "@/lib/business";
import { createServiceClient } from "@/lib/supabase/server";
import { openTab } from "./actions";
import OpenTabForm from "./OpenTabForm";

export default async function NewTabPage() {
  const { business } = await requireBarAccess();
  const supabase = createServiceClient();
  const { data: regulars } = await supabase
    .from("bar_regulars")
    .select("id, name, phone, notes")
    .eq("business_id", business.id)
    .order("name");

  return (
    <div className="max-w-sm mx-auto space-y-6">
      <div>
        <p className="text-[14px] mb-2">
          <a href="/bar" className="studio-link inline-flex min-h-[44px] items-center">← Tabs</a>
        </p>
        <h1 className="studio-page-title">Open Tab</h1>
        <p className="text-[15px] text-muted mt-1">At {business.name}</p>
      </div>
      <OpenTabForm regulars={regulars ?? []} businessName={business.name} action={openTab.bind(null, business.id)} />
    </div>
  );
}
