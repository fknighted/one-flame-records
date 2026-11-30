import { redirect } from "next/navigation";
import { createServiceClient } from "@/lib/supabase/server";
import { getCurrentBusiness } from "@/lib/business";
import { chooseBarBusiness } from "./actions";

export default async function ChooseBarPage() {
  const bar = await getCurrentBusiness("bar");
  if (!bar) redirect("/login");
  const { current, choices } = bar;

  if (!choices.length) {
    return (
      <div className="studio-empty max-w-lg">
        <p className="studio-empty-title">No bar access</p>
        <p className="text-[15px] text-muted">Your account is not set up for any bar right now. Ask the owner to give you access.</p>
      </div>
    );
  }

  // Open tabs stay with their own business; switching never moves them.
  let openAtCurrent = 0;
  if (current) {
    const { count } = await createServiceClient()
      .from("pos_tabs")
      .select("id", { count: "exact", head: true })
      .eq("business_id", current.id)
      .in("status", ["open", "away"]);
    openAtCurrent = count ?? 0;
  }

  return (
    <div className="max-w-lg space-y-6">
      <div>
        <p className="studio-label mb-1">This device</p>
        <h1 className="studio-page-title">{current ? "Switch business" : "Choose your bar"}</h1>
        <p className="text-[15px] text-muted mt-2">
          This device remembers the bar you choose. Every sale is saved to the bar shown in the coloured band.
        </p>
      </div>

      {current && openAtCurrent > 0 && (
        <p role="status" className="studio-card text-[15px]">
          {current.name} has {openAtCurrent} open {openAtCurrent === 1 ? "tab" : "tabs"}. {openAtCurrent === 1 ? "It stays" : "They stay"} with {current.name} if you switch.
        </p>
      )}

      <ul className="space-y-2">
        {choices.map((b) => (
          <li key={b.id}>
            <form action={chooseBarBusiness}>
              <input type="hidden" name="business_id" value={b.id} />
              <button
                type="submit"
                className="studio-btn w-full !min-h-[56px] justify-between"
                style={{ borderLeft: `8px solid ${b.accentColor}` }}
                aria-current={current?.id === b.id ? "true" : undefined}
              >
                <span>Work at {b.name}</span>
                {current?.id === b.id && <span className="studio-chip studio-chip-ok">Current</span>}
              </button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
