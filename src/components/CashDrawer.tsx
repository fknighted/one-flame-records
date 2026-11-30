import Link from "next/link";
import type { ReactNode } from "react";
import type { CashDayView } from "@/lib/cash-data";
import { CASH_MOVEMENT_LABELS, differenceWords, formatJ, isCashMovementKind } from "@/lib/cash";
import { dayBoundaryWords, previousTradingDate, tradingDateLabel } from "@/lib/trading-day";
import { jamaicaDateTime } from "@/lib/bar/pos";
import { CancelMovementForm, CorrectFloatForm, CountForm, MovementForm, OpenDayForm } from "@/components/CashDrawerForms";

type State = { error: string } | { ok: string } | null;
type Action = (prev: State, data: FormData) => Promise<State>;
export type CashDrawerActions = { open: Action; move: Action; cancel: Action; correct: Action; count: Action };

function Line({ label, amount, sign, strong }: { label: string; amount: number; sign?: "+" | "−"; strong?: boolean }) {
  return (
    <div className={`flex justify-between items-baseline gap-3 ${strong ? "text-[17px] font-semibold text-paper border-t border-line pt-2" : "text-[15px]"}`}>
      <span className={strong ? "" : "text-muted"}>{sign ? `${sign} ` : ""}{label}</span>
      <span className="studio-figures">{formatJ(amount)}</span>
    </div>
  );
}

/**
 * One business's cash drawer for one trading day: opening float, cash in and
 * out, expected and counted cash, and the difference in plain words. Used by
 * the bar and salon cash screens; the business and day are already checked.
 */
