import type { CSSProperties } from "react";
import type {
  BreakpointName,
  GridSection,
  WidgetInstance,
  WidgetPlacement,
} from "@/lib/grid-cms/schema";
import type { MediaAssetMap } from "@/lib/media/media-assets";
import type { ReusableComponentMap } from "@/lib/content-engine/reusable-component-db-types";
import {
  getSectionBackgroundClass,
  getSectionBackgroundStyle,
  getSectionMaxWidthClass,
  getSectionPaddingYClass,
  getSectionPaddingXClass,
  normalizeSectionAnchorId,
} from "@/lib/grid-cms/section-style";
import { getPlacementForWidget } from "./responsive-placement";
import { WidgetRenderer } from "./WidgetRenderer";
import { getPublicBreakpointClass } from "@/lib/grid-cms/widget-advanced";

function getPlacementStyle(placement: WidgetPlacement): CSSProperties {
  return {
    gridColumn: `${placement.col} / span ${placement.colSpan}`,
    gridRow: `${placement.row} / span ${placement.rowSpan}`,
  };
}

function ResponsiveWidgetPlacement({
  breakpoint,
  className,
  section,
  widget,
  mediaAssets,
  reusableComponents,
}: {
  breakpoint: BreakpointName;
  className: string;
  section: GridSection;
  widget: WidgetInstance;
  mediaAssets?: MediaAssetMap;
  reusableComponents?: ReusableComponentMap;
}) {
  const placement = getPlacementForWidget(section, widget.id, breakpoint);

  return (
    <div
      dir="rtl"
      className={className}
      style={placement ? getPlacementStyle(placement) : undefined}
    >
      <WidgetRenderer
        widget={widget}
        mediaAssets={mediaAssets}
        reusableComponents={reusableComponents}
        depth={0}
      />
    </div>
  );
}

export function SectionRenderer({
  section,
  mediaAssets,
  reusableComponents,
}: {
  section: GridSection;
  mediaAssets?: MediaAssetMap;
  reusableComponents?: ReusableComponentMap;
}) {
  // Normalize defensively — the stored value is already normalized by the
  // inspector, but we guard here in case of direct DB edits or old layouts.
  const anchorId = normalizeSectionAnchorId(section.settings.anchorId);

  return (
    <section
      id={anchorId}
      className={`${getSectionBackgroundClass(section.settings.background)} ${getSectionPaddingYClass(section.settings.paddingY)}`}
      style={getSectionBackgroundStyle(section.settings.background)}
    >
      <div
        className={`mx-auto w-full ${getSectionPaddingXClass(section.settings.paddingX)} ${getSectionMaxWidthClass(section.settings.maxWidth)}`}
      >
        <div
          dir="ltr"
          className="grid grid-cols-4 md:grid-cols-8 lg:grid-cols-12"
          style={{ gap: "var(--cms-grid-gap, 1rem)" }}
        >
          {section.widgets.map((widget) => {
            const visibility = widget.advanced?.visibility;
            return (
              // Current widgets are server-compatible and stateless. Future
              // interactive widgets may need a single-instance responsive
              // placement strategy instead of breakpoint-specific wrappers.
              <div className="contents" key={widget.id}>
                <ResponsiveWidgetPlacement
                  breakpoint="mobile"
                  className={getPublicBreakpointClass("mobile", visibility)}
                  section={section}
                  widget={widget}
                  mediaAssets={mediaAssets}
                  reusableComponents={reusableComponents}
                />
                <ResponsiveWidgetPlacement
                  breakpoint="tablet"
                  className={getPublicBreakpointClass("tablet", visibility)}
                  section={section}
                  widget={widget}
                  mediaAssets={mediaAssets}
                  reusableComponents={reusableComponents}
                />
                <ResponsiveWidgetPlacement
                  breakpoint="desktop"
                  className={getPublicBreakpointClass("desktop", visibility)}
                  section={section}
                  widget={widget}
                  mediaAssets={mediaAssets}
                  reusableComponents={reusableComponents}
                />
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
