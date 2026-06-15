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
  AccordionWidgetProps,
  CardsGridWidgetProps,
  CardsWidgetProps,
  ContainerPanel,
  GalleryWidgetProps,
  GridPageLayout,
  GridSection,
  ImageWidgetProps,
  HeroWidgetProps,
  LogoStripWidgetProps,
  TabsWidgetProps,
  TestimonialWidgetProps,
  VideoWidgetProps,
} from "./schema";
import { collectCardsGridMediaAssetIds } from "./cardsgrid-widgets";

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
 *   - `VideoWidgetProps.mediaAssetId`
 *   - `VideoWidgetProps.posterMediaAssetId`
 *   - `GalleryWidgetProps.items[].mediaAssetId`
 *   - nested image media assets inside `CardsGridWidgetProps.cards[].sections[]`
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
      if (widget.type === "video") {
        const props = widget.props as VideoWidgetProps;
        if (props.mediaAssetId) ids.add(props.mediaAssetId);
        if (props.posterMediaAssetId) ids.add(props.posterMediaAssetId);
      }
      if (widget.type === "gallery") {
        const props = widget.props as GalleryWidgetProps;
        for (const item of props.items ?? []) {
          if (item?.mediaAssetId) ids.add(item.mediaAssetId);
        }
      }
      if (widget.type === "logoStrip") {
        const props = widget.props as LogoStripWidgetProps;
        for (const item of props.items ?? []) {
          if (item?.mediaAssetId) ids.add(item.mediaAssetId);
        }
      }
      if (widget.type === "testimonial") {
        const props = widget.props as TestimonialWidgetProps;
        if (props.mediaAssetId) ids.add(props.mediaAssetId);
      }
      if (widget.type === "cardsGrid") {
        const props = widget.props as CardsGridWidgetProps;
        for (const nestedId of collectCardsGridMediaAssetIds(props)) {
          ids.add(nestedId);
        }
      }
      // Container Widgets (X7L-B/C): descend into nested panel sections so
      // nested image assets resolve in both the public preview and the editor
      // proxy. Tabs and Accordion share the same panel/section structure.
      if (
        widget.type === "tabs" ||
        widget.type === "accordion" ||
        widget.type === "carousel" ||
        widget.type === "frame"
      ) {
        const props = widget.props as TabsWidgetProps | AccordionWidgetProps;
        for (const panel of (props.panels ?? []) as ContainerPanel[]) {
          for (const nestedId of collectMediaAssetIdsFromSections(
            panel.sections ?? [],
          )) {
            ids.add(nestedId);
          }
        }
      }
    }
  }

  return Array.from(ids);
}
