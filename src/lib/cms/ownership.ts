/**
 * ownership.ts — Phase S1 project/workspace ownership.
 *
 * The admin app accesses data with the SERVICE-ROLE key (which bypasses RLS),
 * so multi-tenant enforcement is an APPLICATION-LAYER concern. These helpers are
 * the foundation: resolving the current account, its profile, and the pure
 * access rule. Flipping admin reads/writes to owner-gating happens in a later
 * step (needs a real second account to test against) — for now the rule is used
 * for defense-in-depth and surfacing identity.
 */

import "server-only";
import { createAuthServerClient } from "@/lib/supabase/server-auth";
import { createServerClient } from "@/lib/supabase/server";

export { isOwnedBy, accessibleToUser } from "./ownership-rules";

export type CurrentUser = { id: string; email: string | null };
export type OwnerProfile = { id: string; email: string | null; fullName: string | null };

/**
 * The currently authenticated account (cookie session), or null when signed out.
 * Uses the publishable-key cookie client — safe for reading auth state.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const supabase = await createAuthServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email ?? null };
}

/** The current account's profile row (service role read), or null. */
export async function getCurrentUserProfile(): Promise<OwnerProfile | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, full_name")
    .eq("id", user.id)
    .maybeSingle();
  if (error || !data) {
    // Fall back to the auth record so callers always get an identity.
    return { id: user.id, email: user.email, fullName: null };
  }
  return { id: data.id as string, email: (data.email as string) ?? user.email, fullName: (data.full_name as string) ?? null };
}
