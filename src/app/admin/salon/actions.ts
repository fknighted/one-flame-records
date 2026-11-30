"use server";

import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { getAdminSalon } from "@/lib/business";
import { isSalonMethod, parseWholeJmd, salonErrorMessage } from "@/lib/salon";

export type ActionState = { error: string } | { ok: string } | null;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Owner: create or change a service or hairstyle. Price changes and deactivation need a reason; all are logged. */
export async function saveSalonService(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { userId, business } = await getAdminSalon();
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const kind = String(formData.get("kind") ?? "service");
  const description = String(formData.get("description") ?? "").trim() || null;
  const price = parseWholeJmd(formData.get("price"));
  const sort = Number.parseInt(String(formData.get("sort_order") ?? "0"), 10);
  const active = formData.get("is_active") === "on" || formData.get("is_active") === "true";
  const reason = String(formData.get("reason") ?? "").trim() || null;

  if (id && !UUID.test(id)) return { error: "Service not found." };
  if (!name || name.length > 120) return { error: "Give the service a name." };
  if (kind !== "service" && kind !== "hairstyle") return { error: "Choose service or hairstyle." };
  if (price === null) return { error: "Enter the price as whole Jamaican dollars." };

  const { error } = await createServiceClient().rpc("salon_save_service", {
    p_actor: userId, p_business: business.id, p_service: id || null, p_kind: kind, p_name: name,
    p_description: description, p_price: price, p_active: id ? active : true,
    p_sort: Number.isFinite(sort) ? sort : 0, p_reason: reason,
  });
  if (error) return { error: salonErrorMessage(error.message) };
  revalidatePath("/admin/salon/services");
  revalidatePath("/salon");
  return { ok: id ? `Saved ${name}.` : `Added ${name}.` };
}

/** Owner: cancel or refund a completed payment, keeping who, what and why. */
export async function correctSalonPayment(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { userId } = await getAdminSalon();
  const requestId = String(formData.get("request_id") ?? "");
  const paymentId = String(formData.get("payment_id") ?? "");
  const action = String(formData.get("action") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  const method = String(formData.get("method") ?? "");
  if (!UUID.test(requestId)) return { error: "Refresh this page first." };
  if (!UUID.test(paymentId)) return { error: "Payment not found." };
  if (action !== "cancelled" && action !== "refunded") return { error: "Choose cancel or refund." };
  if (reason.length < 3) return { error: "Give a short reason." };
  const amount = action === "refunded" ? parseWholeJmd(formData.get("amount")) : null;
  if (action === "refunded" && amount === null) return { error: "Enter the refund as whole Jamaican dollars." };
  if (action === "refunded" && !isSalonMethod(method)) return { error: "Choose how the money was given back." };

  const { error } = await createServiceClient().rpc("salon_correct_payment", {
    p_request_id: requestId, p_actor: userId, p_payment: paymentId, p_action: action,
    p_amount: amount, p_method: action === "refunded" ? method : null, p_reason: reason,
  });
  if (error) return { error: salonErrorMessage(error.message) };
  revalidatePath("/admin/salon/payments");
  revalidatePath("/admin/salon");
  return { ok: action === "refunded" ? "Refund recorded." : "Payment cancelled." };
}

async function findAccount(email: string) {
  const { data: { users }, error } = await createServiceClient().auth.admin.listUsers({ perPage: 1000 });
  if (error) return { error: `Account lookup failed: ${error.message}` } as const;
  const user = users.find((u) => u.email?.toLowerCase() === email);
  return { user } as const;
}

async function giveSalonRow(userId: string, businessId: string, name: string | null, adminId: string) {
  const row: Record<string, unknown> = {
    business_id: businessId, user_id: userId, job: "stylist", is_active: true, invited_by: adminId,
    activated_at: new Date().toISOString(), deactivated_by: null, deactivated_at: null, deactivation_reason: null,
  };
  if (name) row.display_name = name;
  return (await createServiceClient().from("business_staff").upsert(row as never, { onConflict: "business_id,user_id" })).error;
}

/**
 * Owner: invite a new salon staff member with their own email. They set their
 * own password through the existing set-password page. The account gets the
 * "staff" role (no portal or bar rights of its own) and a salon row only.
 * The invitation goes through the sign-in provider (the same path as bar
 * invitations); locally that is the local mail catcher.
 */
export async function inviteSalonStaff(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { userId: adminId, business } = await getAdminSalon();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const name = String(formData.get("name") ?? "").trim();
  if (!email || !email.includes("@")) return { error: "Email is required." };
  if (!name || name.length > 100) return { error: "Name is required." };

  const service = createServiceClient();
  const { data: invitation, error } = await service.auth.admin.inviteUserByEmail(email, {
    data: { display_name: name },
    redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/set-password`,
  });
  if (error) return { error: `Failed to send invite: ${error.message}` };
  if (!invitation?.user) return { error: "Invitation did not return an account." };

  // The staff role first (stage 3 review): a new account starts as an artist
  // with portal access, so if a later step fails it must not stay that way.
  // A staff account with no business row can open nothing.
  const { error: roleError } = await service.from("profiles").update({ role: "staff" }).eq("id", invitation.user.id).eq("role", "artist");
  if (roleError) return { error: "Account invited, but the staff account type was not set. Try again." };
  const rowError = await giveSalonRow(invitation.user.id, business.id, name, adminId);
  if (rowError) return { error: "Account invited, but salon access was not assigned. Add them again as an existing account." };
  revalidatePath("/admin/salon/staff");
  return { ok: `Invitation sent to ${name}.` };
}

/** Owner: on purpose, add an existing account (for example a bartender) to the salon. Their other access is unchanged. */
export async function addExistingToSalon(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { userId: adminId, business } = await getAdminSalon();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const name = String(formData.get("name") ?? "").trim();
  if (!email) return { error: "Email is required." };
  if (!name || name.length > 100) return { error: "Name is required." };
  const found = await findAccount(email);
  if ("error" in found) return { error: found.error as string };
  if (!found.user) return { error: "No account found with that email address." };
  const { data: profile } = await createServiceClient().from("profiles").select("role").eq("id", found.user.id).single();
  if (!profile || profile.role === "partner" || profile.role === "gamer") return { error: "This account cannot be added to the salon." };
  const rowError = await giveSalonRow(found.user.id, business.id, name, adminId);
  if (rowError) return { error: `Could not add to the salon: ${rowError.message}` };
  revalidatePath("/admin/salon/staff");
  return { ok: `${name} can now use the salon.` };
}

/** Owner: give back or remove one person's salon access. Removing needs a reason and never touches bar access or the sign-in. */
export async function setSalonAccess(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { userId: adminId, business } = await getAdminSalon();
  const userId = String(formData.get("user_id") ?? "");
  const change = String(formData.get("change") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  if (!UUID.test(userId) || (change !== "give" && change !== "remove")) return { error: "Invalid request." };
  const service = createServiceClient();
  if (change === "give") {
    const rowError = await giveSalonRow(userId, business.id, null, adminId);
    if (rowError) return { error: `Could not give access: ${rowError.message}` };
  } else {
    if (reason.length < 3 || reason.length > 500) return { error: "Give a short reason for removing salon access." };
    const { error } = await service.from("business_staff").update({
      is_active: false, deactivated_by: adminId, deactivated_at: new Date().toISOString(), deactivation_reason: reason,
    }).eq("user_id", userId).eq("business_id", business.id).eq("job", "stylist");
    if (error) return { error: `Could not remove access: ${error.message}` };
  }
  revalidatePath("/admin/salon/staff");
  return null;
}
