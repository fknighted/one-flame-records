"use server";

import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { getBarFormAccess, requireBusinessAccess } from "@/lib/business";

export type ActionState = { error: string } | null;

/** A regular belongs to one business; changing it needs access to that business. */
async function requireRegularAccess(id: string) {
  const { data: regular } = await createServiceClient().from("bar_regulars").select("business_id").eq("id", id).single();
  if (!regular) throw new Error("Regular not found");
  return (await requireBusinessAccess(regular.business_id)).business;
}

export async function createRegular(
  businessId: string,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const access = await getBarFormAccess(businessId);
  if ("error" in access) return access;
  const { business } = access;
  const name  = (formData.get("name") as string)?.trim();
  const phone = (formData.get("phone") as string)?.trim() || null;
  const notes = (formData.get("notes") as string)?.trim() || null;

  if (!name) return { error: "Name is required." };

  const supabase = createServiceClient();
  const { error } = await supabase.from("bar_regulars").insert({ name, phone, notes, business_id: business.id });
  if (error) return { error: `Failed to save: ${error.message}` };

  revalidatePath("/bar/regulars");
  return null;
}

export async function updateRegular(
  id: string,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const business = await requireRegularAccess(id);
  const name  = (formData.get("name") as string)?.trim();
  const phone = (formData.get("phone") as string)?.trim() || null;
  const notes = (formData.get("notes") as string)?.trim() || null;

  if (!name) return { error: "Name is required." };

  const supabase = createServiceClient();
  const { error } = await supabase.from("bar_regulars").update({ name, phone, notes }).eq("id", id).eq("business_id", business.id);
  if (error) return { error: `Failed to update: ${error.message}` };

  revalidatePath("/bar/regulars");
  return null;
}

export async function deleteRegular(id: string): Promise<ActionState> {
  const business = await requireRegularAccess(id);
  const supabase = createServiceClient();
  const { error } = await supabase.from("bar_regulars").delete().eq("id", id).eq("business_id", business.id);
  if (error) return { error: `Failed to delete: ${error.message}` };
  revalidatePath("/bar/regulars");
  return null;
}
