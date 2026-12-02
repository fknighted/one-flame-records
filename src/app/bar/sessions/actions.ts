"use server";

import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { getBarFormAccess, requireBusinessAccess } from "@/lib/business";

export type ActionState = { error: string } | null;

const DURATION_PRICE: Record<string, number> = {
  half_hour: 300,
  one_hour:  600,
};

export async function startSession(
  businessId: string,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const access = await getBarFormAccess(businessId);
  if ("error" in access) return access;
  const { userId, business } = access;
  // The database refuses this too.
  if (!business.allowsGaming) return { error: `Gaming is not offered at ${business.name}.` };

  const station      = (formData.get("station") as string)?.trim() || null;
  const tabItemId    = (formData.get("tab_item_id") as string) || null;
  const durationType = (formData.get("duration_type") as string) || null;

  if (!durationType || !DURATION_PRICE[durationType]) {
    return { error: "Select a session duration." };
  }

  const priceJmd = DURATION_PRICE[durationType];

  const supabase   = createServiceClient();

  // A linked tab line must be a Game Time line on a tab at this same bar.
  // The database checks this too.
  if (tabItemId) {
    if (!/^[a-f0-9-]{36}$/i.test(tabItemId)) return { error: "That tab line was not found." };
    const { data: line } = await supabase
      .from("pos_tab_items")
      .select("id, business_id, pos_item_id")
      .eq("id", tabItemId)
      .single();
    if (!line || line.business_id !== business.id) return { error: "That tab line was not found." };
    const { data: item } = line.pos_item_id
      ? await supabase.from("pos_items").select("category").eq("id", line.pos_item_id).single()
      : { data: null };
    if (item?.category !== "game_time") return { error: "Only a Game Time line can be linked to a session." };
  }

  const { error } = await supabase.from("game_sessions").insert({
    business_id:   business.id,
    member_id:     null,
    tab_item_id:   tabItemId,
    started_by:    userId,
    station,
    duration_type: durationType,
    price_jmd:     priceJmd,
  });

  if (error) return { error: `Failed to start session: ${error.message}` };

  revalidatePath("/bar/sessions");
  return null;
}

export async function endSession(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const sessionId = formData.get("session_id") as string;
  if (!sessionId) return { error: "Session ID missing." };

  const supabase = createServiceClient();

  const { data: gs } = await supabase
    .from("game_sessions")
    .select("started_at, business_id")
    .eq("id", sessionId)
    .is("ended_at", null)
    .single();

  if (!gs) return { error: "Active session not found." };
  // Ending a session needs access to the session's own business.
  await requireBusinessAccess(gs.business_id);

  const endedAt = new Date().toISOString();
  const durationMinutes = Math.ceil(
    (new Date(endedAt).getTime() - new Date(gs.started_at).getTime()) / 60000
  );

  const { error: updateError } = await supabase.from("game_sessions").update({
    ended_at:         endedAt,
    duration_minutes: durationMinutes,
  }).eq("id", sessionId).eq("business_id", gs.business_id);

  if (updateError) return { error: `Failed to end session: ${updateError.message}` };

  revalidatePath("/bar/sessions");
  return null;
}
