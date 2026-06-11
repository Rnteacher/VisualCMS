/**
 * LogoStripWidget — public renderer for the `logoStrip` leaf widget (X7O-B).
 *
 * RGL-free, SSR-safe, ZERO client JS. Renders a row or small grid of logos. No
 * carousel/marquee/auto-scroll, no raw HTML, no SVG upload, no external scripts.
 * Media-asset resolution happens in `WidgetRenderer` (this component is
 * media-unaware and receives already-resolved item URLs), matching the
 * Image/Gallery convention. A missing image renders a safe text placeholder
 * (the logo name). Optional per-logo link is a safe http(s) URL only.
 */

import type {
  LogoStripAlign,
  LogoStripColumns,
  LogoStripLayout,
  LogoStripLogoSize,
} from "@/lib/grid-cms/schema";
import {
  getLogoStripColumnsClass,
  getLogoStripJustifyClass,
  getLogoStripSizeClass,
} from "@/lib/grid-cms/logo-strip-utils";

/** A logo item whose media URL has already been resolved (or is null). */
export type ResolvedLogoItem = {
  id: string;
  name: string;
  url: string | null;
  href?: string;
};

type Props = {
  items: ResolvedLogoItem[];
  layout: LogoStripLayout;
  columns: LogoStripColumns;
  logoSize: LogoStripLogoSize;
  grayscale: boolean;
  showNames: boolean;
  align: LogoStripAlign;
};

export function LogoStripWidget({
  items,
  layout,
  columns,
  logoSize,
  grayscale,
  showNames,
  align,
}: Props) {
  if (!items.length) return null;

  const sizeClass = getLogoStripSizeClass(logoSize);
  const imgClass = `${sizeClass} w-auto object-contain${grayscale ? " grayscale" : ""}`;

  const containerClass =
    layout === "grid"
      ? `grid ${getLogoStripColumnsClass(columns)} items-center gap-6`
      : `flex flex-wrap items-center gap-6 ${getLogoStripJustifyClass(align)}`;

  return (
    <div data-widget="logoStrip" data-widget-type="logoStrip" className={containerClass}>
      {items.map((item) => {
        const cell = (
          <span className="flex flex-col items-center gap-1.5">
            {item.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.url} alt={item.name} loading="lazy" className={imgClass} />
            ) : (
              <span
                className={`flex ${sizeClass} min-w-24 items-center justify-center rounded-md border border-dashed border-[var(--cms-color-border,#d4d4d8)] bg-[var(--cms-color-surface,#f1f5f9)] px-3 text-center text-xs font-medium text-[var(--cms-color-muted-text,#64748b)]`}
              >
                {item.name || "—"}
              </span>
            )}
            {showNames && item.name ? (
              <span className="text-xs text-[var(--cms-color-muted-text,#64748b)]">
                {item.name}
              </span>
            ) : null}
          </span>
        );

        if (item.href) {
          return (
            <a
              key={item.id}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex shrink-0 no-underline"
            >
              {cell}
            </a>
          );
        }
        return (
          <span key={item.id} className="inline-flex shrink-0">
            {cell}
          </span>
        );
      })}
    </div>
  );
}
