/**
 * Pure resolution helpers for site layout (header/footer) slot assignments.
 *
 * Rules:
 *   - No Supabase import.
 *   - No React import.
 *   - No server-only import.  (Pure — importable by server helpers and
 *     assertion scripts alike.)
 *   - No Hebrew strings.
 *   - No side effects.
 *
 * These helpers decide WHICH assignment wins for a given page context. They do
 * NOT load components or validate layouts — the server-only resolver does that
 * after this pure step picks the ordered candidate list.
 *
 * Precedence model (Phase X5):
 *
 *   1. Scope precedence (primary, most specific wins):
 *        page  >  content_type  >  route_base  >  all
 *   2. Priority (within the same scope): HIGHER priority wins.
 *        Rationale: the Phase X2 migration comment and the existing
 *        `getActiveSiteLayoutAssignmentsForSlot` ordering already established
 *        "higher priority wins" (orders `priority desc`). X5 keeps that
 *        convention for consistency with the shipped schema/helper. (The X5
 *        brief suggested "lower priority wins" but explicitly marked the rule
 *        as recommended / choose-and-document; higher-wins is chosen here.)
 *   3. Tie-break (same scope AND same priority): the most recently created
 *        assignment wins (`createdAt` descending). Deterministic.
 *
 * Only the caller's already-active assignments should be passed in; this module
 * does not re-check `isActive` (the server query filters that), but a defensive
 * `isActive` filter is applied anyway so the pure function is safe in isolation.
 */

import type {
  SiteLayoutAssignment,
  SiteLayoutAssignmentScope,
  SiteLayoutSlot,
} from "./site-layout-assignment-db-types";

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

/**
 * The page-render context an assignment is matched against.
 * All fields are optional — a bare `/preview/[slug]` page may have only a
 * `pageId`; a content single route may have `routeBase` + `contentTypeId`.
 */
export type SiteLayoutAssignmentContext = {
  pageId?: string;
  routeBase?: string;
  contentTypeId?: string;
};

// ---------------------------------------------------------------------------
// Scope precedence rank (lower number = more specific = higher precedence)
// ---------------------------------------------------------------------------

const SCOPE_RANK: Record<SiteLayoutAssignmentScope, number> = {
  page: 0,
  content_type: 1,
  route_base: 2,
  all: 3,
};

// ---------------------------------------------------------------------------
// Matching
// ---------------------------------------------------------------------------

/**
 * Returns `true` when an assignment's scope matches the given page context.
 *
 *   - `all`          → always matches.
 *   - `page`         → matches when `context.pageId === assignment.pageId`.
 *   - `route_base`   → matches when `context.routeBase === assignment.routeBase`.
 *   - `content_type` → matches when
 *                      `context.contentTypeId === assignment.contentTypeId`.
 *
 * A scoped assignment whose target is absent in the context never matches
 * (e.g. a `page` assignment cannot match when the context has no `pageId`).
 */
export function assignmentMatchesContext(
  assignment: SiteLayoutAssignment,
  context: SiteLayoutAssignmentContext,
): boolean {
  switch (assignment.scope) {
    case "all":
      return true;
    case "page":
      return (
        !!context.pageId &&
        !!assignment.pageId &&
        assignment.pageId === context.pageId
      );
    case "route_base":
      return (
        !!context.routeBase &&
        !!assignment.routeBase &&
        assignment.routeBase === context.routeBase
      );
    case "content_type":
      return (
        !!context.contentTypeId &&
        !!assignment.contentTypeId &&
        assignment.contentTypeId === context.contentTypeId
      );
    default:
      return false;
  }
}

// ---------------------------------------------------------------------------
// Precedence comparison
// ---------------------------------------------------------------------------

/**
 * Comparator implementing the X5 precedence model. Returns a negative number
 * when `a` should be preferred over `b`, positive when `b` should win, 0 when
 * fully tied (which should not happen for distinct rows because `createdAt`
 * timestamps differ).
 */
export function compareSiteLayoutAssignmentPrecedence(
  a: SiteLayoutAssignment,
  b: SiteLayoutAssignment,
): number {
  // 1. Scope precedence (more specific first).
  const scopeDelta = SCOPE_RANK[a.scope] - SCOPE_RANK[b.scope];
  if (scopeDelta !== 0) return scopeDelta;

  // 2. Higher priority first.
  if (a.priority !== b.priority) return b.priority - a.priority;

  // 3. Newer createdAt first (deterministic tie-break).
  return b.createdAt.localeCompare(a.createdAt);
}

// ---------------------------------------------------------------------------
// Candidate ordering
// ---------------------------------------------------------------------------

/**
 * Returns the matching assignments for `slot` in `context`, ordered from most
 * to least preferred per the X5 precedence model.
 *
 * The server-only resolver iterates this ordered list and picks the first
 * candidate whose referenced component is published, non-archived, and has a
 * valid layout. Returning the full ordered list (rather than a single winner)
 * lets the server skip an unusable top candidate and fall back to the next.
 *
 * Pure — does not mutate `assignments`.
 */
export function orderSiteLayoutAssignmentCandidates(
  assignments: SiteLayoutAssignment[],
  slot: SiteLayoutSlot,
  context: SiteLayoutAssignmentContext,
): SiteLayoutAssignment[] {
  return assignments
    .filter((a) => a.isActive)
    .filter((a) => a.slot === slot)
    .filter((a) => assignmentMatchesContext(a, context))
    .slice()
    .sort(compareSiteLayoutAssignmentPrecedence);
}
