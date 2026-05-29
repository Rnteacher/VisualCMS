/**
 * content-templates.ts — server-only CRUD helpers for content_templates.
 *
 * Import boundary: this file must NOT be imported by client components,
 * the public renderer, or any file reachable from the browser bundle.
 * The `import "server-only"` guard enforces this at build time.
 *
 * All DB access goes through the service-role Supabase client from
 * src/lib/supabase/server.ts.  The service role key bypasses RLS, so
 * no per-user auth check is performed here — callers are responsible for
 * ensuring the user is an authenticated admin before invoking these
 * helpers from route handlers or Server Actions.
 *
 * Phase 6R scope: content_templates table only.
 * No public routes, no admin UI, no binding migration in this phase.
 */

import "server-only";

import { getActiveSiteBySlug } from "@/lib/cms/site";
import {
  isValidRouteBase,
  isReservedRouteBase,
  normalizeRouteBase,
  mapContentTemplateRow,
  type ContentTemplate,
  type ContentTemplateMode,
  type ContentTemplateRow,
} from "@/lib/content-engine/template-db-types";
import {
  isValidContentKey,
  normalizeContentKey,
} from "@/lib/content-engine/helpers";
import { createServerClient } from "@/lib/supabase/server";

// ---------------------------------------------------------------------------
// Error codes
// ---------------------------------------------------------------------------

export type ContentTemplateError =
  | "site_not_found"
  | "content_type_not_found"
  | "page_not_found"
  | "template_not_found"
  | "invalid_route_base"
  | "reserved_route_base"
  | "route_base_conflict"
  | "active_template_conflict"
  | "database_error";

// ---------------------------------------------------------------------------
// Input / result types
// ---------------------------------------------------------------------------

export type CreateContentTemplateInput = {
  /** Machine slug of the site, e.g. `"local-site"`. */
  siteSlug: string;
  /** Machine key of the content type this template serves. */
  contentTypeKey: string;
  /** UUID of the page whose layout acts as this template. */
  pageId: string;
  /** Template mode. Defaults to `"single"`. */
  mode?: ContentTemplateMode;
  /**
   * URL prefix segment for public entry routes: `/<routeBase>/<entrySlug>`.
   * Must be lowercase ASCII, start with a letter, contain only letters/digits/
   * hyphens, and must not be a reserved path segment.
   * Will be normalised (trimmed + lowercased) before validation.
   */
  routeBase: string;
  /** Whether this template is the active one for its content type. Defaults to `true`. */
  isActive?: boolean;
};

export type ListContentTemplatesInput = {
  siteSlug: string;
  /** Filter by content type key. Optional — returns all types when omitted. */
  contentTypeKey?: string;
  /** Filter by mode. Optional. */
  mode?: ContentTemplateMode;
  /** When true, returns only rows where `is_active = true`. Default: false. */
  activeOnly?: boolean;
};

export type GetActiveSingleTemplateByRouteBaseInput = {
  siteSlug: string;
  routeBase: string;
};

export type GetActiveSingleTemplateForContentTypeInput = {
  siteSlug: string;
  contentTypeKey: string;
};

export type DeactivateContentTemplateInput = {
  siteSlug: string;
  templateId: string;
};

export type GetActiveSingleTemplateForPageInput = {
  siteSlug: string;
  pageId: string;
};

export type CreateContentTemplateResult =
  | { ok: true; template: ContentTemplate }
  | { ok: false; error: ContentTemplateError };

export type ListContentTemplatesResult =
  | { ok: true; templates: ContentTemplate[] }
  | { ok: false; error: ContentTemplateError };

export type GetActiveSingleTemplateResult =
  | { ok: true; template: ContentTemplate | null }
  | { ok: false; error: ContentTemplateError };

export type DeactivateContentTemplateResult =
  | { ok: true; template: ContentTemplate }
  | { ok: false; error: ContentTemplateError };

export type GetActiveSingleTemplateForPageResult =
  | { ok: true; template: ContentTemplate | null }
  | { ok: false; error: ContentTemplateError };

// ---------------------------------------------------------------------------
// createContentTemplate
// ---------------------------------------------------------------------------

