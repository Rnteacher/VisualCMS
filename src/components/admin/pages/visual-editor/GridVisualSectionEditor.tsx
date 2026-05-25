"use client";

import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";

import { useEffect, useRef, useState } from "react";
import { GridLayout, noCompactor } from "react-grid-layout";
import type { Layout } from "react-grid-layout";
import { applyRglLayoutToSection, toRglLayout } from "@/lib/grid-cms/adapters";
import type {
  BreakpointName,
  GridSection,
  WidgetInstance,
  WidgetPlacement,
} from "@/lib/grid-cms/schema";
import { WidgetRenderer } from "@/lib/grid-cms/renderer/WidgetRenderer";
import type { MediaAsset, MediaAssetMap } from "@/lib/media/media-assets";
import {
  getSectionBackgroundClass,
  getSectionMaxWidthPx,
  getSectionPaddingYClass,
} from "@/lib/grid-cms/section-style";
import { widgetRegistry } from "@/lib/grid-cms/widgets";
import { he } from "@/lib/i18n/he";

// ---------------------------------------------------------------------------
// Breakpoint constants
// ---------------------------------------------------------------------------

const BREAKPOINT_COLS: Record<BreakpointName, number> = {
  desktop: 12,
  tablet: 8,
  mobile: 4,
};

/** Device frame width per breakpoint; null = no device frame, fill available width. */
const BREAKPOINT_MAX_WIDTH_PX: Record<BreakpointName, number | null> = {
  desktop: null,
  tablet: 768,
  mobile: 390,
};

/**
 * Combine the breakpoint device frame cap and the section maxWidth setting
 * into one effective max width for the editable surface. The smaller of the
 * two wins. `null` means "no cap — fill the available width".
 */
function resolveEditableSurfaceMaxWidth(
  breakpointFramePx: number | null,
  sectionMaxWidthPx: number | null,
): number | null {
  if (breakpointFramePx === null && sectionMaxWidthPx === null) return null;
  if (breakpointFramePx === null) return sectionMaxWidthPx;
  if (sectionMaxWidthPx === null) return breakpointFramePx;
  return Math.min(breakpointFramePx, sectionMaxWidthPx);
}

const INITIAL_FALLBACK_WIDTH = 960;
const DESKTOP_MIN_WIDTH = 720;
const MOBILE_MIN_WIDTH = 320;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function buildAdminMediaThumbnailUrl(assetId: string) {
  return `/admin/media/${encodeURIComponent(assetId)}/thumbnail`;
}

function buildEditorThumbnailAsset(assetId: string): MediaAsset {
  return {
    id: assetId,
    site_id: "",
    drive_file_id: "",
    name: "",
    mime_type: "image/*",
    kind: "image",
    thumbnail_url: buildAdminMediaThumbnailUrl(assetId),
    preview_url: null,
    embed_url: null,
    download_url: null,
    width: null,
    height: null,
    duration_seconds: null,
    created_at: "",
    updated_at: "",
  };
}

function buildEditorMediaAssetsForWidget(
  widget: WidgetInstance,
): MediaAssetMap | undefined {
  const props = widget.props;
  const mediaAssets: MediaAssetMap = {};

  if (widget.type === "hero" && "backgroundMediaAssetId" in props) {
    const assetId = props.backgroundMediaAssetId;
    if (assetId) mediaAssets[assetId] = buildEditorThumbnailAsset(assetId);
  }

  if (widget.type === "image" && "mediaAssetId" in props) {
    const assetId = props.mediaAssetId;
    if (assetId) mediaAssets[assetId] = buildEditorThumbnailAsset(assetId);
  }

  return Object.keys(mediaAssets).length > 0 ? mediaAssets : undefined;
}

function arePlacementsEqual(
  first: WidgetPlacement[],
  second: WidgetPlacement[],
) {
  if (first.length !== second.length) return false;

  const normalize = (placements: WidgetPlacement[]) =>
    placements
      .map((placement) => ({
        widgetId: placement.widgetId,
        col: placement.col,
        row: placement.row,
        colSpan: placement.colSpan,
        rowSpan: placement.rowSpan,
      }))
      .sort((a, b) => a.widgetId.localeCompare(b.widgetId));

  return JSON.stringify(normalize(first)) === JSON.stringify(normalize(second));
}

/**
 * Clamp placements from a wider breakpoint so they fit inside `cols` columns.
 * Used when falling back from desktop placements for display in a narrower
 * breakpoint view.
 */
function clampPlacementsToColumns(
  placements: WidgetPlacement[],
  cols: number,
): WidgetPlacement[] {
  return placements.map((p) => {
    const colSpan = Math.min(p.colSpan, cols);
    const col = Math.min(p.col, Math.max(1, cols - colSpan + 1));
    return { ...p, col, colSpan };
  });
}

