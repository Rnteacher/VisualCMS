/**
 * Content Engine — DB row types and pure mapper for site_layout_assignments.
 *
 * These types mirror the exact column names of the `site_layout_assignments`
 * table defined in the Phase X2 migration
 * (20260531120000_reusable_components_and_slots.sql).
 *
 * A site layout assignment binds a reusable component to a global header/footer
 * SLOT, scoped to all pages / a single page / a route base / a content type.
 * See docs/reusable-components-and-global-slots-plan.md §6.
 *
 * Rules:
 *   - No Supabase import.
 *   - No React import.
 *   - No server-only import.  (Pure.)
 *   - No Hebrew strings.
 */

// ---------------------------------------------------------------------------
// Slot + scope unions
// ---------------------------------------------------------------------------

/** Which global layout slot an assignment fills. */
export type SiteLayoutSlot = "header" | "footer";

/**
 * Assignment scope. Determines which target field is required:
 *   - `"all"`          — applies to every page (no target field).
 *   - `"page"`         — applies to one page (`pageId`).
 *   - `"route_base"`   — applies to a route group (`routeBase`).
 *   - `"content_type"` — applies to a content type's pages (`contentTypeId`).
 */
export type SiteLayoutAssignmentScope =
  | "all"
  | "page"
  | "route_base"
  | "content_type";

// ---------------------------------------------------------------------------
// DB row shape (column names match the migration exactly)
// ---------------------------------------------------------------------------

/**
 * Raw database row from `public.site_layout_assignments`.
 *
 * Matches the columns created by
 * `20260531120000_reusable_components_and_slots.sql`.
 */
export interface SiteLayoutAssignmentRow {
  id: string;
  site_id: string;
  slot: string;
  component_id: string;
  scope: string;
  page_id: string | null;
  route_base: string | null;
  content_type_id: string | null;
  priority: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// ---------------------------------------------------------------------------
// Canonical application type
// ---------------------------------------------------------------------------

/**
 * A site layout assignment — the canonical application representation.
 *
 * Maps DB snake_case columns to camelCase properties. Nullable target fields
 * (`page_id`, `route_base`, `content_type_id`) become optional TypeScript
 * properties (absent rather than `null`). `slot` and `scope` are cast to their
 * unions with defensive fallbacks (`"footer"` / `"all"`).
 */
export interface SiteLayoutAssignment {
  id: string;
  siteId: string;
  slot: SiteLayoutSlot;
  componentId: string;
  scope: SiteLayoutAssignmentScope;
  /** Present only when `scope === "page"`. */
  pageId?: string;
  /** Present only when `scope === "route_base"`. */
  routeBase?: string;
  /** Present only when `scope === "content_type"`. */
  contentTypeId?: string;
  priority: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Mapper: DB row → SiteLayoutAssignment
// ---------------------------------------------------------------------------

/**
 * Converts a raw `site_layout_assignments` DB row into a `SiteLayoutAssignment`.
 *
 * `page_id null` / `route_base null` / `content_type_id null` → `undefined`
 * `slot`  → cast to `SiteLayoutSlot`; unknown falls back to `"footer"`
 * `scope` → cast to `SiteLayoutAssignmentScope`; unknown falls back to `"all"`
 *
 * The DB CHECK constraints guarantee only known slot/scope values and a valid
 * scope→target combination reach this mapper; the fallbacks are defensive only.
 *
 * The mapper does NOT mutate the input row.
 */
export function mapSiteLayoutAssignmentRow(
  row: SiteLayoutAssignmentRow,
): SiteLayoutAssignment {
  return {
    id: row.id,
    siteId: row.site_id,
    slot: isKnownSiteLayoutSlot(row.slot) ? row.slot : "footer",
    componentId: row.component_id,
    scope: isKnownSiteLayoutAssignmentScope(row.scope) ? row.scope : "all",
    pageId: row.page_id ?? undefined,
    routeBase: row.route_base ?? undefined,
    contentTypeId: row.content_type_id ?? undefined,
    priority: row.priority,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function isKnownSiteLayoutSlot(value: string): value is SiteLayoutSlot {
  return value === "header" || value === "footer";
}

function isKnownSiteLayoutAssignmentScope(
  value: string,
): value is SiteLayoutAssignmentScope {
  return (
    value === "all" ||
    value === "page" ||
    value === "route_base" ||
    value === "content_type"
  );
}