/**
 * Creates a new content template assignment.
 *
 * Validates:
 * - Site exists.
 * - Content type exists for this site.
 * - Page exists for this site.
 * - `routeBase` passes format rules and is not reserved.
 *
 * Does NOT automatically deactivate any previously active template; if the
 * unique constraint on active single templates conflicts, returns
 * `{ ok: false, error: "active_template_conflict" }` so the caller can decide
 * whether to deactivate the old template first.
 *
 * Similarly, if the active route_base uniqueness constraint conflicts, returns
 * `{ ok: false, error: "route_base_conflict" }`.
 */
export async function createContentTemplate(
  input: CreateContentTemplateInput,
): Promise<CreateContentTemplateResult> {
  const mode = input.mode ?? "single";
  const isActive = input.isActive ?? true;

  // 1. Validate and normalise routeBase.
  const rawRouteBase = input.routeBase ?? "";
  const routeBase = normalizeRouteBase(rawRouteBase);

  if (isReservedRouteBase(routeBase)) {
    return { ok: false, error: "reserved_route_base" };
  }
  if (!isValidRouteBase(routeBase)) {
    return { ok: false, error: "invalid_route_base" };
  }

  // 2. Resolve site.
  const site = await getActiveSiteBySlug(input.siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  const supabase = createServerClient();

  // 3. Resolve content type.
  const contentTypeKey = normalizeContentKey(input.contentTypeKey ?? "");
  if (!isValidContentKey(contentTypeKey)) {
    return { ok: false, error: "content_type_not_found" };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: ctRow, error: ctError } = await (supabase as any)
    .from("content_types")
    .select("id")
    .eq("site_id", site.id)
    .eq("key", contentTypeKey)
    .maybeSingle();

  if (ctError) {
    console.error("[createContentTemplate] resolve content_type", ctError.message);
    return { ok: false, error: "database_error" };
  }
  if (!ctRow) return { ok: false, error: "content_type_not_found" };
  const contentTypeId = (ctRow as { id: string }).id;

  // 4. Verify the page belongs to this site.
  const trimmedPageId = input.pageId.trim();
  if (!trimmedPageId) return { ok: false, error: "page_not_found" };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: pageRow, error: pageError } = await (supabase as any)
    .from("pages")
    .select("id")
    .eq("site_id", site.id)
    .eq("id", trimmedPageId)
    .maybeSingle();

  if (pageError) {
    console.error("[createContentTemplate] resolve page", pageError.message);
    return { ok: false, error: "database_error" };
  }
  if (!pageRow) return { ok: false, error: "page_not_found" };

  // 5. Insert.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("content_templates")
    .insert({
      site_id: site.id,
      content_type_id: contentTypeId,
      page_id: trimmedPageId,
      mode,
      route_base: routeBase,
      is_active: isActive,
    })
    .select("*")
    .single();

  if (error) {
    console.error("[createContentTemplate] insert", error.message);

    // Map unique constraint violations to descriptive errors.
    const msg: string = error.message ?? "";
    if (msg.includes("idx_content_templates_active_single")) {
      return { ok: false, error: "active_template_conflict" };
    }
    if (msg.includes("idx_content_templates_active_route_base")) {
      return { ok: false, error: "route_base_conflict" };
    }

    return { ok: false, error: "database_error" };
  }

  return {
    ok: true,
    template: mapContentTemplateRow(data as ContentTemplateRow),
  };
}

// ---------------------------------------------------------------------------
// listContentTemplates
// ---------------------------------------------------------------------------

/**
 * Lists content templates for a site, optionally filtered by content type,
 * mode, and/or active status.
 *
 * Results are ordered by `created_at` descending (most recently created first).
 */
