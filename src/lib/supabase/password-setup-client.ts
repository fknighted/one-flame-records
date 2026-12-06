"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

let setupClient: SupabaseClient<Database> | undefined;

export function createPasswordSetupClient() {
  // This flow owns its code/hash exchange. Automatic URL detection can otherwise
  // consume the same one-use code before our handler exchanges it a second time.
  setupClient ??= createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { isSingleton: false, auth: { detectSessionInUrl: false } },
  );
  return setupClient;
}
