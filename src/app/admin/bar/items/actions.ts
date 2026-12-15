"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServiceClient } from "@/lib/supabase/server";
import { requireAdmin, currentUserId } from "@/lib/auth";
import { adminBarHref } from "@/lib/business-choice";

export type ActionState = { error: string } | null;

/**
 * Parse a whole-dollar money input. Money is whole JMD dollars (docs/decisions.md),
 * so a fractional amount is REJECTED rather than rounded — silently rounding is how
 * sub-dollar values got into the data in the first place. "250" and "250.00" are
 * both fine; "250.50" is not.
 */
function parseJmd(value: string): number | null {
  const dollars = parseFloat(value);
  if (isNaN(dollars) || dollars < 0 || !Number.isInteger(dollars)) return null;
  return dollars;
}

type BarRow = { id: string; slug: string; name: string; kind: string; allows_gaming: boolean };

/** The bar a menu item belongs to, checked on the server. Game Time only where gaming is offered. */
async function loadBar(businessId: string | null | undefined): Promise<BarRow | null> {
  if (!businessId) return null;
  const { data } = await createServiceClient()
    .from("businesses").select("id, slug, name, kind, allows_gaming").eq("id", businessId).single();
  return data && data.kind === "bar" ? data : null;
}

export async function createMenuItem(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin();

  const name          = (formData.get("name") as string)?.trim();
  const category      = formData.get("category") as string;
  const priceStr      = formData.get("price") as string;
  const costStr       = formData.get("cost") as string;
  const description   = (formData.get("description") as string)?.trim() || null;
  const sortStr       = formData.get("sort_order") as string;
  const reorderStr    = formData.get("reorder_level") as string;
  const bottleGroup   = (formData.get("bottle_group") as string)?.trim() || null;
  const bottleYldStr  = formData.get("bottle_yield") as string;
  const menuSection   = (formData.get("menu_section") as string)?.trim() || null;

  if (!name)     return { error: "Name is required." };
  if (!category) return { error: "Category is required." };

  // The item belongs to the bar picked on the owner's page; the database checks it too.
  const bar = await loadBar(formData.get("business_id") as string);
  if (!bar) return { error: "Choose a bar for this item." };
  if (category === "game_time" && !bar.allows_gaming) return { error: `Gaming is not offered at ${bar.name}.` };

  const price_jmd   = parseJmd(priceStr);
  if (price_jmd === null) return { error: "Enter a valid whole-dollar price (e.g. 250)." };

  const cost_jmd    = costStr ? parseJmd(costStr) : null;
  const sort_order    = sortStr ? parseInt(sortStr, 10) : null;
  const reorder_level = reorderStr ? parseInt(reorderStr, 10) : null;
  const bottle_yield  = bottleYldStr ? parseInt(bottleYldStr, 10) : null;

  const supabase = createServiceClient();
  const { error } = await supabase.from("pos_items").insert({
    name,
    category,
    price_jmd,
    cost_jmd,
    description,
    sort_order,
    reorder_level,
    bottle_group: bottleGroup,
    bottle_yield,
    menu_section: menuSection,
    business_id: bar.id,
  });

  if (error) return { error: `Failed to create item: ${error.message}` };

  revalidatePath("/admin/bar/items");
  redirect(adminBarHref("/admin/bar/items", bar));
}

