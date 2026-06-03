"use client";

import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";

import { useEffect, useRef, useState, useCallback } from "react";
import { GridLayout } from "react-grid-layout";
import { noOverlapCompactor } from "react-grid-layout/core";
import type { Layout } from "react-grid-layout";
import { applyRglLayoutToSection, toRglLayout } from "@/lib/grid-cms/adapters";
import type {
  BreakpointName,
  ComponentInstanceWidgetProps,
  GridSection,
  WidgetInstance,
  WidgetPlacement,
  WidgetType,
} from "@/lib/grid-cms/schema";
import { WidgetRenderer } from "@/lib/grid-cms/renderer/WidgetRenderer";
import type { MediaAsset, MediaAssetMap } from "@/lib/media/media-assets";
import type { ReusableComponentMap } from "@/lib/content-engine/reusable-component-db-types";
import {
  getSectionBackgroundClass,
  getSectionMaxWidthPx,
  resolveEditableSurfaceMaxWidthPx,
} from "@/lib/grid-cms/section-style";
import { isWidgetHiddenOnBreakpoint } from "@/lib/grid-cms/widget-advanced";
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

const INITIAL_FALLBACK_WIDTH = 960;
const DESKTOP_MIN_WIDTH = 720;
const MOBILE_MIN_WIDTH = 320;

// ---------------------------------------------------------------------------
// Width-aware grid density
// ---------------------------------------------------------------------------

/**
 * Returns `rowHeight` and `margin` values scaled to the active breakpoint and
 * the measured canvas pixel width.
 *
 * Rules:
 *  - Mobile breakpoint: smallest row height and gutters.
 *  - Tablet breakpoint: medium row height and gutters.
 *  - Desktop, narrow canvas (<600 px, e.g. a "narrow" section): same as tablet.
 *  - Desktop, normal/wide canvas: largest row height and gutters.
 *
 * Only `canvasWidth` affects the desktop threshold — breakpoint always wins for
 * tablet/mobile. No schema or public renderer is affected.
 */
function getEditorGridMetrics(
  breakpoint: BreakpointName,
  canvasWidth: number,
): { rowHeight: number; margin: [number, number] } {
  if (breakpoint === "mobile") return { rowHeight: 36, margin: [6, 6] };
  if (breakpoint === "tablet") return { rowHeight: 44, margin: [8, 8] };
  // Desktop: adapt to the actual editable surface width.
  if (canvasWidth < 600) return { rowHeight: 44, margin: [8, 8] };
  return { rowHeight: 56, margin: [12, 12] };
}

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

  if (widget.type === "cards" && "items" in props && Array.isArray(props.items)) {
    for (const item of props.items) {
      if (!item || typeof item !== "object") continue;
      const assetId = (item as { mediaAssetId?: unknown }).mediaAssetId;
      if (typeof assetId === "string" && assetId) {
        mediaAssets[assetId] = buildEditorThumbnailAsset(assetId);
      }
    }
  }

  return Object.keys(mediaAssets).length > 0 ? mediaAssets : undefined;
}

