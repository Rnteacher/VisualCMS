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
  getSectionBackgroundImageStyle,
  getSectionBackgroundVideoUrl,
  getSectionBackgroundImageUrl,
  getSectionGradientStyle,
  getSectionGradientClassName,
  getSectionKenBurnsClassName,
  clampSectionOverlay,
  normalizeSectionAnchorId,
} from "@/lib/grid-cms/section-style";
import type { WidgetEntranceAnimation } from "@/lib/grid-cms/animation";
import { normalizeSectionScene, computeSceneEntrance } from "@/lib/grid-cms/scene-utils";
import { getPlacementForWidget } from "./responsive-placement";
import { WidgetRenderer } from "./WidgetRenderer";
import { getPublicBreakpointClass } from "@/lib/grid-cms/widget-advanced";
import { getSpacerMinHeightPx } from "@/lib/grid-cms/foundation-widgets";
import { resolveWidgetZIndex } from "@/lib/grid-cms/overlay-placement";
import {
  resolveStickyStyle,
  getStickyUntilDataAttributes,
  getStickyPageDataAttributes,
  STICKY_BASE_Z_INDEX,
} from "@/lib/grid-cms/sticky-position";
import {
  evaluateVisibilityConditions,
  getConditionDataAttributes,
} from "@/lib/grid-cms/conditions";

function getPlacementStyle(
  placement: WidgetPlacement,
  widget: WidgetInstance,
): CSSProperties {
  const base: CSSProperties = {
    gridColumn: `${placement.col} / span ${placement.colSpan}`,
    gridRow: `${placement.row} / span ${placement.rowSpan}`,
  };
  // X7K-Fix: a Spacer's vertical space is its grid frame (rowSpan). Auto grid
  // rows would collapse an empty spacer to zero height, so the cell receives a
  // rowSpan-derived minHeight. No pixels are stored in props and no RGL is used.
  if (widget.type === "spacer") {
    base.minHeight = getSpacerMinHeightPx(placement.rowSpan);
  }
  // C3: sticky widgets pin to the scroll top, bounded by their section (native
  // CSS sticky on a grid item). Zero JS; degrades to plain flow when unsupported.
  const sticky = resolveStickyStyle(widget.advanced);
  if (sticky) {
    base.position = sticky.position;
    base.top = sticky.top;
  }
  // C2/C3: a single z-index decision. Overlay items and authored stacking flow
  // through resolveWidgetZIndex; a pinned sticky widget with no authored z-index
  // gets the sticky default so it paints above the content it scrolls over. Flow
  // widgets with none of these emit no z-index — output stays identical.
  const zIndex =
    resolveWidgetZIndex(placement, widget.advanced) ??
    (sticky ? STICKY_BASE_Z_INDEX : undefined);
  if (zIndex !== undefined) {
    base.zIndex = zIndex;
  }
  return base;
}

function ResponsiveWidgetPlacement({
  breakpoint,
  className,
  section,
  widget,
  mediaAssets,
  reusableComponents,
  depth,
  pageId,
  entranceOverride,
}: {
  breakpoint: BreakpointName;
  className: string;
  section: GridSection;
  widget: WidgetInstance;
  mediaAssets?: MediaAssetMap;
  reusableComponents?: ReusableComponentMap;
  depth: number;
  pageId?: string;
  entranceOverride?: WidgetEntranceAnimation;
}) {
  const placement = getPlacementForWidget(section, widget.id, breakpoint);

  return (
    <div
      dir="rtl"
      className={className}
      style={placement ? getPlacementStyle(placement, widget) : undefined}
      {...getStickyUntilDataAttributes(widget.advanced)}
      {...getStickyPageDataAttributes(widget.advanced)}
    >
      <WidgetRenderer
        widget={widget}
        mediaAssets={mediaAssets}
        reusableComponents={reusableComponents}
        depth={depth}
        pageId={pageId}
        entranceOverride={entranceOverride}
      />
    </div>
  );
}

