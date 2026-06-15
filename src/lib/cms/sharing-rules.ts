/**
 * sharing-rules.ts — Phase S2 PURE permission resolution.
 *
 * No server/DB imports, so this is unit-testable and safe to import anywhere.
 * Resolves the EFFECTIVE permission a user has on a design unit by combining
 * ownership and any shares (direct, and — future — via teams). The service-only
 * data access lives in `unit-shares.ts`.
 */

export type SharePermission = "view" | "edit";
/** Effective permission, strongest first. `null` = no access. */
export type EffectivePermission = "owner" | "edit" | "view" | null;

export type ShareGrant = {
  /** The account this grant applies to (resolved share). */
  userId: string;
  permission: SharePermission;
};

const RANK: Record<NonNullable<EffectivePermission>, number> = {
  owner: 3,
  edit: 2,
  view: 1,
};

/** Higher of two effective permissions (null = lowest). */
export function strongerPermission(a: EffectivePermission, b: EffectivePermission): EffectivePermission {
  if (a === null) return b;
  if (b === null) return a;
  return RANK[a] >= RANK[b] ? a : b;
}

/**
 * Resolve a user's effective permission on a unit.
 *   - The owner always gets `owner`.
 *   - Otherwise the strongest matching share (direct or team) wins.
 *   - No owner + no matching share ⇒ `null` (no access).
 * Signed-out (no userId) ⇒ always `null`.
 */
export function resolveEffectivePermission(args: {
  ownerId: string | null | undefined;
  userId: string | null | undefined;
  /** Direct shares for this unit (any target user). */
  directShares?: ShareGrant[];
  /** Shares inherited via team membership (already flattened to grants). */
  teamShares?: ShareGrant[];
}): EffectivePermission {
  const { ownerId, userId } = args;
  if (!userId) return null;
  if (ownerId && ownerId === userId) return "owner";

  let best: EffectivePermission = null;
  for (const grant of [...(args.directShares ?? []), ...(args.teamShares ?? [])]) {
    if (grant.userId === userId) best = strongerPermission(best, grant.permission);
  }
  return best;
}

export function canView(permission: EffectivePermission): boolean {
  return permission !== null;
}

export function canEdit(permission: EffectivePermission): boolean {
  return permission === "owner" || permission === "edit";
}
