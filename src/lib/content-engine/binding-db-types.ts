/**
 * Content Engine binding DB row types and pure mappers.
 *
 * Mirrors `public.content_template_bindings`.
 *
 * Rules:
 *   - No Supabase import.
 *   - No React import.
 *   - No server-only import.
 *   - No Hebrew strings.
 */

import type { BindingFallbackPolicy, ContentFieldBinding } from "./types";

/**
 * Raw database row from `public.content_template_bindings`.
 */
export interface ContentTemplateBindingRow {
  id: string;
  site_id: string;
  page_id: string | null;
  template_id: string | null;
  widget_id: string;
  prop_path: string;
  content_type_id: string;
  field_id: string;
  fallback_policy: string;
  created_at: string;
  updated_at: string;
}

/**
 * Maps DB fallback policy text to the public binding union.
 *
 * The DB constraint allows only `literal` and `hide`; this function still
 * falls back to `literal` so assertion scripts and future import paths remain
 * defensive around malformed rows.
 */
export function mapBindingFallbackPolicy(
  value: string,
): BindingFallbackPolicy {
  return value === "hide" ? "hide" : "literal";
}

/**
 * Converts a raw `content_template_bindings` DB row into a
 * `ContentFieldBinding`.
 *
 * Nullable DB target columns map to omitted optional properties, matching the
 * existing content-engine mapper style.
 */
export function mapContentTemplateBindingRow(
  row: ContentTemplateBindingRow,
): ContentFieldBinding {
  return {
    id: row.id,
    siteId: row.site_id,
    pageId: row.page_id ?? undefined,
    templateId: row.template_id ?? undefined,
    widgetId: row.widget_id,
    propPath: row.prop_path,
    contentTypeId: row.content_type_id,
    fieldId: row.field_id,
    fallbackPolicy: mapBindingFallbackPolicy(row.fallback_policy),
  };
}
