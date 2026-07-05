/**
 * roles.ts — pure role model for the app's access tiers (M7 / RBAC).
 *
 * Three roles on a multi-tenant app: every signed-in account fully controls its
 * OWN workspace (projects/pages/settings + sharing). The "admin realm" — managing
 * users, assigning roles, the registration policy — is gated to the admin tier
 * (owner + admin). The OWNER is a single bootstrapped seat (`ronen@chamama.org`)
 * that cannot be granted or revoked through the UI.
 *
 * Pure: no DB, no I/O. The owner email / persisted role live elsewhere; this
 * module only encodes the capability rules.
 */

export type Role = "owner" | "admin" | "user";

/** All roles, highest privilege first. */
export const ROLES: readonly Role[] = ["owner", "admin", "user"] as const;

const RANK: Record<Role, number> = { owner: 3, admin: 2, user: 1 };

export function isRole(value: unknown): value is Role {
  return value === "owner" || value === "admin" || value === "user";
}

/** Coerce an unknown stored value to a Role, defaulting to the LEAST privilege. */
export function normalizeRole(value: unknown): Role {
  return isRole(value) ? value : "user";
}

/** The admin tier (owner or admin) — holders of the "admin realm". */
export function isAdminTier(role: Role): boolean {
  return role === "owner" || role === "admin";
}

/**
 * Every authenticated account can use the app for its OWN workspace, regardless
 * of role. (Isolation of whose content they see is enforced by owner-gating, not
 * by this flag.)
 */
export function canUseApp(_role: Role): boolean {
  return true;
}

/** Admin-realm capabilities — all gated to the admin tier. */
export function canManageUsers(role: Role): boolean {
  return isAdminTier(role);
}
export function canAssignRoles(role: Role): boolean {
  return isAdminTier(role);
}
export function canManageRegistrationPolicy(role: Role): boolean {
  return isAdminTier(role);
}

/**
 * Whether `actor` may change a target account's role from `current` to `next`.
 *
 * Rules (owner == admin privileges, except the owner seat is protected):
 *  - actor must be admin tier;
 *  - the OWNER seat is immutable: a target who IS owner can't be changed, and no
 *    one can be promoted TO owner through the UI;
 *  - otherwise admin tier may move accounts between `user` and `admin`.
 */
export function canAssignRole(actorRole: Role, currentRole: Role, nextRole: Role): boolean {
  if (!isAdminTier(actorRole)) return false;
  if (currentRole === "owner" || nextRole === "owner") return false;
  return (nextRole === "admin" || nextRole === "user") && nextRole !== currentRole;
}

/** Roles an admin-tier actor may assign to a non-owner account (for UI menus). */
export function assignableRoles(): readonly Role[] {
  return ["admin", "user"] as const;
}

/**
 * Resolve an account's effective role. The OWNER seat is authoritative by email
 * (`ownerEmail`), so the owner can never be locked out by a stale DB value. The
 * single-owner invariant is enforced both ways: a stored `owner` role on any
 * OTHER email is downgraded to `admin` (only the owner email may be owner).
 */
export function resolveRole(
  email: string | null | undefined,
  storedRole: unknown,
  ownerEmail: string | null | undefined,
): Role {
  const e = (typeof email === "string" ? email : "").trim().toLowerCase();
  const owner = (typeof ownerEmail === "string" ? ownerEmail : "").trim().toLowerCase();
  if (e && owner && e === owner) return "owner";
  const r = normalizeRole(storedRole);
  return r === "owner" ? "admin" : r;
}

/** True when `a` is at least as privileged as `b`. */
export function roleAtLeast(a: Role, b: Role): boolean {
  return RANK[a] >= RANK[b];
}
