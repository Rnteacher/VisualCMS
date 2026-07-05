/**
 * account.ts — server-only role-aware account resolution + admin-realm guard.
 *
 * Builds on `ownership.ts` (cookie-session identity) + the `profiles.role`
 * column, applying the pure `resolveRole` rule so the OWNER seat is authoritative
 * by email. `requireAdmin()` gates the admin realm (user management, registration
 * policy) to the admin tier; every signed-in account still has the full app for
 * its own workspace.
 */

import "server-only";
import { redirect } from "next/navigation";
import { getCurrentUser } from "./ownership";
import { createServerClient } from "@/lib/supabase/server";
import { resolveRole, isAdminTier, type Role } from "./roles";

/** The single owner seat, authoritative by email (env-overridable). */
export const OWNER_EMAIL = (process.env.APP_OWNER_EMAIL ?? "ronen@chamama.org").trim().toLowerCase();

export type Account = { id: string; email: string | null; role: Role };

/** The current signed-in account with its resolved role, or null when signed out. */
export async function getCurrentAccount(): Promise<Account | null> {
  const user = await getCurrentUser();
  if (!user) return null;

  const supabase = createServerClient();
  const { data } = await supabase
    .from("profiles")
    .select("email, role")
    .eq("id", user.id)
    .maybeSingle();

  const email = user.email ?? ((data?.email as string | null) ?? null);
  const role = resolveRole(email, data?.role, OWNER_EMAIL);
  return { id: user.id, email, role };
}

/** True when the current account is in the admin tier (owner|admin). */
export async function isCurrentUserAdmin(): Promise<boolean> {
  const account = await getCurrentAccount();
  return account !== null && isAdminTier(account.role);
}

/**
 * Guard for admin-realm Server Components / Server Actions: returns the account
 * when it is admin tier, else redirects (to login if signed out, otherwise back
 * to the app). For Route Handlers use `getCurrentAccount` + an explicit 403.
 */
export async function requireAdmin(): Promise<Account> {
  const account = await getCurrentAccount();
  if (!account) redirect("/admin/login");
  if (!isAdminTier(account.role)) redirect("/admin?denied=admin");
  return account;
}
