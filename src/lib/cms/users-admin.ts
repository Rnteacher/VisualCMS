/**
 * users-admin.ts — server-only admin-realm DAL over `profiles`. Service-role
 * reads/writes; callers MUST gate to the admin tier (`requireAdmin`). Role writes
 * additionally enforce the pure `canAssignRole` rule (owner seat protected).
 */

import "server-only";
import { createServerClient } from "@/lib/supabase/server";
import { resolveRole, canAssignRole, type Role } from "./roles";
import { OWNER_EMAIL } from "./account";

export type AdminUserRow = { id: string; email: string | null; fullName: string | null; role: Role };

/** All accounts with their effective (resolved) role, ordered by email. */
export async function listUsers(): Promise<AdminUserRow[]> {
  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, full_name, role")
    .order("email", { ascending: true });
  if (error || !data) return [];
  return data.map((r) => ({
    id: r.id as string,
    email: (r.email as string | null) ?? null,
    fullName: (r.full_name as string | null) ?? null,
    role: resolveRole(r.email as string | null, r.role, OWNER_EMAIL),
  }));
}

/**
 * Set a user's role, enforcing `canAssignRole` (actor must be admin tier; the
 * owner seat is immutable; only `admin`/`user` may be assigned). Returns true on
 * success, false when the change is not permitted. `nextRole` is validated by the
 * pure rule, so an out-of-range value is simply rejected.
 */
export async function setUserRole(actorRole: Role, userId: string, nextRole: Role): Promise<boolean> {
  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("email, role")
    .eq("id", userId)
    .maybeSingle();
  if (error || !data) return false;

  const currentRole = resolveRole(data.email as string | null, data.role, OWNER_EMAIL);
  if (!canAssignRole(actorRole, currentRole, nextRole)) return false;

  const { error: updateError } = await supabase
    .from("profiles")
    .update({ role: nextRole })
    .eq("id", userId);
  return !updateError;
}
