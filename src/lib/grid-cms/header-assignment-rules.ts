/**
 * Pure rules for Header design-unit assignment requests.
 *
 * Header assignments intentionally expose a narrower MVP than the generic
 * site-layout assignment model: slot is always `header`, and only `all` and
 * `page` scopes are accepted here.
 */

import type { SiteLayoutAssignmentScope } from "@/lib/content-engine/site-layout-assignment-db-types";

export const HEADER_ASSIGNMENT_SLOT = "header" as const;
export const DEFAULT_HEADER_ASSIGNMENT_PRIORITY = 100;

export type HeaderAssignmentScope = "all" | "page";

export type HeaderAssignmentRulesError =
  | "invalid_body"
  | "invalid_scope"
  | "invalid_priority"
  | "invalid_target";

export type HeaderAssignmentRulesInput = {
  componentId: string;
  body: Record<string, unknown>;
  validPageIds: Set<string>;
  siteSlug?: string;
};

export type HeaderAssignmentCreateInput = {
  siteSlug: string;
  slot: typeof HEADER_ASSIGNMENT_SLOT;
  componentId: string;
  scope: Extract<SiteLayoutAssignmentScope, HeaderAssignmentScope>;
  pageId?: string;
  priority: number;
};

export type HeaderAssignmentRulesResult =
  | { ok: true; input: HeaderAssignmentCreateInput }
  | { ok: false; error: HeaderAssignmentRulesError };

export function isHeaderAssignmentScope(
  value: unknown,
): value is HeaderAssignmentScope {
  return value === "all" || value === "page";
}

export function normalizeHeaderAssignmentPriority(value: unknown): number | null {
  if (value === undefined || value === null || value === "") {
    return DEFAULT_HEADER_ASSIGNMENT_PRIORITY;
  }
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    return null;
  }
  return value;
}

export function buildHeaderAssignmentInput({
  componentId,
  body,
  validPageIds,
  siteSlug = "local-site",
}: HeaderAssignmentRulesInput): HeaderAssignmentRulesResult {
  const rawScope = body.scope ?? "all";
  if (!isHeaderAssignmentScope(rawScope)) {
    return { ok: false, error: "invalid_scope" };
  }

  const priority = normalizeHeaderAssignmentPriority(body.priority);
  if (priority === null) {
    return { ok: false, error: "invalid_priority" };
  }

  if (rawScope === "page") {
    const pageId = typeof body.pageId === "string" ? body.pageId.trim() : "";
    if (!pageId || !validPageIds.has(pageId)) {
      return { ok: false, error: "invalid_target" };
    }
    return {
      ok: true,
      input: {
        siteSlug,
        slot: HEADER_ASSIGNMENT_SLOT,
        componentId: componentId.trim(),
        scope: "page",
        pageId,
        priority,
      },
    };
  }

  return {
    ok: true,
    input: {
      siteSlug,
      slot: HEADER_ASSIGNMENT_SLOT,
      componentId: componentId.trim(),
      scope: "all",
      priority,
    },
  };
}
