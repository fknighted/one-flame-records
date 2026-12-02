import { requireBarAccess } from "@/lib/business";
import { createServiceClient } from "@/lib/supabase/server";
import { createRegular } from "./actions";
import RegularsClient from "./RegularsClient";

export default async function RegularsPage() {
  const { business } = await requireBarAccess();
  const supabase = createServiceClient();

  const { data: regulars } = await supabase
    .from("bar_regulars")
    .select("id, name, phone, notes")
    .eq("business_id", business.id)
    .order("name");

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="studio-page-title">{business.name} Regulars</h1>
      <RegularsClient regulars={regulars ?? []} createAction={createRegular.bind(null, business.id)} />
    </div>
  );
}
