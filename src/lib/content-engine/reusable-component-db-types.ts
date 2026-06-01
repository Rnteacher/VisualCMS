/**
 * Content Engine — DB row types and pure mapper for reusable_components.
 *
 * These types mirror the exact column names of the `reusable_components` table
 * defined in the Phase X2 migration (20260531120000_reusable_components_and_slots.sql).
 *
 * Rules:
 *   - No Supabase import.
 *   - No React import.
 *   - No server-only import.  (Pure — importable by server helpers and
 *     assertion scripts alike.)
 *   - No Hebrew strings.
 *
 * The `layout_json` column stores a JSON ARRAY of GridSection objects — the
 * same canonical shape used by the page layout and section patterns. Unlike
 * section patterns (copy-on-insert), a reusable component is the SOURCE of
 * future linked instances; see docs/reusable-components-and-global-slots-plan.md.
 *
 * `GridSection` is imported from the grid-cms schema (also pure — no React,
 * no Supabase, no server-only).
 */

import type { GridSection } from "@/lib/grid-cms/schema";

// ---------------------------------------------------------------------------
// Status union
// ---------------------------------------------------------------------------

/**
 * Lifecycle status of a reusable component source.
 *
 * - `"draft"`     — being authored; not yet referenced by published pages.
 * - `"published"` — available for instances / slot assignments.
 * - `"archived"`  — retired; hidden from the library by default.
 *
 * The DB CHECK constraint guarantees only these values reach the mapper.
 */
export type ReusableComponentStatus = "draft" | "published" | "archived";

// ---------------------------------------------------------------------------
// DB row shape (column names match the migration exactly)
// ---------------------------------------------------------------------------

/**
 * Raw database row from `public.reusable_components`.
 *
 * Matches the columns created by
 * `20260531120000_reusable_components_and_slots.sql`.
 *
 * `layout_json` is typed as `unknown` because Supabase returns JSONB columns as
 * plain JavaScript values. The mapper casts it to `GridSection[]` — the DB
 * CHECK constraint guarantees it is always a JSON array.
 */
export interface ReusableComponentRow {
  id: string;
  site_id: string;
  name: string;
  description: string | null;
  category: string;
  layout_json: unknown;
  status: string;
  version: number;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

// ---------------------------------------------------------------------------
// Canonical application type
// ---------------------------------------------------------------------------

/**
 * A reusable component source — the canonical application representation.
 *
 * Maps DB snake_case columns to camelCase properties.
 * Nullable DB fields (`description`) become optional TypeScript properties
 * (absent rather than `null`). `status` is cast to the `ReusableComponentStatus`
 * union with a defensive fallback to `"draft"`.
 */
export interface ReusableComponent {
  id: string;
  siteId: string;
  name: string;
  /** Absent (not `null`) when no description was saved. */
  description?: string;
  category: string;
  /** Deserialised array of GridSection objects from the `layout_json` column. */
  layoutJson: GridSection[];
  status: ReusableComponentStatus;
  version: number;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// ReusableComponentMap — keyed by component ID for O(1) renderer lookup
// ---------------------------------------------------------------------------

/**
 * A map of resolved `ReusableComponent` records keyed by their `id`.
 *
 * Built by `resolveReusableComponents` in `src/lib/cms/reusable-components.ts`
 * and passed into `GridPageRenderer` alongside `MediaAssetMap`.
 *
 * Components that are missing, archived, or fail layout validation are NOT
 * included in the map — their widgets render a safe placeholder instead.
 */
export type ReusableComponentMap = Record<string, ReusableComponent>;

// ---------------------------------------------------------------------------
// Mapper: DB row → ReusableComponent
// ---------------------------------------------------------------------------

/**
 * Converts a raw `reusable_components` DB row into a `ReusableComponent`.
 *
 * `description null` → `undefined` (absent)
 * `layout_json`      → cast to `GridSection[]` (DB CHECK guarantees an array)
 * `status`           → cast to `ReusableComponentStatus`; unknown values fall
 *                      back defensively to `"draft"` so callers never receive
 *                      an invalid union member.
 *
 * The mapper does NOT mutate the input row.
 */
export function mapReusableComponentRow(
  row: ReusableComponentRow,
): ReusableComponent {
  return {
    id: row.id,
    siteId: row.site_id,
    name: row.name,
    description: row.description ?? undefined,
    category: row.category,
    layoutJson: row.layout_json as GridSection[],
    status: isKnownReusableComponentStatus(row.status) ? row.status : "draft",
    version: row.version,
    isArchived: row.is_archived,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// ---------------------------------------------------------------------------
// Internal helper
// ---------------------------------------------------------------------------

function isKnownReusableComponentStatus(
  value: string,
): value is ReusableComponentStatus {
  return value === "draft" || value === "published" || value === "archived";
}
