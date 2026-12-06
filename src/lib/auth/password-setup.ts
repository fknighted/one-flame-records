import type { SupabaseClient, User } from "@supabase/supabase-js";

export const setupLinkError = "This password setup link has expired, was already used, or is incomplete. Ask the person who invited you for a new password setup link. You do not need an existing password.";
export type SetupLink =
  | { kind: "invalid" }
  | { kind: "confirm"; tokenHash: string; type: "magiclink" | "invite" | "recovery" | "email" }
  | { kind: "code"; code: string }
  | { kind: "tokens"; accessToken: string; refreshToken: string }
  | { kind: "session" };

export function readSetupLink(href: string): SetupLink {
  const url = new URL(href);
  const query = url.searchParams;
  const hash = new URLSearchParams(url.hash.slice(1));
  if ([query, hash].some(p => p.has("error") || p.has("error_code") || p.has("error_description"))) return { kind: "invalid" };
  if (query.has("token_hash") || hash.has("token_hash")) {
    const source = hash.has("token_hash") ? hash : query;
    const tokenHash = source.get("token_hash") ?? "";
    const type = source.get("type");
    if (!tokenHash || tokenHash.length > 512 || !["magiclink", "invite", "recovery", "email"].includes(type ?? "")) return { kind: "invalid" };
    return { kind: "confirm", tokenHash, type: type as "magiclink" | "invite" | "recovery" | "email" };
  }
  if (query.has("code")) return query.get("code") ? { kind: "code", code: query.get("code")! } : { kind: "invalid" };
  if (hash.has("access_token") || hash.has("refresh_token")) {
    const accessToken = hash.get("access_token"), refreshToken = hash.get("refresh_token");
    return accessToken && refreshToken ? { kind: "tokens", accessToken, refreshToken } : { kind: "invalid" };
  }
  // Unknown fragments or partial invitation parameters are not an existing-session
  // request. In particular, never reuse another signed-in account after a bad link.
  if (url.hash || query.has("type") || query.has("token")) return { kind: "invalid" };
  return { kind: "session" };
}

export async function verifySetupLink(auth: SupabaseClient["auth"], link: SetupLink, allowSession: boolean): Promise<User> {
  if (link.kind === "invalid" || (link.kind === "session" && !allowSession)) throw new Error(setupLinkError);
  if (link.kind !== "session") {
    const result = link.kind === "confirm"
      ? await auth.verifyOtp({ token_hash: link.tokenHash, type: link.type })
      : link.kind === "code"
        ? await auth.exchangeCodeForSession(link.code)
        : await auth.setSession({ access_token: link.accessToken, refresh_token: link.refreshToken });
    if (result.error || !result.data.session || !result.data.user) throw new Error(setupLinkError);
    const verified = await auth.getUser();
    if (verified.error || !verified.data.user || verified.data.user.id !== result.data.user.id) throw new Error(setupLinkError);
    return verified.data.user;
  }
  const result = await auth.getUser();
  if (result.error || !result.data.user) throw new Error(setupLinkError);
  return result.data.user;
}

/** Generated email links land here; only the person's button click verifies them. */
export function passwordSetupUrl(siteUrl: string, tokenHash: string, type: "magiclink" | "invite" = "magiclink"): string {
  if (!tokenHash) throw new Error("Password setup link was not returned.");
  const site = new URL(siteUrl);
  if (site.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(site.hostname)) throw new Error("Password setup requires a secure site address.");
  const url = new URL("/auth/callback", site.origin);
  // Keep the token in the fragment so it is not sent in page requests, referrers,
  // server access logs or link previews. The browser reads it after a click.
  url.hash = new URLSearchParams({ token_hash: tokenHash, type }).toString();
  return url.href;
}
