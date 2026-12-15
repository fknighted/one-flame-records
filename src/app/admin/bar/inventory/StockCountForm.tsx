"use client";

import { useActionState } from "react";
import { updateStock } from "./actions";

export default function StockCountForm({ businessId, itemId, name, stock, version }: {
  businessId: string;
  itemId: string;
  name: string;
  stock: number | null;
  version: string;
}) {
  const [result, submit, pending] = useActionState(updateStock.bind(null, businessId, itemId, version), null);
  return (
    <form action={submit}>
      <div className="flex items-center justify-end gap-2">
        <input key={version} name="qty" type="number" min="0" max="2147483647" step="1" required
          defaultValue={stock ?? ""} placeholder="—" aria-label={`Stock count for ${name}`}
          className="studio-field w-20 text-right" />
        <button type="submit" disabled={pending} className="studio-btn studio-btn-secondary studio-btn-sm">
          {pending ? "Saving…" : "Set"}
        </button>
      </div>
      {result && ("error" in result
        ? <p role="alert" className="studio-error">{result.error}</p>
        : <p role="status" className="studio-hint">{result.ok}</p>)}
    </form>
  );
}
