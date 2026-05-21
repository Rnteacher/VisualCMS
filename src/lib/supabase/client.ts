import { createBrowserClient } from "@supabase/ssr";
import { getPublicEnv } from "@/lib/env";

/**
 * Creates a Supabase client for use in browser/client components.
 * Uses the publishable key only. Safe for client-side code.
 * Uses @supabase/ssr so session is persisted in cookies (compatible with SSR).
 */
export function createClientSideClient() {
  const { url, publishableKey } = getPublicEnv();
  return createBrowserClient(url, publishableKey);
}
