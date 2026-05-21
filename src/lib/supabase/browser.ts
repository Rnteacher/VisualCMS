import { createClient } from "@supabase/supabase-js";
import { getPublicEnv } from "@/lib/env";

export function createBrowserClient() {
  const { url, publishableKey } = getPublicEnv();
  return createClient(url, publishableKey);
}
