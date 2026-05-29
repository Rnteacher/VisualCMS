/**
 * Content Engine — DB row types and pure mappers for content_templates.
 *
 * These types mirror the exact column names of the `content_templates` table
 * defined in the Phase 6R migration.
 *
 * Rules:
 *   - No Supabase import.
 *   - No React import.
 *   - No server-only import.  (Pure — importable by server helpers and
 *     assertion scripts alike.)
 *   - No Hebrew strings.
 */

// ---------------------------------------------------------------------------
// Mode union
// ---------------------------------------------------------------------------

/**
 * Template mode.
 *
 * - `"single"` — renders one content entry per request at `/<routeBase>/<entrySlug>`.
 * - `"archive"` — deferred; will list entries at `/<routeBase>`.
 * - `"listing"` — deferred; similar to archive with filtering.
 *
 * MVP only creates `"single"` templates; the DB CHECK constraint allows all
 * three so the type system can evolve without a migration.
 */
export type ContentTemplateMode = "single" | "archive" | "listing";

// ---------------------------------------------------------------------------
// DB row shape (column names match the migration exactly)
// ---------------------------------------------------------------------------

/**
 * Raw database row from `public.content_templates`.
 *
 * Matches the columns created by `20260529120000_content_templates.sql`.
 */
export interface ContentTemplateRow {
  id: string;
  site_id: string;
  content_type_id: string;
  page_id: string;
  mode: string;
  route_base: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// ---------------------------------------------------------------------------
// Canonical application type
// ---------------------------------------------------------------------------

/**
 * A content template assignment — the canonical application representation.
 *
 * Maps DB snake_case columns to camelCase properties.  `mode` is cast to the
 * `ContentTemplateMode` union; the DB CHECK constraint guarantees only known
 * values reach this mapper.
 */
export interface ContentTemplate {
  id: string;
  siteId: string;
  contentTypeId: string;
  pageId: string;
  mode: ContentTemplateMode;
  routeBase: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Mapper: DB row → ContentTemplate
// ---------------------------------------------------------------------------

/**
 * Converts a raw `content_templates` DB row into a `ContentTemplate`.
 *
 * `mode` is cast to `ContentTemplateMode`.  The DB CHECK constraint guarantees
 * the value is one of the known members; a defensive fallback to `"single"` is
 * applied for unrecognised values so callers never receive an invalid union.
 */
export function mapContentTemplateRow(row: ContentTemplateRow): ContentTemplate {
  return {
    id: row.id,
    siteId: row.site_id,
    contentTypeId: row.content_type_id,
    pageId: row.page_id,
    mode: isKnownContentTemplateMode(row.mode) ? row.mode : "single",
    routeBase: row.route_base,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// ---------------------------------------------------------------------------
// Route-base helpers (pure — used by both client validation and server helpers)
// ---------------------------------------------------------------------------

/**
 * Reserved path segments that must not be used as route bases.
 * Mirrors the DB CHECK constraint so application-layer validation can reject
 * them before hitting the database.
 */
export const RESERVED_ROUTE_BASES: ReadonlySet<string> = new Set([
  "admin",
  "preview",
  "auth",
  "media",
  "debug",
  "api",
]);

/**
 * Accepted route-base format:
 *   - lowercase ASCII
 *   - starts with a letter
 *   - may contain letters, digits, hyphens
 *   - no slashes, no spaces
 *
 * Mirrors the DB CHECK constraint `content_templates_route_base_format`.
 */
const ROUTE_BASE_PATTERN = /^[a-z][a-z0-9-]*$/;

/**
 * Returns `true` when `value` satisfies the route-base format rules AND is
 * not a reserved segment.  Does not trim or normalise the input.
 */
export function isValidRouteBase(value: string): boolean {
  if (!value || !ROUTE_BASE_PATTERN.test(value)) return false;
  if (RESERVED_ROUTE_BASES.has(value)) return false;
  return true;
}

/**
 * Returns `true` when `value` is a reserved route-base segment.
 */
export function isReservedRouteBase(value: string): boolean {
  return RESERVED_ROUTE_BASES.has(value);
}

/**
 * Normalises a candidate route-base string:
 *   - trims whitespace
 *   - lowercases the result
 *
 * Does NOT validate the result — callers should pass the output through
 * `isValidRouteBase` after normalisation.
 */
export function normalizeRouteBase(value: string): string {
  return value.trim().toLowerCase();
}

// ---------------------------------------------------------------------------
// Internal helper
// ---------------------------------------------------------------------------

function isKnownContentTemplateMode(value: string): value is ContentTemplateMode {
  return value === "single" || value === "archive" || value === "listing";
}
