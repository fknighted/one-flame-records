"use server";

import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { requireAdmin, currentUserId } from "@/lib/auth";
import { renderManagedEmail } from "@/lib/email/managed";
import { passwordSetupUrl } from "@/lib/auth/password-setup";

export type ActionState = { error: string } | null;

/** The bar businesses ticked on a form, checked against the real list. */
async function chosenBars(formData: FormData): Promise<string[]> {
  const ticked = new Set(formData.getAll("business_ids").map(String));
  const { data } = await createServiceClient().from("businesses").select("id").eq("kind", "bar");
  return (data ?? []).map((b) => b.id).filter((id) => ticked.has(id));
}

/**
 * Give active access to these bars. Rows are written before the bar role or
 * flag, so the database's in-step rule does not add Flames Lounge by itself.
 */
async function grantBars(userId: string, businessIds: string[], adminId: string | null) {
  if (!businessIds.length) return null;
  const { error } = await createServiceClient().from("business_staff").upsert(
    businessIds.map((business_id) => ({
      business_id, user_id: userId, job: "bar_staff", is_active: true, invited_by: adminId,
      activated_at: new Date().toISOString(), deactivated_by: null, deactivated_at: null, deactivation_reason: null,
    })),
    { onConflict: "business_id,user_id" },
  );
  return error;
}

export async function inviteBartender(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin();

  const email = (formData.get("email") as string)?.trim().toLowerCase();
  const name  = (formData.get("name") as string)?.trim();

  if (!email) return { error: "Email is required." };
  if (!name)  return { error: "Name is required." };
  const bars = await chosenBars(formData);
  if (!bars.length) return { error: "Choose at least one bar." };

  const supabase = createServiceClient();
  const { data: invitation, error } = await supabase.auth.admin.inviteUserByEmail(email, {
    data: { role: "bartender", display_name: name },
    redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/set-password`,
  });

  if (error) return { error: `Failed to send invite: ${error.message}` };

  if (!invitation?.user) return { error: "Invitation did not return an account." };
  // Stage 3 review: leave the artist role (portal access) straight away. The
  // "staff" role alone opens nothing, so a failure below leaves no access. The
  // bar rows are then written before the bartender role, so the database's
  // in-step rule does not add Flames Lounge by itself.
  const { error: holdError } = await supabase.from("profiles").update({ role: "staff" }).eq("id", invitation.user.id).eq("role", "artist");
  if (holdError) return { error: "Account invited, but the staff account type was not set. Retry by promoting the existing account." };
  const accessError = await grantBars(invitation.user.id, bars, await currentUserId());
  if (accessError) return { error: "Account invited, but bar access was not assigned. Retry by promoting the existing account." };
  const { error: roleError } = await supabase.from("profiles").update({ role: "bartender" }).eq("id", invitation.user.id);
  if (roleError) return { error: "Account invited, but bar access was not assigned. Retry by promoting the existing account." };
  revalidatePath("/admin/bar/staff");
  return null;
}

export async function deactivateBartender(userId: string): Promise<void> {
  await requireAdmin();
  const supabase = createServiceClient();
  const { error } = await supabase.auth.admin.updateUserById(userId, { ban_duration: "876600h" });
  if (error) throw new Error(`Failed to deactivate: ${error.message}`);
  revalidatePath("/admin/bar/staff");
}

export async function reactivateBartender(userId: string): Promise<void> {
  await requireAdmin();
  const supabase = createServiceClient();
  const { error } = await supabase.auth.admin.updateUserById(userId, { ban_duration: "none" });
  if (error) throw new Error(`Failed to reactivate: ${error.message}`);
  revalidatePath("/admin/bar/staff");
}

export async function resendBartenderInvite(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await requireAdmin();

    const email = formData.get("email") as string;
    if (!email) return { error: "Email missing." };

    const supabase = createServiceClient();

    // type "recovery" fails with session_not_found when the user's session was
    // cleaned up (e.g. after ban/unban). type "magiclink" has no session
    // dependency — it logs the user in and the callback redirects to set-password.
    const { data, error } = await supabase.auth.admin.generateLink({
      type: "magiclink",
      email,
      options: { redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback` },
    });

    if (error) return { error: `Failed to generate link: ${error.message}` };

    const { sendEmail } = await import("@/lib/email/send");
    const link = passwordSetupUrl(process.env.NEXT_PUBLIC_SITE_URL!, data.properties.hashed_token);
    const { error: emailError } = await sendEmail({
      to: email,
      ...await renderManagedEmail("staff-invitation", {url:link}),
    });

    if (emailError) return { error: `Link generated but email failed: ${emailError}` };
    revalidatePath("/admin/bar/staff");
    return null;
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Unknown error" };
  }
}

