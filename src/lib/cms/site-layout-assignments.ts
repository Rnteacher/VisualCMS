/**
 * site-layout-assignments.ts — server-only CRUD helpers for
 * site_layout_assignments.
 *
 * Import boundary: this file must NOT be imported by client components, the
 * public renderer, or any file reachable from the browser bundle. The
 * `import "server-only"` guard enforces this at build time.
 *
 * All DB access goes through the service-role Supabase client. Callers are
 * responsible for ensuring the user is an authenticated admin.
 *
 * Phase X2 scope: site_layout_assignments table CRUD (create/read/deactivate).
 *
 * Phase X5 adds `resolveSiteLayoutSlotsForPage`, which uses these rows plus the
 * pure precedence helpers and the validated component resolver to pick the
 * winning header/footer reusable component for a given page render context.
 */

import "server-only";

import { getActiveSiteBySlug } from "@/lib/cms/site";
import { createServerClient } from "@/lib/supabase/server";
import {
  mapSiteLayoutAssignmentRow,
  type SiteLayoutAssignment,
  type SiteLayoutAssignmentRow,
  type SiteLayoutSlot,
  type SiteLayoutAssignmentScope,
} from "@/lib/content-engine/site-layout-assignment-db-types";
import {
  isValidSiteLayoutSlot,
  isValidSiteLayoutAssignmentScope,
  isValidAssignmentPriority,
  isValidAssignmentRouteBase,
  normalizeAssignmentRouteBase,
} from "@/lib/content-engine/reusable-component-helpers";
import {
  orderSiteLayoutAssignmentCandidates,
  type SiteLayoutAssignmentContext,
} from "@/lib/content-engine/site-layout-assignment-resolve";
import { resolveReusableComponents } from "@/lib/cms/reusable-components";
import type { ReusableComponent } from "@/lib/content-engine/reusable-component-db-types";

// ---------------------------------------------------------------------------
// Error codes
// ---------------------------------------------------------------------------

export type SiteLayoutAssignmentError =
  | "site_not_found"
  | "assignment_not_found"
  | "invalid_slot"
  | "invalid_scope"
  | "invalid_priority"
  | "invalid_target"
  | "missing_component"
  | "database_error";

// ---------------------------------------------------------------------------
// Input / result types
// ---------------------------------------------------------------------------

export type CreateSiteLayoutAssignmentInput = {
  siteSlug: string;
  slot: SiteLayoutSlot;
  /** UUID of the reusable component placed into the slot. */
  componentId: string;
  /** Assignment scope. Defaults to `"all"` when omitted. */
  scope?: SiteLayoutAssignmentScope;
  /** Required when `scope === "page"`. */
  pageId?: string;
  /** Required when `scope === "route_base"`. Normalised before storage. */
  routeBase?: string;
  /** Required when `scope === "content_type"`. */
  contentTypeId?: string;
  /** Resolution priority (higher wins). Defaults to 100. */
  priority?: number;
};

export type ListSiteLayoutAssignmentsInput = {
  siteSlug: string;
  /** Filter by slot. Optional. */
  slot?: SiteLayoutSlot;
  /** When `true`, includes inactive assignments. Defaults to `false`. */
  includeInactive?: boolean;
};

export type DeactivateSiteLayoutAssignmentInput = {
  siteSlug: string;
  assignmentId: string;
};

export type GetActiveSiteLayoutAssignmentsForSlotInput = {
  siteSlug: string;
  slot: SiteLayoutSlot;
};

export type CreateSiteLayoutAssignmentResult =
  | { ok: true; assignment: SiteLayoutAssignment }
  | { ok: false; error: SiteLayoutAssignmentError };

export type ListSiteLayoutAssignmentsResult =
  | { ok: true; assignments: SiteLayoutAssignment[] }
  | { ok: false; error: SiteLayoutAssignmentError };

export type DeactivateSiteLayoutAssignmentResult =
  | { ok: true; assignment: SiteLayoutAssignment }
  | { ok: false; error: SiteLayoutAssignmentError };

export type GetActiveSiteLayoutAssignmentsForSlotResult =
  | { ok: true; assignments: SiteLayoutAssignment[] }
  | { ok: false; error: SiteLayoutAssignmentError };

// ---------------------------------------------------------------------------
// createSiteLayoutAssignment
// ---------------------------------------------------------------------------

/**
 * Creates a new site layout assignment.
 *
 * Validates:
 *   - Site exists.
 *   - `slot` is `header` | `footer`.
 *   - `scope` is `all` | `page` | `route_base` | `content_type`.
 *   - `priority` (if provided) is a non-negative integer.
 *   - `componentId` is non-empty.
 *   - The scope→target combination is valid:
 *       all          → no targets allowed (they are forced null)
 *       page         → pageId required
 *       route_base   → routeBase required, valid format after normalise
 *       content_type → contentTypeId required
 *
 * The DB CHECK constraints enforce the same rules; this is the
 * application-layer pre-check so callers get a typed error instead of a raw
 * database error.
 */
