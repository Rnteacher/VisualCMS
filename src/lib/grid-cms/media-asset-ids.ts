/**
 * media-asset-ids.ts — pure helper for collecting media asset ID references
 * from a GridPageLayout.
 *
 * No Supabase, no React, no server-only guard, no Drive API.
 * Safe to import in any context (server, client, assertions).
 *
 * The actual database resolution of these IDs lives in the server-only
 * `src/lib/cms/media-resolve.ts`.
 */

import type {
  CardsWidgetProps,
  GridPageLayout,
  GridSection,
  ImageWidgetProps,
  HeroWidgetProps,
} from "./schema";

/**
 * Walks a GridPageLayout and returns all distinct media asset IDs referenced
 * by Image and Hero widgets.
 *
 * Pure — no I/O, no side effects. Safe to call on any normalized layout.
 * Returns an empty array when no widgets carry media asset references.
 *
 * Collected IDs:
 *   - `ImageWidgetProps.mediaAssetId`
 *   - `HeroWidgetProps.backgroundMediaAssetId`
 *   - `CardsWidgetProps.items[].mediaAssetId`
 */
export function collectMediaAssetIds(layout: GridPageLayout): string[] {
  return collectMediaAssetIdsFromSections(layout.sections);
}

/**
 * Walks an array of GridSection objects and returns all distinct media asset IDs.
 *
 * This is useful for reusable component layouts, which are stored as
 * `GridSection[]` rather than a full `GridPageLayout`.
 */
export function collectMediaAssetIdsFromSections(
  sections: GridSection[],
): string[] {
  const ids = new Set<string>();

  for (const section of sections) {
    for (const widget of section.widgets) {
      if (widget.type === "image") {
        const props = widget.props as ImageWidgetProps;
        if (props.mediaAssetId) ids.add(props.mediaAssetId);
      }
      if (widget.type === "hero") {
        const props = widget.props as HeroWidgetProps;
        if (props.backgroundMediaAssetId) ids.add(props.backgroundMediaAssetId);
      }
      if (widget.type === "cards") {
        const props = widget.props as CardsWidgetProps;
        for (const item of props.items ?? []) {
          if (item.mediaAssetId) ids.add(item.mediaAssetId);
        }
      }
    }
  }

  return Array.from(ids);
}
