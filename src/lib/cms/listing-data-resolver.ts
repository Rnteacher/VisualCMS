/**
 * listing-data-resolver.ts — server-only resolution of `listing` widget data.
 *
 * For every `listing` widget in a layout, this fetches the configured content
 * type's PUBLISHED entries (sorted + limited), maps each to a card
 * (`ListingEntry`), and injects them into the widget's `props.entries` via the
 * pure `applyListingEntriesToLayout` patcher — mirroring how
 * `content-binding-resolver` injects bound field values.
 *
 * Import boundary: server-only. Must NOT be imported by client components, the
 * public renderer, or anything reachable from the browser bundle.
 *
 * Never throws: any failure for one widget degrades to "no entries" (the
 * renderer then shows its neutral placeholder) so public rendering never breaks.
 *
 * Migration-free: reads existing `content_entries` / field values only.
 */

import "server-only";

import {
  listContentEntries,
  listContentFieldValuesForEntry,
} from "@/lib/cms/content-entries";
import { resolveMediaAssetsByIds } from "@/lib/cms/media-resolve";
import { getActivePublicSiteSlug } from "@/lib/cms/active-public-project";
import type { MediaAsset } from "@/lib/media/media-assets";
import {
  applyListingDataToLayout,
  buildListingPageHref,
  collectListingWidgetIds,
  listingPageParamName,
  MAX_LISTING_TOTAL,
  normalizeListingProps,
  paginateListingEntries,
  parseListingPage,
  type ListingWidgetData,
} from "@/lib/grid-cms/listing-utils";
import type {
  GridPageLayout,
  ListingEntry,
  ListingPagination,
  ListingWidgetProps,
  WidgetInstance,
} from "@/lib/grid-cms/schema";

/** Find a top-level listing widget by id (listings live at section level). */
function findListingWidget(layout: GridPageLayout, widgetId: string): WidgetInstance | null {
  for (const section of layout.sections) {
    for (const widget of section.widgets) {
      if (widget.id === widgetId && widget.type === "listing") return widget;
    }
  }
  return null;
}

function toPlainString(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

/** Extract a media-asset id from a `media` field value ref, else "". */
function mediaAssetIdOf(value: unknown): string {
  if (
    typeof value === "object" &&
    value !== null &&
    (value as { kind?: unknown }).kind === "media" &&
    typeof (value as { mediaAssetId?: unknown }).mediaAssetId === "string"
  ) {
    return (value as { mediaAssetId: string }).mediaAssetId;
  }
  return "";
}

/** Best display URL for a resolved media asset (thumbnail → download → preview). */
function bestMediaImageUrl(asset: MediaAsset | undefined): string {
  if (!asset) return "";
  return asset.thumbnail_url ?? asset.download_url ?? asset.preview_url ?? "";
}

/**
 * Resolves entry data for every `listing` widget in `layout` and returns a new
 * layout with `props.entries` injected. Pure-ish: the input layout is not
 * mutated. Safe to call unconditionally.
 */
export async function resolveListingDataForLayout(
  layout: GridPageLayout,
  options?: { searchParams?: Record<string, string | string[] | undefined> },
): Promise<GridPageLayout> {
  const ids = collectListingWidgetIds(layout);
  if (ids.length === 0) return layout;

  const siteSlug = await getActivePublicSiteSlug();
  const dataByWidgetId: Record<string, ListingWidgetData> = {};

  for (const widgetId of ids) {
    const widget = findListingWidget(layout, widgetId);
    if (!widget) continue;
    const config = normalizeListingProps(widget.props as ListingWidgetProps);
    if (!config.contentTypeKey) continue;

    const listResult = await listContentEntries({
      siteSlug,
      contentTypeKey: config.contentTypeKey,
    });
    if (!listResult.ok) continue;

    // Published only; sort.
    const published = listResult.entries.filter((e) => e.status === "published");
    const sorted = [...published].sort((a, b) => {
      if (config.sort === "title") return a.title.localeCompare(b.title);
      const at = Date.parse(a.updatedAt ?? "") || 0;
      const bt = Date.parse(b.updatedAt ?? "") || 0;
      return config.sort === "oldest" ? at - bt : bt - at;
    });

    // H3 — server pagination: slice to the requested page (bounded by
    // MAX_LISTING_TOTAL, NOT by `limit`) and build the zero-JS prev/next hrefs.
    // Otherwise the legacy path embeds the first `limit` cards.
    let working: typeof sorted;
    let pagination: ListingPagination | undefined;
    if (config.serverPaginated && config.pageSize > 0) {
      const capped = sorted.slice(0, MAX_LISTING_TOTAL);
      const paramName = listingPageParamName(widgetId);
      const slice = paginateListingEntries(
        capped,
        parseListingPage(options?.searchParams?.[paramName]),
        config.pageSize,
      );
      working = slice.items;
      pagination = {
        page: slice.page,
        totalPages: slice.totalPages,
        ...(slice.page > 1
          ? { prevHref: buildListingPageHref(options?.searchParams, paramName, slice.page - 1) }
          : {}),
        ...(slice.page < slice.totalPages
          ? { nextHref: buildListingPageHref(options?.searchParams, paramName, slice.page + 1) }
          : {}),
      };
    } else {
      working = sorted.slice(0, config.limit);
    }

    const cards: ListingEntry[] = [];
    // Cards whose image is a media-asset reference: resolved to a URL in one
    // batch after the per-entry loop (avoids N media queries).
    const mediaRefs: Array<{ card: ListingEntry; assetId: string }> = [];

    for (const entry of working) {
      if (!entry.id) continue;
      const entryId = entry.id;
      const card: ListingEntry = { id: entryId, title: entry.title };

      // Description / image come from mapped field values (when configured).
      if (config.descriptionField || config.imageField) {
        const valuesResult = await listContentFieldValuesForEntry({
          siteSlug,
          entryId,
        });
        if (valuesResult.ok) {
          const byKey: Record<string, unknown> = {};
          for (const v of valuesResult.values) {
            if (v.fieldKey) byKey[v.fieldKey] = v.value;
          }
          if (config.descriptionField) {
            const desc = toPlainString(byKey[config.descriptionField]).trim();
            if (desc) card.description = desc;
          }
          if (config.imageField) {
            const imgVal = byKey[config.imageField];
            const assetId = mediaAssetIdOf(imgVal);
            if (assetId) {
              mediaRefs.push({ card, assetId });
            } else {
              const img = toPlainString(imgVal).trim();
              if (img) card.imageUrl = img;
            }
          }
        }
      }

      // Card link: linkBase + slug (when both available).
      if (config.linkBase && entry.slug) {
        card.href = `${config.linkBase}/${entry.slug}`;
      }

      cards.push(card);
    }

    // Resolve any media-asset image references to display URLs in one batch.
    if (mediaRefs.length > 0) {
      const assetMap = await resolveMediaAssetsByIds(mediaRefs.map((r) => r.assetId));
      for (const ref of mediaRefs) {
        const url = bestMediaImageUrl(assetMap[ref.assetId]);
        if (url) ref.card.imageUrl = url;
      }
    }

    dataByWidgetId[widgetId] = pagination ? { entries: cards, pagination } : { entries: cards };
  }

  return applyListingDataToLayout(layout, dataByWidgetId);
}
