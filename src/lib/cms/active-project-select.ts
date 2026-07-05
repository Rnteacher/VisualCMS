/**
 * active-project-select.ts — PURE selection rule for the admin "active project".
 * No DB/server imports (so it's unit-testable + client-safe). The server-only
 * resolver in `active-admin-project.ts` supplies the inputs (cookie + the user's
 * owned slugs) and acts on the result.
 */

/** Cookie name holding the user's currently selected project slug. */
export const ACTIVE_PROJECT_COOKIE = "active_project";

/**
 * Choose the active project slug: the cookie-selected slug when the user OWNS it
 * (prevents acting on someone else's project via a forged cookie), otherwise the
 * first owned slug, otherwise null (caller provisions). Owned-list order is the
 * caller's responsibility (oldest-first today).
 */
export function pickActiveProjectSlug(
  selected: string | null | undefined,
  ownedSlugs: readonly string[],
): string | null {
  const sel = (typeof selected === "string" ? selected : "").trim();
  if (sel && ownedSlugs.includes(sel)) return sel;
  return ownedSlugs.length > 0 ? ownedSlugs[0] : null;
}
