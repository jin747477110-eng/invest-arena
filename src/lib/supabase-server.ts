import "server-only";
import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL = "https://ynvqbbngmirvtmpnfepe.supabase.co";

export function getBackendKey() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Missing server-side Supabase configuration");
  return key;
}

export function createBackendClient() {
  return createClient(SUPABASE_URL, getBackendKey(), {
    auth: { autoRefreshToken: false, persistSession: false },
    global: {
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
    },
  });
}
