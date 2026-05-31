/**
 * section-patterns.ts — server-only CRUD helpers for section_patterns.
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
 * Phase 6AB scope: section_patterns table only.
 * No public routes, no admin UI, no insertion UI in this phase.
 */

import "server-only";

import { getActiveSiteBySlug } from "@/lib/cms/site";
import { createServerClient } from "@/lib/supabase/server";
import {
  mapSectionPatternRow,
  type SectionPattern,
  type SectionPatternRow,
} from "@/lib/content-engine/section-pattern-db-types";
import {
  isValidPatternName,
  isValidPatternCategory,
  normalizePatternName,
  normalizePatternCategory,
} from "@/lib/content-engine/section-pattern-helpers";
import type { GridSection } from "@/lib/grid-cms/schema";

// ---------------------------------------------------------------------------
// Error codes
// ---------------------------------------------------------------------------

export type SectionPatternError =
  | "site_not_found"
  | "pattern_not_found"
  | "invalid_name"
  | "invalid_category"
  | "invalid_sections"
  | "database_error";

// ---------------------------------------------------------------------------
// Input / result types
// ---------------------------------------------------------------------------

export type CreateSectionPatternInput = {
  /** Machine slug of the site, e.g. `"local-site"`. */
  siteSlug: string;
  /** Display name for the pattern (shown in the library). */
  name: string;
  /** Optional description of the pattern's intended use. */
  description?: string;
  /**
   * Category for grouping in the pattern library.
   * Defaults to `"general"` when omitted.
   * Normalised to lowercase before storage.
   */
  category?: string;
  /** The section(s) this pattern represents. Must be a non-empty array. */
  sections: GridSection[];
  /** Optional UUID of a `media_assets` row used as a thumbnail preview. */
  thumbnailMediaAssetId?: string;
  /** Manual sort position within a category. Defaults to 0. */
  sortOrder?: number;
};

export type ListSectionPatternsInput = {
  siteSlug: string;
  /** Filter by category. Optional — returns all categories when omitted. */
  category?: string;
  /**
   * When `true`, includes archived patterns.
   * Defaults to `false` (archived patterns excluded from listing).
   */
  includeArchived?: boolean;
};

export type GetSectionPatternByIdInput = {
  siteSlug: string;
  patternId: string;
};

export type ArchiveSectionPatternInput = {
  siteSlug: string;
  patternId: string;
};

export type CreateSectionPatternResult =
  | { ok: true; pattern: SectionPattern }
  | { ok: false; error: SectionPatternError };

export type ListSectionPatternsResult =
  | { ok: true; patterns: SectionPattern[] }
  | { ok: false; error: SectionPatternError };

export type GetSectionPatternByIdResult =
  | { ok: true; pattern: SectionPattern }
  | { ok: false; error: SectionPatternError };

export type ArchiveSectionPatternResult =
  | { ok: true; pattern: SectionPattern }
  | { ok: false; error: SectionPatternError };

// ---------------------------------------------------------------------------
// createSectionPattern
// ---------------------------------------------------------------------------

/**
 * Creates a new section pattern for the given site.
 *
 * Validates:
 *   - Site exists.
 *   - `name` is non-empty after normalisation (max 200 chars).
 *   - `category` is non-empty after normalisation (max 80 chars).
 *   - `sections` is a non-empty array.
 *
 * Returns the newly created `SectionPattern` on success.
 */
