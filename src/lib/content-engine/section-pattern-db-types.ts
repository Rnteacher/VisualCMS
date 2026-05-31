/**
 * Content Engine — DB row types and pure mapper for section_patterns.
 *
 * These types mirror the exact column names of the `section_patterns` table
 * defined in the Phase 6AB migration (20260529130000_section_patterns.sql).
 *
 * Rules:
 *   - No Supabase import.
 *   - No React import.
 *   - No server-only import.  (Pure — importable by server helpers and
 *     assertion scripts alike.)
 *   - No Hebrew strings.
 *
 * The `section_json` column stores a JSON array of GridSection objects.
 * `GridSection` is imported from the grid-cms schema (also pure — no React,
 * no Supabase, no server-only).
 */

import type { GridSection } from "@/lib/grid-cms/schema";

// ---------------------------------------------------------------------------
// DB row shape (column names match the migration exactly)
// ---------------------------------------------------------------------------

/**
 * Raw database row from `public.section_patterns`.
 *
 * Matches the columns created by `20260529130000_section_patterns.sql`.
 *
 * `section_json` is typed as `unknown` because Supabase returns JSONB columns
 * as plain JavaScript values.  The mapper casts it to `GridSection[]` — the
 * DB CHECK constraint guarantees it is always a JSON array.
 */
export interface SectionPatternRow {
  id: string;
  site_id: string;
  name: string;
  description: string | null;
  category: string;
  section_json: unknown;
  thumbnail_media_asset_id: string | null;
  is_archived: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

// ---------------------------------------------------------------------------
// Canonical application type
// ---------------------------------------------------------------------------

/**
 * A section pattern — the canonical application representation.
 *
 * Maps DB snake_case columns to camelCase properties.
 * Nullable DB fields (`description`, `thumbnail_media_asset_id`) become
 * optional TypeScript properties (absent rather than `null`).
 */
export interface SectionPattern {
  id: string;
  siteId: string;
  name: string;
  /** Absent (not `null`) when no description was saved. */
  description?: string;
  category: string;
  /** Deserialised array of GridSection objects from the `section_json` column. */
  sectionJson: GridSection[];
  /** Absent (not `null`) when no thumbnail has been assigned. */
  thumbnailMediaAssetId?: string;
  isArchived: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Mapper: DB row → SectionPattern
// ---------------------------------------------------------------------------

/**
 * Converts a raw `section_patterns` DB row into a `SectionPattern`.
 *
 * `description null`              → `undefined` (absent)
 * `thumbnail_media_asset_id null` → `undefined` (absent)
 * `section_json`                  → cast to `GridSection[]`
 *                                   (DB CHECK guarantees it is an array)
 *
 * The mapper does NOT mutate the input row.
 */
export function mapSectionPatternRow(row: SectionPatternRow): SectionPattern {
  return {
    id: row.id,
    siteId: row.site_id,
    name: row.name,
    description: row.description ?? undefined,
    category: row.category,
    sectionJson: row.section_json as GridSection[],
    thumbnailMediaAssetId: row.thumbnail_media_asset_id ?? undefined,
    isArchived: row.is_archived,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
