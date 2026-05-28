/**
 * content-bindings.ts - server-only CRUD helpers for Content Engine bindings.
 *
 * Import boundary: this file must NOT be imported by client components,
 * the public renderer, or any file reachable from the browser bundle.
 *
 * Phase 6C scope: page-scoped widget-prop bindings only. No entries, field
 * values, runtime resolution, routes, or inspector UI are introduced here.
 */

import "server-only";

import { getActiveSiteBySlug } from "@/lib/cms/site";
import {
  isValidContentKey,
  normalizeContentKey,
} from "@/lib/content-engine/helpers";
import {
  mapContentFieldRow,
  mapContentTypeRow,
  type ContentFieldRow,
  type ContentTypeRow,
} from "@/lib/content-engine/db-types";
import {
  mapContentTemplateBindingRow,
  type ContentTemplateBindingRow,
} from "@/lib/content-engine/binding-db-types";
import type {
  BindingFallbackPolicy,
  ContentFieldBinding,
  ContentFieldDefinition,
  ContentTypeDefinition,
} from "@/lib/content-engine/types";
import { createServerClient } from "@/lib/supabase/server";

export type ContentBindingError =
  | "site_not_found"
  | "page_not_found"
  | "content_type_not_found"
  | "content_field_not_found"
  | "content_field_type_mismatch"
  | "invalid_widget_id"
  | "invalid_prop_path"
  | "invalid_fallback_policy"
  | "database_error";

export type CreatePageContentBindingInput = {
  siteSlug: string;
  pageId: string;
  widgetId: string;
  propPath: string;
  contentTypeKey?: string;
  contentFieldKey?: string;
  contentTypeId?: string;
  fieldId?: string;
  fallbackPolicy?: BindingFallbackPolicy;
};

export type ListPageContentBindingsInput = {
  siteSlug: string;
  pageId: string;
};

export type DeletePageContentBindingInput = {
  siteSlug: string;
  pageId: string;
  bindingId: string;
};

export type GetPageContentBindingByPropInput = {
  siteSlug: string;
  pageId: string;
  widgetId: string;
  propPath: string;
};

export type CreatePageContentBindingResult =
  | { ok: true; binding: ContentFieldBinding }
  | { ok: false; error: ContentBindingError };

export type ListPageContentBindingsResult =
  | { ok: true; bindings: ContentFieldBinding[] }
  | { ok: false; error: ContentBindingError };

export type DeletePageContentBindingResult =
  | { ok: true }
  | { ok: false; error: ContentBindingError };

export type GetPageContentBindingByPropResult =
  | { ok: true; binding: ContentFieldBinding | null }
  | { ok: false; error: ContentBindingError };

/**
 * `ContentFieldBinding` extended with denormalized content type and field
 * labels for display in the inspector UI.
 *
 * `contentTypeKey` and `fieldKey` are already optional on `ContentFieldBinding`
 * and are populated here. `contentTypeLabel` and `fieldLabel` are additions.
 */
export type BindingWithDetails = ContentFieldBinding & {
  contentTypeLabel?: string;
  fieldLabel?: string;
};

export type ListPageContentBindingsEnrichedResult =
  | { ok: true; bindings: BindingWithDetails[] }
  | { ok: false; error: ContentBindingError };

type ResolvedSite = { id: string };
type ResolvedPage = { id: string };

type ResolveSiteAndPageResult =
  | { ok: true; site: ResolvedSite; page: ResolvedPage }
  | { ok: false; error: "site_not_found" | "page_not_found" | "database_error" };

type ResolveContentTypeResult =
  | { ok: true; contentType: ContentTypeDefinition }
  | { ok: false; error: "content_type_not_found" | "database_error" };

type ResolveContentFieldResult =
  | { ok: true; contentField: ContentFieldDefinition }
  | { ok: false; error: "content_field_not_found" | "database_error" };