/** Grant bar access to an existing user (an artist, or salon staff added to a bar on purpose) by email. */
export async function assignBartenderFlag(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin();

  const email = (formData.get("email") as string)?.trim().toLowerCase();
  if (!email) return { error: "Email is required." };
  const bars = await chosenBars(formData);
  if (!bars.length) return { error: "Choose at least one bar." };

  const supabase = createServiceClient();

  const { data: { users }, error: listError } = await supabase.auth.admin.listUsers({ perPage: 1000 });
  if (listError) return { error: `User lookup failed: ${listError.message}` };

  const found = users.find((u) => u.email?.toLowerCase() === email);
  if (!found) return { error: "No account found with that email address." };

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", found.id).single();
  if (!profile || profile.role === "partner" || profile.role === "gamer") return { error: "This account cannot be given bar access." };

  const accessError = await grantBars(found.id, bars, await currentUserId());
  if (accessError) return { error: `Failed to grant bar access: ${accessError.message}` };
  // A salon staff account added to a bar on purpose becomes bar staff; its
  // salon row is unchanged. Artists keep their portal and gain the bar flag.
  const { error } = await supabase
    .from("profiles")
    .update(profile.role === "staff" ? { role: "bartender" } : { is_bartender: true })
    .eq("id", found.id);
  if (error) return { error: `Failed to grant bar access: ${error.message}` };

  revalidatePath("/admin/bar/staff");
  return null;
}

/** Revoke bar access from an artist who was promoted via is_bartender flag. */
export async function revokeBartenderFlag(userId: string): Promise<void> {
  await requireAdmin();
  const supabase = createServiceClient();
  const { error: accessError } = await supabase.from("business_staff").update({
    is_active: false, deactivated_by: await currentUserId(), deactivated_at: new Date().toISOString(),
    deactivation_reason: "Bar access removed from all bars",
  }).eq("user_id", userId).eq("job", "bar_staff").eq("is_active", true);
  if (accessError) throw new Error(`Failed to revoke bar access: ${accessError.message}`);
  const { error } = await supabase
    .from("profiles")
    .update({ is_bartender: false })
    .eq("id", userId);
  if (error) throw new Error(`Failed to revoke bar access: ${error.message}`);
  revalidatePath("/admin/bar/staff");
}

/**
 * Give or remove one person's access to one bar. Removing needs a reason and
 * never touches their other businesses or their sign-in.
 */
export async function setBarAccess(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const userId = String(formData.get("user_id") ?? "");
  const businessId = String(formData.get("business_id") ?? "");
  const change = String(formData.get("change") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  if (!userId || !businessId || (change !== "give" && change !== "remove")) return { error: "Invalid request." };

  const supabase = createServiceClient();
  const [{ data: business }, { data: profile }] = await Promise.all([
    supabase.from("businesses").select("id, name, kind").eq("id", businessId).single(),
    supabase.from("profiles").select("role, is_bartender").eq("id", userId).single(),
  ]);
  if (!business || business.kind !== "bar") return { error: "Choose a bar." };
  if (!profile || (profile.role !== "bartender" && !(profile.role === "artist" && profile.is_bartender)))
    return { error: "This person is not bar staff. Invite or promote them first." };
  const adminId = await currentUserId();

  if (change === "give") {
    const error = await grantBars(userId, [businessId], adminId);
    if (error) return { error: `Could not give access: ${error.message}` };
  } else {
    if (reason.length < 3 || reason.length > 500) return { error: `Give a short reason for removing ${business.name}.` };
    const { error } = await supabase.from("business_staff").update({
      is_active: false, deactivated_by: adminId, deactivated_at: new Date().toISOString(), deactivation_reason: reason,
    }).eq("user_id", userId).eq("business_id", businessId);
    if (error) return { error: `Could not remove access: ${error.message}` };
  }
  revalidatePath("/admin/bar/staff");
  return null;
}
