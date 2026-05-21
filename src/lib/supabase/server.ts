import { createClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/lib/env";

export function createServerClient() {
  const { url, secretKey } = getServerEnv();
  return createClient(url, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
