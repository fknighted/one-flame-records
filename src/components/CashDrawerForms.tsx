"use client";

import { useActionState, useState } from "react";
import { useRetryableAction } from "@/lib/retryable-action";
import { CASH_MOVEMENT_HINTS, CASH_MOVEMENT_KINDS, CASH_MOVEMENT_LABELS, formatJ, type CashMovementKind } from "@/lib/cash";

type State = { error: string } | { ok: string } | null;
type Action = (prev: State, data: FormData) => Promise<State>;

function Message({ state }: { state: State }) {
  if (!state) return null;
  return "error" in state
    ? <p role="alert" className="studio-error">{state.error}</p>
    : <p role="status" className="studio-success">{state.ok}</p>;
}

/** Opening float. One request number per attempt: a repeated tap saves once. */
export function OpenDayForm({ action, tradingDate, suggested }: { action: Action; tradingDate: string; suggested: number | null }) {
  const [state, formAction, pending] = useActionState<State, FormData>(useRetryableAction(action), null);
  return (
    <form action={formAction} className="studio-card space-y-3">
      <h2 className="studio-section-title">Opening float</h2>
      <p className="text-[14px] text-muted">The cash in the drawer when the day starts. It is not income.</p>
      <Message state={state} />
      <input type="hidden" name="trading_date" value={tradingDate} />
      <div>
        <label htmlFor="float-amount" className="studio-field-label">Cash in the drawer now (J$)</label>
        <input id="float-amount" name="amount" inputMode="numeric" defaultValue={suggested ?? ""} required className="studio-field" />
        {suggested != null && <p className="text-[13px] text-muted mt-1">Suggested: last counted closing cash, {formatJ(suggested)}.</p>}
      </div>
      <div>
        <label htmlFor="float-note" className="studio-field-label">Note (optional)</label>
        <input id="float-note" name="note" maxLength={500} className="studio-field" />
      </div>
      <button type="submit" disabled={pending} className="studio-btn studio-btn-primary w-full">{pending ? "Saving…" : "Save opening float"}</button>
    </form>
  );
}

