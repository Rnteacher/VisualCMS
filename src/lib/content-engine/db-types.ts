/**
 * Content Engine — DB row types and pure mappers.
 *
 * These types mirror the exact column names of the `content_types` and
 * `content_fields` tables as defined in the Phase 3 migration.
 *
 * Mapping helpers convert raw DB rows into the canonical Phase 2 definition
 * types from `./types`.
 *
 * Rules:
 *   - No Supabase import.
 *   - No React import.
 *   - No server-only import.  (This file is pure; it can be imported by both
 *     server helpers and assertion scripts.)
 *   - No Hebrew strings.
 */

import type {
  ContentFieldDefinition,
  ContentFieldOptions,
  ContentFieldType,
  ContentTypeDefinition,
} from "./types";

// ---------------------------------------------------------------------------
// DB row shapes (column names match the migration exactly)
// ---------------------------------------------------------------------------

/**
 * Raw database row from `public.content_types`.
 *
 * Matches the columns created by `20260525120000_content_engine_foundation.sql`.
 */
export interface ContentTypeRow {
  id: string;
  site_id: string;
  key: string;
  label: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Raw database row from `public.content_fields`.
 *
 * `options` is typed as `Record<string, unknown>` because Supabase returns
 * JSONB columns as plain objects.  The application layer validates the shape
 * per `field_type` before using it.
 */
export interface ContentFieldRow {
  id: string;
  site_id: string;
  content_type_id: string;
  key: string;
  label: string;
  field_type: string;
  required: boolean;
  options: Record<string, unknown>;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

// ---------------------------------------------------------------------------
// Mappers: DB row → canonical definition type
// ---------------------------------------------------------------------------

/**
 * Converts a raw `content_types` DB row into a `ContentTypeDefinition`.
 *
 * `description` is carried as `undefined` (not `null`) when absent so that
 * callers can use `??` without seeing an explicit null.
 */
export function mapContentTypeRow(row: ContentTypeRow): ContentTypeDefinition {
  return {
    id: row.id,
    siteId: row.site_id,
    key: row.key,
    label: row.label,
    description: row.description ?? undefined,
  };
}

/**
 * Converts a raw `content_fields` DB row into a `ContentFieldDefinition`.
 *
 * `options` is omitted from the output when the DB row holds an empty object
 * (`{}`), which is the column default.  Callers that need to distinguish
 * "has options" from "no options" should check `definition.options !== undefined`.
 *
 * `field_type` is cast to `ContentFieldType`.  The DB CHECK constraint
 * guarantees the value is one of the known enum members.
 */
export function mapContentFieldRow(row: ContentFieldRow): ContentFieldDefinition {
  const hasOptions = Object.keys(row.options).length > 0;

  return {
    id: row.id,
    siteId: row.site_id,
    contentTypeId: row.content_type_id,
    key: row.key,
    label: row.label,
    fieldType: row.field_type as ContentFieldType,
    required: row.required,
    options: hasOptions
      ? (row.options as unknown as ContentFieldOptions)
      : undefined,
    sortOrder: row.sort_order,
  };
}