function getEditorPlaceholderType(widget: WidgetInstance) {
  const props = widget.props;

  if (widget.type === "hero") {
    if (
      !("heading" in props) ||
      !("subheading" in props) ||
      !("ctaLabel" in props) ||
      !("backgroundImageUrl" in props)
    ) {
      return null;
    }

    return props.heading.trim() ||
      props.subheading.trim() ||
      props.ctaLabel.trim() ||
      props.backgroundImageUrl ||
      props.backgroundMediaAssetId
      ? null
      : widget.type;
  }

  if (widget.type === "richText") {
    if (!("html" in props)) return null;
    return props.html.trim() ? null : widget.type;
  }

  if (widget.type === "image") {
    if (!("src" in props)) return null;
    return props.src.trim() || props.mediaAssetId ? null : widget.type;
  }

  if (widget.type === "cta") {
    if (
      !("heading" in props) ||
      !("body" in props) ||
      !("buttonLabel" in props)
    ) {
      return null;
    }

    return props.heading.trim() ||
      props.body.trim() ||
      props.buttonLabel.trim()
      ? null
      : widget.type;
  }

  return null;
}

/**
 * Measure an "editable surface" DOM node and keep the width state in sync.
 *
 * Replaces RGL's `useContainerWidth`, which has two real footguns:
 *
 * 1. Its ResizeObserver is set up inside a `useEffect` whose only dependency
 *    is a memoised callback (`measureWidth`) that never changes after the
 *    first measurement. If the ref'd element is missing on mount — e.g.
 *    because the editor renders an empty-state placeholder until the first
 *    widget is added — the effect bails out early and the observer is never
 *    attached. The width then stays at the initial value forever.
 *
 * 2. `GridLayout` itself does not apply its `width` prop to the DOM (only
 *    `height` is set as inline style). The `.react-grid-layout` element
 *    fills its parent visually while its internal column math uses the
 *    `width` prop. A stuck initial width causes widgets to appear pinned in
 *    the left portion of an otherwise wider visible canvas.
 *
 * This hook avoids both issues by observing the surface unconditionally and
 * re-measuring on every render where the ref attaches for the first time.
 */