export function SectionRenderer({
  section,
  mediaAssets,
  reusableComponents,
  depth = 0,
  pageId,
  density = 12,
}: {
  section: GridSection;
  mediaAssets?: MediaAssetMap;
  reusableComponents?: ReusableComponentMap;
  depth?: number;
  /** F4: page id threaded to first-party form widgets (see WidgetRenderer). */
  pageId?: string;
  /**
   * C1b (#18): the page grid's column density (12 = base 4/8/12, 24 = dense
   * 8/16/24). Only the TOP-LEVEL page grid is dense; nested container grids keep
   * the default 12 — so this prop is passed only by `GridPageRenderer`.
   */
  density?: 12 | 24;
}) {
  // Normalize defensively — the stored value is already normalized by the
  // inspector, but we guard here in case of direct DB edits or old layouts.
  const anchorId = normalizeSectionAnchorId(section.settings.anchorId);
  // M3: optional sequenced-reveal scene for this section's widgets.
  const scene = normalizeSectionScene(section.settings.scene);
  // B1: optional full-bleed background video (zero-JS native autoplay).
  const bgVideo = getSectionBackgroundVideoUrl(section.settings);
  const bgVideoPoster = bgVideo ? getSectionBackgroundImageUrl(section.settings) : "";
  const bgVideoOverlay = clampSectionOverlay(section.settings.backgroundOverlay);
  // B1: gradient applies only when no video/image (precedence video > image > gradient > token).
  const hasBgImage = !bgVideo && getSectionBackgroundImageUrl(section.settings) !== "";
  const gradientActive = !bgVideo && !hasBgImage;
  // M3: Ken Burns animates the background IMAGE, so only when an image bg is shown
  // (not when a video covers it).
  const kenBurnsClass = bgVideo ? "" : getSectionKenBurnsClassName(section.settings);

  return (
    <section
      id={anchorId}
      className={`${getSectionBackgroundClass(section.settings.background)} ${getSectionPaddingYClass(section.settings.paddingY)} ${gradientActive ? getSectionGradientClassName(section.settings) : ""} ${kenBurnsClass}`.trim()}
      style={{
        ...getSectionBackgroundStyle(section.settings.background),
        // When a video is present it covers the section; the image (if any) is
        // used only as the video poster, so skip the CSS image background.
        ...(bgVideo ? undefined : getSectionBackgroundImageStyle(section.settings)),
        // Gradient only when there's no video/image above it.
        ...(gradientActive ? getSectionGradientStyle(section.settings) : undefined),
        ...(bgVideo ? { position: "relative", overflow: "hidden" } : undefined),
      }}
    >
      {bgVideo ? (
        <video
          className="vc-section-video"
          autoPlay
          muted
          loop
          playsInline
          {...(bgVideoPoster ? { poster: bgVideoPoster } : {})}
          src={bgVideo}
          aria-hidden
        />
      ) : null}
      {bgVideo && bgVideoOverlay > 0 ? (
        <div className="vc-section-video-overlay" style={{ background: `rgba(0,0,0,${bgVideoOverlay})` }} aria-hidden />
      ) : null}
      <div
        className={`mx-auto w-full ${bgVideo ? "vc-section-content " : ""}${getSectionPaddingXClass(section.settings.paddingX)} ${getSectionMaxWidthClass(section.settings.maxWidth)}`}
      >
        <div
          dir="ltr"
          className={`grid ${density === 24 ? "vc-grid-dense" : "grid-cols-4 md:grid-cols-8 lg:grid-cols-12"}`}
          style={{ gap: "var(--cms-grid-gap, 1rem)" }}
        >
          {section.widgets.map((widget, widgetIndex) => {
            // B3a: server-evaluable visibility conditions (dateRange) filter the
            // widget out of the HTML entirely (no trace) when they fail.
            const conditions = widget.advanced?.conditions;
            if (
              !evaluateVisibilityConditions(conditions, {
                nowMs: Date.now(),
              })
            ) {
              return null;
            }
            // B3b: client-only conditions (timeOfDay) cannot be evaluated on the
            // server (visitor timezone unknown) → render visible and emit
            // data-cond-* so runtime/conditions.js hides it client-side.
            const condData = getConditionDataAttributes(conditions);
            const visibility = widget.advanced?.visibility;
            // M3: staggered scene entrance — only for widgets without their own.
            const entranceOverride =
              scene && !widget.animation?.entrance
                ? computeSceneEntrance(scene, widgetIndex)
                : undefined;
            return (
              // Current widgets are server-compatible and stateless. Future
              // interactive widgets may need a single-instance responsive
              // placement strategy instead of breakpoint-specific wrappers.
              <div className="contents" key={widget.id} {...condData}>
                <ResponsiveWidgetPlacement
                  breakpoint="mobile"
                  className={getPublicBreakpointClass("mobile", visibility)}
                  section={section}
                  widget={widget}
                  mediaAssets={mediaAssets}
                  reusableComponents={reusableComponents}
                  depth={depth}
                  pageId={pageId}
                  entranceOverride={entranceOverride}
                />
                <ResponsiveWidgetPlacement
                  breakpoint="tablet"
                  className={getPublicBreakpointClass("tablet", visibility)}
                  section={section}
                  widget={widget}
                  mediaAssets={mediaAssets}
                  reusableComponents={reusableComponents}
                  depth={depth}
                  pageId={pageId}
                  entranceOverride={entranceOverride}
                />
                <ResponsiveWidgetPlacement
                  breakpoint="desktop"
                  className={getPublicBreakpointClass("desktop", visibility)}
                  section={section}
                  widget={widget}
                  mediaAssets={mediaAssets}
                  reusableComponents={reusableComponents}
                  depth={depth}
                  pageId={pageId}
                  entranceOverride={entranceOverride}
                />
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