export async function listContentTemplates(
  input: ListContentTemplatesInput,
): Promise<ListContentTemplatesResult> {
  const site = await getActiveSiteBySlug(input.siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  const supabase = createServerClient();

  // Resolve optional content_type_id filter.
  let contentTypeId: string | undefined;
  if (input.contentTypeKey) {
    const ctKey = normalizeContentKey(input.contentTypeKey);
    if (!isValidContentKey(ctKey)) {
      return { ok: false, error: "content_type_not_found" };
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: ctRow, error: ctError } = await (supabase as any)
      .from("content_types")
      .select("id")
      .eq("site_id", site.id)
      .eq("key", ctKey)
      .maybeSingle();
    if (ctError) {
      console.error("[listContentTemplates] resolve content_type", ctError.message);
      return { ok: false, error: "database_error" };
    }
    if (!ctRow) return { ok: false, error: "content_type_not_found" };
    contentTypeId = (ctRow as { id: string }).id;
  }

  // Build query.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query: any = (supabase as any)
    .from("content_templates")
    .select("*")
    .eq("site_id", site.id);

  if (contentTypeId) {
    query = query.eq("content_type_id", contentTypeId);
  }
  if (input.mode) {
    query = query.eq("mode", input.mode);
  }
  if (input.activeOnly) {
    query = query.eq("is_active", true);
  }

  const { data, error } = await query.order("created_at", { ascending: false });

  if (error) {
    console.error("[listContentTemplates]", error.message);
    return { ok: false, error: "database_error" };
  }

  return {
    ok: true,
    templates: ((data ?? []) as ContentTemplateRow[]).map(mapContentTemplateRow),
  };
}

// ---------------------------------------------------------------------------
// getActiveSingleTemplateByRouteBase
// ---------------------------------------------------------------------------

/**
 * Returns the active single template whose `route_base` matches the given
 * segment, or `null` when none exists.
 *
 * Used by the future public route handler:
 *   GET /<routeBase>/<entrySlug>
 *
 * For now this helper only loads the template row.  The page layout and entry
 * are loaded separately by the caller.
 */
export async function getActiveSingleTemplateByRouteBase(
  input: GetActiveSingleTemplateByRouteBaseInput,
): Promise<GetActiveSingleTemplateResult> {
  const routeBase = normalizeRouteBase(input.routeBase ?? "");
  if (!isValidRouteBase(routeBase)) {
    // A non-normalizable route base simply means no match.
    return { ok: true, template: null };
  }

  const site = await getActiveSiteBySlug(input.siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("content_templates")
    .select("*")
    .eq("site_id", site.id)
    .eq("route_base", routeBase)
    .eq("is_active", true)
    .eq("mode", "single")
    .maybeSingle();

  if (error) {
    console.error("[getActiveSingleTemplateByRouteBase]", error.message);
    return { ok: false, error: "database_error" };
  }

  return {
    ok: true,
    template: data ? mapContentTemplateRow(data as ContentTemplateRow) : null,
  };
}

// ---------------------------------------------------------------------------
// getActiveSingleTemplateForContentType
// ---------------------------------------------------------------------------

/**
 * Returns the active single template for a content type, or `null` when none
 * has been assigned.
 *
 * Used by admin UI to show which template is currently assigned to a content
 * type and to offer a route-base editor.
 */
export async function getActiveSingleTemplateForContentType(
  input: GetActiveSingleTemplateForContentTypeInput,
): Promise<GetActiveSingleTemplateResult> {
  const site = await getActiveSiteBySlug(input.siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  const supabase = createServerClient();

  // Resolve content type id.
  const contentTypeKey = normalizeContentKey(input.contentTypeKey ?? "");
  if (!isValidContentKey(contentTypeKey)) {
    return { ok: false, error: "content_type_not_found" };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: ctRow, error: ctError } = await (supabase as any)
    .from("content_types")
    .select("id")
    .eq("site_id", site.id)
    .eq("key", contentTypeKey)
    .maybeSingle();

  if (ctError) {
    console.error("[getActiveSingleTemplateForContentType] resolve content_type", ctError.message);
    return { ok: false, error: "database_error" };
  }
  if (!ctRow) return { ok: false, error: "content_type_not_found" };
  const contentTypeId = (ctRow as { id: string }).id;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("content_templates")
    .select("*")
    .eq("site_id", site.id)
    .eq("content_type_id", contentTypeId)
    .eq("is_active", true)
    .eq("mode", "single")
    .maybeSingle();

  if (error) {
    console.error("[getActiveSingleTemplateForContentType]", error.message);
    return { ok: false, error: "database_error" };
  }

  return {
    ok: true,
    template: data ? mapContentTemplateRow(data as ContentTemplateRow) : null,
  };
}

// ---------------------------------------------------------------------------
// deactivateContentTemplate
// ---------------------------------------------------------------------------

/**
 * Sets `is_active = false` on a content template row.
 *
 * This is the correct way to "remove" a template assignment without
 * deleting the historical record.  After deactivation, `createContentTemplate`
 * can be called for the same content type without triggering the active
 * uniqueness constraint.
 *
 * Returns `{ ok: false, error: "template_not_found" }` if the template row
 * does not exist or does not belong to the given site.
 */
export async function deactivateContentTemplate(
  input: DeactivateContentTemplateInput,
): Promise<DeactivateContentTemplateResult> {
  const site = await getActiveSiteBySlug(input.siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  const trimmedId = input.templateId.trim();
  if (!trimmedId) return { ok: false, error: "template_not_found" };

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("content_templates")
    .update({ is_active: false })
    .eq("site_id", site.id)
    .eq("id", trimmedId)
    .select("*")
    .maybeSingle();

  if (error) {
    console.error("[deactivateContentTemplate]", error.message);
    return { ok: false, error: "database_error" };
  }

  if (!data) return { ok: false, error: "template_not_found" };

  return {
    ok: true,
    template: mapContentTemplateRow(data as ContentTemplateRow),
  };
}

// ---------------------------------------------------------------------------
// getActiveSingleTemplateForPage
// ---------------------------------------------------------------------------

/**
 * Returns the active single template whose `page_id` matches the given page,
 * or `null` when the page is not assigned as a single template.
 *
 * Used by the editor page settings panel to show whether the current page is
 * assigned as a single template and to pre-fill the form fields.
 */
export async function getActiveSingleTemplateForPage(
  input: GetActiveSingleTemplateForPageInput,
): Promise<GetActiveSingleTemplateForPageResult> {
  const site = await getActiveSiteBySlug(input.siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  const trimmedPageId = input.pageId.trim();
  if (!trimmedPageId) return { ok: true, template: null };

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("content_templates")
    .select("*")
    .eq("site_id", site.id)
    .eq("page_id", trimmedPageId)
    .eq("is_active", true)
    .eq("mode", "single")
    .maybeSingle();

  if (error) {
    console.error("[getActiveSingleTemplateForPage]", error.message);
    return { ok: false, error: "database_error" };
  }

  return {
    ok: true,
    template: data ? mapContentTemplateRow(data as ContentTemplateRow) : null,
  };
}

// ---------------------------------------------------------------------------
// createOrUpdatePageSingleTemplate
// ---------------------------------------------------------------------------

export type CreateOrUpdatePageSingleTemplateInput = {
  siteSlug: string;
  pageId: string;
  contentTypeKey: string;
  routeBase: string;
};

export type CreateOrUpdatePageSingleTemplateResult =
  | { ok: true; template: ContentTemplate }
  | { ok: false; error: ContentTemplateError };

/**
 * Assigns or updates the single template for a page.
 *
 * Strategy:
 * 1. Deactivate any existing active single template for this page (clears its
 *    content type and route_base slots).
 * 2. Call `createContentTemplate` with the new values.
 *
 * Returns safe errors for constraint conflicts (active_template_conflict,
 * route_base_conflict) so the route can surface them to the UI.
 */
export async function createOrUpdatePageSingleTemplate(
  input: CreateOrUpdatePageSingleTemplateInput,
): Promise<CreateOrUpdatePageSingleTemplateResult> {
  // 1. Find and deactivate any existing active single template for this page.
  const existing = await getActiveSingleTemplateForPage({
    siteSlug: input.siteSlug,
    pageId: input.pageId,
  });

  if (!existing.ok) return existing;

  if (existing.template) {
    const deact = await deactivateContentTemplate({
      siteSlug: input.siteSlug,
      templateId: existing.template.id,
    });
    if (!deact.ok) return deact;
  }

  // 2. Create the new assignment.
  return createContentTemplate({
    siteSlug: input.siteSlug,
    contentTypeKey: input.contentTypeKey,
    pageId: input.pageId,
    mode: "single",
    routeBase: input.routeBase,
    isActive: true,
  });
}
