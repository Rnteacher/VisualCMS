/**
 * content-engine.ts — server-only CRUD helpers for content types and fields.
 *
 * Import boundary: this file must NOT be imported by client components,
 * the public renderer, or any file reachable from the browser bundle.
 * The `import "server-only"` guard enforces this at build time.
 *
 * All DB access goes through the service-role Supabase client from
 * src/lib/supabase/server.ts.  The service role key bypasses RLS, so
 * no per-user auth check is performed here — callers are responsible
 * for ensuring the user is an authenticated admin before invoking these
 * helpers from route handlers or Server Actions.
 *
 * Phase 3 scope: content types and content fields only.
 * Content entries, field values, and template bindings are added in later phases.
 */

import "server-only";

import { getActiveSiteBySlug } from "@/lib/cms/site";
import {
  isKnownContentFieldType,
  isValidContentKey,
  normalizeContentKey,
} from "@/lib/content-engine/helpers";
import {
  mapContentFieldRow,
  mapContentTypeRow,
  type ContentFieldRow,
  type ContentTypeRow,
} from "@/lib/content-engine/db-types";
import type {
  ContentFieldDefinition,
  ContentFieldOptions,
  ContentFieldType,
  ContentTypeDefinition,
} from "@/lib/content-engine/types";
import { createServerClient } from "@/lib/supabase/server";

// ---------------------------------------------------------------------------
// Result types
// ---------------------------------------------------------------------------

export type CreateContentTypeResult =
  | { ok: true; contentType: ContentTypeDefinition }
  | {
      ok: false;
      error:
        | "site_not_found"
        | "invalid_content_type_key"
        | "invalid_content_type_label"
        | "database_error";
    };

export type ListContentTypesResult =
  | { ok: true; contentTypes: ContentTypeDefinition[] }
  | { ok: false; error: "site_not_found" | "database_error" };

export type GetContentTypeResult =
  | { ok: true; contentType: ContentTypeDefinition }
  | {
      ok: false;
      error:
        | "site_not_found"
        | "invalid_content_type_key"
        | "not_found"
        | "database_error";
    };

export type CreateContentFieldResult =
  | { ok: true; contentField: ContentFieldDefinition }
  | {
      ok: false;
      error:
        | "site_not_found"
        | "content_type_not_found"
        | "invalid_content_field_key"
        | "invalid_content_field_label"
        | "invalid_content_field_type"
        | "database_error";
    };

export type ListContentFieldsResult =
  | { ok: true; contentFields: ContentFieldDefinition[] }
  | {
      ok: false;
      error: "site_not_found" | "content_type_not_found" | "database_error";
    };

// ---------------------------------------------------------------------------
// Input types
// ---------------------------------------------------------------------------

export type CreateContentTypeInput = {
  siteSlug: string;
  key: string;
  label: string;
  description?: string | null;
};

export type CreateContentFieldInput = {
  siteSlug: string;
  /** Machine key of the parent content type.  Required. */
  contentTypeKey: string;
  key: string;
  label: string;
  fieldType: ContentFieldType;
  required?: boolean;
  options?: ContentFieldOptions;
  sortOrder?: number;
};

export type ListContentFieldsInput = {
  siteSlug: string;
  /** Resolve fields by content type machine key. */
  contentTypeKey: string;
};

// ---------------------------------------------------------------------------
// createContentType
// ---------------------------------------------------------------------------

/**
 * Creates or updates a content type for the given site.
 *
 * Upserts on `(site_id, key)` — calling this twice with the same key updates
 * the label and description rather than creating a duplicate.
 *
 * Key normalisation: the input key is normalised via `normalizeContentKey`
 * before validation.  Invalid keys after normalisation return
 * `"invalid_content_type_key"`.
 */
