/**
 * reusable-components.ts — server-only CRUD helpers for reusable_components.
 *
 * Import boundary: this file must NOT be imported by client components, the
 * public renderer, or any file reachable from the browser bundle. The
 * `import "server-only"` guard enforces this at build time.
 *
 * All DB access goes through the service-role Supabase client from
 * src/lib/supabase/server.ts. The service role key bypasses RLS, so no per-user
 * auth check is performed here — callers are responsible for ensuring the user
 * is an authenticated admin before invoking these helpers.
 *
 * Phase X2 scope: reusable_components table only.
 * No public routes, no admin UI, no componentInstance widget, no renderer
 * integration in this phase. These helpers create the SOURCE records only.
 */

import "server-only";

import { getActiveSiteBySlug } from "@/lib/cms/site";
import { createServerClient } from "@/lib/supabase/server";
import {
  mapReusableComponentRow,
  type ReusableComponent,
  type ReusableComponentMap,
  type ReusableComponentRow,
  type ReusableComponentStatus,
} from "@/lib/content-engine/reusable-component-db-types";
import {
  isValidReusableComponentName,
  isValidReusableComponentCategory,
  isValidReusableComponentStatus,
  normalizeReusableComponentName,
  normalizeReusableComponentCategory,
  validateReusableComponentLayoutJson,
} from "@/lib/content-engine/reusable-component-helpers";
import {
  buildComponentReferenceGraph,
  findDisallowedCardSourceEdges,
  validateComponentGraphForInsertion,
} from "@/lib/grid-cms/containment-policy";
import { getReusableComponentListMetadata } from "@/lib/content-engine/reusable-component-list-item";
import { validateCardsGridReferences } from "@/lib/cms/cardsgrid-linked-card-validation";

// Re-export for callers that need both helpers and the map type from one place.
export type { ReusableComponentMap } from "@/lib/content-engine/reusable-component-db-types";
import type { GridSection } from "@/lib/grid-cms/schema";

// ---------------------------------------------------------------------------
// Error codes
// ---------------------------------------------------------------------------

export type ReusableComponentError =
  | "site_not_found"
  | "component_not_found"
  | "invalid_name"
  | "invalid_category"
  | "invalid_status"
  | "invalid_layout"
  | "database_error";

// ---------------------------------------------------------------------------
// Input / result types
// ---------------------------------------------------------------------------

export type CreateReusableComponentInput = {
  /** Machine slug of the site, e.g. `"local-site"`. */
  siteSlug: string;
  /** Display name shown in the component library. */
  name: string;
  /** Optional description of the component's intended use. */
  description?: string;
  /**
   * Category for grouping in the component library.
   * Defaults to `"general"` when omitted. Normalised to lowercase.
   */
  category?: string;
  /** The component's source layout — a non-empty array of GridSection objects. */
  layout: GridSection[];
  /**
   * Initial lifecycle status. Defaults to `"draft"`.
   * Must be one of `draft` | `published` | `archived`.
   */
  status?: ReusableComponentStatus;
};

export type ListReusableComponentsInput = {
  siteSlug: string;
  /** Filter by category. Optional — returns all categories when omitted. */
  category?: string;
  /** Filter by status. Optional. */
  status?: ReusableComponentStatus;
  /**
   * When `true`, includes archived components.
   * Defaults to `false` (archived excluded from listing).
   */
  includeArchived?: boolean;
};

export type GetReusableComponentByIdInput = {
  siteSlug: string;
  componentId: string;
};

export type ArchiveReusableComponentInput = {
  siteSlug: string;
  componentId: string;
};

export type PublishReusableComponentInput = {
  siteSlug: string;
  componentId: string;
};

export type UpdateReusableComponentLayoutInput = {
  siteSlug: string;
  componentId: string;
  /** New source layout for this reusable component. Must be GridSection[]. */
  layoutJson: unknown;
};

export type CreateReusableComponentResult =
  | { ok: true; component: ReusableComponent }
  | { ok: false; error: ReusableComponentError; details?: string[] };

