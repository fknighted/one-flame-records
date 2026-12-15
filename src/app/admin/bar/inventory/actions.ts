"use server";

import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { requireAdmin, currentUserId } from "@/lib/auth";
import { applyStockPurchase } from "@/lib/bar/inventory";

export type ActionState = { error: string } | { ok: string } | null;

/**
 * Parse a whole-dollar money input. Money is whole JMD dollars (docs/decisions.md),
 * so a fractional amount is REJECTED rather than rounded — silently rounding is how
 * sub-dollar values got into the data in the first place. "250" and "250.00" are
 * both fine; "250.50" is not.
 */
function parseJmd(value: string | null): number | null {
  if (!value) return null;
  const dollars = Number(value);
  if (isNaN(dollars) || dollars < 0 || !Number.isInteger(dollars)) return null;
  return dollars;
}

/** Save a physical count only while the displayed inventory row is still current. */
export async function updateStock(
  businessId: string,
  itemId: string,
  displayedVersion: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const raw = formData.get("qty");
  if (typeof raw !== "string" || !/^\d+$/.test(raw) || Number(raw) > 2147483647) {
    return { error: "Enter a whole count from 0 to 2147483647." };
  }
  const { data, error } = await createServiceClient()
    .from("pos_items")
    .update({ stock_quantity: Number(raw) })
    .eq("business_id", businessId)
    .eq("id", itemId)
    .eq("updated_at", displayedVersion)
    .is("bottle_parent_id", null)
    .select("stock_quantity")
    .maybeSingle();
  if (error) return { error: "Could not confirm the saved count. Refresh and check the stock before trying again." };
  if (!data) return { error: "This item changed. Refresh and check the latest count before setting it again." };

  revalidatePath("/admin/bar/inventory");
  revalidatePath("/bar/inventory");
  return { ok: `Saved count: ${data.stock_quantity}.` };
}

/** Admin add-only stock purchase (same additive flow as the bartender path). */
export async function addStock(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin();

  const itemId = formData.get("item_id") as string;
  if (!itemId) return { error: "Invalid request." };

  const supabase = createServiceClient();
  const { data: item } = await supabase
    .from("pos_items")
    .select("id, name, bottle_group, bottle_yield")
    .eq("id", itemId)
    .single();
  if (!item) return { error: "Item not found." };

  const addedBy = await currentUserId();
  const isBottle = !!item.bottle_yield;
  const yieldOverride = parseInt(formData.get("bottle_yield") as string, 10);

  const result = isBottle
    ? await applyStockPurchase({
        itemId,
        requestId: String(formData.get("request_id") ?? ""),
        addedBy,
        mode: "bottle",
        containers: parseInt(formData.get("containers") as string, 10),
        containerCostJmd: parseJmd(formData.get("container_cost") as string) ?? NaN,
        bottleYield: Number.isInteger(yieldOverride) && yieldOverride > 0 ? yieldOverride : item.bottle_yield!,
      })
    : await applyStockPurchase({
        itemId,
        requestId: String(formData.get("request_id") ?? ""),
        addedBy,
        mode: "unit",
        quantity: parseInt(formData.get("quantity") as string, 10),
        unitCostJmd: parseJmd(formData.get("unit_cost") as string) ?? NaN,
      });

  if (!result.ok) return { error: result.error };

  revalidatePath("/admin/bar/inventory");
  return { ok: `Added ${result.quantityAdded} ${item.name} — stock now ${result.newStock}.` };
}
