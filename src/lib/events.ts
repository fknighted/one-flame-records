// Jamaica is UTC-5 throughout the year. Event forms always use Jamaica time,
// regardless of the administrator's browser or the server's local time zone.
export const EVENT_TIME_ZONE = "America/Jamaica";

export function eventDateToIso(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00-05:00`);
  if (!Number.isFinite(date.getTime())) return null;
  return eventDatetimeLocal(date.toISOString()) === value ? date.toISOString() : null;
}

export function eventDatetimeLocal(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";
  // Formatting shifted UTC components avoids dependence on browser locale.
  return new Date(date.getTime() - 5 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

export function formatEventDate(iso: string, showYear = false): string {
  return new Date(iso).toLocaleDateString("en-US", {
    timeZone: EVENT_TIME_ZONE, weekday: "long", month: "long", day: "numeric",
    ...(showYear ? { year: "numeric" as const } : {}),
  });
}

export function formatEventTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", {
    timeZone: EVENT_TIME_ZONE, hour: "numeric", minute: "2-digit", hour12: true,
  });
}

export function isEventImageUrl(value: string): boolean {
  // Keep URL rules shared between the form, write action and public rendering.
  // No SVG, traversal, encoded path segments, credentials or alternate ports.
  if (value.startsWith("/events/")) {
    return /^\/events\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:png|jpe?g|webp|avif|gif)$/.test(value);
  }
  try {
    const url = new URL(value);
    return url.protocol === "https:" && /^[a-z0-9-]+\.supabase\.co$/.test(url.hostname)
      && !url.username && !url.password && !url.port && !url.hash
      && !/[\\%]/.test(value) && !/(?:^|\/)\.\.(?:\/|$)/.test(value)
      && url.pathname.startsWith("/storage/v1/object/public/")
      && /\.(?:png|jpe?g|webp|avif|gif)$/.test(url.pathname);
  } catch { return false; }
}

export function isEventTicketUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch { return false; }
}