/**
 * Creates or updates a page-scoped binding by `(page_id, widget_id, prop_path)`.
 *
 * Widget prop compatibility is intentionally deferred. This helper only knows
 * the widget ID and prop path; a future route or inspector flow can validate
 * `deriveFieldTypeFromWidgetProp(widget.type, propPath)` after loading the
 * selected widget type from the page layout.
 */
export async function createPageContentBinding(
  input: CreatePageContentBindingInput,
): Promise<CreatePageContentBindingResult> {
  const widgetId = input.widgetId.trim();
  if (!widgetId) return { ok: false, error: "invalid_widget_id" };

  const propPath = input.propPath.trim();
  if (!propPath) return { ok: false, error: "invalid_prop_path" };

  const fallbackPolicy = input.fallbackPolicy ?? "literal";
  if (!isValidFallbackPolicy(fallbackPolicy)) {
    return { ok: false, error: "invalid_fallback_policy" };
  }

  const supabase = createServerClient();
  const siteAndPage = await resolveSiteAndPage(
    supabase,
    input.siteSlug,
    input.pageId,
  );
  if (!siteAndPage.ok) return siteAndPage;

  const contentType = await resolveContentType(supabase, siteAndPage.site.id, {
    contentTypeId: input.contentTypeId,
    contentTypeKey: input.contentTypeKey,
  });
  if (!contentType.ok) return contentType;
  const contentTypeId = contentType.contentType.id;
  if (!contentTypeId) return { ok: false, error: "database_error" };

  const contentField = await resolveContentField(
    supabase,
    siteAndPage.site.id,
    contentTypeId,
    {
      fieldId: input.fieldId,
      contentFieldKey: input.contentFieldKey,
    },
  );
  if (!contentField.ok) return contentField;
  const fieldId = contentField.contentField.id;
  if (!fieldId) return { ok: false, error: "database_error" };

  const rowValues = {
    site_id: siteAndPage.site.id,
    page_id: siteAndPage.page.id,
    template_id: null,
    widget_id: widgetId,
    prop_path: propPath,
    content_type_id: contentTypeId,
    field_id: fieldId,
    fallback_policy: fallbackPolicy,
  };

  // Partial unique indexes cannot be targeted by Supabase's onConflict helper
  // reliably, so use an explicit update-then-insert flow for page bindings.
  // The unique index still protects against duplicates.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: updated, error: updateError } = await (supabase as any)
    .from("content_template_bindings")
    .update(rowValues)
    .eq("site_id", siteAndPage.site.id)
    .eq("page_id", siteAndPage.page.id)
    .eq("widget_id", widgetId)
    .eq("prop_path", propPath)
    .select("*")
    .maybeSingle();

  if (updateError) {
    console.error("[createPageContentBinding:update]", updateError.message);
    return { ok: false, error: "database_error" };
  }

  if (updated) {
    return {
      ok: true,
      binding: mapContentTemplateBindingRow(
        updated as ContentTemplateBindingRow,
      ),
    };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: inserted, error: insertError } = await (supabase as any)
    .from("content_template_bindings")
    .insert(rowValues)
    .select("*")
    .single();

  if (insertError) {
    console.error("[createPageContentBinding:insert]", insertError.message);
    return { ok: false, error: "database_error" };
  }

  return {
    ok: true,
    binding: mapContentTemplateBindingRow(
      inserted as ContentTemplateBindingRow,
    ),
  };
}

export async function listPageContentBindings(
  input: ListPageContentBindingsInput,
): Promise<ListPageContentBindingsResult> {
  const supabase = createServerClient();
  const siteAndPage = await resolveSiteAndPage(
    supabase,
    input.siteSlug,
    input.pageId,
  );
  if (!siteAndPage.ok) return siteAndPage;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("content_template_bindings")
    .select("*")
    .eq("site_id", siteAndPage.site.id)
    .eq("page_id", siteAndPage.page.id)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("[listPageContentBindings]", error.message);
    return { ok: false, error: "database_error" };
  }

  return {
    ok: true,
    bindings: ((data ?? []) as ContentTemplateBindingRow[]).map(
      mapContentTemplateBindingRow,
    ),
  };
}

