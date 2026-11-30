"use server";

import { redirect } from "next/navigation";
import { rememberBusiness } from "@/lib/business";

/** Deliberately choose which bar this device works for. Only the person's own bars are accepted. */
export async function chooseBarBusiness(formData: FormData): Promise<void> {
  const businessId = String(formData.get("business_id") ?? "");
  await rememberBusiness(businessId, "bar");
  redirect("/bar");
}
