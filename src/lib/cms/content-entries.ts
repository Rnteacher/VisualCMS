/**
 * content-entries.ts — server-only CRUD helpers for content entries and field values.
 *
 * Import boundary: this file must NOT be imported by client components,
 * the public renderer, or any file reachable from the browser bundle.
 *
 * Phase 6F scope: create/fetch entries, upsert field values, list values for
 * an entry.  No UI, no routes, no binding resolution here.
 */

import "server-only";

import { getActiveSiteBySlug } from "@/lib/cms/site";
import { listContentFields } from "@/lib/cms/content-engine";
import { normalizeContentKey, isValidContentKey } from "@/lib/content-engine/helpers";
import {
  mapContentEntryRow,
  mapContentFieldValueRow,
  type ContentEntryRow,
  type ContentFieldValueRow,
} from "@/lib/content-engine/entry-db-types";
import type {
  ContentEntry,
  ContentFieldDefinition,
  ContentFieldValue,
  ContentFieldValuePayload,
} from "@/lib/content-engine/types";
import { createServerClient } from "@/lib/supabase/server";

// ---------------------------------------------------------------------------
// Error codes
// ---------------------------------------------------------------------------

export type ContentEntryError =
  | "site_not_found"
  | "content_type_not_found"
  | "entry_not_found"
  | "field_not_found"
  | "duplicate_slug"
  | "invalid_slug"
  | "invalid_title"
  | "database_error";

// ---------------------------------------------------------------------------
// Input / result types
// ---------------------------------------------------------------------------

export type CreateContentEntryInput = {
  siteSlug: string;
  /** Key of the content type this entry belongs to. */
  contentTypeKey: string;
  /** URL-friendly slug.  Optional.  Must be non-empty if provided. */
  slug?: string;
  /** Display title.  Required. */
  title: string;
  /** Initial publication state.  Defaults to "draft". */
  status?: "draft" | "published" | "archived";
};

export type GetContentEntryBySlugInput = {
  siteSlug: string;
  contentTypeKey: string;
  slug: string;
};

export type GetContentEntryBySlugAndContentTypeIdInput = {
  siteSlug: string;
  /** UUID of the content type (from content_templates.content_type_id). */
  contentTypeId: string;
  slug: string;
  /**
   * When true, only entries with status = "published" are returned.
   * Use on the public single route.  Leave false (default) for admin
   * preview routes that need draft entries.
   */
  publishedOnly?: boolean;
};

export type UpdateContentEntryStatusInput = {
  siteSlug: string;
  entryId: string;
  status: "draft" | "published" | "archived";
};

export type UpdateContentEntryStatusResult =
  | { ok: true; entry: ContentEntry }
  | { ok: false; error: ContentEntryError };

export type GetContentEntryByIdInput = {
  siteSlug: string;
  entryId: string;
};

export type UpsertContentFieldValueInput = {
  siteSlug: string;
  entryId: string;
  /** Key of the field.  Used to resolve field_id. */
  fieldKey: string;
  value: ContentFieldValuePayload;
};

export type ListContentFieldValuesForEntryInput = {
  siteSlug: string;
  entryId: string;
};

export type CreateContentEntryResult =
  | { ok: true; entry: ContentEntry }
  | { ok: false; error: ContentEntryError };

export type GetContentEntryResult =
  | { ok: true; entry: ContentEntry | null }
  | { ok: false; error: ContentEntryError };

export type UpsertContentFieldValueResult =
  | { ok: true; value: ContentFieldValue }
  | { ok: false; error: ContentEntryError };

export type ListContentFieldValuesResult =
  | { ok: true; values: ContentFieldValue[] }
  | { ok: false; error: ContentEntryError };

export type ListContentEntriesInput = {
  siteSlug: string;
  contentTypeKey: string;
};

export type ListContentEntriesResult =
  | { ok: true; entries: ContentEntry[] }
  | { ok: false; error: ContentEntryError };