export async function createSiteLayoutAssignment(
  input: CreateSiteLayoutAssignmentInput,
): Promise<CreateSiteLayoutAssignmentResult> {
  const scope: SiteLayoutAssignmentScope = input.scope ?? "all";
  const priority = input.priority ?? 100;

  if (!isValidSiteLayoutSlot(input.slot)) {
    return { ok: false, error: "invalid_slot" };
  }
  if (!isValidSiteLayoutAssignmentScope(scope)) {
    return { ok: false, error: "invalid_scope" };
  }
  if (!isValidAssignmentPriority(priority)) {
    return { ok: false, error: "invalid_priority" };
  }
  if (!input.componentId || input.componentId.trim() === "") {
    return { ok: false, error: "missing_component" };
  }

  // Resolve scope-specific target fields. Targets are forced null unless the
  // scope requires them, matching the DB scope-targets CHECK constraint.
  let pageId: string | null = null;
  let routeBase: string | null = null;
  let contentTypeId: string | null = null;

  if (scope === "page") {
    if (!input.pageId || input.pageId.trim() === "") {
      return { ok: false, error: "invalid_target" };
    }
    pageId = input.pageId.trim();
  } else if (scope === "route_base") {
    const normalized = normalizeAssignmentRouteBase(input.routeBase ?? "");
    if (!isValidAssignmentRouteBase(normalized)) {
      return { ok: false, error: "invalid_target" };
    }
    routeBase = normalized;
  } else if (scope === "content_type") {
    if (!input.contentTypeId || input.contentTypeId.trim() === "") {
      return { ok: false, error: "invalid_target" };
    }
    contentTypeId = input.contentTypeId.trim();
  }

  const site = await getActiveSiteBySlug(input.siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("site_layout_assignments")
    .insert({
      site_id: site.id,
      slot: input.slot,
      component_id: input.componentId.trim(),
      scope,
      page_id: pageId,
      route_base: routeBase,
      content_type_id: contentTypeId,
      priority,
    })
    .select("*")
    .single();

  if (error) {
    console.error("[createSiteLayoutAssignment]", error.message);
    return { ok: false, error: "database_error" };
  }

  return {
    ok: true,
    assignment: mapSiteLayoutAssignmentRow(data as SiteLayoutAssignmentRow),
  };
}

// ---------------------------------------------------------------------------
// listSiteLayoutAssignments
// ---------------------------------------------------------------------------

/**
 * Lists site layout assignments for a site.
 *
 * Default behaviour:
 *   - Excludes inactive assignments (`is_active = true`).
 *   - Orders by `slot`, then `priority` descending.
 *
 * Optional filters:
 *   - `slot` — restricts to a single slot.
 *   - `includeInactive: true` — includes inactive assignments.
 */
export async function listSiteLayoutAssignments(
  input: ListSiteLayoutAssignmentsInput,
): Promise<ListSiteLayoutAssignmentsResult> {
  const site = await getActiveSiteBySlug(input.siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query: any = (supabase as any)
    .from("site_layout_assignments")
    .select("*")
    .eq("site_id", site.id);

  if (!input.includeInactive) {
    query = query.eq("is_active", true);
  }
  if (input.slot) {
    query = query.eq("slot", input.slot);
  }

  query = query
    .order("slot", { ascending: true })
    .order("priority", { ascending: false });

  const { data, error } = await query;

  if (error) {
    console.error("[listSiteLayoutAssignments]", error.message);
    return { ok: false, error: "database_error" };
  }

  return {
    ok: true,
    assignments: ((data ?? []) as SiteLayoutAssignmentRow[]).map(
      mapSiteLayoutAssignmentRow,
    ),
  };
}

// ---------------------------------------------------------------------------
// deactivateSiteLayoutAssignment
// ---------------------------------------------------------------------------

/**
 * Deactivates a site layout assignment by setting `is_active = false`.
 * The row is preserved for historical reference; no data is deleted.
 */
export async function deactivateSiteLayoutAssignment(
  input: DeactivateSiteLayoutAssignmentInput,
): Promise<DeactivateSiteLayoutAssignmentResult> {
  const trimmedId = input.assignmentId.trim();
  if (!trimmedId) return { ok: false, error: "assignment_not_found" };

  const site = await getActiveSiteBySlug(input.siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("site_layout_assignments")
    .update({ is_active: false })
    .eq("site_id", site.id)
    .eq("id", trimmedId)
    .select("*")
    .maybeSingle();

  if (error) {
    console.error("[deactivateSiteLayoutAssignment]", error.message);
    return { ok: false, error: "database_error" };
  }

  if (!data) return { ok: false, error: "assignment_not_found" };

  return {
    ok: true,
    assignment: mapSiteLayoutAssignmentRow(data as SiteLayoutAssignmentRow),
  };
}

// ---------------------------------------------------------------------------
// getActiveSiteLayoutAssignmentsForSlot
// ---------------------------------------------------------------------------

/**
 * Returns all ACTIVE assignments for a single slot, ordered by priority
 * descending. This is the read primitive a future renderer-side resolver
 * (Phase X5) will use to pick the highest-priority matching assignment for a
 * given page/route, falling back to the `scope='all'` default.
 *
 * This phase performs NO page/route matching and NO rendering — it only
 * returns the candidate rows for a slot.
 */
export async function getActiveSiteLayoutAssignmentsForSlot(
  input: GetActiveSiteLayoutAssignmentsForSlotInput,
): Promise<GetActiveSiteLayoutAssignmentsForSlotResult> {
  if (!isValidSiteLayoutSlot(input.slot)) {
    return { ok: false, error: "invalid_slot" };
  }

  const site = await getActiveSiteBySlug(input.siteSlug);
  if (!site) return { ok: false, error: "site_not_found" };

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("site_layout_assignments")
    .select("*")
    .eq("site_id", site.id)
    .eq("slot", input.slot)
    .eq("is_active", true)
    .order("priority", { ascending: false });

  if (error) {
    console.error("[getActiveSiteLayoutAssignmentsForSlot]", error.message);
    return { ok: false, error: "database_error" };
  }

  return {
    ok: true,
    assignments: ((data ?? []) as SiteLayoutAssignmentRow[]).map(
      mapSiteLayoutAssignmentRow,
    ),
  };
}

// ---------------------------------------------------------------------------
// resolveSiteLayoutSlotsForPage — Phase X5 render-time slot resolver
// ---------------------------------------------------------------------------

/**
 * The resolved header/footer reusable components for one page render context.
 * Either field is absent when no usable assignment matched the context.
 */
export type ResolvedSiteLayoutSlots = {
  header?: ReusableComponent;
  footer?: ReusableComponent;
};

export type ResolveSiteLayoutSlotsInput = {
  siteSlug: string;
} & SiteLayoutAssignmentContext;

/**
 * Resolves the winning header and footer reusable components for a page render.
 *
 * Flow:
 *   1. Load all ACTIVE assignments for the site (one query).
 *   2. Batch-resolve every referenced component via `resolveReusableComponents`
 *      (which returns ONLY published, non-archived, layout-validated rows).
 *   3. For each slot, order the matching candidates by the pure precedence model
 *      (`orderSiteLayoutAssignmentCandidates`: scope page>content_type>route_base>all,
 *      then higher priority, then newer createdAt) and pick the FIRST candidate
 *      whose component is present in the validated map. Unusable top candidates
 *      (missing / draft / archived / invalid-layout components) are skipped so a
 *      lower-precedence-but-valid assignment can still win.
 *
 * Never throws: any DB failure returns `{}` so public page rendering proceeds
 * without a header/footer rather than crashing.
 *
 * This function performs NO rendering — it only returns the chosen components.
 * The composition (header + page + footer) happens in the renderer layer.
 */
export async function resolveSiteLayoutSlotsForPage(
  input: ResolveSiteLayoutSlotsInput,
): Promise<ResolvedSiteLayoutSlots> {
  const site = await getActiveSiteBySlug(input.siteSlug);
  if (!site) return {};

  const supabase = createServerClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("site_layout_assignments")
    .select("*")
    .eq("site_id", site.id)
    .eq("is_active", true);

  if (error) {
    console.error("[resolveSiteLayoutSlotsForPage]", error.message);
    return {};
  }

  const assignments = ((data ?? []) as SiteLayoutAssignmentRow[]).map(
    mapSiteLayoutAssignmentRow,
  );
  if (assignments.length === 0) return {};

  // Batch-resolve all referenced components once. This filters to published +
  // non-archived + valid-layout components (see resolveReusableComponents).
  const componentIds = Array.from(
    new Set(assignments.map((a) => a.componentId)),
  );
  const componentMap = await resolveReusableComponents(componentIds);

  const context: SiteLayoutAssignmentContext = {
    pageId: input.pageId,
    routeBase: input.routeBase,
    contentTypeId: input.contentTypeId,
  };

  const pickForSlot = (slot: SiteLayoutSlot): ReusableComponent | undefined => {
    const ordered = orderSiteLayoutAssignmentCandidates(
      assignments,
      slot,
      context,
    );
    for (const candidate of ordered) {
      const component = componentMap[candidate.componentId];
      if (component) return component;
    }
    return undefined;
  };

  return {
    header: pickForSlot("header"),
    footer: pickForSlot("footer"),
  };
}