export type ListReusableComponentsResult =
  | { ok: true; components: ReusableComponent[] }
  | { ok: false; error: ReusableComponentError };

export type GetReusableComponentByIdResult =
  | { ok: true; component: ReusableComponent }
  | { ok: false; error: ReusableComponentError };

export type ArchiveReusableComponentResult =
  | { ok: true; component: ReusableComponent }
  | { ok: false; error: ReusableComponentError };

export type PublishReusableComponentResult =
  | { ok: true; component: ReusableComponent }
  | { ok: false; error: ReusableComponentError };

export type UpdateReusableComponentLayoutResult =
  | { ok: true; component: ReusableComponent }
  | { ok: false; error: ReusableComponentError; details?: string[] };

// ---------------------------------------------------------------------------
// createReusableComponent
// ---------------------------------------------------------------------------

/**
 * Creates a new reusable component source for the given site.
 *
 * Validates:
 *   - Site exists.
 *   - `name` is non-empty after normalisation (max 200 chars).
 *   - `category` is non-empty after normalisation (max 80 chars).
 *   - `status` (if provided) is a known lifecycle value.
 *   - `layout` passes `validateReusableComponentLayoutJson` (array of
 *     well-formed GridSection objects with complete breakpoint layouts and no
 *     raw RGL coordinates).
 *
 * Returns the newly created `ReusableComponent` on success.
 */