/**
 * Deletes a page-scoped binding.
 *
 * This delete is idempotent: deleting an already-missing binding still returns
 * `{ ok: true }` as long as the site and page are valid.
 */
export async function deletePageContentBinding(
  input: DeletePageContentBindingInput,
): Promise<DeletePageContentBindingResult> {
  const supabase = createServerClient();
  const siteAndPage = await resolveSiteAndPage(
    supabase,
    input.siteSlug,
    input.pageId,
  );
  if (!siteAndPage.ok) return siteAndPage;

  const bindingId = input.bindingId.trim();
  if (!bindingId) return { ok: true };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase as any)
    .from("content_template_bindings")
    .delete()
    .eq("site_id", siteAndPage.site.id)
    .eq("page_id", siteAndPage.page.id)
    .eq("id", bindingId);

  if (error) {
    console.error("[deletePageContentBinding]", error.message);
    return { ok: false, error: "database_error" };
  }

  return { ok: true };
}

export async function getPageContentBindingByProp(
  input: GetPageContentBindingByPropInput,
): Promise<GetPageContentBindingByPropResult> {
  const widgetId = input.widgetId.trim();
  if (!widgetId) return { ok: false, error: "invalid_widget_id" };

  const propPath = input.propPath.trim();
  if (!propPath) return { ok: false, error: "invalid_prop_path" };

  const supabase = createServerClient();
  const siteAndPage = await resolveSiteAndPage(
    supabase,
    input.siteSlug,
    input.pageId,
  );
  if (!siteAndPage.ok) return siteAndPage;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("content_template_bindings")
    .select("*")
    .eq("site_id", siteAndPage.site.id)
    .eq("page_id", siteAndPage.page.id)
    .eq("widget_id", widgetId)
    .eq("prop_path", propPath)
    .maybeSingle();

  if (error) {
    console.error("[getPageContentBindingByProp]", error.message);
    return { ok: false, error: "database_error" };
  }

  return {
    ok: true,
    binding: data
      ? mapContentTemplateBindingRow(data as ContentTemplateBindingRow)
      : null,
  };
}

/**
 * Lists all page-scoped bindings, enriched with denormalized content type and
 * field keys/labels fetched in two additional batch queries.
 *
 * In Phase 6E the inspector typically has 0–1 bindings per widget prop, so the
 * extra queries are negligible. The enrichment avoids a round-trip from the
 * client component to fetch type/field metadata separately.
 */
export async function listPageContentBindingsEnriched(
  input: ListPageContentBindingsInput,
): Promise<ListPageContentBindingsEnrichedResult> {
  const listResult = await listPageContentBindings(input);
  if (!listResult.ok) return listResult;

  const { bindings } = listResult;
  if (bindings.length === 0) return { ok: true, bindings: [] };

  const supabase = createServerClient();

  // Collect unique UUIDs to batch-fetch.
  const contentTypeIds = [
    ...new Set(
      bindings
        .map((b) => b.contentTypeId)
        .filter((id): id is string => typeof id === "string"),
    ),
  ];
  const fieldIds = [
    ...new Set(
      bindings
        .map((b) => b.fieldId)
        .filter((id): id is string => typeof id === "string"),
    ),
  ];

  type RowWithKeyLabel = { id: string; key: string; label: string };

  // Batch-fetch content type metadata.
  const contentTypeMap: Record<string, { key: string; label: string }> = {};
  if (contentTypeIds.length > 0) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: ctRows } = await (supabase as any)
      .from("content_types")
      .select("id, key, label")
      .in("id", contentTypeIds);
    for (const row of (ctRows ?? []) as RowWithKeyLabel[]) {
      contentTypeMap[row.id] = { key: row.key, label: row.label };
    }
  }

  // Batch-fetch field metadata.
  const fieldMap: Record<string, { key: string; label: string }> = {};
  if (fieldIds.length > 0) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: fieldRows } = await (supabase as any)
      .from("content_fields")
      .select("id, key, label")
      .in("id", fieldIds);
    for (const row of (fieldRows ?? []) as RowWithKeyLabel[]) {
      fieldMap[row.id] = { key: row.key, label: row.label };
    }
  }

  const enrichedBindings: BindingWithDetails[] = bindings.map((b) => {
    const ct = b.contentTypeId ? contentTypeMap[b.contentTypeId] : undefined;
    const f = b.fieldId ? fieldMap[b.fieldId] : undefined;
    return {
      ...b,
      // contentTypeKey and fieldKey are already optional on ContentFieldBinding.
      contentTypeKey: ct?.key ?? b.contentTypeKey,
      contentTypeLabel: ct?.label,
      fieldKey: f?.key ?? b.fieldKey,
      fieldLabel: f?.label,
    };
  });

  return { ok: true, bindings: enrichedBindings };
}

