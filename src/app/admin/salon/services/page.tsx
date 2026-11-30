import { createServiceClient } from "@/lib/supabase/server";
import { getAdminSalon } from "@/lib/business";
import BusinessBand from "@/components/BusinessBand";
import SalonActionForm from "../SalonActionForm";
import { saveSalonService } from "../actions";
import { formatJmdWhole } from "@/lib/salon";

export const dynamic = "force-dynamic";

type Service = { id: string; kind: string; name: string; description: string | null; price_jmd: number; is_active: boolean; sort_order: number };

function ServiceFields({ s }: { s?: Service }) {
  const p = s?.id ?? "new";
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {s && <input type="hidden" name="id" value={s.id} />}
      <div>
        <label htmlFor={`name-${p}`} className="studio-field-label">Name *</label>
        <input id={`name-${p}`} name="name" required maxLength={120} defaultValue={s?.name} className="studio-field" />
      </div>
      <div>
        <label htmlFor={`kind-${p}`} className="studio-field-label">Type</label>
        <select id={`kind-${p}`} name="kind" defaultValue={s?.kind ?? "service"} className="studio-field">
          <option value="service">Service</option>
          <option value="hairstyle">Hairstyle</option>
        </select>
      </div>
      <div>
        <label htmlFor={`price-${p}`} className="studio-field-label">Price (J$, whole dollars) *</label>
        <input id={`price-${p}`} name="price" required inputMode="numeric" defaultValue={s?.price_jmd} className="studio-field" />
      </div>
      <div>
        <label htmlFor={`sort-${p}`} className="studio-field-label">Order on the till</label>
        <input id={`sort-${p}`} name="sort_order" inputMode="numeric" defaultValue={s?.sort_order ?? 0} className="studio-field" />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor={`desc-${p}`} className="studio-field-label">Description</label>
        <input id={`desc-${p}`} name="description" maxLength={500} defaultValue={s?.description ?? ""} className="studio-field" />
      </div>
      {s && (
        <>
          <label className="flex min-h-[44px] items-center gap-3 text-[15px]">
            <input type="checkbox" name="is_active" defaultChecked={s.is_active} className="h-5 w-5" /> Offered (untick to deactivate)
          </label>
          <div>
            <label htmlFor={`reason-${p}`} className="studio-field-label">Reason (needed for a price change or deactivation)</label>
            <input id={`reason-${p}`} name="reason" maxLength={500} className="studio-field" />
          </div>
        </>
      )}
    </div>
  );
}

/** Owner: the salon price list. Services with payments are deactivated, never deleted; old payments keep their price. */
export default async function SalonServicesPage() {
  const { business } = await getAdminSalon();
  const { data } = await createServiceClient().from("salon_services")
    .select("id, kind, name, description, price_jmd, is_active, sort_order")
    .eq("business_id", business.id).order("is_active", { ascending: false }).order("sort_order").order("name");
  const services = (data ?? []) as Service[];

  return (
    <div className="space-y-8 max-w-3xl">
      <BusinessBand business={business} />
      <div>
        <p className="studio-label mb-1">Petttrice Hair Care</p>
        <h1 className="studio-page-title">Services &amp; Styles</h1>
        <p className="text-[15px] text-muted mt-2">Changing a price affects new payments only. Every change is logged with who, when and why.</p>
      </div>

      <section className="space-y-3">
        <h2 className="studio-section-title pb-2 border-b border-line">Add a service or hairstyle</h2>
        <SalonActionForm action={saveSalonService} submitLabel="Add to price list"><ServiceFields /></SalonActionForm>
      </section>

      <section className="space-y-3">
        <h2 className="studio-section-title pb-2 border-b border-line">Price list</h2>
        {!services.length && <p className="text-[15px] text-muted">Nothing on the price list yet.</p>}
        {services.map((s) => (
          <details key={s.id} className="studio-card">
            <summary className="flex min-h-[44px] cursor-pointer flex-wrap items-center justify-between gap-2">
              <span className="text-[15px] text-paper">{s.name} <span className="text-muted">· {s.kind === "hairstyle" ? "Hairstyle" : "Service"}</span></span>
              <span className="flex items-center gap-2">
                <span className="studio-money">{formatJmdWhole(s.price_jmd)}</span>
                {!s.is_active && <span className="studio-chip studio-chip-bad">Not offered</span>}
              </span>
            </summary>
            <div className="mt-4">
              <SalonActionForm action={saveSalonService} submitLabel="Save changes"><ServiceFields s={s} /></SalonActionForm>
            </div>
          </details>
        ))}
      </section>
    </div>
  );
}
