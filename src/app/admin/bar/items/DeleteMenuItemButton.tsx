"use client";

import { useState, useTransition } from "react";
import { deleteMenuItem } from "./actions";

export default function DeleteMenuItemButton({ id, name }: { id: string; name: string }) {
  const [pending, startTransition] = useTransition();

  const [error, setError] = useState<string | null>(null);

  return (
    <div>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!confirm(`Delete "${name}"?`)) return;
          startTransition(async () => {
            const result = await deleteMenuItem(id);
            setError(result?.error ?? null);
          });
        }}
        className="studio-btn studio-btn-danger studio-btn-sm"
      >
        {pending ? "…" : "Delete"}
      </button>
      {error && <p role="alert" className="studio-error">{error}</p>}
    </div>
  );
}
