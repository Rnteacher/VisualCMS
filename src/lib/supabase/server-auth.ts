import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getPublicEnv } from "@/lib/env";

/**
 * Creates a Supabase client for Server Components and Route Handlers.
 * Uses the publishable key with cookie-based session management.
 * Safe for reading session / auth state server-side.
 *
 * Do NOT import this in client components.
 * Do NOT use this for admin CMS data access — use src/lib/supabase/server.ts instead.
 */
export async function createAuthServerClient() {
  const cookieStore = await cookies();
  const { url, publishableKey } = getPublicEnv();

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // setAll may be called from a Server Component rendering context
          // where cookies cannot be set. The proxy handles session refreshes.
        }
      },
    },
  });
}
