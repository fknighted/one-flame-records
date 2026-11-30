"use client";

import { useActionState, useState } from "react";
import { setBarAccess, type ActionState } from "./actions";

/** Give or remove one person's access to one bar. Removing asks for a reason. */
export default function BarAccessControls({
  userId,
  businessId,
  businessName,
  active,
}: {
  userId: string;
  businessId: string;
  businessName: string;
  active: boolean;
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(setBarAccess, null);
  const [removing, setRemoving] = useState(false);

  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="user_id" value={userId} />
      <input type="hidden" name="business_id" value={businessId} />
      <span className={`studio-chip ${active ? "studio-chip-ok" : "studio-chip-neutral"}`}>
        {businessName}: {active ? "yes" : "no"}
      </span>
      {active ? (
        removing ? (
          <>
            <label className="sr-only" htmlFor={`reason-${userId}-${businessId}`}>Reason for removing {businessName}</label>
            <input
              id={`reason-${userId}-${businessId}`}
              name="reason"
              required
              minLength={3}
              maxLength={500}
              placeholder="Reason"
              className="studio-field !w-40"
            />
            <button type="submit" name="change" value="remove" disabled={pending} className="studio-btn studio-btn-danger studio-btn-sm">
              Remove from {businessName}
            </button>
            <button type="button" onClick={() => setRemoving(false)} className="studio-btn studio-btn-quiet studio-btn-sm">Cancel</button>
          </>
        ) : (
          <button type="button" onClick={() => setRemoving(true)} className="studio-btn studio-btn-quiet studio-btn-sm">
            Remove…
          </button>
        )
      ) : (
        <button type="submit" name="change" value="give" disabled={pending} className="studio-btn studio-btn-secondary studio-btn-sm">
          Give {businessName} access
        </button>
      )}
      {state?.error && <p role="alert" className="studio-error w-full">{state.error}</p>}
    </form>
  );
}
