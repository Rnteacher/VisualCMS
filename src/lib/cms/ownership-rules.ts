/**
 * ownership-rules.ts — Phase S1 PURE ownership access rules.
 *
 * No server/DB imports, so this is unit-testable and safe to import anywhere.
 * The server-only resolution helpers live in `ownership.ts` and re-export these.
 */

/**
 * Whether a workspace/site is accessible to a user under owner scoping. An
 * UNOWNED resource (`owner_id` null — legacy/seed data) is accessible to any
 * signed-in account; an owned resource only to its owner. Mirrors the additive
 * RLS policy `owner_id is null or owner_id = auth.uid()`.
 */
export function isOwnedBy(ownerId: string | null | undefined, userId: string | null | undefined): boolean {
  if (!userId) return false;
  if (ownerId === null || ownerId === undefined) return true;
  return ownerId === userId;
}

/** Filter a list of owner-bearing records to those the user may access. */
export function accessibleToUser<T extends { owner_id?: string | null }>(
  records: T[],
  userId: string | null | undefined,
): T[] {
  return records.filter((r) => isOwnedBy(r.owner_id, userId));
}
