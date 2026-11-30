"use client";

import { useActionState } from "react";
import { useRetryableAction } from "@/lib/retryable-action";
import type { ActionState } from "./actions";

/** A small owner form with inline result messages. Each submission carries a request number. */
export default function SalonActionForm({
  action, submitLabel, children, className = "space-y-3", danger = false,
}: {
  action: (prev: ActionState, data: FormData) => Promise<ActionState>;
  submitLabel: string;
  children: React.ReactNode;
  className?: string;
  danger?: boolean;
}) {
  const [state, formAction, pending] = useActionState(useRetryableAction(action), null);
  return (
    <form action={formAction} className={className}>
      {state && "error" in state && <p role="alert" className="studio-error">{state.error}</p>}
      {state && "ok" in state && <p role="status" className="studio-success">{state.ok}</p>}
      {children}
      <button type="submit" disabled={pending} className={`studio-btn ${danger ? "studio-btn-danger" : "studio-btn-primary"}`}>
        {pending ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}
