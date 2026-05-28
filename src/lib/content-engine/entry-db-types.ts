/**
 * Content Engine — DB row types and pure mappers for entries and field values.
 *
 * These types mirror the exact column names of the `content_entries` and
 * `content_field_values` tables as defined in the Phase 6F migration.
 *
 * Rules:
 *   - No Supabase import.
 *   - No React import.
 *   - No server-only import.  (This file is pure; it can be imported by both
 *     server helpers and assertion scripts.)
 *   - No Hebrew strings.
 */

import type {
  ContentEntry,
  ContentEntryStatus,
  ContentFieldValue,
  ContentFieldValuePayload,
} from "./types";

// ---------------------------------------------------------------------------
// DB row shapes (column names match the migration exactly)
// ---------------------------------------------------------------------------

/**
 * Raw database row from `public.content_entries`.
 *
 * Matches the columns created by
 * `20260527160000_content_entries_and_values.sql`.
 */
export interface ContentEntryRow {
  id: string;
  site_id: string;
  content_type_id: string;
  content_type_key: string;
  slug: string | null;
  title: string;
  status: string;
  created_at: string;
  updated_at: string;
}

/**
 * Raw database row from `public.content_field_values`.
 *
 * `value` is typed as `unknown` because Supabase returns JSONB columns as
 * plain JavaScript values.  The application layer validates the shape per
 * `field_type` before using it.
 */
export interface ContentFieldValueRow {
  id: string;
  site_id: string;
  entry_id: string;
  field_id: string;
  field_key: string;
  value: unknown;
  created_at: string;
  updated_at: string;
}

// ---------------------------------------------------------------------------
// Mappers: DB row → canonical type
// ---------------------------------------------------------------------------

/**
 * Converts a raw `content_entries` DB row into a `ContentEntry`.
 *
 * `slug` is carried as `undefined` (not `null`) when absent so that
 * callers can use `??` without seeing an explicit null.
 *
 * `status` is cast to `ContentEntryStatus`.  The DB CHECK constraint
 * guarantees the value is one of the known enum members.
 */
export function mapContentEntryRow(row: ContentEntryRow): ContentEntry {
  return {
    id: row.id,
    siteId: row.site_id,
    contentTypeId: row.content_type_id,
    contentTypeKey: row.content_type_key,
    slug: row.slug ?? undefined,
    title: row.title,
    status: row.status as ContentEntryStatus,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Converts a raw `content_field_values` DB row into a `ContentFieldValue`.
 *
 * The `value` JSONB column is cast to `ContentFieldValuePayload`.
 * The DB stores exactly what the application wrote; no further validation is
 * performed here — callers must validate the payload shape against the field
 * type before rendering.
 */
export function mapContentFieldValueRow(
  row: ContentFieldValueRow,
): ContentFieldValue {
  return {
    id: row.id,
    siteId: row.site_id,
    entryId: row.entry_id,
    fieldId: row.field_id,
    fieldKey: row.field_key,
    value: row.value as ContentFieldValuePayload,
  };
}