function isValidFallbackPolicy(
  value: string,
): value is BindingFallbackPolicy {
  return value === "literal" || value === "hide";
}

async function resolveSiteAndPage(
  supabase: ReturnType<typeof createServerClient>,
  siteSlug: string,
  pageId: string,
): Promise<ResolveSiteAndPageResult> {
  const site = await getActiveSiteBySlug(siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  const trimmedPageId = pageId.trim();
  if (!trimmedPageId) return { ok: false, error: "page_not_found" };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("pages")
    .select("id")
    .eq("site_id", site.id)
    .eq("id", trimmedPageId)
    .maybeSingle();

  if (error) {
    console.error("[content-bindings:resolvePage]", error.message);
    return { ok: false, error: "database_error" };
  }

  if (!data) return { ok: false, error: "page_not_found" };

  return { ok: true, site, page: data as ResolvedPage };
}

async function resolveContentType(
  supabase: ReturnType<typeof createServerClient>,
  siteId: string,
  input: { contentTypeId?: string; contentTypeKey?: string },
): Promise<ResolveContentTypeResult> {
  const contentTypeId = input.contentTypeId?.trim();
  const contentTypeKey = input.contentTypeKey
    ? normalizeContentKey(input.contentTypeKey)
    : "";

  if (!contentTypeId && (!contentTypeKey || !isValidContentKey(contentTypeKey))) {
    return { ok: false, error: "content_type_not_found" };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query: any = (supabase as any)
    .from("content_types")
    .select("*")
    .eq("site_id", siteId);

  query = contentTypeId
    ? query.eq("id", contentTypeId)
    : query.eq("key", contentTypeKey);

  const { data, error } = await query.maybeSingle();

  if (error) {
    console.error("[content-bindings:resolveContentType]", error.message);
    return { ok: false, error: "database_error" };
  }

  if (!data) return { ok: false, error: "content_type_not_found" };

  return {
    ok: true,
    contentType: mapContentTypeRow(data as ContentTypeRow),
  };
}

async function resolveContentField(
  supabase: ReturnType<typeof createServerClient>,
  siteId: string,
  contentTypeId: string,
  input: { fieldId?: string; contentFieldKey?: string },
): Promise<ResolveContentFieldResult> {
  if (!contentTypeId) return { ok: false, error: "content_field_not_found" };

  const fieldId = input.fieldId?.trim();
  const contentFieldKey = input.contentFieldKey
    ? normalizeContentKey(input.contentFieldKey)
    : "";

  if (!fieldId && (!contentFieldKey || !isValidContentKey(contentFieldKey))) {
    return { ok: false, error: "content_field_not_found" };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query: any = (supabase as any)
    .from("content_fields")
    .select("*")
    .eq("site_id", siteId)
    .eq("content_type_id", contentTypeId);

  query = fieldId ? query.eq("id", fieldId) : query.eq("key", contentFieldKey);

  const { data, error } = await query.maybeSingle();

  if (error) {
    console.error("[content-bindings:resolveContentField]", error.message);
    return { ok: false, error: "database_error" };
  }

  if (!data) return { ok: false, error: "content_field_not_found" };

  return {
    ok: true,
    contentField: mapContentFieldRow(data as ContentFieldRow),
  };
}