export type GetContentEntryWithValuesResult =
  | {
      ok: true;
      entry: ContentEntry;
      fields: ContentFieldDefinition[];
      values: ContentFieldValue[];
    }
  | { ok: false; error: ContentEntryError };

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

type ResolvedSite = { id: string };

async function resolveSite(
  siteSlug: string,
): Promise<{ ok: true; site: ResolvedSite } | { ok: false; error: "site_not_found" }> {
  const site = await getActiveSiteBySlug(siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };
  return { ok: true, site: { id: site.id } };
}

// ---------------------------------------------------------------------------
// createContentEntry
// ---------------------------------------------------------------------------

/**
 * Creates a new content entry under a content type identified by key.
 *
 * The content type must already exist for this site.  The slug, if provided,
 * must be unique within the (site, content type) scope.
 */
export async function createContentEntry(
  input: CreateContentEntryInput,
): Promise<CreateContentEntryResult> {
  const title = input.title.trim();
  if (!title) return { ok: false, error: "invalid_title" };

  const slug = input.slug?.trim() || undefined;
  if (slug !== undefined && !slug) {
    return { ok: false, error: "invalid_slug" };
  }

  const contentTypeKey = normalizeContentKey(input.contentTypeKey);
  if (!isValidContentKey(contentTypeKey)) {
    return { ok: false, error: "content_type_not_found" };
  }

  const siteResult = await resolveSite(input.siteSlug);
  if (!siteResult.ok) return siteResult;
  const { site } = siteResult;

  const supabase = createServerClient();

  // Resolve content type id.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: ctRow, error: ctError } = await (supabase as any)
    .from("content_types")
    .select("id, key")
    .eq("site_id", site.id)
    .eq("key", contentTypeKey)
    .maybeSingle();

  if (ctError) {
    console.error("[createContentEntry:resolveType]", ctError.message);
    return { ok: false, error: "database_error" };
  }
  if (!ctRow) return { ok: false, error: "content_type_not_found" };

  const rowValues = {
    site_id: site.id,
    content_type_id: ctRow.id as string,
    content_type_key: contentTypeKey,
    slug: slug ?? null,
    title,
    status: input.status ?? "draft",
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: inserted, error: insertError } = await (supabase as any)
    .from("content_entries")
    .insert(rowValues)
    .select("*")
    .single();

  if (insertError) {
    console.error("[createContentEntry:insert]", insertError.message);
    // Postgres unique violation code
    if ((insertError as { code?: string }).code === "23505") {
      return { ok: false, error: "duplicate_slug" };
    }
    return { ok: false, error: "database_error" };
  }

  return { ok: true, entry: mapContentEntryRow(inserted as ContentEntryRow) };
}

// ---------------------------------------------------------------------------
// getContentEntryBySlug
// ---------------------------------------------------------------------------

/**
 * Fetches a content entry by its (contentTypeKey, slug) pair.
 *
 * Returns `{ ok: true, entry: null }` when not found (not an error).
 */
export async function getContentEntryBySlug(
  input: GetContentEntryBySlugInput,
): Promise<GetContentEntryResult> {
  const slug = input.slug.trim();
  if (!slug) return { ok: false, error: "invalid_slug" };

  const contentTypeKey = normalizeContentKey(input.contentTypeKey);
  if (!isValidContentKey(contentTypeKey)) {
    return { ok: false, error: "content_type_not_found" };
  }

  const siteResult = await resolveSite(input.siteSlug);
  if (!siteResult.ok) return siteResult;
  const { site } = siteResult;

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("content_entries")
    .select("*")
    .eq("site_id", site.id)
    .eq("content_type_key", contentTypeKey)
    .eq("slug", slug)
    .maybeSingle();

  if (error) {
    console.error("[getContentEntryBySlug]", error.message);
    return { ok: false, error: "database_error" };
  }

  return {
    ok: true,
    entry: data ? mapContentEntryRow(data as ContentEntryRow) : null,
  };
}

// ---------------------------------------------------------------------------
// getContentEntryBySlugAndContentTypeId
// ---------------------------------------------------------------------------

