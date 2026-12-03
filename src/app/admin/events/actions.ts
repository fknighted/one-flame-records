"use server";
import { invalidatePublicCatalog } from "@/lib/public-cache";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServiceClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { eventDateToIso, isEventImageUrl, isEventTicketUrl } from "@/lib/events";

export type ActionState = { error: string } | null;
const EVENT_TYPES = ["open_mic","showcase","dj_night","listening_session","watch_party","private_hire","other"] as const;

function parseForm(formData: FormData, updating = false) {
  const text = (key: string) => typeof formData.get(key) === "string" ? (formData.get(key) as string).trim() : "";
  const title = text("title");
  const eventDate = eventDateToIso(text("event_date"));
  const endValue = text("end_date");
  const endDate = endValue ? eventDateToIso(endValue) : null;
  const imageUrl = text("image_url");
  const ticketsUrl = text("tickets_url");
  if (!title) return { error: "Title is required." } as const;
  if (!eventDate) return { error: "Enter a valid event date and time in Jamaica time." } as const;
  if (endValue && !endDate) return { error: "Enter a valid end date and time in Jamaica time." } as const;
  if (endDate && endDate <= eventDate) return { error: "End time must be after the event start." } as const;
  if (imageUrl && !isEventImageUrl(imageUrl)) return { error: "Use an image from /events/ or a public Supabase image link (PNG, JPG, WebP, AVIF or GIF)." } as const;
  if (ticketsUrl && !isEventTicketUrl(ticketsUrl)) return { error: "Tickets link must be a valid HTTPS address." } as const;
  const type = text("type");
  return { fields: {
    title,
    description: text("description") || null,
    event_date: eventDate,
    end_date: endDate,
    type: EVENT_TYPES.includes(type as typeof EVENT_TYPES[number]) ? type : "other",
    location: text("location") || "Flames Lounge, Montego Bay",
    tickets_url: ticketsUrl || null,
    is_public: text("is_public") === "true",
    // Older open editor forms have no image fields. Preserve their saved artwork.
    ...(!updating || formData.has("image_url") ? {
      image_url: imageUrl || null,
      image_alt: imageUrl ? text("image_alt") || null : null,
    } : {}),
  } } as const;
}

export async function createEvent(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = parseForm(formData);
  if (parsed.error) return { error: parsed.error };
  const supabase = createServiceClient();
  const { error } = await supabase.from("events").insert(parsed.fields!);
  if (error) return { error: `Failed to create event: ${error.message}` };
  invalidatePublicCatalog("event");
  revalidatePath("/admin/events");
  redirect("/admin/events");
}

export async function updateEvent(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = typeof formData.get("id") === "string" ? (formData.get("id") as string).trim() : "";
  if (!id) return { error: "Event ID missing." };
  const parsed = parseForm(formData, true);
  if (parsed.error) return { error: parsed.error };
  const supabase = createServiceClient();
  const { error } = await supabase.from("events").update(parsed.fields!).eq("id", id);
  if (error) return { error: `Failed to update event: ${error.message}` };
  invalidatePublicCatalog("event");
  revalidatePath("/admin/events");
  redirect("/admin/events");
}

export async function deleteEvent(id: string): Promise<ActionState> {
  await requireAdmin();
  const supabase = createServiceClient();
  const { error } = await supabase.from("events").delete().eq("id", id);
  if (error) return { error: `Failed to delete event: ${error.message}` };
  invalidatePublicCatalog("event");
  revalidatePath("/admin/events");
  return null;
}
