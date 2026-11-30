import { createServiceClient } from "@/lib/supabase/server";
import { requireSalonAccess } from "@/lib/business";
import SalonPaymentForm from "./SalonPaymentForm";

export const dynamic = "force-dynamic";

export default async function SalonTillPage() {
  const { business } = await requireSalonAccess();
  const service = createServiceClient();
  const [{ data: services }, { data: stylists }] = await Promise.all([
    service.from("salon_services").select("id, name, kind, price_jmd")
      .eq("business_id", business.id).eq("is_active", true).order("sort_order").order("name"),
    service.from("business_staff").select("user_id, display_name")
      .eq("business_id", business.id).eq("job", "stylist").eq("is_active", true).order("display_name"),
  ]);

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <p className="studio-label mb-1">{business.name}</p>
        <h1 className="studio-page-title">Take a payment</h1>
        <p className="text-[15px] text-muted mt-2">
          For a finished service, paid in full. Choose the service, the stylist, check the amount, then cash or bank transfer.
        </p>
      </div>
      <SalonPaymentForm
        services={(services ?? []).map((s) => ({ id: s.id, name: s.name, kind: s.kind, price: s.price_jmd }))}
        stylists={(stylists ?? []).map((s, i) => ({ id: s.user_id, name: s.display_name ?? `Stylist ${i + 1}` }))}
      />
    </div>
  );
}
