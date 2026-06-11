/**
 * component-instance-ids.ts — pure helper for collecting reusable component
 * ID references from a GridPageLayout.
 *
 * No Supabase, no React, no server-only guard.
 * Safe to import in any context (server, client, assertions).
 *
 * The actual database resolution of these IDs lives in the server-only
 * `src/lib/cms/reusable-components.ts` (`resolveReusableComponents`).
 */

import type { GridPageLayout } from "./schema";
import { collectReusableComponentReferenceIdsFromLayout } from "./containment-policy";

/**
 * Walks a GridPageLayout and returns all distinct reusable component IDs it
 * references — via top-level `componentInstance` widgets AND via CardsGrid
 * linked Card slots (`cardsGrid.cards[].componentId` in `linkedCard` mode,
 * X7N-E). These IDs are resolved server-side so both ordinary linked components
 * and linked Cards render.
 *
 * Pure — no I/O, no side effects. Deduplicated.
 */
export function collectReusableComponentIds(
  layout: GridPageLayout,
): string[] {
  return collectReusableComponentReferenceIdsFromLayout(layout);
}