export async function updateMenuItem(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin();

  const id            = formData.get("id") as string;
  const name          = (formData.get("name") as string)?.trim();
  const category      = formData.get("category") as string;
  const priceStr      = formData.get("price") as string;
  const costStr       = formData.get("cost") as string;
  const description   = (formData.get("description") as string)?.trim() || null;
  const sortStr       = formData.get("sort_order") as string;
  const reorderStr    = formData.get("reorder_level") as string;
  const bottleGroup   = (formData.get("bottle_group") as string)?.trim() || null;
  const bottleYldStr  = formData.get("bottle_yield") as string;
  const menuSection   = (formData.get("menu_section") as string)?.trim() || null;
  const is_active     = formData.getAll("is_active").includes("true");

  if (!id)   return { error: "ID missing." };
  if (!name) return { error: "Name is required." };

  const price_jmd   = parseJmd(priceStr);
  if (price_jmd === null) return { error: "Enter a valid whole-dollar price (e.g. 250)." };

  const cost_jmd    = costStr ? parseJmd(costStr) : null;
  const sort_order    = sortStr ? parseInt(sortStr, 10) : null;
  const reorder_level = reorderStr ? parseInt(reorderStr, 10) : null;
  const bottle_yield  = bottleYldStr ? parseInt(bottleYldStr, 10) : null;

  const supabase = createServiceClient();
  // An item stays with its own bar; the business is never taken from the form.
  const { data: existing } = await supabase.from("pos_items").select("business_id").eq("id", id).single();
  const bar = await loadBar(existing?.business_id);
  if (!bar) return { error: "Item not found." };
  if (category === "game_time" && !bar.allows_gaming) return { error: `Gaming is not offered at ${bar.name}.` };

  const { error } = await supabase
    .from("pos_items")
    .update({ name, category, price_jmd, cost_jmd, description, sort_order, reorder_level, bottle_group: bottleGroup, bottle_yield, menu_section: menuSection, is_active })
    .eq("id", id);

  if (error) return { error: `Failed to update item: ${error.message}` };

  revalidatePath("/admin/bar/items");
  redirect(adminBarHref("/admin/bar/items", bar));
}

export async function deleteMenuItem(id: string): Promise<ActionState> {
  await requireAdmin();
  const supabase = createServiceClient();
  const { data, error } = await supabase.from("pos_items").delete().eq("id", id)
    .or("stock_quantity.is.null,stock_quantity.eq.0").select("id").maybeSingle();
  if (error?.code === "23503" || error?.code === "23001") {
    return { error: "This item has stock history, sales, or a linked bottle. To retire it, open Edit and switch off Active." };
  }
  if (error) return { error: "The item could not be deleted. Refresh the inventory and try again." };
  if (!data) return { error: "The item has stock on hand or is already gone. Refresh and check its count." };
  revalidatePath("/admin/bar/inventory");
  revalidatePath("/bar/inventory");
  revalidatePath("/admin/bar/items");
  return null;
}

export type CopyState = { error: string } | { ok: string } | null;

/**
 * Owner action: copy chosen menu items from one bar to another as a starting
 * point. Copies no stock (it starts at 0 or "not tracked"), tabs, sales,
 * restocks or regulars. Items already copied are skipped, so repeating it is safe.
 */
export async function copyMenuItems(_prev: CopyState, formData: FormData): Promise<CopyState> {
  await requireAdmin();
  const source = await loadBar(formData.get("source_id") as string);
  const target = await loadBar(formData.get("target_id") as string);
  if (!source || !target || source.id === target.id) return { error: "Choose two different bars." };
  const itemIds = formData.getAll("item_id").map(String).filter((v) => /^[a-f0-9-]{36}$/i.test(v));
  if (!itemIds.length) return { error: "Tick at least one item to copy." };

  const actor = await currentUserId();
  const { data: created, error } = await createServiceClient().rpc("bar_copy_items", {
    p_actor: actor ?? "", p_source: source.id, p_target: target.id, p_item_ids: itemIds,
  });
  if (error) return { error: `Copy failed: ${error.message}` };

  revalidatePath("/admin/bar/items");
  revalidatePath("/admin/bar/inventory");
  const n = created ?? 0;
  return { ok: n === 0
    ? `Nothing new to copy: those items are already on the ${target.name} menu.`
    : `Copied ${n} ${n === 1 ? "item" : "items"} to ${target.name}. Stock starts at 0; set prices and restock there.` };
}