/** Cash taken out or put in: expense, supplies, owner handover, tips paid out, other, cash added. */
export function MovementForm({ action, tradingDate }: { action: Action; tradingDate: string }) {
  const [kind, setKind] = useState<CashMovementKind>("expense");
  const submit = useRetryableAction(action);
  const [state, formAction, pending] = useActionState<State, FormData>(async (prev, data) => {
    const result = await submit(prev, data);
    if (result && "ok" in result) (document.getElementById("cash-move-form") as HTMLFormElement | null)?.reset();
    return result;
  }, null);
  return (
    <form id="cash-move-form" action={formAction} className="studio-card space-y-3">
      <h2 className="studio-section-title">Cash in or out of the drawer</h2>
      <Message state={state} />
      <input type="hidden" name="trading_date" value={tradingDate} />
      <div>
        <label htmlFor="cash-kind" className="studio-field-label">What is it?</label>
        <select id="cash-kind" name="kind" value={kind} onChange={(e) => setKind(e.target.value as CashMovementKind)} className="studio-field">
          {CASH_MOVEMENT_KINDS.map((k) => <option key={k} value={k}>{CASH_MOVEMENT_LABELS[k]}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="cash-amount" className="studio-field-label">Amount (J$, whole dollars)</label>
        <input id="cash-amount" name="amount" inputMode="numeric" required className="studio-field" />
      </div>
      <div>
        <label htmlFor="cash-reason" className="studio-field-label">Reason *</label>
        <input id="cash-reason" name="reason" required minLength={3} maxLength={500} placeholder={CASH_MOVEMENT_HINTS[kind]} className="studio-field" />
      </div>
      <button type="submit" disabled={pending} className="studio-btn studio-btn-primary w-full">
        {pending ? "Saving…" : kind === "cash_added" ? "Save cash added" : "Save cash taken out"}
      </button>
    </form>
  );
}

/** Cancel an entry made in error. It stays listed, marked cancelled, with who and why. */
export function CancelMovementForm({ action, movementId }: { action: Action; movementId: string }) {
  const [state, formAction, pending] = useActionState<State, FormData>(action, null);
  const [open, setOpen] = useState(false);
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="studio-btn studio-btn-secondary studio-btn-sm">Cancel entry</button>;
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="movement_id" value={movementId} />
      <label className="sr-only" htmlFor={`cancel-${movementId}`}>Why cancel?</label>
      <input id={`cancel-${movementId}`} name="reason" required minLength={3} maxLength={500} placeholder="Why cancel? e.g. entered twice" className="studio-field !min-h-[44px] flex-1" />
      <button type="submit" disabled={pending} className="studio-btn studio-btn-danger studio-btn-sm">{pending ? "…" : "Confirm cancel"}</button>
      <Message state={state} />
    </form>
  );
}

export function CorrectFloatForm({ action, cashDayId, current }: { action: Action; cashDayId: string; current: number }) {
  const [state, formAction, pending] = useActionState<State, FormData>(action, null);
  return (
    <details className="text-[14px]">
      <summary className="studio-link cursor-pointer min-h-[44px] inline-flex items-center">Correct the opening float</summary>
      <form action={formAction} className="mt-2 space-y-2">
        <Message state={state} />
        <input type="hidden" name="cash_day_id" value={cashDayId} />
        <label htmlFor="fix-float" className="studio-field-label">Correct float (J$)</label>
        <input id="fix-float" name="amount" inputMode="numeric" defaultValue={current} required className="studio-field" />
        <label htmlFor="fix-float-reason" className="studio-field-label">Why? *</label>
        <input id="fix-float-reason" name="reason" required minLength={3} maxLength={500} className="studio-field" />
        <button type="submit" disabled={pending} className="studio-btn studio-btn-secondary studio-btn-sm">{pending ? "Saving…" : "Save correction"}</button>
      </form>
    </details>
  );
}

/** Closing count. After it is saved the day is closed; only the owner can reopen it. */
export function CountForm({ action, tradingDate }: { action: Action; tradingDate: string }) {
  const [state, formAction, pending] = useActionState<State, FormData>(useRetryableAction(action), null);
  return (
    <form action={formAction} className="studio-card space-y-3">
      <h2 className="studio-section-title">Count the drawer and close the day</h2>
      <p className="text-[14px] text-muted">Count every note and coin in the drawer, including cash tips not yet paid out. After saving, the day is closed and only the owner can reopen it.</p>
      <Message state={state} />
      <input type="hidden" name="trading_date" value={tradingDate} />
      <div>
        <label htmlFor="count-amount" className="studio-field-label">Counted cash (J$)</label>
        <input id="count-amount" name="amount" inputMode="numeric" required className="studio-field" />
      </div>
      <div>
        <label htmlFor="count-note" className="studio-field-label">Note (optional, e.g. why it is short)</label>
        <input id="count-note" name="note" maxLength={500} className="studio-field" />
      </div>
      <button type="submit" disabled={pending} className="studio-btn studio-btn-primary w-full">{pending ? "Saving…" : "Save count and close the day"}</button>
    </form>
  );
}

/** Owner only: reopen a counted day, with a reason. The old count is kept. */
export function ReopenDayForm({ action, businessId, tradingDate }: { action: Action; businessId: string; tradingDate: string }) {
  const [state, formAction, pending] = useActionState<State, FormData>(action, null);
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      <Message state={state} />
      <input type="hidden" name="business_id" value={businessId} />
      <input type="hidden" name="trading_date" value={tradingDate} />
      <label className="sr-only" htmlFor={`reopen-${businessId}-${tradingDate}`}>Why reopen?</label>
      <input id={`reopen-${businessId}-${tradingDate}`} name="reason" required minLength={3} maxLength={500} placeholder="Why reopen? e.g. expense left out" className="studio-field !min-h-[44px] flex-1" />
      <button type="submit" disabled={pending} className="studio-btn studio-btn-secondary studio-btn-sm">{pending ? "…" : "Reopen day"}</button>
    </form>
  );
}
