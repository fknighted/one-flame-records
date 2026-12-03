import "server-only";
import { createServiceClient } from "@/lib/supabase/server";

// This service client bypasses database read policies. Every public consumer,
// including metadata, must use this explicitly public-only lookup.
export async function getPublicEvent(id: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
  const { data, error } = await createServiceClient()
    .from("events")
    .select("id, title, description, event_date, end_date, type, location, tickets_url, image_url, image_alt, is_public, updated_at")
    .eq("id", id)
    .eq("is_public", true)
    .maybeSingle();
  if (error) throw new Error("Unable to load event.");
  return data?.is_public ? data : null;
}
