/**
 * Pure category policy for page-level linked-component insertion.
 *
 * This controls which published reusable_components categories appear in the
 * page editor's linked-components panel. It is separate from design-unit
 * profile palettes and from the containment policy:
 * - Header/Footer are assigned site-layout slots, not page inserts.
 * - Card is source-only in X7N-D and remains hidden until linked Card insertion
 *   into CardsGrid is explicitly enabled later.
 */

export const PAGE_LINKED_COMPONENT_CATEGORIES = [
  "general",
  "hero",
  "cta",
] as const;

export type PageLinkedComponentCategory =
  (typeof PAGE_LINKED_COMPONENT_CATEGORIES)[number];

export function isPageLinkedComponentCategory(
  category: string | null | undefined,
): category is PageLinkedComponentCategory {
  const normalized = category?.trim().toLowerCase();
  return PAGE_LINKED_COMPONENT_CATEGORIES.includes(
    normalized as PageLinkedComponentCategory,
  );
}