export async function createSectionPattern(
  input: CreateSectionPatternInput,
): Promise<CreateSectionPatternResult> {
  const name = normalizePatternName(input.name ?? "");
  const category = normalizePatternCategory(input.category ?? "general");

  if (!isValidPatternName(name)) {
    return { ok: false, error: "invalid_name" };
  }
  if (!isValidPatternCategory(category)) {
    return { ok: false, error: "invalid_category" };
  }
  if (!Array.isArray(input.sections) || input.sections.length === 0) {
    return { ok: false, error: "invalid_sections" };
  }

  const site = await getActiveSiteBySlug(input.siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("section_patterns")
    .insert({
      site_id: site.id,
      name,
      description: input.description ?? null,
      category,
      section_json: input.sections,
      thumbnail_media_asset_id: input.thumbnailMediaAssetId ?? null,
      sort_order: input.sortOrder ?? 0,
    })
    .select("*")
    .single();

  if (error) {
    console.error("[createSectionPattern]", error.message);
    return { ok: false, error: "database_error" };
  }

  return {
    ok: true,
    pattern: mapSectionPatternRow(data as SectionPatternRow),
  };
}

// ---------------------------------------------------------------------------
// listSectionPatterns
// ---------------------------------------------------------------------------

/**
 * Lists section patterns for a site.
 *
 * Default behaviour:
 *   - Excludes archived patterns (`is_archived = false`).
 *   - Orders by `sort_order` ascending, then `created_at` descending.
 *
 * Optional filters:
 *   - `category` — restricts to a single category (normalised to lowercase).
 *   - `includeArchived: true` — includes archived patterns in the result.
 */
export async function listSectionPatterns(
  input: ListSectionPatternsInput,
): Promise<ListSectionPatternsResult> {
  const site = await getActiveSiteBySlug(input.siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query: any = (supabase as any)
    .from("section_patterns")
    .select("*")
    .eq("site_id", site.id);

  // Exclude archived unless caller explicitly requests them.
  if (!input.includeArchived) {
    query = query.eq("is_archived", false);
  }

  // Optional category filter.
  if (input.category) {
    query = query.eq("category", normalizePatternCategory(input.category));
  }

  // Order: sort_order asc, then created_at desc within a sort position.
  query = query
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });

  const { data, error } = await query;

  if (error) {
    console.error("[listSectionPatterns]", error.message);
    return { ok: false, error: "database_error" };
  }

  return {
    ok: true,
    patterns: ((data ?? []) as SectionPatternRow[]).map(mapSectionPatternRow),
  };
}

// ---------------------------------------------------------------------------
// getSectionPatternById
// ---------------------------------------------------------------------------

/**
 * Returns a single section pattern by its UUID, scoped to the given site.
 *
 * Returns `{ ok: false, error: "pattern_not_found" }` when:
 *   - `patternId` is blank.
 *   - No row matches the given `(site_id, id)` pair.
 */
export async function getSectionPatternById(
  input: GetSectionPatternByIdInput,
): Promise<GetSectionPatternByIdResult> {
  const trimmedId = input.patternId.trim();
  if (!trimmedId) return { ok: false, error: "pattern_not_found" };

  const site = await getActiveSiteBySlug(input.siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("section_patterns")
    .select("*")
    .eq("site_id", site.id)
    .eq("id", trimmedId)
    .maybeSingle();

  if (error) {
    console.error("[getSectionPatternById]", error.message);
    return { ok: false, error: "database_error" };
  }

  if (!data) return { ok: false, error: "pattern_not_found" };

  return {
    ok: true,
    pattern: mapSectionPatternRow(data as SectionPatternRow),
  };
}

// ---------------------------------------------------------------------------
// archiveSectionPattern
// ---------------------------------------------------------------------------

/**
 * Soft-archives a section pattern by setting `is_archived = true`.
 *
 * Archived patterns are excluded from `listSectionPatterns` by default.
 * The row is preserved for historical reference; no data is deleted.
 *
 * Returns `{ ok: false, error: "pattern_not_found" }` when the pattern does
 * not exist or does not belong to the given site.
 *
 * Note: There is no unarchive helper in Phase 6AB.
 */
export async function archiveSectionPattern(
  input: ArchiveSectionPatternInput,
): Promise<ArchiveSectionPatternResult> {
  const trimmedId = input.patternId.trim();
  if (!trimmedId) return { ok: false, error: "pattern_not_found" };

  const site = await getActiveSiteBySlug(input.siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("section_patterns")
    .update({ is_archived: true })
    .eq("site_id", site.id)
    .eq("id", trimmedId)
    .select("*")
    .maybeSingle();

  if (error) {
    console.error("[archiveSectionPattern]", error.message);
    return { ok: false, error: "database_error" };
  }

  if (!data) return { ok: false, error: "pattern_not_found" };

  return {
    ok: true,
    pattern: mapSectionPatternRow(data as SectionPatternRow),
  };
}
