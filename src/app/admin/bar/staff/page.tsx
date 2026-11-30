import InviteBartenderForm from "./InviteBartenderForm";
import PromoteBartenderForm from "./PromoteBartenderForm";
import RevokeBarAccessButton from "./RevokeBarAccessButton";
import DeactivateButton from "./DeactivateButton";
import ReactivateButton from "./ReactivateButton";
import ResendInviteButton from "./ResendInviteButton";
import BarAccessControls from "./BarAccessControls";
import { createServiceClient } from "@/lib/supabase/server";

export default async function BarStaffPage() {
  const supabase = createServiceClient();

  // Fetch both dedicated bartenders AND artists granted bar access
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, role, is_bartender, created_at")
    .or("role.eq.bartender,is_bartender.eq.true")
    .order("created_at");

  const [{ data: bars }, { data: accessRows }] = await Promise.all([
    supabase.from("businesses").select("id, name").eq("kind", "bar").order("sort_order"),
    supabase.from("business_staff").select("user_id, business_id, is_active").eq("job", "bar_staff"),
  ]);
  const activeAt = (userId: string, businessId: string) =>
    (accessRows ?? []).some((r) => r.user_id === userId && r.business_id === businessId && r.is_active);

  const staff = await Promise.all(
    (profiles ?? []).map(async (p) => {
      const { data: { user } } = await supabase.auth.admin.getUserById(p.id);
      return {
        ...p,
        email: user?.email ?? "—",
        banned: !!user?.banned_until && new Date(user.banned_until) > new Date(),
        isDualAccess: p.role !== "bartender" && p.is_bartender,
      };
    })
  );

  return (
    <div className="space-y-10 max-w-2xl">
      <div>
        <p className="studio-label mb-1">Bar</p>
        <h1 className="studio-page-title">Bar Staff</h1>
      </div>

      {/* Staff list */}
      <section className="space-y-3">
        <h2 className="studio-label">Current Bar Staff</h2>
        {!staff.length ? (
          <p className="text-[15px] text-muted">No bar staff yet. Invite or promote someone below.</p>
        ) : (
          <div className="studio-card p-0 divide-y divide-line">
            {staff.map((b) => (
              <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[15px] text-paper [overflow-wrap:anywhere]">{b.email}</p>
                    {b.isDualAccess && (
                      <span className="studio-chip studio-chip-ok">
                        Artist + Bar
                      </span>
                    )}
                    {b.banned && (
                      <span className="studio-chip studio-chip-bad">
                        Deactivated
                      </span>
                    )}
                  </div>
                  <p className="text-[13px] text-muted mt-0.5">
                    Added {new Date(b.created_at).toLocaleDateString()}
                  </p>
                  <div className="mt-2 space-y-2">
                    {(bars ?? []).map((bar) => (
                      <BarAccessControls key={bar.id} userId={b.id} businessId={bar.id} businessName={bar.name} active={activeAt(b.id, bar.id)} />
                    ))}
                  </div>
                </div>

                {b.isDualAccess ? (
                  <RevokeBarAccessButton userId={b.id} email={b.email} />
                ) : b.banned ? (
                  <ReactivateButton userId={b.id} email={b.email} />
                ) : (
                  <div className="flex flex-col items-end gap-2">
                    <DeactivateButton userId={b.id} email={b.email} />
                    <ResendInviteButton email={b.email} />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Promote an existing artist to bar access */}
      <section className="space-y-4">
        <h2 className="studio-section-title pb-2 border-b border-line">
          Promote Existing Artist or Salon Staff
        </h2>
        <p className="text-[15px] text-muted">
          Enter the email of an artist or salon staff member already in the system to grant them bar access.
          Artists keep their artist portal; salon staff keep their salon access. Neither gains anything else.
        </p>
        <PromoteBartenderForm bars={bars ?? []} />
      </section>

      {/* Invite a brand-new bartender */}
      <section className="space-y-4">
        <h2 className="studio-section-title pb-2 border-b border-line">
          Invite New Bartender
        </h2>
        <InviteBartenderForm bars={bars ?? []} />
      </section>
    </div>
  );
}
