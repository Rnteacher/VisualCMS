/**
 * cardsgrid-linked-card-validation.ts — server-only save/publish boundary for
 * CardsGrid linked Card references (Phase X7N-E).
 *
 * UI filtering (the insertable-cards picker) is not enough: a layout can reach
 * the save/publish routes from any client. This module is the authoritative
 * boundary. It is the only place that combines the pure containment policy with
 * DB-resolved component metadata (category / status / archived) to decide
 * whether a persisted layout's CardsGrid linked references are legal.
 *
 * It enforces:
 *   - CardsGrid linked refs point only to `category: "card"` sources.
 *   - linked refs are published and non-archived (rejected in any save/publish).
 *   - no reference cycle and no linked-depth-cap violation (graph-aware).
 *   - no disallowed `componentInstance` / nested container inside CardsGrid local
 *     card sections.
 *   - a Card SOURCE layout contains no `componentInstance` and no `cardsGrid`.
 *
 * Layouts with no CardsGrid linked references and no structural violations pass
 * unchanged (existing valid layouts are preserved).
 */

import "server-only";

import { getActiveSiteBySlug } from "@/lib/cms/site";
import { createServerClient } from "@/lib/supabase/server";
import {
  mapReusableComponentRow,
  type ReusableComponentRow,
} from "@/lib/content-engine/reusable-component-db-types";
import {
  buildComponentReferenceGraph,
  collectReusableComponentReferenceIdsFromLayout,
  findDisallowedCardSourceEdges,
  findDisallowedContainmentEdges,
  validateComponentGraphForInsertion,
  type ContainmentHostKind,
} from "@/lib/grid-cms/containment-policy";

export type CardsGridReferenceValidationError =
  | "card_source_disallowed_widget"
  | "cardsgrid_local_disallowed_widget"
  | "linked_card_not_found"
  | "linked_card_invalid_category"
  | "linked_card_archived"
  | "linked_card_not_published"
  | "linked_card_cycle"
  | "linked_card_depth"
  | "validation_failed";

export type ValidateCardsGridReferencesResult =
  | { ok: true }
  | { ok: false; error: CardsGridReferenceValidationError; details?: string[] };

export type ValidateCardsGridReferencesInput = {
  siteSlug: string;
  /** Layout being saved/published: a GridSection[] or `{ sections }` object. */
  layout: unknown;
  hostKind: ContainmentHostKind;
  /** Set when the host layout is itself a reusable component. */
  hostComponentId?: string;
  /** Set when the host is a reusable component (used to detect a Card source). */
  hostCategory?: string;
};

/** Distinct CardsGrid linked-Card component ids referenced by a layout. */
function collectLinkedCardIds(layout: unknown): string[] {
  const ids = new Set<string>();
  const sections = Array.isArray(layout)
    ? layout
    : typeof layout === "object" && layout !== null
      ? ((layout as { sections?: unknown }).sections ?? [])
      : [];
  if (!Array.isArray(sections)) return [];

  const walk = (sectionArr: unknown[]): void => {
    for (const section of sectionArr) {
      const widgets = (section as { widgets?: unknown })?.widgets;
      if (!Array.isArray(widgets)) continue;
      for (const widget of widgets) {
        if ((widget as { type?: unknown })?.type !== "cardsGrid") continue;
        const cards = (widget as { props?: { cards?: unknown } })?.props?.cards;
        if (!Array.isArray(cards)) continue;
        for (const card of cards) {
          const mode = (card as { mode?: unknown })?.mode;
          const cid = (card as { componentId?: unknown })?.componentId;
          if (mode === "linkedCard" && typeof cid === "string" && cid.trim()) {
            ids.add(cid.trim());
          }
        }
      }
    }
  };

  walk(sections as unknown[]);
  return Array.from(ids);
}

/**
 * Validates a layout's CardsGrid linked Card references at the save/publish
 * boundary. Pure-policy structural checks run first (cheap, no DB); DB metadata
 * is only queried when linked references are actually present.
 */
export async function validateCardsGridReferences(
  input: ValidateCardsGridReferencesInput,
): Promise<ValidateCardsGridReferencesResult> {
  const { layout, hostKind } = input;

  // 1. A Card SOURCE layout may never contain componentInstance or cardsGrid.
  if (input.hostCategory?.trim().toLowerCase() === "card") {
    const bad = findDisallowedCardSourceEdges(layout);
    if (bad.length > 0) {
      return {
        ok: false,
        error: "card_source_disallowed_widget",
        details: bad.map((e) => `${e.widgetType}@${e.path}`),
      };
    }
  }

  // 2. No disallowed widget inside a CardsGrid LOCAL card section (smuggled
  //    componentInstance or nested container). Scoped to cardsGrid card paths so
  //    unrelated layouts are never touched.
  const nestedBad = findDisallowedContainmentEdges(layout, hostKind).filter((e) =>
    e.path.includes("/card:"),
  );
  if (nestedBad.length > 0) {
    return {
      ok: false,
      error: "cardsgrid_local_disallowed_widget",
      details: nestedBad.map((e) => `${e.widgetType}@${e.path}`),
    };
  }

  // 3. CardsGrid linked Card references. No refs ⇒ nothing more to check (no DB).
  const linkedIds = collectLinkedCardIds(layout);
  if (linkedIds.length === 0) return { ok: true };

  const site = await getActiveSiteBySlug(input.siteSlug);
  if (!site) return { ok: false, error: "validation_failed" };

  const supabase = createServerClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("reusable_components")
    .select("*")
    .eq("site_id", site.id);

  if (error) {
    console.error("[validateCardsGridReferences]", error.message);
    return { ok: false, error: "validation_failed" };
  }

  const components = ((data ?? []) as ReusableComponentRow[]).map(
    mapReusableComponentRow,
  );
  const byId = new Map(components.map((c) => [c.id, c]));

  // Reference graph over non-archived components for cycle/depth checks.
  const graph = buildComponentReferenceGraph(
    components
      .filter((c) => !c.isArchived)
      .map((c) => ({ id: c.id, layout: c.layoutJson })),
  );

  for (const id of linkedIds) {
    const ref = byId.get(id);
    if (!ref) return { ok: false, error: "linked_card_not_found", details: [id] };
    if (ref.isArchived) return { ok: false, error: "linked_card_archived", details: [id] };
    if (ref.category.trim().toLowerCase() !== "card") {
      return { ok: false, error: "linked_card_invalid_category", details: [id] };
    }
    if (ref.status !== "published") {
      return { ok: false, error: "linked_card_not_published", details: [id] };
    }

    const decision = validateComponentGraphForInsertion({
      hostComponentId: input.hostComponentId,
      candidateComponentId: id,
      graph,
    });
    if (!decision.allowed) {
      if (decision.code === "depth_exceeded") {
        return { ok: false, error: "linked_card_depth", details: [id] };
      }
      return { ok: false, error: "linked_card_cycle", details: [id] };
    }
  }

  return { ok: true };
}
