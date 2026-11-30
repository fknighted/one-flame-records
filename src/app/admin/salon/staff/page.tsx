import { createServiceClient } from "@/lib/supabase/server";
import { getAdminSalon } from "@/lib/business";
import BusinessBand from "@/components/BusinessBand";
import SalonActionForm from "../SalonActionForm";
import { addExistingToSalon, inviteSalonStaff, setSalonAccess } from "../actions";

export const dynamic = "force-dynamic";

/**
 * Owner: salon staff. Salon access is its own row, so giving it never gives
 * bar access, and the reverse. A bartender is added to the salon only here,
 * on purpose; a stylist is added to a bar only on the Bar Staff page.
 */
export default async function SalonStaffPage() {
  const { business } = await getAdminSalon();
  const service = createServiceClient();
  const { data: rows } = await service.from("business_staff")
    .select("user_id, display_name, is_active, deactivation_reason, created_at")
    .eq("business_id", business.id).eq("job", "stylist").order("created_at");
  const ids = (rows ?? []).map((r) => r.user_id);
  const [{ data: barRows }, people] = await Promise.all([
    ids.length ? service.from("business_staff").select("user_id").eq("job", "bar_staff").eq("is_active", true).in("user_id", ids) : Promise.resolve({ data: [] as { user_id: string }[] }),
    Promise.all(ids.map(async (id) => [id, (await service.auth.admin.getUserById(id)).data.user?.email ?? "—"] as const)),
  ]);
  const emails = new Map(people);
  const atBar = new Set((barRows ?? []).map((r) => r.user_id));

  return (
    <div className="space-y-10 max-w-2xl">
      <BusinessBand business={business} />
      <div>
        <p className="studio-label mb-1">Petttrice Hair Care</p>
        <h1 className="studio-page-title">Salon Staff</h1>
        <p className="text-[15px] text-muted mt-2">Each person has their own sign-in. Salon access does not give bar access, and bar access does not give salon access.</p>
      </div>

      <section className="space-y-3">
        <h2 className="studio-label">Current salon staff</h2>
        {!rows?.length ? <p className="text-[15px] text-muted">No salon staff yet. Invite someone below.</p> : (
          <div className="studio-card p-0 divide-y divide-line">
            {rows.map((r) => (
              <div key={r.user_id} className="space-y-2 px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[15px] text-paper">{r.display_name ?? "Unnamed"}</p>
                  <span className="text-[13px] text-muted [overflow-wrap:anywhere]">{emails.get(r.user_id)}</span>
                  {atBar.has(r.user_id) && <span className="studio-chip studio-chip-neutral">Also bar staff</span>}
                  {!r.is_active && <span className="studio-chip studio-chip-bad">No salon access</span>}
                </div>
                {!r.is_active && r.deactivation_reason && <p className="text-[13px] text-muted">Removed: {r.deactivation_reason}</p>}
                {r.is_active ? (
                  <SalonActionForm action={setSalonAccess} submitLabel="Remove salon access" danger className="flex flex-wrap items-end gap-2">
                    <input type="hidden" name="user_id" value={r.user_id} />
                    <input type="hidden" name="change" value="remove" />
                    <div className="min-w-[200px] flex-1">
                      <label htmlFor={`reason-${r.user_id}`} className="studio-field-label">Reason *</label>
                      <input id={`reason-${r.user_id}`} name="reason" required minLength={3} maxLength={500} className="studio-field" />
                    </div>
                  </SalonActionForm>
                ) : (
                  <SalonActionForm action={setSalonAccess} submitLabel="Give salon access back">
                    <input type="hidden" name="user_id" value={r.user_id} />
                    <input type="hidden" name="change" value="give" />
                  </SalonActionForm>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="studio-section-title pb-2 border-b border-line">Invite new salon staff</h2>
        <p className="text-[15px] text-muted">They get an email to set their own password, then open the salon till only.</p>
        <SalonActionForm action={inviteSalonStaff} submitLabel="Send invite">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div><label htmlFor="invite-name" className="studio-field-label">Name shown on the till *</label><input id="invite-name" name="name" required maxLength={100} className="studio-field" /></div>
            <div><label htmlFor="invite-email" className="studio-field-label">Email *</label><input id="invite-email" name="email" type="email" required className="studio-field" /></div>
          </div>
        </SalonActionForm>
      </section>

      <section className="space-y-4">
        <h2 className="studio-section-title pb-2 border-b border-line">Add an existing account</h2>
        <p className="text-[15px] text-muted">For someone who already signs in, such as a bartender who also does hair. Their bar access stays exactly as it is.</p>
        <SalonActionForm action={addExistingToSalon} submitLabel="Add to salon">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div><label htmlFor="existing-name" className="studio-field-label">Name shown on the till *</label><input id="existing-name" name="name" required maxLength={100} className="studio-field" /></div>
            <div><label htmlFor="existing-email" className="studio-field-label">Email *</label><input id="existing-email" name="email" type="email" required className="studio-field" /></div>
          </div>
        </SalonActionForm>
      </section>
    </div>
  );
}