/**
 * Fetches a content entry by its (contentTypeId UUID, slug) pair.
 *
 * Used by the public single route handler (Phase 6U) where the template row
 * exposes `contentTypeId` as a UUID — not the string key — so this variant
 * avoids a redundant content_types lookup.
 *
 * Returns `{ ok: true, entry: null }` when not found (not an error).
 */
export async function getContentEntryBySlugAndContentTypeId(
  input: GetContentEntryBySlugAndContentTypeIdInput,
): Promise<GetContentEntryResult> {
  const slug = input.slug.trim();
  if (!slug) return { ok: false, error: "invalid_slug" };

  const contentTypeId = input.contentTypeId.trim();
  if (!contentTypeId) return { ok: false, error: "content_type_not_found" };

  const siteResult = await resolveSite(input.siteSlug);
  if (!siteResult.ok) return siteResult;
  const { site } = siteResult;

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query = (supabase as any)
    .from("content_entries")
    .select("*")
    .eq("site_id", site.id)
    .eq("content_type_id", contentTypeId)
    .eq("slug", slug);

  if (input.publishedOnly) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    query = (query as any).eq("status", "published");
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (query as any).maybeSingle();

  if (error) {
    console.error("[getContentEntryBySlugAndContentTypeId]", error.message);
    return { ok: false, error: "database_error" };
  }

  return {
    ok: true,
    entry: data ? mapContentEntryRow(data as ContentEntryRow) : null,
  };
}

// ---------------------------------------------------------------------------
// getContentEntryById
// ---------------------------------------------------------------------------

/**
 * Fetches a content entry by its UUID primary key.
 *
 * Returns `{ ok: true, entry: null }` when not found (not an error).
 */
export async function getContentEntryById(
  input: GetContentEntryByIdInput,
): Promise<GetContentEntryResult> {
  const entryId = input.entryId.trim();
  if (!entryId) return { ok: true, entry: null };

  const siteResult = await resolveSite(input.siteSlug);
  if (!siteResult.ok) return siteResult;
  const { site } = siteResult;

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("content_entries")
    .select("*")
    .eq("site_id", site.id)
    .eq("id", entryId)
    .maybeSingle();

  if (error) {
    console.error("[getContentEntryById]", error.message);
    return { ok: false, error: "database_error" };
  }

  return {
    ok: true,
    entry: data ? mapContentEntryRow(data as ContentEntryRow) : null,
  };
}

// ---------------------------------------------------------------------------
// upsertContentFieldValue
// ---------------------------------------------------------------------------

/**
 * Creates or updates the stored value for a (entry, fieldKey) pair.
 *
 * The field must already exist in the database under the same site as the
 * entry's content type.  The unique constraint on (entry_id, field_id)
 * is honoured via an explicit update-then-insert flow (same pattern as
 * createPageContentBinding in content-bindings.ts).
 */