function useEditableSurfaceWidth(initialWidth: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(initialWidth);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const measure = () => {
      const next = node.getBoundingClientRect().width;
      if (next > 0) setWidth(next);
    };

    measure();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return { ref, width };
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

type Props = {
  section: GridSection;
  sectionIndex: number;
  activeBreakpoint: BreakpointName;
  selectedWidgetId?: string | null;
  onSelectWidget?: (widgetId: string) => void;
  selectedSectionId?: string | null;
  onSelectSection?: (sectionId: string) => void;
  onSectionChange: (nextSection: GridSection) => void;
};

export function GridVisualSectionEditor({
  section,
  sectionIndex,
  activeBreakpoint,
  selectedWidgetId,
  onSelectWidget,
  selectedSectionId,
  onSelectSection,
  onSectionChange,
}: Props) {
  const { ref: editableSurfaceRef, width: measuredWidth } =
    useEditableSurfaceWidth(INITIAL_FALLBACK_WIDTH);
  const rglInnerRef = useRef<HTMLDivElement>(null);
  const [renderedRglWidth, setRenderedRglWidth] = useState<number | null>(null);
  const [debugEnabled, setDebugEnabled] = useState(false);

  const t = he.admin.pages.detail.visualEditor;
  const fullT = he.admin.pages.detail.fullScreenEditor;
  const widgetLabels = he.admin.pages.detail.structuredEditor.widgetLabels;

  const cols = BREAKPOINT_COLS[activeBreakpoint];
  const breakpointFramePx = BREAKPOINT_MAX_WIDTH_PX[activeBreakpoint];
  const sectionMaxWidthPx = getSectionMaxWidthPx(section.settings.maxWidth);
  const effectiveMaxWidthPx = resolveEditableSurfaceMaxWidth(
    breakpointFramePx,
    sectionMaxWidthPx,
  );
  // The device frame decoration represents a tablet/mobile viewport mock.
  // It should only appear when the breakpoint itself defines a frame, not
  // because the section maxWidth happens to be narrow on desktop.
  const showDeviceFrame = breakpointFramePx !== null;

  // ?debugCanvas=1 reveals an inline diagnostic panel with the measured and
  // rendered widths. Set in an effect so SSR and client-side first paint match.
  useEffect(() => {
    if (typeof window === "undefined") return;
    setDebugEnabled(
      new URLSearchParams(window.location.search).has("debugCanvas"),
    );
  }, []);

  // Resolve effective placements, falling back to clamped desktop layout when
  // the active breakpoint has no saved placements yet.
  const activePlacements = section.layouts[activeBreakpoint];
  const isUsingDesktopFallback =
    activeBreakpoint !== "desktop" &&
    (!activePlacements || activePlacements.length === 0);
  const effectivePlacements: WidgetPlacement[] = isUsingDesktopFallback
    ? clampPlacementsToColumns(section.layouts.desktop ?? [], cols)
    : (activePlacements ?? []);

  const widgetsById = new Map(section.widgets.map((widget) => [widget.id, widget]));

  const layout = toRglLayout(effectivePlacements).map((item) => ({
    ...item,
    ...(() => {
      const widget = widgetsById.get(item.i);
      if (!widget) return {};

      const constraints = widgetRegistry[widget.type].constraints;
      const maxW = Math.min(constraints.maxColSpan, cols);

      return {
        minW: Math.min(constraints.minColSpan, maxW),
        maxW,
        minH: constraints.minRowSpan,
        maxH: constraints.maxRowSpan,
      };
    })(),
    static: false,
    isDraggable: true,
    isResizable: true,
  }));
  const visibleItems = layout.filter((item) => widgetsById.has(item.i));

  // Canvas pixel width: derived from the same element that visually defines
  // the editable surface. The surface itself carries the effective maxWidth
  // (breakpoint frame ∧ section maxWidth), so the measured width already
  // reflects every constraint. The Math.min(..., effectiveMaxWidthPx) here
  // is a defensive guard against rendering before the first measurement
  // settles — it must not exceed the visible cap.
  const canvasWidth =
    effectiveMaxWidthPx !== null
      ? Math.min(Math.max(measuredWidth, MOBILE_MIN_WIDTH), effectiveMaxWidthPx)
      : Math.max(measuredWidth, DESKTOP_MIN_WIDTH);

  // Track the actual rendered .react-grid-layout width for diagnostics so we
  // can spot any mismatch between what RGL is told and what it paints.
  useEffect(() => {
    if (!debugEnabled) return;
    const node = rglInnerRef.current;
    if (!node) {
      setRenderedRglWidth(null);
      return;
    }
    const measure = () => {
      setRenderedRglWidth(Math.round(node.getBoundingClientRect().width));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [debugEnabled, canvasWidth, activeBreakpoint, section.widgets.length]);

  function handleLayoutChange(nextLayout: Layout) {
    const rglLayout = nextLayout.map((item) => ({
      i: item.i,
      x: item.x,
      y: item.y,
      w: item.w,
      h: item.h,
    }));
    const nextSection = applyRglLayoutToSection({
      section,
      breakpoint: activeBreakpoint,
      rglLayout,
    });

    if (
      arePlacementsEqual(
        nextSection.layouts[activeBreakpoint] ?? [],
        section.layouts[activeBreakpoint] ?? [],
      )
    ) {
      return;
    }

    onSectionChange(nextSection);
  }

  const sectionTitle = `${t.sectionLabel} ${sectionIndex + 1}`;
  const hasWidgets = section.widgets.length > 0;
  const hasVisibleItems = visibleItems.length > 0;
  const isSelectedSection = selectedSectionId === section.id;
  const showGridLayout = hasWidgets && hasVisibleItems;

  return (
    <section
      tabIndex={0}
      onClick={() => onSelectSection?.(section.id)}
      onFocus={() => onSelectSection?.(section.id)}
      className={`rounded-lg border bg-white/70 p-4 transition-colors ${
        isSelectedSection
          ? "border-sky-400 ring-2 ring-sky-200"
          : "border-sky-100"
      }`}
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <h3 className="text-sm font-semibold text-zinc-900">{sectionTitle}</h3>
        <p className="text-sm text-zinc-600">
          {t.widgetCount}: {section.widgets.length}
        </p>
      </div>
      <p className="mt-2 text-sm leading-6 text-sky-800">
        {t.gridParityNote}
      </p>

      {isUsingDesktopFallback && (
        <p className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          {fullT.breakpointSwitcher.fallbackFromDesktop}
        </p>
      )}

      {/* Section background wrapper. Decorative; never carries a max-width. */}
      <div
        className={`mt-3 overflow-x-auto rounded-md ${getSectionBackgroundClass(
          section.settings.background,
        )} ${getSectionPaddingYClass(section.settings.paddingY)}`}
      >
        {/*
          editableSurfaceRef defines THE editable canvas. The same element is:
            - what the user visually perceives as the canvas (background + frame),
            - what useEditableSurfaceWidth measures,
            - the direct parent of <GridLayout>.
          The effective maxWidth (breakpoint device frame ∧ section maxWidth)
          is applied directly to this element so the measured width already
          reflects every visible constraint. Do NOT add another max-w-* parent
          wrapper above this — RGL's internal column math is derived from the
          measured width of this exact element.

          The wrapper is always rendered (even in the empty state) so the
          ResizeObserver attaches on first mount and never misses the
          transition from "no widgets" to "first widget added".
        */}
        <div
          ref={editableSurfaceRef}
          dir="ltr"
          className={
            [
              effectiveMaxWidthPx !== null ? "mx-auto" : "",
              showDeviceFrame
                ? "overflow-hidden rounded-xl shadow-lg ring-1 ring-zinc-300"
                : "",
            ]
              .filter(Boolean)
              .join(" ") || undefined
          }
          style={
            effectiveMaxWidthPx !== null
              ? { maxWidth: effectiveMaxWidthPx }
              : undefined
          }
        >
          {showDeviceFrame ? (
            <div className="flex h-6 items-center justify-center gap-1 border-b border-zinc-200 bg-zinc-100 px-3">
              <span className="h-2 w-2 rounded-full bg-zinc-300" />
              <span className="h-2 w-2 rounded-full bg-zinc-300" />
              <span className="h-2 w-2 rounded-full bg-zinc-300" />
            </div>
          ) : null}

          {showGridLayout ? (
            <GridLayout
              innerRef={rglInnerRef}
              width={canvasWidth}
              layout={layout}
              autoSize
              // Preserve authored row positions exactly; no compaction.
              compactor={noCompactor}
              gridConfig={{
                cols,
                rowHeight: 56,
                margin: [12, 12],
                containerPadding: [0, 0],
              }}
              dragConfig={{ enabled: true }}
              resizeConfig={{ enabled: true, handles: ["se"] }}
              onLayoutChange={handleLayoutChange}
              className="min-h-28 rounded-md bg-white"
            >
              {visibleItems.map((item) => {
                const widget = widgetsById.get(item.i);
                if (!widget) return null;
                const editorPlaceholderType = getEditorPlaceholderType(widget);

                return (
                  <div
                    key={item.i}
                    dir="rtl"
                    onClickCapture={(event) => {
                      const target = event.target;
                      if (
                        target instanceof HTMLElement &&
                        target.closest("a")
                      ) {
                        event.preventDefault();
                      }
                    }}
                    onClick={(event) => {
                      event.stopPropagation();
                      onSelectSection?.(section.id);
                      onSelectWidget?.(item.i);
                    }}
                    className={`cursor-pointer overflow-hidden rounded-md border bg-white shadow-sm ${
                      selectedWidgetId === item.i
                        ? "border-sky-500 ring-2 ring-sky-400"
                        : "border-zinc-200"
                    }`}
                  >
                    <div className="h-full overflow-auto">
                      {editorPlaceholderType ? (
                        <div className="flex h-full min-h-16 items-center justify-center rounded bg-zinc-50 px-3 text-center text-xs font-medium text-zinc-400">
                          {widgetLabels[editorPlaceholderType]}
                        </div>
                      ) : (
                        <WidgetRenderer
                          widget={widget}
                          mediaAssets={buildEditorMediaAssetsForWidget(widget)}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </GridLayout>
          ) : (
            <div className="rounded-md border border-dashed border-zinc-300 bg-white py-8 text-center text-sm text-zinc-500">
              {t.emptyState}
            </div>
          )}
        </div>
      </div>

      {debugEnabled ? (
        <div
          dir="ltr"
          className="mt-3 rounded-md border border-yellow-400 bg-yellow-50 p-2 font-mono text-xs text-zinc-900"
        >
          <div className="font-bold">
            debugCanvas — section {sectionIndex + 1} ({activeBreakpoint})
          </div>
          <div>
            cols: {cols} · section.maxWidth: {section.settings.maxWidth} (
            {sectionMaxWidthPx === null ? "none" : `${sectionMaxWidthPx}px`})
          </div>
          <div>
            breakpointFramePx:{" "}
            {breakpointFramePx === null ? "null" : `${breakpointFramePx}px`} ·
            effectiveMaxWidthPx:{" "}
            {effectiveMaxWidthPx === null
              ? "null (fill)"
              : `${effectiveMaxWidthPx}px`}
          </div>
          <div>measuredWidth (editable surface): {Math.round(measuredWidth)}px</div>
          <div>canvasWidth (→ RGL width prop): {Math.round(canvasWidth)}px</div>
          <div>
            renderedRglWidth (.react-grid-layout):{" "}
            {renderedRglWidth === null ? "—" : `${renderedRglWidth}px`}
          </div>
          {renderedRglWidth !== null &&
          Math.abs(renderedRglWidth - canvasWidth) > 2 ? (
            <div className="mt-1 font-bold text-red-700">
              MISMATCH: RGL was told {Math.round(canvasWidth)}px but rendered{" "}
              {renderedRglWidth}px.
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