export async function createReusableComponent(
  input: CreateReusableComponentInput,
): Promise<CreateReusableComponentResult> {
  const name = normalizeReusableComponentName(input.name ?? "");
  const category = normalizeReusableComponentCategory(
    input.category ?? "general",
  );
  const status: ReusableComponentStatus = input.status ?? "draft";

  if (!isValidReusableComponentName(name)) {
    return { ok: false, error: "invalid_name" };
  }
  if (!isValidReusableComponentCategory(category)) {
    return { ok: false, error: "invalid_category" };
  }
  if (!isValidReusableComponentStatus(status)) {
    return { ok: false, error: "invalid_status" };
  }

  const layoutValidation = validateReusableComponentLayoutJson(input.layout);
  if (!layoutValidation.ok) {
    return {
      ok: false,
      error: "invalid_layout",
      details: layoutValidation.errors,
    };
  }

  const site = await getActiveSiteBySlug(input.siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("reusable_components")
    .insert({
      site_id: site.id,
      name,
      description: input.description ?? null,
      category,
      layout_json: input.layout,
      status,
    })
    .select("*")
    .single();

  if (error) {
    console.error("[createReusableComponent]", error.message);
    return { ok: false, error: "database_error" };
  }

  return {
    ok: true,
    component: mapReusableComponentRow(data as ReusableComponentRow),
  };
}

// ---------------------------------------------------------------------------
// listReusableComponents
// ---------------------------------------------------------------------------

/**
 * Lists reusable components for a site.
 *
 * Default behaviour:
 *   - Excludes archived components (`is_archived = false`).
 *   - Orders by `created_at` descending.
 *
 * Optional filters:
 *   - `category` — restricts to a single category (normalised to lowercase).
 *   - `status` — restricts to a single lifecycle status.
 *   - `includeArchived: true` — includes archived components.
 */
export async function listReusableComponents(
  input: ListReusableComponentsInput,
): Promise<ListReusableComponentsResult> {
  const site = await getActiveSiteBySlug(input.siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query: any = (supabase as any)
    .from("reusable_components")
    .select("*")
    .eq("site_id", site.id);

  if (!input.includeArchived) {
    query = query.eq("is_archived", false);
  }
  if (input.category) {
    query = query.eq(
      "category",
      normalizeReusableComponentCategory(input.category),
    );
  }
  if (input.status) {
    query = query.eq("status", input.status);
  }

  query = query.order("created_at", { ascending: false });

  const { data, error } = await query;

  if (error) {
    console.error("[listReusableComponents]", error.message);
    return { ok: false, error: "database_error" };
  }

  return {
    ok: true,
    components: ((data ?? []) as ReusableComponentRow[]).map(
      mapReusableComponentRow,
    ),
  };
}

// ---------------------------------------------------------------------------
// getReusableComponentById
// ---------------------------------------------------------------------------

/**
 * Returns a single reusable component by its UUID, scoped to the given site.
 */
export async function getReusableComponentById(
  input: GetReusableComponentByIdInput,
): Promise<GetReusableComponentByIdResult> {
  const trimmedId = input.componentId.trim();
  if (!trimmedId) return { ok: false, error: "component_not_found" };

  const site = await getActiveSiteBySlug(input.siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("reusable_components")
    .select("*")
    .eq("site_id", site.id)
    .eq("id", trimmedId)
    .maybeSingle();

  if (error) {
    console.error("[getReusableComponentById]", error.message);
    return { ok: false, error: "database_error" };
  }

  if (!data) return { ok: false, error: "component_not_found" };

  return {
    ok: true,
    component: mapReusableComponentRow(data as ReusableComponentRow),
  };
}

// ---------------------------------------------------------------------------
// archiveReusableComponent
// ---------------------------------------------------------------------------

/**
 * Soft-archives a reusable component by setting `is_archived = true` and
 * `status = 'archived'`. The row is preserved; no data is deleted.
 */
export async function archiveReusableComponent(
  input: ArchiveReusableComponentInput,
): Promise<ArchiveReusableComponentResult> {
  const trimmedId = input.componentId.trim();
  if (!trimmedId) return { ok: false, error: "component_not_found" };

  const site = await getActiveSiteBySlug(input.siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("reusable_components")
    .update({ is_archived: true, status: "archived" })
    .eq("site_id", site.id)
    .eq("id", trimmedId)
    .select("*")
    .maybeSingle();

  if (error) {
    console.error("[archiveReusableComponent]", error.message);
    return { ok: false, error: "database_error" };
  }

  if (!data) return { ok: false, error: "component_not_found" };

  return {
    ok: true,
    component: mapReusableComponentRow(data as ReusableComponentRow),
  };
}

// ---------------------------------------------------------------------------
// publishReusableComponent
// ---------------------------------------------------------------------------

/**
 * Sets a reusable component's `status = 'published'` (and ensures it is not
 * archived). Makes the component available to future instances / slot
 * assignments. No version bump is performed in this phase.
 */
export async function publishReusableComponent(
  input: PublishReusableComponentInput,
): Promise<PublishReusableComponentResult> {
  const trimmedId = input.componentId.trim();
  if (!trimmedId) return { ok: false, error: "component_not_found" };

  const site = await getActiveSiteBySlug(input.siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  const supabase = createServerClient();

  // X7N-E: publishing a Card source makes it insertable into CardsGrid, so close
  // the publish-time gap — a Card source must not contain componentInstance or
  // cardsGrid. Save-route validation already blocks this, but publish is a
  // separate boundary that could expose a layout persisted before the rule.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: pre, error: preError } = await (supabase as any)
    .from("reusable_components")
    .select("category, layout_json")
    .eq("site_id", site.id)
    .eq("id", trimmedId)
    .maybeSingle();
  if (preError) {
    console.error("[publishReusableComponent/read]", preError.message);
    return { ok: false, error: "database_error" };
  }
  if (!pre) return { ok: false, error: "component_not_found" };
  if (
    typeof pre.category === "string" &&
    pre.category.trim().toLowerCase() === "card" &&
    findDisallowedCardSourceEdges(pre.layout_json).length > 0
  ) {
    return { ok: false, error: "invalid_layout" };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("reusable_components")
    .update({ status: "published", is_archived: false })
    .eq("site_id", site.id)
    .eq("id", trimmedId)
    .select("*")
    .maybeSingle();

  if (error) {
    console.error("[publishReusableComponent]", error.message);
    return { ok: false, error: "database_error" };
  }

  if (!data) return { ok: false, error: "component_not_found" };

  return {
    ok: true,
    component: mapReusableComponentRow(data as ReusableComponentRow),
  };
}

// ---------------------------------------------------------------------------
// resolveReusableComponents — render-time batch resolver
// ---------------------------------------------------------------------------

/**
 * Given an array of component IDs (collected from a page layout via
 * `collectReusableComponentIds`), fetches the corresponding published,
 * non-archived rows from `reusable_components` in a single DB query and
 * returns a `ReusableComponentMap` (keyed by component ID).
 *
 * Usage pattern (mirrors `resolveMediaAssets`):
 *   1. Call `collectReusableComponentIds(layout)` to get IDs.
 *   2. Call `resolveReusableComponents(ids)` in an async Server Component.
 *   3. Pass the returned map into `GridPageRenderer` as `reusableComponents`.
 *   4. `WidgetRenderer` uses the map to render `componentInstance` widgets.
 *
 * Only `status = 'published'` and `is_archived = false` rows are included,
 * so draft components are safe from accidental public exposure.
 *
 * Each component's `layout_json` is validated with
 * `validateReusableComponentLayoutJson` before inclusion. Components that
 * fail validation are logged and excluded from the map (their widget renders
 * a safe placeholder instead).
 *
 * Returns an empty map when:
 *   - `componentIds` is empty.
 *   - The DB query fails (logged, not thrown — renderer falls back to placeholder).
 *   - No matching published/non-archived rows exist.
 *
 * NOTE on component media assets:
 *   This helper only resolves components. Callers that render components should
 *   collect media IDs from both the host layout and resolved component layouts
 *   before resolving a shared MediaAssetMap.
 */
// ---------------------------------------------------------------------------
// updateReusableComponentLayout
// ---------------------------------------------------------------------------

/**
 * Replaces the source layout of a reusable component.
 *
 * Validates the incoming layout before touching the DB, then increments the
 * component version counter. Frozen versions/version pinning are deferred.
 */
export async function updateReusableComponentLayout(
  input: UpdateReusableComponentLayoutInput,
): Promise<UpdateReusableComponentLayoutResult> {
  const trimmedId = input.componentId.trim();
  if (!trimmedId) return { ok: false, error: "component_not_found" };

  const layoutValidation = validateReusableComponentLayoutJson(input.layoutJson);
  if (!layoutValidation.ok) {
    return {
      ok: false,
      error: "invalid_layout",
      details: layoutValidation.errors,
    };
  }

  const site = await getActiveSiteBySlug(input.siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: existing, error: existingError } = await (supabase as any)
    .from("reusable_components")
    .select("version, category")
    .eq("site_id", site.id)
    .eq("id", trimmedId)
    .maybeSingle();

  if (existingError) {
    console.error("[updateReusableComponentLayout/read]", existingError.message);
    return { ok: false, error: "database_error" };
  }
  if (!existing) return { ok: false, error: "component_not_found" };

  // X7N-E: graph-aware save boundary. A Card source must not contain
  // componentInstance / cardsGrid; any CardsGrid linked refs must be legal.
  const refCheck = await validateCardsGridReferences({
    siteSlug: input.siteSlug,
    layout: input.layoutJson,
    hostKind: "component",
    hostComponentId: trimmedId,
    hostCategory:
      typeof existing.category === "string" ? existing.category : undefined,
  });
  if (!refCheck.ok) {
    return { ok: false, error: "invalid_layout", details: [refCheck.error] };
  }

  const nextVersion =
    typeof existing.version === "number" && Number.isFinite(existing.version)
      ? existing.version + 1
      : 1;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("reusable_components")
    .update({
      layout_json: input.layoutJson as GridSection[],
      version: nextVersion,
    })
    .eq("site_id", site.id)
    .eq("id", trimmedId)
    .select("*")
    .maybeSingle();

  if (error) {
    console.error("[updateReusableComponentLayout/write]", error.message);
    return { ok: false, error: "database_error" };
  }
  if (!data) return { ok: false, error: "component_not_found" };

  return {
    ok: true,
    component: mapReusableComponentRow(data as ReusableComponentRow),
  };
}

// ---------------------------------------------------------------------------
// getInsertableCardSources — safe metadata for CardsGrid linked-Card picker
// ---------------------------------------------------------------------------

/**
 * Safe, layout-free metadata for a Card source that may be linked into a
 * CardsGrid slot. Never includes `layout_json` or widget props.
 */
export type InsertableCardSource = {
  id: string;
  name: string;
  status: ReusableComponentStatus;
  category: string;
  version: number;
  updatedAt: string;
  sectionCount: number;
  widgetCount: number;
};

export type GetInsertableCardSourcesInput = {
  siteSlug: string;
  /**
   * The host reusable component currently being edited, if any. Excluded from
   * the result (a Card cannot link itself) and used as the cycle-check root.
   */
  hostComponentId?: string;
};

export type GetInsertableCardSourcesResult =
  | { ok: true; cards: InsertableCardSource[] }
  | { ok: false; error: ReusableComponentError };

/**
 * Returns the published, non-archived `category: "card"` sources that may be
 * safely linked into a CardsGrid:
 *   - excludes the host component itself,
 *   - excludes any candidate that would create a direct/indirect reference
 *     cycle or exceed the linked-depth cap (graph built from ALL non-archived
 *     components so indirect cycles are caught),
 *   - returns safe metadata only (no layout_json, no widget props).
 */
export async function getInsertableCardSources(
  input: GetInsertableCardSourcesInput,
): Promise<GetInsertableCardSourcesResult> {
  const all = await listReusableComponents({
    siteSlug: input.siteSlug,
    includeArchived: false,
  });
  if (!all.ok) return { ok: false, error: all.error };

  // Reference graph over every non-archived component (so candidate → … → host
  // cycles through intermediate components are detected).
  const graph = buildComponentReferenceGraph(
    all.components.map((component) => ({
      id: component.id,
      layout: component.layoutJson,
    })),
  );

  const host = input.hostComponentId?.trim();
  const cards = all.components
    .filter(
      (component) =>
        component.status === "published" &&
        !component.isArchived &&
        component.category.trim().toLowerCase() === "card" &&
        component.id !== host,
    )
    .filter((candidate) => {
      const decision = validateComponentGraphForInsertion({
        hostComponentId: host,
        candidateComponentId: candidate.id,
        graph,
      });
      return decision.allowed;
    })
    .map((component) => {
      const meta = getReusableComponentListMetadata(component.layoutJson);
      return {
        id: component.id,
        name: component.name,
        status: component.status,
        category: component.category,
        version: component.version,
        updatedAt: component.updatedAt,
        sectionCount: meta.sectionCount,
        widgetCount: meta.widgetCount,
      } satisfies InsertableCardSource;
    });

  return { ok: true, cards };
}

export async function resolveReusableComponents(
  componentIds: string[],
): Promise<ReusableComponentMap> {
  if (componentIds.length === 0) return {};

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("reusable_components")
    .select("*")
    .in("id", componentIds)
    .eq("status", "published")
    .eq("is_archived", false);

  if (error) {
    console.error("[resolveReusableComponents]", error.message);
    return {};
  }

  const map: ReusableComponentMap = {};
  for (const row of (data ?? []) as ReusableComponentRow[]) {
    const component = mapReusableComponentRow(row);
    // Validate layout_json before including so the renderer never receives
    // a malformed layout (mirrors the Phase 6AN crash invariant).
    const validation = validateReusableComponentLayoutJson(component.layoutJson);
    if (!validation.ok) {
      console.error(
        `[resolveReusableComponents] component ${component.id} has invalid layout_json:`,
        validation.errors,
      );
      continue;
    }
    map[component.id] = component;
  }
  return map;
}
