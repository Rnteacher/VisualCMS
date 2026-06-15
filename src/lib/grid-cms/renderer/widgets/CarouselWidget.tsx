/**
 * CarouselWidget — public renderer for the `carousel` Container Widget (W2).
 *
 * Like Tabs (`runtime/tabs.js`), Carousel emits **pure HTML + CSS** and is
 * enhanced by the framework-free `public/runtime/carousel.js` — zero React in
 * its public output.
 *
 * Each slide's nested `sections` render through the SAME `SectionRenderer` used
 * for top-level sections (canonical CSS Grid, RGL-free). The track is a
 * horizontal CSS scroll-snap strip: with JS disabled every slide is reachable by
 * scrolling/swiping (progressive enhancement). The runtime reveals the
 * prev/next/dots controls (hidden at SSR so there is no inert control) and adds
 * optional autoplay.
 *
 * Defensive: props are normalized first (`normalizeCarouselProps`), which repairs
 * malformed/empty slides, strips raw RGL keys, and drops disallowed nested widget
 * types (incl. nested containers) — so this renderer can never recurse.
 */

import type { MediaAssetMap } from "@/lib/media/media-assets";
import type { CarouselWidgetProps } from "@/lib/grid-cms/schema";
import { normalizeCarouselProps } from "@/lib/grid-cms/container-widgets";
import { he } from "@/lib/i18n/he";
import { SectionRenderer } from "../SectionRenderer";

export function CarouselWidget({
  props,
  mediaAssets,
}: {
  props: CarouselWidgetProps;
  mediaAssets?: MediaAssetMap;
}) {
  const normalized = normalizeCarouselProps(props);
  const t = he.admin.pages.detail.structuredEditor.widgetEditor.carousel;

  return (
    <section
      data-widget="carousel"
      data-carousel=""
      {...(normalized.autoplay ? { "data-carousel-autoplay": "" } : {})}
      data-carousel-interval={String(normalized.autoplaySeconds ?? 5)}
      {...(normalized.loop ? { "data-carousel-loop": "" } : {})}
      aria-roledescription="carousel"
      aria-label={t.regionAriaLabel}
      className="relative w-full"
    >
      <div
        data-carousel-track
        dir="rtl"
        className="flex w-full snap-x snap-mandatory overflow-x-auto scroll-smooth [scrollbar-width:none]"
      >
        {normalized.panels.map((panel, index) => (
          <div
            key={panel.id}
            data-carousel-slide
            role="group"
            aria-roledescription="slide"
            aria-label={`${index + 1} / ${normalized.panels.length}`}
            className="w-full min-w-full shrink-0 snap-start"
          >
            {panel.sections.map((section) => (
              <SectionRenderer
                key={section.id}
                section={section}
                mediaAssets={mediaAssets}
                reusableComponents={{}}
                depth={1}
              />
            ))}
          </div>
        ))}
      </div>

      {/* Controls — hidden at SSR; runtime/carousel.js reveals them. */}
      <button
        type="button"
        hidden
        data-carousel-prev
        aria-label={t.prevAriaLabel}
        className="absolute top-1/2 start-2 z-10 -translate-y-1/2 rounded-full border border-[var(--cms-color-border,#e5e7eb)] bg-[var(--cms-color-surface,#ffffff)]/90 px-3 py-2 text-lg leading-none text-[var(--cms-color-text,#0f172a)] shadow-sm"
      >
        ‹
      </button>
      <button
        type="button"
        hidden
        data-carousel-next
        aria-label={t.nextAriaLabel}
        className="absolute top-1/2 end-2 z-10 -translate-y-1/2 rounded-full border border-[var(--cms-color-border,#e5e7eb)] bg-[var(--cms-color-surface,#ffffff)]/90 px-3 py-2 text-lg leading-none text-[var(--cms-color-text,#0f172a)] shadow-sm"
      >
        ›
      </button>

      <div
        hidden
        data-carousel-dots
        role="tablist"
        aria-label={t.dotsAriaLabel}
        className="mt-2 flex items-center justify-center gap-2"
      >
        {normalized.panels.map((panel, index) => (
          <button
            type="button"
            key={panel.id}
            data-carousel-dot={String(index)}
            aria-label={`${t.dotAriaLabelPrefix} ${index + 1}`}
            className="h-2.5 w-2.5 rounded-full border border-[var(--cms-color-border,#cbd5e1)] bg-[var(--cms-color-border,#cbd5e1)] aria-[selected=true]:bg-[var(--cms-color-accent,#6366f1)]"
          />
        ))}
      </div>
    </section>
  );
}