export async function upsertContentFieldValue(
  input: UpsertContentFieldValueInput,
): Promise<UpsertContentFieldValueResult> {
  const entryId = input.entryId.trim();
  if (!entryId) return { ok: false, error: "entry_not_found" };

  const fieldKey = normalizeContentKey(input.fieldKey);
  if (!isValidContentKey(fieldKey)) {
    return { ok: false, error: "field_not_found" };
  }

  const siteResult = await resolveSite(input.siteSlug);
  if (!siteResult.ok) return siteResult;
  const { site } = siteResult;

  const supabase = createServerClient();

  // Resolve entry to get content_type_id.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: entryRow, error: entryError } = await (supabase as any)
    .from("content_entries")
    .select("id, content_type_id")
    .eq("site_id", site.id)
    .eq("id", entryId)
    .maybeSingle();

  if (entryError) {
    console.error("[upsertContentFieldValue:resolveEntry]", entryError.message);
    return { ok: false, error: "database_error" };
  }
  if (!entryRow) return { ok: false, error: "entry_not_found" };

  // Resolve field by key within the content type.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: fieldRow, error: fieldError } = await (supabase as any)
    .from("content_fields")
    .select("id, key")
    .eq("site_id", site.id)
    .eq("content_type_id", entryRow.content_type_id as string)
    .eq("key", fieldKey)
    .maybeSingle();

  if (fieldError) {
    console.error("[upsertContentFieldValue:resolveField]", fieldError.message);
    return { ok: false, error: "database_error" };
  }
  if (!fieldRow) return { ok: false, error: "field_not_found" };

  const rowValues = {
    site_id: site.id,
    entry_id: entryId,
    field_id: fieldRow.id as string,
    field_key: fieldKey,
    value: input.value,
  };

  // Try update first.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: updated, error: updateError } = await (supabase as any)
    .from("content_field_values")
    .update(rowValues)
    .eq("site_id", site.id)
    .eq("entry_id", entryId)
    .eq("field_id", fieldRow.id as string)
    .select("*")
    .maybeSingle();

  if (updateError) {
    console.error("[upsertContentFieldValue:update]", updateError.message);
    return { ok: false, error: "database_error" };
  }

  if (updated) {
    return {
      ok: true,
      value: mapContentFieldValueRow(updated as ContentFieldValueRow),
    };
  }

  // Insert new row.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: inserted, error: insertError } = await (supabase as any)
    .from("content_field_values")
    .insert(rowValues)
    .select("*")
    .single();

  if (insertError) {
    console.error("[upsertContentFieldValue:insert]", insertError.message);
    return { ok: false, error: "database_error" };
  }

  return {
    ok: true,
    value: mapContentFieldValueRow(inserted as ContentFieldValueRow),
  };
}

// ---------------------------------------------------------------------------
// listContentFieldValuesForEntry
// ---------------------------------------------------------------------------

/**
 * Lists all stored field values for a given entry, ordered by field_key.
 */
export async function listContentFieldValuesForEntry(
  input: ListContentFieldValuesForEntryInput,
): Promise<ListContentFieldValuesResult> {
  const entryId = input.entryId.trim();
  if (!entryId) return { ok: false, error: "entry_not_found" };

  const siteResult = await resolveSite(input.siteSlug);
  if (!siteResult.ok) return siteResult;
  const { site } = siteResult;

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("content_field_values")
    .select("*")
    .eq("site_id", site.id)
    .eq("entry_id", entryId)
    .order("field_key", { ascending: true });

  if (error) {
    console.error("[listContentFieldValuesForEntry]", error.message);
    return { ok: false, error: "database_error" };
  }

  return {
    ok: true,
    values: ((data ?? []) as ContentFieldValueRow[]).map(
      mapContentFieldValueRow,
    ),
  };
}

// ---------------------------------------------------------------------------
// listContentEntries
// ---------------------------------------------------------------------------

/**
 * Lists all content entries for a given content type, ordered by updated_at desc.
 */
export async function listContentEntries(
  input: ListContentEntriesInput,
): Promise<ListContentEntriesResult> {
  const contentTypeKey = normalizeContentKey(input.contentTypeKey);
  if (!isValidContentKey(contentTypeKey)) {
    return { ok: false, error: "content_type_not_found" };
  }

  const siteResult = await resolveSite(input.siteSlug);
  if (!siteResult.ok) return siteResult;
  const { site } = siteResult;

  const supabase = createServerClient();

  // Verify the content type exists.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: ctRow, error: ctError } = await (supabase as any)
    .from("content_types")
    .select("id")
    .eq("site_id", site.id)
    .eq("key", contentTypeKey)
    .maybeSingle();

  if (ctError) {
    console.error("[listContentEntries:resolveType]", ctError.message);
    return { ok: false, error: "database_error" };
  }
  if (!ctRow) return { ok: false, error: "content_type_not_found" };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("content_entries")
    .select("*")
    .eq("site_id", site.id)
    .eq("content_type_id", ctRow.id as string)
    .order("updated_at", { ascending: false });

  if (error) {
    console.error("[listContentEntries]", error.message);
    return { ok: false, error: "database_error" };
  }

  return {
    ok: true,
    entries: ((data ?? []) as ContentEntryRow[]).map(mapContentEntryRow),
  };
}