function mergeEditorMediaAssets(
  globalMediaAssets: MediaAssetMap | undefined,
  widget: WidgetInstance,
): MediaAssetMap | undefined {
  const editorMediaAssets = buildEditorMediaAssetsForWidget(widget);
  if (!globalMediaAssets) return editorMediaAssets;
  if (!editorMediaAssets) return globalMediaAssets;
  return { ...globalMediaAssets, ...editorMediaAssets };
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

type CompleteEditorLayouts = Record<BreakpointName, WidgetPlacement[]>;

function resolveEditorLayouts(section: GridSection): {
  layouts: CompleteEditorLayouts;
  isValid: boolean;
} {
  const emptyLayouts: CompleteEditorLayouts = {
    desktop: [],
    tablet: [],
    mobile: [],
  };
  const layouts = (section as { layouts?: unknown }).layouts;

  if (!layouts || typeof layouts !== "object" || Array.isArray(layouts)) {
    return { layouts: emptyLayouts, isValid: false };
  }

  const candidate = layouts as Partial<Record<BreakpointName, unknown>>;
  const desktop = candidate.desktop;
  const tablet = candidate.tablet;
  const mobile = candidate.mobile;

  return {
    layouts: {
      desktop: Array.isArray(desktop) ? (desktop as WidgetPlacement[]) : [],
      tablet: Array.isArray(tablet) ? (tablet as WidgetPlacement[]) : [],
      mobile: Array.isArray(mobile) ? (mobile as WidgetPlacement[]) : [],
    },
    isValid:
      Array.isArray(desktop) &&
      Array.isArray(tablet) &&
      Array.isArray(mobile),
  };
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

  if (widget.type === "heading") {
    if (!("text" in props)) return null;
    return props.text.trim() ? null : widget.type;
  }

  if (widget.type === "text") {
    if (!("text" in props)) return null;
    return props.text.trim() ? null : widget.type;
  }

  if (widget.type === "button") {
    if (!("label" in props) || typeof props.label !== "string") return null;
    return props.label.trim() ? null : widget.type;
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

/** Data transfer key used by the widget palette drag-and-drop. */
const DND_WIDGET_TYPE_KEY = "application/x-widget-type";

/** Data transfer key used by the linked-component tile drag-and-drop (X8H).
 *  Value is JSON: { id, name }. Must match InsertLinkedComponentPanel. */
const DND_LINKED_COMPONENT_KEY = "application/x-linked-component";

/** Known widget types for validation at drop time. */
const KNOWN_WIDGET_TYPES = new Set<string>(Object.keys(widgetRegistry));

type Props = {
  section: GridSection;
  sectionIndex: number;
  activeBreakpoint: BreakpointName;
  /**
   * X7C — editor canvas frame overrides resolved from the design-unit profile.
   * When omitted, the section editor falls back to its internal per-breakpoint
   * device caps (unchanged legacy behavior).
   */
  frameMaxWidthPx?: number | null;
  showDeviceFrame?: boolean;
  frameMinHeightPx?: number;
  selectedWidgetId?: string | null;
  onSelectWidget?: (widgetId: string) => void;
  selectedSectionId?: string | null;
  onSelectSection?: (sectionId: string) => void;
  onSectionChange: (nextSection: GridSection) => void;
  /** Called when a widget is dragged from the palette and dropped onto this section. */
  onAddWidget?: (widgetType: WidgetType) => void;
  /** Called when a reusable component tile is dropped onto this section (X8H).
   *  Creates a sealed componentInstance referencing the component. */
  onDropComponent?: (componentId: string, name: string) => void;
  mediaAssets?: MediaAssetMap;
  reusableComponents?: ReusableComponentMap;
};

export function GridVisualSectionEditor({
  section,
  sectionIndex,
  activeBreakpoint,
  frameMaxWidthPx,
  showDeviceFrame: showDeviceFrameProp,
  frameMinHeightPx,
  selectedWidgetId,
  onSelectWidget,
  selectedSectionId,
  onSelectSection,
  onSectionChange,
  onAddWidget,
  onDropComponent,
  mediaAssets,
  reusableComponents,
}: Props) {
  const { ref: editableSurfaceRef, width: measuredWidth } =
    useEditableSurfaceWidth(INITIAL_FALLBACK_WIDTH);
  const rglInnerRef = useRef<HTMLDivElement>(null);
  const [renderedRglWidth, setRenderedRglWidth] = useState<number | null>(null);
  const [debugEnabled, setDebugEnabled] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const t = he.admin.pages.detail.visualEditor;
  const fullT = he.admin.pages.detail.fullScreenEditor;
  const widgetLabels = he.admin.pages.detail.structuredEditor.widgetLabels;

  const cols = BREAKPOINT_COLS[activeBreakpoint];
  // X7C — the canvas frame cap comes from the design-unit profile when provided
  // (GridVisualEditor → resolveEditorCanvasFrame); otherwise fall back to the
  // internal per-breakpoint device cap (legacy behavior for other callers).
  const breakpointFramePx =
    frameMaxWidthPx !== undefined
      ? frameMaxWidthPx
      : BREAKPOINT_MAX_WIDTH_PX[activeBreakpoint];
  // getSectionMaxWidthPx is retained for the debug panel below.
  const sectionMaxWidthPx = getSectionMaxWidthPx(section.settings.maxWidth);
  const { layouts: sectionLayouts, isValid: hasValidLayouts } =
    resolveEditorLayouts(section);
  // resolveEditableSurfaceMaxWidthPx is the shared helper (section-style.ts);
  // GridVisualEditor uses the same function for the per-section card wrapper.
  const effectiveMaxWidthPx = resolveEditableSurfaceMaxWidthPx(
    section.settings.maxWidth,
    breakpointFramePx,
  );
  // The device frame decoration represents a tablet/mobile viewport mock. It is
  // driven by the profile's `showDeviceChrome` (true only for tablet/mobile),
  // so a capped desktop component canvas stays a clean framed surface — not a
  // fake device. Falls back to the legacy "breakpoint has a device cap" rule.
  const showDeviceFrame =
    showDeviceFrameProp !== undefined
      ? showDeviceFrameProp
      : BREAKPOINT_MAX_WIDTH_PX[activeBreakpoint] !== null;
  const surfaceMinHeightPx =
    typeof frameMinHeightPx === "number" && frameMinHeightPx > 0
      ? frameMinHeightPx
      : undefined;

  // ?debugCanvas=1 reveals an inline diagnostic panel with the measured and
  // rendered widths. Set in an effect so SSR and client-side first paint match.
  useEffect(() => {
    if (typeof window === "undefined") return;
    setDebugEnabled(
      new URLSearchParams(window.location.search).has("debugCanvas"),
    );
  }, []);

  useEffect(() => {
    if (hasValidLayouts) return;
    // Runtime guard only: invalid persisted layouts must be fixed at the data
    // source. Rendering empty placements here keeps the editor from crashing
    // while preserving a visible console diagnostic for repair.
    console.error("Grid section is missing complete breakpoint layouts", {
      sectionId: section.id,
      sectionIndex,
    });
  }, [hasValidLayouts, section.id, sectionIndex]);

  // Resolve effective placements, falling back to clamped desktop layout when
  // the active breakpoint has no saved placements yet.
  const activePlacements = sectionLayouts[activeBreakpoint];
  const isUsingDesktopFallback =
    activeBreakpoint !== "desktop" &&
    (!activePlacements || activePlacements.length === 0);
  const effectivePlacements: WidgetPlacement[] = isUsingDesktopFallback
    ? clampPlacementsToColumns(sectionLayouts.desktop, cols)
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
        sectionLayouts[activeBreakpoint],
      )
    ) {
      return;
    }

    onSectionChange(nextSection);
  }

  // ---------------------------------------------------------------------------
  // Drag-and-drop handlers (for widget palette → section drop)
  // ---------------------------------------------------------------------------

  const handleDragOver = useCallback((e: React.DragEvent) => {
    // Accept palette widget drags and linked-component tile drags, but not RGL
    // internal reorder drags.
    if (
      e.dataTransfer.types.includes(DND_WIDGET_TYPE_KEY) ||
      e.dataTransfer.types.includes(DND_LINKED_COMPONENT_KEY)
    ) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
    }
  }, []);

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    if (
      e.dataTransfer.types.includes(DND_WIDGET_TYPE_KEY) ||
      e.dataTransfer.types.includes(DND_LINKED_COMPONENT_KEY)
    ) {
      e.preventDefault();
      setIsDragOver(true);
    }
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    // Only clear drag-over state if leaving the section element itself
    // (not just moving to a child element)
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsDragOver(false);
    }
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      setIsDragOver(false);

      // 1. Linked reusable component tile → insert a sealed componentInstance.
      const linkedPayload = e.dataTransfer.getData(DND_LINKED_COMPONENT_KEY);
      if (linkedPayload) {
        e.preventDefault();
        e.stopPropagation();
        onSelectSection?.(section.id);
        try {
          const parsed = JSON.parse(linkedPayload) as {
            id?: unknown;
            name?: unknown;
          };
          if (typeof parsed.id === "string" && parsed.id.trim()) {
            onDropComponent?.(
              parsed.id,
              typeof parsed.name === "string" ? parsed.name : "",
            );
          }
        } catch {
          // Malformed payload — ignore silently.
        }
        return;
      }

      // 2. Palette widget tile → add a default widget of that type.
      const widgetType = e.dataTransfer.getData(DND_WIDGET_TYPE_KEY);
      if (!widgetType || !KNOWN_WIDGET_TYPES.has(widgetType)) return;
      e.preventDefault();
      e.stopPropagation();
      onSelectSection?.(section.id);
      onAddWidget?.(widgetType as WidgetType);
    },
    [section.id, onSelectSection, onAddWidget, onDropComponent],
  );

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
      onDragOver={handleDragOver}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`overflow-hidden rounded-lg border bg-white shadow-sm transition-all ${
        isDragOver
          ? "border-indigo-400 ring-2 ring-indigo-200"
          : isSelectedSection
            ? "border-indigo-300 ring-2 ring-indigo-100"
            : "border-gray-200 hover:border-gray-300"
      }`}
    >
      {/* Section header bar */}
      <div
        className={`flex items-center justify-between border-b px-3 py-2 ${
          isSelectedSection
            ? "border-indigo-100 bg-indigo-50"
            : isDragOver
              ? "border-indigo-100 bg-indigo-50"
              : "border-gray-100 bg-gray-50"
        }`}
      >
        <span className="text-[11.5px] font-semibold text-slate-700">
          {sectionTitle}
        </span>
        <span className="rounded-full border border-gray-200 bg-white px-1.5 py-0.5 text-[10px] text-slate-400">
          {section.widgets.length}
        </span>
      </div>

      {isUsingDesktopFallback && (
        <p className="mx-3 mt-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          {fullT.breakpointSwitcher.fallbackFromDesktop}
        </p>
      )}

      {/*
        Section background wrapper.
        The background colour token is applied here so the editor canvas
        gives a representative colour preview (dark/brand sections are visible).
        The public paddingY token is intentionally NOT applied in the editor —
        it is a published-page design concern, not an editor affordance. Using
        the full py-10 / py-16 / py-24 public padding would make section cards
        unnecessarily tall on the canvas (200-300 px per empty card).
        A fixed compact py-3 keeps sections manageable in the editor.
        The public renderer (SectionRenderer.tsx) still applies the full padding.
      */}
      <div
        className={`overflow-x-auto py-3 ${getSectionBackgroundClass(
          section.settings.background,
        )}`}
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
            effectiveMaxWidthPx !== null || surfaceMinHeightPx !== undefined
              ? {
                  ...(effectiveMaxWidthPx !== null
                    ? { maxWidth: effectiveMaxWidthPx }
                    : {}),
                  ...(surfaceMinHeightPx !== undefined
                    ? { minHeight: surfaceMinHeightPx }
                    : {}),
                }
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

          {isDragOver && !showGridLayout && (
            <div className="flex min-h-24 items-center justify-center rounded border-2 border-dashed border-indigo-300 bg-indigo-50 text-sm font-medium text-indigo-600">
              {fullT.dropWidgetHere}
            </div>
          )}
          {showGridLayout ? (
            // Grid-dot backdrop: appears in the gutters between widgets.
            // Widget items have their own bg-white, so dots only show in
            // empty inter-widget space. Subtlety is intentional.
            <div
              className="min-h-28 rounded-md"
              style={{
                backgroundImage:
                  "radial-gradient(circle, rgba(0,0,0,0.07) 1px, transparent 1px)",
                backgroundSize: "24px 24px",
                backgroundColor: "#ffffff",
              }}
            >
              <GridLayout
                innerRef={rglInnerRef}
                width={canvasWidth}
                layout={layout}
                autoSize
                // noOverlapCompactor: prevents widgets from overlapping each
                // other when dragged, without the aggressive downward compaction
                // that noCompactor's absence-of-handling caused in practice.
                compactor={noOverlapCompactor}
                gridConfig={{
                  cols,
                  ...getEditorGridMetrics(activeBreakpoint, canvasWidth),
                  containerPadding: [0, 0],
                }}
                dragConfig={{ enabled: true }}
                resizeConfig={{
                  enabled: true,
                  // All eight resize axes: four corners + four sides.
                  handles: ["se", "sw", "ne", "nw", "s", "n", "e", "w"],
                }}
                onLayoutChange={handleLayoutChange}
                className="min-h-28"
              >
                {visibleItems.map((item) => {
                  const widget = widgetsById.get(item.i);
                  if (!widget) return null;
                  const editorPlaceholderType = getEditorPlaceholderType(widget);
                  const isHiddenOnBreakpoint = isWidgetHiddenOnBreakpoint(
                    widget,
                    activeBreakpoint,
                  );

                  return (
                    <div
                      key={item.i}
                      dir="rtl"
                      onClickCapture={(event) => {
                        const target = event.target;
                        if (
                          target instanceof HTMLElement &&
                          target.closest("a:not([data-editor-component-source-link])")
                        ) {
                          event.preventDefault();
                        }
                      }}
                      onClick={(event) => {
                        event.stopPropagation();
                        onSelectSection?.(section.id);
                        onSelectWidget?.(item.i);
                      }}
                      className={`relative cursor-pointer overflow-hidden rounded-md border shadow-sm ${
                        selectedWidgetId === item.i
                          ? "border-sky-500 ring-2 ring-sky-400"
                          : isHiddenOnBreakpoint
                            ? "border-dashed border-amber-300 bg-amber-50/60"
                            : "border-zinc-200 bg-white"
                      } ${isHiddenOnBreakpoint ? "opacity-60" : ""}`}
                    >
                      {/* overflow-hidden: clip content that is taller than the
                          grid item rather than showing a scrollbar. The user
                          can resize the widget taller if needed. */}
                      <div className="h-full overflow-hidden">
                        {widget.type === "componentInstance" ? (
                          <EditorComponentInstanceFrame
                            widget={widget}
                            mediaAssets={mergeEditorMediaAssets(
                              mediaAssets,
                              widget,
                            )}
                            reusableComponents={reusableComponents}
                          />
                        ) : editorPlaceholderType ? (
                          <div className="flex h-full min-h-16 items-center justify-center rounded bg-zinc-50 px-3 text-center text-xs font-medium text-zinc-400">
                            {widgetLabels[editorPlaceholderType]}
                          </div>
                        ) : (
                          <WidgetRenderer
                            widget={widget}
                            mediaAssets={mergeEditorMediaAssets(
                              mediaAssets,
                              widget,
                            )}
                            reusableComponents={reusableComponents}
                          />
                        )}
                      </div>
                      {/* Hidden-on-breakpoint indicator — visible in editor only */}
                      {isHiddenOnBreakpoint && (
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-center bg-amber-100/90 px-2 py-0.5">
                          <span className="text-[10px] font-medium text-amber-700">
                            {fullT.widgetHiddenOnBreakpoint}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </GridLayout>
            </div>
          ) : !isDragOver ? (
            <div className="rounded-md border border-dashed border-gray-300 py-4 text-center text-sm text-slate-400">
              {fullT.dragToCanvas}
            </div>
          ) : null}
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

function EditorComponentInstanceFrame({
  widget,
  mediaAssets,
  reusableComponents,
}: {
  widget: WidgetInstance;
  mediaAssets?: MediaAssetMap;
  reusableComponents?: ReusableComponentMap;
}) {
  const props = widget.props as ComponentInstanceWidgetProps;
  const componentId = props.componentId?.trim();
  const component = componentId ? reusableComponents?.[componentId] : undefined;
  const frameT = he.admin.pages.detail.fullScreenEditor.componentInstanceFrame;
  const displayName =
    component?.name ?? props.label ?? componentId ?? frameT.missingComponent;

  return (
    <div
      data-editor-component-instance-frame
      className="flex h-full min-h-16 flex-col overflow-hidden rounded-md border border-indigo-200 bg-indigo-50/40"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-indigo-100 bg-white/95 px-2.5 py-1.5 text-xs">
        <div className="min-w-0">
          <p className="font-semibold text-indigo-700">{frameT.label}</p>
          <p className="truncate text-[11px] text-slate-500">{displayName}</p>
        </div>
        {componentId ? (
          <a
            data-editor-component-source-link
            href={`/admin/components/${encodeURIComponent(componentId)}`}
            className="shrink-0 rounded border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
            onMouseDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              // Open the unified editor in component context and remember the
              // current editor URL so "back" returns here. window.location is
              // read at click time to avoid SSR hydration mismatch; pathname is
              // always an internal /admin/... path.
              event.preventDefault();
              const base = `/admin/components/${encodeURIComponent(componentId)}`;
              const returnTo = window.location.pathname;
              window.location.assign(
                `${base}?returnTo=${encodeURIComponent(returnTo)}`,
              );
            }}
          >
            {frameT.editSource}
          </a>
        ) : null}
      </div>

      <div className="pointer-events-none min-h-0 flex-1 overflow-hidden bg-white">
        {component ? (
          <WidgetRenderer
            widget={widget}
            mediaAssets={mediaAssets}
            reusableComponents={reusableComponents}
          />
        ) : (
          <div className="flex h-full min-h-16 flex-col items-center justify-center gap-1 px-3 text-center text-xs text-slate-500">
            <p className="font-semibold text-slate-700">
              {componentId ? frameT.notLoaded : frameT.missingComponent}
            </p>
            {componentId ? (
              <p dir="ltr" className="font-mono text-[10px] text-slate-400">
                {componentId}
              </p>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
