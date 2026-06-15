import "server-only";

/**
 * active-project — single source of truth for the current project (site) slug.
 *
 * Phase U1. Today the platform is single-project: every server entry point
 * (route handlers, server pages, server actions, server-only CMS helpers)
 * resolves the active project through this one helper instead of repeating the
 * `"local-site"` literal. That makes the future multi-project work (Track S)
 * a change to THIS module only, not a scattered sweep.
 *
 * Boundary notes:
 *   - `server-only`: this resolves request/owner context in the future, so it
 *     must never reach the client bundle. Client components that need to act on
 *     a project pass the resolved slug down as a prop, or POST to a route that
 *     calls this helper server-side.
 *   - Pure library helpers (e.g. `header-assignment-rules.ts`) intentionally do
 *     NOT call this; they keep a `"local-site"` *fallback default parameter* and
 *     every real caller passes the resolved slug. Those files are pure and
 *     client-reachable, so importing a server-only helper there is forbidden.
 */

/**
 * The slug of the single project that exists today.
 *
 * This is the ONLY place the literal lives. When Track S introduces real
 * projects, `getActiveProjectSlug` starts resolving from the request/owner and
 * this constant becomes the seed/default rather than the answer.
 */
export const DEFAULT_PROJECT_SLUG = "local-site";

/**
 * Returns the slug of the active project for the current request.
 *
 * Synchronous and constant today (single-project). Kept as a function — not a
 * bare constant — so Track S can make it request-scoped (reading owner/session)
 * without changing any call site.
 */
export function getActiveProjectSlug(): string {
  return DEFAULT_PROJECT_SLUG;
}
