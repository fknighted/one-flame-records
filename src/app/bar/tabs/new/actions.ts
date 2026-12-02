"use server";

import { redirect } from "next/navigation";
import { createServiceClient } from "@/lib/supabase/server";
import { getBarFormAccess } from "@/lib/business";

export type ActionState = { error: string } | null;

export async function openTab(
  businessId: string,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  // Keep the bar shown on this form; recheck its access and device selection.
  const access = await getBarFormAccess(businessId);
  if ("error" in access) return access;
  const { userId, business } = access;

  const name       = (formData.get("name") as string)?.trim();
  const notes      = (formData.get("notes") as string)?.trim() || null;
  const regularId  = (formData.get("regular_id") as string)?.trim() || null;

  if (!name) return { error: "Customer name is required." };

  const requestId=String(formData.get("request_id")??"");
  if(!requestId)return {error:"Refresh this page before opening a tab."};
  const {data:tabId,error}=await createServiceClient().rpc("bar_open_tab",{p_request_id:requestId,p_actor:userId,p_name:name,p_notes:notes,p_regular:regularId,p_business:business.id});
  if(error||!tabId)return {error:error?.message??"Could not open tab."};
  redirect(`/bar/tabs/${tabId}`);
}