export async function createContentType(
  input: CreateContentTypeInput,
): Promise<CreateContentTypeResult> {
  // 1. Resolve site.
  const site = await getActiveSiteBySlug(input.siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  // 2. Normalise and validate key.
  const key = normalizeContentKey(input.key);
  if (!isValidContentKey(key)) {
    return { ok: false, error: "invalid_content_type_key" };
  }

  // 3. Validate label.
  const label = input.label.trim();
  if (!label) {
    return { ok: false, error: "invalid_content_type_label" };
  }

  // 4. Normalise description.
  const description =
    input.description !== undefined && input.description !== null
      ? input.description.trim() || null
      : null;

  // 5. Upsert.
  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("content_types")
    .upsert(
      {
        site_id: site.id,
        key,
        label,
        description,
      },
      { onConflict: "site_id,key", ignoreDuplicates: false },
    )
    .select()
    .single();

  if (error) {
    console.error("[createContentType]", error.message);
    return { ok: false, error: "database_error" };
  }

  return {
    ok: true,
    contentType: mapContentTypeRow(data as ContentTypeRow),
  };
}

// ---------------------------------------------------------------------------
// listContentTypes
// ---------------------------------------------------------------------------

/**
 * Lists all content types for a site, ordered alphabetically by key.
 *
 * Returns an empty array when the site has no content types yet.
 */
export async function listContentTypes(
  siteSlug: string,
): Promise<ListContentTypesResult> {
  const site = await getActiveSiteBySlug(siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("content_types")
    .select("*")
    .eq("site_id", site.id)
    .order("key", { ascending: true });

  if (error) {
    console.error("[listContentTypes]", error.message);
    return { ok: false, error: "database_error" };
  }

  return {
    ok: true,
    contentTypes: ((data ?? []) as ContentTypeRow[]).map(mapContentTypeRow),
  };
}

// ---------------------------------------------------------------------------
// getContentTypeByKey
// ---------------------------------------------------------------------------

/**
 * Fetches a single content type by its machine key.
 *
 * Returns `{ ok: false, error: "not_found" }` when no matching row exists.
 */
export async function getContentTypeByKey(
  siteSlug: string,
  rawKey: string,
): Promise<GetContentTypeResult> {
  const site = await getActiveSiteBySlug(siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  const key = normalizeContentKey(rawKey);
  if (!isValidContentKey(key)) {
    return { ok: false, error: "invalid_content_type_key" };
  }

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("content_types")
    .select("*")
    .eq("site_id", site.id)
    .eq("key", key)
    .maybeSingle();

  if (error) {
    console.error("[getContentTypeByKey]", error.message);
    return { ok: false, error: "database_error" };
  }

  if (!data) return { ok: false, error: "not_found" };

  return {
    ok: true,
    contentType: mapContentTypeRow(data as ContentTypeRow),
  };
}

/**
 * Fetches a single content type by its id (e.g. a template's `contentTypeId`).
 * Returns `{ ok: false, error: "not_found" }` when no matching row exists.
 */
export async function getContentTypeById(
  siteSlug: string,
  id: string,
): Promise<GetContentTypeResult> {
  const site = await getActiveSiteBySlug(siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("content_types")
    .select("*")
    .eq("site_id", site.id)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("[getContentTypeById]", error.message);
    return { ok: false, error: "database_error" };
  }

  if (!data) return { ok: false, error: "not_found" };

  return {
    ok: true,
    contentType: mapContentTypeRow(data as ContentTypeRow),
  };
}

// ---------------------------------------------------------------------------
// createContentField
// ---------------------------------------------------------------------------

/**
 * Creates or updates a content field on a content type.
 *
 * Upserts on `(content_type_id, key)` — calling this twice with the same
 * content type + key updates the field rather than creating a duplicate.
 *
 * `fieldType` must be a known value from the `ContentFieldType` union.
 * All known values (MVP + later) are accepted; the caller is responsible for
 * ensuring that the field type has adequate editor support before exposing it.
 */
export async function createContentField(
  input: CreateContentFieldInput,
): Promise<CreateContentFieldResult> {
  // 1. Resolve site.
  const site = await getActiveSiteBySlug(input.siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  // 2. Resolve content type by key.
  const contentTypeKey = normalizeContentKey(input.contentTypeKey);
  if (!isValidContentKey(contentTypeKey)) {
    return { ok: false, error: "content_type_not_found" };
  }

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: typeRow, error: typeError } = await (supabase as any)
    .from("content_types")
    .select("id")
    .eq("site_id", site.id)
    .eq("key", contentTypeKey)
    .maybeSingle();

  if (typeError) {
    console.error("[createContentField] resolve type", typeError.message);
    return { ok: false, error: "database_error" };
  }

  if (!typeRow) return { ok: false, error: "content_type_not_found" };

  const contentTypeId = (typeRow as { id: string }).id;

  // 3. Normalise and validate field key.
  const key = normalizeContentKey(input.key);
  if (!isValidContentKey(key)) {
    return { ok: false, error: "invalid_content_field_key" };
  }

  // 4. Validate label.
  const label = input.label.trim();
  if (!label) {
    return { ok: false, error: "invalid_content_field_label" };
  }

  // 5. Validate field type.
  if (!isKnownContentFieldType(input.fieldType)) {
    return { ok: false, error: "invalid_content_field_type" };
  }

  // 6. Normalise options (undefined → empty object for DB).
  const options = input.options ?? {};

  // 7. Upsert.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("content_fields")
    .upsert(
      {
        site_id: site.id,
        content_type_id: contentTypeId,
        key,
        label,
        field_type: input.fieldType,
        required: input.required ?? false,
        options,
        sort_order: input.sortOrder ?? 0,
      },
      { onConflict: "content_type_id,key", ignoreDuplicates: false },
    )
    .select()
    .single();

  if (error) {
    console.error("[createContentField]", error.message);
    return { ok: false, error: "database_error" };
  }

  return {
    ok: true,
    contentField: mapContentFieldRow(data as ContentFieldRow),
  };
}

// ---------------------------------------------------------------------------
// listContentFields
// ---------------------------------------------------------------------------

/**
 * Lists all content fields for a content type, sorted by `sort_order` then
 * `created_at` (ascending).  This matches the display order an entry editor
 * would show.
 *
 * Returns an empty array when the content type exists but has no fields.
 */
export async function listContentFields(
  input: ListContentFieldsInput,
): Promise<ListContentFieldsResult> {
  // 1. Resolve site.
  const site = await getActiveSiteBySlug(input.siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  // 2. Resolve content type.
  const contentTypeKey = normalizeContentKey(input.contentTypeKey);
  if (!isValidContentKey(contentTypeKey)) {
    return { ok: false, error: "content_type_not_found" };
  }

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: typeRow, error: typeError } = await (supabase as any)
    .from("content_types")
    .select("id")
    .eq("site_id", site.id)
    .eq("key", contentTypeKey)
    .maybeSingle();

  if (typeError) {
    console.error("[listContentFields] resolve type", typeError.message);
    return { ok: false, error: "database_error" };
  }

  if (!typeRow) return { ok: false, error: "content_type_not_found" };

  const contentTypeId = (typeRow as { id: string }).id;

  // 3. List fields ordered by sort_order, then created_at.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("content_fields")
    .select("*")
    .eq("content_type_id", contentTypeId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    console.error("[listContentFields]", error.message);
    return { ok: false, error: "database_error" };
  }

  return {
    ok: true,
    contentFields: ((data ?? []) as ContentFieldRow[]).map(mapContentFieldRow),
  };
}
