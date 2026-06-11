"use client";

/**
 * LockedSlotPreview — editor-only, read-only preview of an assigned global
 * Header/Footer slot at a SINGLE chosen editor breakpoint.
 *
 * Why this exists (X7G-Editor-Slot-Responsive-Fix):
 * The page editor's locked Header/Footer were previously rendered through the
 * public `GridPageRenderer`, which emits all three responsive copies gated by
 * VIEWPORT media queries (`block md:hidden`, `hidden lg:block`, …) and a
 * viewport-driven `grid-cols-4 md:grid-cols-8 lg:grid-cols-12`. Inside the wide
 * editor viewport those media queries always resolve to the desktop copy, so the
 * locked slots ignored the editor's selected breakpoint while the editable body
 * (rendered by `GridVisualSectionEditor`, which honors `activeBreakpoint`) did
 * reflow. This component renders ONE breakpoint statically — the same
 * `activeBreakpoint` the page body uses — with an explicit fixed column count, so
 * the locked slots reflow to tablet/mobile in lockstep with the body.
 *
 * It is read-only context only: no RGL, no selection, no drag/resize, no
 * onLayoutChange, never added to the section dock, never part of the save
 * payload, never written into `pages.layout`. It reuses the SAME pure placement
 * fallback (`getPlacementForWidget`), visibility rule
 * (`isWidgetHiddenOnBreakpoint`), section-style helpers, and `WidgetRenderer` as
 * the public renderer, so its output matches a real render for that breakpoint.
 *
 * The public renderer files are intentionally NOT modified by this fix.
 */

import type { BreakpointName, GridSection } from "@/lib/grid-cms/schema";
import type { MediaAssetMap } from "@/lib/media/media-assets";
import { getBreakpointColumnCount } from "@/lib/grid-cms/editor-utils";
import { getPlacementForWidget } from "@/lib/grid-cms/renderer/responsive-placement";
import { isWidgetHiddenOnBreakpoint } from "@/lib/grid-cms/widget-advanced";
import {
  getSectionBackgroundClass,
  getSectionBackgroundStyle,
  getSectionMaxWidthClass,
  getSectionPaddingXClass,
  getSectionPaddingYClass,
} from "@/lib/grid-cms/section-style";
import { WidgetRenderer } from "@/lib/grid-cms/renderer/WidgetRenderer";

export function LockedSlotPreview({
  sections,
  activeBreakpoint,
  mediaAssets,
}: {
  sections: GridSection[];
  /** The editor's currently selected breakpoint — the ONLY breakpoint rendered. */
  activeBreakpoint: BreakpointName;
  mediaAssets?: MediaAssetMap;
}) {
  const cols = getBreakpointColumnCount(activeBreakpoint);

  if (sections.length === 0) return null;

  return (
    <div className="grid-cms-page" data-editor-slot-breakpoint={activeBreakpoint}>
      {sections.map((section) => (
        // No section `id`/anchorId is emitted: this is an editor-only preview and
        // emitting anchor ids could collide with the real page body sections.
        <section
          key={section.id}
          className={`${getSectionBackgroundClass(section.settings.background)} ${getSectionPaddingYClass(section.settings.paddingY)}`}
          style={getSectionBackgroundStyle(section.settings.background)}
        >
          <div
            className={`mx-auto w-full ${getSectionPaddingXClass(section.settings.paddingX)} ${getSectionMaxWidthClass(section.settings.maxWidth)}`}
          >
            <div
              dir="ltr"
              className="grid"
              style={{
                gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                gap: "var(--cms-grid-gap, 1rem)",
              }}
            >
              {section.widgets.map((widget) => {
                // Mirror public visibility: a widget hidden on this breakpoint is
                // omitted, exactly as the public renderer would hide it.
                if (isWidgetHiddenOnBreakpoint(widget, activeBreakpoint)) {
                  return null;
                }
                const placement = getPlacementForWidget(
                  section,
                  widget.id,
                  activeBreakpoint,
                );
                return (
                  <div
                    key={widget.id}
                    dir="rtl"
                    style={
                      placement
                        ? {
                            gridColumn: `${placement.col} / span ${placement.colSpan}`,
                            gridRow: `${placement.row} / span ${placement.rowSpan}`,
                          }
                        : undefined
                    }
                  >
                    <WidgetRenderer
                      widget={widget}
                      mediaAssets={mediaAssets}
                      reusableComponents={{}}
                      depth={0}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}
