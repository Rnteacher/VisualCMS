/**
 * Lightweight runtime validation for the GridCMS layout schema.
 *
 * No external validation library is used. This intentionally stays small —
 * when full schema validation becomes necessary (e.g. for editor input),
 * add Zod and replace these helpers with a generated validator.
 */

import { createDefaultGridPageLayout } from "./defaults";
import type { GridPageLayout } from "./schema";

// ---------------------------------------------------------------------------
// Type guard
// ---------------------------------------------------------------------------

/**
 * Returns true if `value` looks like a valid GridPageLayout.
 *
 * Currently checks only the minimum structural requirements:
 *   - Is an object (not null).
 *   - Has `version === 1`.
 *   - Has a `sections` array.
 *
 * Individual section and widget shapes are not deeply validated here.
 * If deeper validation is needed, add it incrementally.
 */
export function isGridPageLayout(value: unknown): value is GridPageLayout {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return candidate["version"] === 1 && Array.isArray(candidate["sections"]);
}

// ---------------------------------------------------------------------------
// Normalizer
// ---------------------------------------------------------------------------

/**
 * Returns `value` if it satisfies `isGridPageLayout`, otherwise returns a
 * fresh default layout.
 *
 * Use this whenever reading `pages.layout` from the database to ensure
 * downstream code always receives a valid GridPageLayout, even if the
 * stored JSON is empty, null, or from an old/unknown schema version.
 */
export function normalizeGridPageLayout(value: unknown): GridPageLayout {
  if (isGridPageLayout(value)) {
    return value;
  }
  return createDefaultGridPageLayout();
}
