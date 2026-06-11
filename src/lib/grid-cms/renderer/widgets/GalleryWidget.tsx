/**
 * GalleryWidget — public renderer for the `gallery` leaf media widget (X7M-B).
 *
 * RGL-free, SSR-safe, and requires NO client JS. Renders a responsive grid (or
 * a simple horizontal strip) of resolved image URLs. There is no lightbox, no
 * carousel, no animation, and no raw HTML — images use `alt`, captions render
 * only when enabled, and aspect ratios come from a fixed allowlist of static
 * Tailwind classes. Media-asset resolution happens in `WidgetRenderer` (this
 * component is media-unaware and receives already-resolved item URLs), matching
 * the Image/Cards convention.
 */

import type {
  GalleryAspectRatio,
  GalleryColumns,
  GalleryGap,
  GalleryLayout,
} from "@/lib/grid-cms/schema";
import {
  getGalleryAspectClass,
  getGalleryColumnsClass,
  getGalleryGapClass,
} from "@/lib/grid-cms/gallery-utils";
import { he } from "@/lib/i18n/he";

/** A gallery item whose media URL has already been resolved (or is null). */
export type ResolvedGalleryItem = {
  id: string;
  url: string | null;
  alt: string;
  caption: string;
};

type Props = {
  items: ResolvedGalleryItem[];
  layout: GalleryLayout;
  columns: GalleryColumns;
  gap: GalleryGap;
  aspectRatio: GalleryAspectRatio;
  showCaptions: boolean;
};

const galleryT = he.admin.pages.detail.structuredEditor.widgetEditor.gallery;

export function GalleryWidget({
  items,
  layout,
  columns,
  gap,
  aspectRatio,
  showCaptions,
}: Props) {
  if (!items.length) {
    return (
      <div className="flex min-h-32 items-center justify-center rounded-lg border border-dashed border-[var(--cms-color-border,#d4d4d8)] bg-[var(--cms-color-surface,#f8fafc)] px-4 text-center">
        <span className="text-sm text-[var(--cms-color-muted-text,#64748b)]">
          {galleryT.emptyPlaceholder}
        </span>
      </div>
    );
  }

  const gapClass = getGalleryGapClass(gap);
  const aspectClass = getGalleryAspectClass(aspectRatio);

  const containerClass =
    layout === "strip"
      ? `flex ${gapClass} overflow-x-auto`
      : `grid ${getGalleryColumnsClass(columns)} ${gapClass}`;

  return (
    <div data-widget="gallery" data-widget-type="gallery" className={containerClass}>
      {items.map((item) => (
        <figure
          key={item.id}
          className={layout === "strip" ? "w-40 shrink-0 sm:w-56" : "min-w-0"}
        >
          {item.url ? (
            aspectClass ? (
              <div
                className={`overflow-hidden rounded-md bg-[var(--cms-color-surface,#f1f5f9)] ${aspectClass}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.url}
                  alt={item.alt}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </div>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={item.url}
                alt={item.alt}
                loading="lazy"
                className="h-auto w-full rounded-md"
              />
            )
          ) : (
            <div
              className={`flex items-center justify-center rounded-md border border-dashed border-[var(--cms-color-border,#d4d4d8)] bg-[var(--cms-color-surface,#f1f5f9)] px-2 text-center ${
                aspectClass || "min-h-24"
              }`}
            >
              <span className="text-[11px] text-[var(--cms-color-muted-text,#64748b)]">
                {galleryT.missingImage}
              </span>
            </div>
          )}
          {showCaptions && item.caption ? (
            <figcaption className="mt-1.5 text-xs leading-5 text-[var(--cms-color-muted-text,#64748b)]">
              {item.caption}
            </figcaption>
          ) : null}
        </figure>
      ))}
    </div>
  );
}
