/**
 * Pure rules for Footer design-unit assignment requests.
 *
 * Footer assignments intentionally expose a narrower MVP than the generic
 * site-layout assignment model: slot is always `footer`, and only `all` and
 * `page` scopes are accepted here.
 */

import type { SiteLayoutAssignmentScope } from "@/lib/content-engine/site-layout-assignment-db-types";

export const FOOTER_ASSIGNMENT_SLOT = "footer" as const;
export const DEFAULT_FOOTER_ASSIGNMENT_PRIORITY = 100;

export type FooterAssignmentScope = "all" | "page";

export type FooterAssignmentRulesError =
  | "invalid_body"
  | "invalid_scope"
  | "invalid_priority"
  | "invalid_target";

export type FooterAssignmentRulesInput = {
  componentId: string;
  body: Record<string, unknown>;
  validPageIds: Set<string>;
  siteSlug?: string;
};

export type FooterAssignmentCreateInput = {
  siteSlug: string;
  slot: typeof FOOTER_ASSIGNMENT_SLOT;
  componentId: string;
  scope: Extract<SiteLayoutAssignmentScope, FooterAssignmentScope>;
  pageId?: string;
  priority: number;
};

export type FooterAssignmentRulesResult =
  | { ok: true; input: FooterAssignmentCreateInput }
  | { ok: false; error: FooterAssignmentRulesError };

export function isFooterAssignmentScope(
  value: unknown,
): value is FooterAssignmentScope {
  return value === "all" || value === "page";
}

export function normalizeFooterAssignmentPriority(value: unknown): number | null {
  if (value === undefined || value === null || value === "") {
    return DEFAULT_FOOTER_ASSIGNMENT_PRIORITY;
  }
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    return null;
  }
  return value;
}

export function buildFooterAssignmentInput({
  componentId,
  body,
  validPageIds,
  siteSlug = "local-site",
}: FooterAssignmentRulesInput): FooterAssignmentRulesResult {
  const rawScope = body.scope ?? "all";
  if (!isFooterAssignmentScope(rawScope)) {
    return { ok: false, error: "invalid_scope" };
  }

  const priority = normalizeFooterAssignmentPriority(body.priority);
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
        slot: FOOTER_ASSIGNMENT_SLOT,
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
      slot: FOOTER_ASSIGNMENT_SLOT,
      componentId: componentId.trim(),
      scope: "all",
      priority,
    },
  };
}