export default function CashDrawer({ view, businessName, dayEndHour, tradingDate, today, basePath, actions, salesLabel, navigation, closedNote }: {
  view: CashDayView; businessName: string; dayEndHour: number; tradingDate: string; today: string; basePath: string;
  actions: CashDrawerActions; salesLabel: string; navigation?: ReactNode; closedNote?: ReactNode;
}) {
  const f = view.figures;
  const isToday = tradingDate === today;
  const standing = view.counts.find((c) => !c.reopenedAt) ?? null;
  const reopened = view.counts.filter((c) => c.reopenedAt);
  const collectedSinceCount = standing ? f.expected - standing.expected : 0;

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <p className="studio-label mb-1">{businessName}</p>
        <h1 className="studio-page-title">Cash drawer</h1>
        <p className="text-[15px] text-muted mt-2">
          Trading day {tradingDateLabel(tradingDate)} ({dayBoundaryWords(dayEndHour)}, Jamaica time).
        </p>
        {navigation ?? <div className="flex flex-wrap gap-2 mt-3">
          <Link href={basePath} aria-current={isToday ? "page" : undefined}
            className={`studio-btn studio-btn-sm ${isToday ? "studio-btn-primary" : "studio-btn-secondary"}`}>Today</Link>
          <Link href={`${basePath}?day=previous`} aria-current={!isToday ? "page" : undefined}
            className={`studio-btn studio-btn-sm ${!isToday ? "studio-btn-primary" : "studio-btn-secondary"}`}>
            Previous day ({tradingDateLabel(previousTradingDate(today))})
          </Link>
        </div>}
      </div>

      {!view.day ? (
        <OpenDayForm action={actions.open} tradingDate={tradingDate} suggested={view.suggestedFloat} />
      ) : (
        <section className="studio-card space-y-2" aria-labelledby="drawer-figures">
          <h2 id="drawer-figures" className="studio-section-title">What should be in the drawer</h2>
          <Line label="Opening float (not income)" amount={f.opening} />
          <Line label={salesLabel} amount={f.cashSales} sign="+" />
          {f.cashTips > 0 && <Line label="Cash tips" amount={f.cashTips} sign="+" />}
          {f.cashAdded > 0 && <Line label="Cash added" amount={f.cashAdded} sign="+" />}
          {f.expenses > 0 && <Line label="Cash expenses" amount={f.expenses} sign="−" />}
          {f.supplies > 0 && <Line label="Supplies bought from the till" amount={f.supplies} sign="−" />}
          {f.ownerHandover > 0 && <Line label="Handed to the owner" amount={f.ownerHandover} sign="−" />}
          {f.tipsPaidOut > 0 && <Line label="Tips paid out" amount={f.tipsPaidOut} sign="−" />}
          {f.otherRemoval > 0 && <Line label="Other cash taken out" amount={f.otherRemoval} sign="−" />}
          {f.cashRefunds > 0 && <Line label="Cash refunds" amount={f.cashRefunds} sign="−" />}
          <Line label="Expected in the drawer" amount={f.expected} strong />
          {standing && (
            <>
              <Line label={`Counted by ${standing.countedBy}`} amount={standing.counted} />
              <p className={`text-[18px] font-semibold ${standing.difference === 0 ? "text-paper" : "text-yellow"}`}>
                {differenceWords(standing.difference)}
                <span className="text-[14px] font-normal text-muted"> (counted minus expected at the count, {formatJ(standing.expected)})</span>
              </p>
              {standing.note && <p className="text-[14px] text-muted">Note: {standing.note}</p>}
              {collectedSinceCount !== 0 && (
                <p className="text-[14px] text-muted">
                  Since the count, the expected cash changed by {formatJ(collectedSinceCount)} (a payment after the count). The owner can reopen the day.
                </p>
              )}
            </>
          )}
          <p className="text-[13px] text-muted pt-1">
            Opened by {view.day.openedBy} at {jamaicaDateTime(view.day.openedAt)}.
            {view.day.correctedAt && ` Float corrected by ${view.day.correctedBy} (${view.day.correctionReason}).`}
          </p>
          {!standing && <CorrectFloatForm action={actions.correct} cashDayId={view.day.id} current={view.day.opening} />}
        </section>
      )}

      {view.day && !standing && <MovementForm action={actions.move} tradingDate={tradingDate} />}

      {view.movements.length > 0 && (
        <section className="space-y-2">
          <h2 className="studio-label">Cash in and out ({view.movements.length})</h2>
          <ul className="space-y-2">
            {view.movements.map((m) => (
              <li key={m.id} className={`studio-card !py-3 space-y-1 ${m.cancelledAt ? "opacity-60" : ""}`}>
                <div className="flex justify-between gap-3">
                  <span className="text-paper [overflow-wrap:anywhere]">
                    {isCashMovementKind(m.kind) ? CASH_MOVEMENT_LABELS[m.kind] : m.kind}: {m.reason}
                  </span>
                  <span className="studio-figures shrink-0">{m.kind === "cash_added" ? "+" : "−"} {formatJ(m.amount)}</span>
                </div>
                <p className="text-[13px] text-muted">{m.enteredBy}, {jamaicaDateTime(m.occurredAt)}</p>
                {m.cancelledAt
                  ? <p className="text-[13px] text-muted">Cancelled by {m.cancelledBy}: {m.cancelReason}</p>
                  : !standing && <CancelMovementForm action={actions.cancel} movementId={m.id} />}
              </li>
            ))}
          </ul>
        </section>
      )}

      {view.day && !standing && <CountForm action={actions.count} tradingDate={tradingDate} />}
      {standing && (closedNote ?? (
        <p className="studio-hint">This day is closed. Ask the owner to reopen it if something was left out.</p>
      ))}

      {reopened.length > 0 && (
        <section className="space-y-2">
          <h2 className="studio-label">Earlier counts, reopened by the owner</h2>
          <ul className="space-y-1 text-[14px] text-muted">
            {reopened.map((c) => (
              <li key={c.id}>
                {formatJ(c.counted)} counted by {c.countedBy} ({differenceWords(c.difference)}); reopened by {c.reopenedBy}: {c.reopenReason}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
