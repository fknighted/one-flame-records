"use client";

import { useActionState } from "react";
import { copyMenuItems } from "../actions";
import { formatJmd, CATEGORY_LABELS } from "@/lib/bar/pos";

export type CopyRow = {
  id: string;
  name: string;
  category: string;
  priceJmd: number;
  costJmd: number | null;
  tracked: boolean;
  isBottle: boolean;
  alreadyCopied: boolean;
};

export default function CopyItemsForm({
  sourceId,
  targetId,
  targetName,
  rows,
}: {
  sourceId: string;
  targetId: string;
  targetName: string;
  rows: CopyRow[];
}) {
  const [state, formAction, pending] = useActionState(copyMenuItems, null);
  const available = rows.filter((r) => !r.alreadyCopied).length;

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="source_id" value={sourceId} />
      <input type="hidden" name="target_id" value={targetId} />
      {state && "error" in state && <p role="alert" className="studio-error">{state.error}</p>}
      {state && "ok" in state && <p role="status" className="studio-card text-[15px]">{state.ok}</p>}

      {!rows.length ? (
        <div className="studio-empty"><p className="studio-empty-body">No active items to copy.</p></div>
      ) : (
        <div className="studio-table-wrap">
          <table className="studio-table min-w-[620px]">
            <thead>
              <tr>
                <th><span className="sr-only">Copy</span></th>
                <th>Item</th>
                <th>Category</th>
                <th className="is-num">Starting price</th>
                <th className="is-num">Starting cost</th>
                <th>Stock at {targetName}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <label className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center">
                      <span className="sr-only">Copy {r.name}</span>
                      <input type="checkbox" name="item_id" value={r.id} disabled={r.alreadyCopied} className="h-5 w-5" />
                    </label>
                  </td>
                  <td className="font-semibold [overflow-wrap:anywhere]">
                    {r.name}
                    {r.isBottle && <p className="text-[13px] font-normal text-muted">Its stock item is copied with it.</p>}
                  </td>
                  <td className="text-muted">{CATEGORY_LABELS[r.category] ?? r.category}</td>
                  <td className="is-num"><span className="studio-money">{formatJmd(r.priceJmd)}</span></td>
                  <td className="is-num text-muted">{r.costJmd === null ? "—" : formatJmd(r.costJmd)}</td>
                  <td>
                    {r.alreadyCopied
                      ? <span className="studio-chip studio-chip-neutral">Already on the menu</span>
                      : <span className="text-muted">{r.tracked ? "Starts at 0" : "Not tracked"}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <button type="submit" disabled={pending || available === 0} className="studio-btn studio-btn-primary">
        {pending ? "Copying…" : `Copy ticked items to ${targetName}`}
      </button>
    </form>
  );
}