// ---------------------------------------------------------------------------
// updateContentEntryStatus / publishContentEntry / archiveContentEntry
// ---------------------------------------------------------------------------

/**
 * Internal helper: updates the `status` column on a content entry.
 *
 * Verifies the entry belongs to the site before updating.
 * Returns the updated entry or a typed error.
 */
async function updateContentEntryStatus(
  input: UpdateContentEntryStatusInput,
): Promise<UpdateContentEntryStatusResult> {
  const entryId = input.entryId.trim();
  if (!entryId) return { ok: false, error: "entry_not_found" };

  const siteResult = await resolveSite(input.siteSlug);
  if (!siteResult.ok) return siteResult;
  const { site } = siteResult;

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("content_entries")
    .update({ status: input.status })
    .eq("site_id", site.id)
    .eq("id", entryId)
    .select("*")
    .maybeSingle();

  if (error) {
    console.error("[updateContentEntryStatus]", error.message);
    return { ok: false, error: "database_error" };
  }
  if (!data) return { ok: false, error: "entry_not_found" };

  return { ok: true, entry: mapContentEntryRow(data as ContentEntryRow) };
}

/**
 * Sets a content entry's status to "published".
 *
 * Called by `POST /admin/content-engine/entries/[entryId]/publish`.
 */
export async function publishContentEntry(input: {
  siteSlug: string;
  entryId: string;
}): Promise<UpdateContentEntryStatusResult> {
  return updateContentEntryStatus({ ...input, status: "published" });
}

/**
 * Sets a content entry's status to "archived".
 *
 * Archived entries are hidden from public single routes.
 * They remain visible in admin and can still be edited.
 * Called by `POST /admin/content-engine/entries/[entryId]/archive`.
 */
export async function archiveContentEntry(input: {
  siteSlug: string;
  entryId: string;
}): Promise<UpdateContentEntryStatusResult> {
  return updateContentEntryStatus({ ...input, status: "archived" });
}

// ---------------------------------------------------------------------------
// getContentEntryWithValues
// ---------------------------------------------------------------------------

/**
 * Fetches a content entry together with its field definitions and stored values.
 *
 * Combines three queries:
 *   1. getContentEntryById — the entry row
 *   2. listContentFields  — the field definitions for the entry's content type
 *   3. listContentFieldValuesForEntry — the stored values
 *
 * Returns `{ ok: false, error: "entry_not_found" }` when the entry does not exist.
 */
export async function getContentEntryWithValues(
  input: GetContentEntryByIdInput,
): Promise<GetContentEntryWithValuesResult> {
  // 1. Fetch the entry.
  const entryResult = await getContentEntryById(input);
  if (!entryResult.ok) return entryResult;
  if (!entryResult.entry) return { ok: false, error: "entry_not_found" };

  const entry = entryResult.entry;
  const contentTypeKey = entry.contentTypeKey;
  const entryId = entry.id;

  if (!contentTypeKey || !entryId) {
    return { ok: false, error: "entry_not_found" };
  }

  // 2. Fetch field definitions (ordered by sortOrder inside listContentFields).
  const fieldsResult = await listContentFields({
    siteSlug: input.siteSlug,
    contentTypeKey,
  });
  if (!fieldsResult.ok) {
    console.warn("[getContentEntryWithValues:listFields]", fieldsResult.error);
    return { ok: false, error: "database_error" };
  }

  // 3. Fetch current field values.
  const valuesResult = await listContentFieldValuesForEntry({
    siteSlug: input.siteSlug,
    entryId,
  });
  if (!valuesResult.ok) return valuesResult;

  return {
    ok: true,
    entry,
    fields: fieldsResult.contentFields,
    values: valuesResult.values,
  };
}
