"use client";

import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";

import { useEffect, useRef, useState, useCallback, type CSSProperties, type ReactNode } from "react";
import { GridLayout } from "react-grid-layout";
import { noOverlapCompactor } from "react-grid-layout/core";
import type { Layout } from "react-grid-layout";
import { applyRglLayoutToSection, toRglLayout } from "@/lib/grid-cms/adapters";
import type {
  AccordionWidgetProps,
  BreakpointName,
  CardsGridWidgetProps,
  ComponentInstanceWidgetProps,
  EmbedWidgetProps,
  GridSection,
  ImageWidgetProps,
  TabsWidgetProps,
  VideoWidgetProps,
  WidgetInstance,
  WidgetPlacement,
  WidgetType,
} from "@/lib/grid-cms/schema";
import { WidgetRenderer } from "@/lib/grid-cms/renderer/WidgetRenderer";
import {
  getWidgetInlineStyle,
  getWidgetSpacingStyle,
  getWidgetStyleClassName,
} from "@/lib/grid-cms/widget-style";
import { SectionRenderer } from "@/lib/grid-cms/renderer/SectionRenderer";
import { CardsGridWidget } from "@/lib/grid-cms/renderer/widgets/CardsGridWidget";
import {
  normalizeAccordionProps,
  normalizeTabsProps,
} from "@/lib/grid-cms/container-widgets";
import { collectCardsGridMediaAssetIds } from "@/lib/grid-cms/cardsgrid-widgets";
import {
  buildEmbedSrc,
  getMediaAspectRatioClass,
  normalizeEmbedProps,
  normalizeVideoProps,
} from "@/lib/grid-cms/embed-utils";
import type { MediaAsset, MediaAssetMap } from "@/lib/media/media-assets";
import type { ReusableComponentMap } from "@/lib/content-engine/reusable-component-db-types";
import {
  getSectionBackgroundClass,
  getSectionMaxWidthPx,
  resolveEditableSurfaceMaxWidthPx,
} from "@/lib/grid-cms/section-style";
import { isWidgetHiddenOnBreakpoint } from "@/lib/grid-cms/widget-advanced";
import { widgetRegistry } from "@/lib/grid-cms/widgets";
import { pointToGridCell } from "@/lib/grid-cms/editor-drop";
import type { WidgetDropCell } from "@/lib/grid-cms/editor-utils";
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

  if (widget.type === "video" && "posterMediaAssetId" in props) {
    const assetId = props.posterMediaAssetId;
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

  if (widget.type === "gallery" && "items" in props && Array.isArray(props.items)) {
    for (const item of props.items) {
      if (!item || typeof item !== "object") continue;
      const assetId = (item as { mediaAssetId?: unknown }).mediaAssetId;
      if (typeof assetId === "string" && assetId) {
        mediaAssets[assetId] = buildEditorThumbnailAsset(assetId);
      }
    }
  }

  if (widget.type === "cardsGrid") {
    for (const assetId of collectCardsGridMediaAssetIds(props)) {
      mediaAssets[assetId] = buildEditorThumbnailAsset(assetId);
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
    // v2: structured blocks OR legacy html counts as content.
    const hasBlocks = Array.isArray((props as { blocks?: unknown[] }).blocks) && (props as { blocks?: unknown[] }).blocks!.length > 0;
    const html = typeof (props as { html?: unknown }).html === "string" ? (props as { html: string }).html : "";
    return hasBlocks || html.trim() ? null : widget.type;
  }

  if (widget.type === "image") {
    const imageProps = props as ImageWidgetProps;
    return imageProps.src.trim() || imageProps.mediaAssetId ? null : widget.type;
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
    if (!("text" in props) || typeof props.text !== "string") return null;
    return props.text.trim() ? null : widget.type;
  }

  if (widget.type === "text") {
    if (!("text" in props) || typeof props.text !== "string") return null;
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
  /** Called when a widget is dragged from the palette and dropped onto this
   *  section. `dropCell` (Phase C1a) is the grid cell under the cursor at the
   *  active breakpoint; absent for empty sections (append). */
  onAddWidget?: (widgetType: WidgetType, dropCell?: WidgetDropCell) => void;
  /** Called when a reusable component tile is dropped onto this section (X8H).
   *  Creates a sealed componentInstance referencing the component (global link). */
  onDropComponent?: (componentId: string, name: string) => void;
  /** Alt-drop variant (Phase L1): insert an editable LOCAL COPY of the component
   *  instead of a sealed link. */
  onDropComponentCopy?: (componentId: string, name: string) => void;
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
  onDropComponentCopy,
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

      // 1. "My Elements" tile → insert the reusable component. Default = sealed
      //    link (global); holding Alt = an editable local copy (Phase L1).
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
            const name = typeof parsed.name === "string" ? parsed.name : "";
            if (e.altKey && onDropComponentCopy) {
              onDropComponentCopy(parsed.id, name);
            } else {
              onDropComponent?.(parsed.id, name);
            }
          }
        } catch {
          // Malformed payload — ignore silently.
        }
        return;
      }

      // 2. Palette widget tile → add a default widget of that type, at the
      //    cursor cell (Phase C1a) when this section already has a rendered grid.
      const widgetType = e.dataTransfer.getData(DND_WIDGET_TYPE_KEY);
      if (!widgetType || !KNOWN_WIDGET_TYPES.has(widgetType)) return;
      e.preventDefault();
      e.stopPropagation();
      onSelectSection?.(section.id);

      let dropCell: WidgetDropCell | undefined;
      const gridEl = rglInnerRef.current;
      if (gridEl) {
        const rect = gridEl.getBoundingClientRect();
        const metrics = getEditorGridMetrics(activeBreakpoint, canvasWidth);
        const span = widgetRegistry[widgetType as WidgetType].defaultPlacement;
        const cell = pointToGridCell(
          {
            containerWidth: canvasWidth,
            cols,
            rowHeight: metrics.rowHeight,
            marginX: metrics.margin[0],
            marginY: metrics.margin[1],
            paddingX: 0,
            paddingY: 0,
          },
          e.clientX - rect.left,
          e.clientY - rect.top,
          span.colSpan,
          span.rowSpan,
        );
        dropCell = {
          breakpoint: activeBreakpoint,
          col: cell.col,
          row: cell.row,
        };
      }
      onAddWidget?.(widgetType as WidgetType, dropCell);
    },
    [
      section.id,
      onSelectSection,
      onAddWidget,
      onDropComponent,
      onDropComponentCopy,
      activeBreakpoint,
      canvasWidth,
      cols,
    ],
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
                          <EditorWidgetStyleFrame widget={widget}>
                            <EditorComponentInstanceFrame
                              widget={widget}
                              mediaAssets={mergeEditorMediaAssets(
                                mediaAssets,
                                widget,
                              )}
                              reusableComponents={reusableComponents}
                            />
                          </EditorWidgetStyleFrame>
                        ) : widget.type === "spacer" ? (
                          <EditorWidgetStyleFrame widget={widget}>
                            <EditorSpacerPlaceholder />
                          </EditorWidgetStyleFrame>
                        ) : widget.type === "tabs" ? (
                          <EditorWidgetStyleFrame widget={widget}>
                            <EditorTabsPreview
                              props={widget.props as TabsWidgetProps}
                              mediaAssets={mergeEditorMediaAssets(
                                mediaAssets,
                                widget,
                              )}
                            />
                          </EditorWidgetStyleFrame>
                        ) : widget.type === "accordion" ? (
                          <EditorWidgetStyleFrame widget={widget}>
                            <EditorAccordionPreview
                              props={widget.props as AccordionWidgetProps}
                              mediaAssets={mergeEditorMediaAssets(
                                mediaAssets,
                                widget,
                              )}
                            />
                          </EditorWidgetStyleFrame>
                        ) : widget.type === "cardsGrid" ? (
                          <EditorWidgetStyleFrame widget={widget}>
                            <EditorCardsGridPreview
                              props={widget.props as CardsGridWidgetProps}
                              mediaAssets={mergeEditorMediaAssets(
                                mediaAssets,
                                widget,
                              )}
                              reusableComponents={reusableComponents}
                            />
                          </EditorWidgetStyleFrame>
                        ) : widget.type === "video" ? (
                          <EditorWidgetStyleFrame widget={widget}>
                            <EditorVideoPreview props={widget.props as VideoWidgetProps} />
                          </EditorWidgetStyleFrame>
                        ) : widget.type === "embed" ? (
                          <EditorWidgetStyleFrame widget={widget}>
                            <EditorEmbedPreview props={widget.props as EmbedWidgetProps} />
                          </EditorWidgetStyleFrame>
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

/**
 * X7K-Fix: editor-only spacer placeholder. It fills the widget frame (so the
 * empty spacer stays visible and selectable) and shows ONLY a neutral "Spacer"
 * label — no size token and no pixel value, because the height is now whatever
 * the author makes the frame by resizing it in the grid.
 */
function EditorSpacerPlaceholder() {
  const spacerT = he.admin.pages.detail.structuredEditor.widgetEditor.spacer;

  return (
    <div className="flex h-full min-h-8 items-center justify-center bg-[repeating-linear-gradient(135deg,#f8fafc_0,#f8fafc_8px,#eef2ff_8px,#eef2ff_16px)] px-3">
      <span className="rounded border border-indigo-100 bg-white/90 px-2 py-1 text-[11px] font-semibold text-indigo-600 shadow-sm">
        {spacerT.editorPlaceholder}
      </span>
    </div>
  );
}

function EditorWidgetStyleFrame({
  widget,
  children,
}: {
  widget: WidgetInstance;
  children: ReactNode;
}) {
  const styleClass = getWidgetStyleClassName(widget.style);
  const colorInline = getWidgetInlineStyle(widget.style);
  const spacingInline = getWidgetSpacingStyle(widget.style);
  const inlineStyle: CSSProperties | undefined =
    colorInline || spacingInline
      ? { ...colorInline, ...spacingInline }
      : undefined;

  if (!styleClass && !inlineStyle) return <>{children}</>;

  return (
    <div className={styleClass || undefined} style={inlineStyle}>
      {children}
    </div>
  );
}

/**
 * X7L-B: read-only host preview of a Tabs container widget. Shows the tab strip
 * and a static (pointer-events-none) preview of the active panel content via the
 * public SectionRenderer (CSS Grid, RGL-free). Inner widgets are NOT editable
 * here — authors use the focused nested editor ("Edit content"). The preview
 * never captures pointer events, so the outer widget stays selectable/draggable.
 */
function EditorTabsPreview({
  props,
  mediaAssets,
}: {
  props: TabsWidgetProps;
  mediaAssets?: MediaAssetMap;
}) {
  const tabsT = he.admin.pages.detail.structuredEditor.widgetEditor.tabs;
  const normalized = normalizeTabsProps(props);
  const active =
    normalized.panels.find((p) => p.id === normalized.activePanelId) ??
    normalized.panels[0];

  return (
    <div className="flex h-full flex-col overflow-hidden bg-white">
      <div className="flex flex-wrap gap-1 border-b border-zinc-200 px-2 pt-2">
        {normalized.panels.map((panel) => (
          <span
            key={panel.id}
            className={`rounded-t px-3 py-1 text-xs font-medium ${
              panel.id === active?.id
                ? "border border-b-0 border-zinc-200 bg-white text-indigo-600"
                : "text-zinc-500"
            }`}
          >
            {panel.title}
          </span>
        ))}
      </div>
      <div className="pointer-events-none min-h-0 flex-1 overflow-hidden p-2 opacity-95">
        {active?.sections.map((section) => (
          <SectionRenderer
            key={section.id}
            section={section}
            mediaAssets={mediaAssets}
            reusableComponents={{}}
          />
        ))}
      </div>
      <p className="px-2 pb-1 text-[10px] text-zinc-400">{tabsT.outerPreviewHint}</p>
    </div>
  );
}

/**
 * X7L-C: read-only host preview of an Accordion container widget. Shows each
 * panel header (summary-style) with the open panel's content expanded, via the
 * public SectionRenderer (CSS Grid, RGL-free), inside a pointer-events-none
 * wrapper so the outer widget stays selectable/draggable. Inner widgets are
 * edited through the focused nested editor ("Edit content").
 */
function EditorAccordionPreview({
  props,
  mediaAssets,
}: {
  props: AccordionWidgetProps;
  mediaAssets?: MediaAssetMap;
}) {
  const accordionT = he.admin.pages.detail.structuredEditor.widgetEditor.accordion;
  const normalized = normalizeAccordionProps(props);
  const anyOpen = normalized.panels.some((p) => p.initiallyOpen);

  return (
    <div className="flex h-full flex-col gap-1.5 overflow-hidden bg-white p-2">
      {normalized.panels.map((panel, index) => {
        const open = panel.initiallyOpen ?? (!anyOpen && index === 0);
        return (
          <div
            key={panel.id}
            className="rounded-md border border-zinc-200"
          >
            <div className="flex items-center justify-between px-3 py-2 text-xs font-medium text-zinc-700">
              <span>{panel.title}</span>
              <span className="text-zinc-400">{open ? "▾" : "▸"}</span>
            </div>
            {open ? (
              <div className="pointer-events-none border-t border-zinc-100 px-1 py-1 opacity-95">
                {panel.sections.map((section) => (
                  <SectionRenderer
                    key={section.id}
                    section={section}
                    mediaAssets={mediaAssets}
                    reusableComponents={{}}
                  />
                ))}
              </div>
            ) : null}
          </div>
        );
      })}
      <p className="px-1 text-[10px] text-zinc-400">{accordionT.outerPreviewHint}</p>
    </div>
  );
}

/**
 * X7N-G: read-only host preview of a CardsGrid that renders through the SAME
 * public `CardsGridWidget` component as the live site, so the editor and public
 * layouts match exactly (columns, gap, equal-height, card shell) and linked Card
 * sources resolve into the preview from the shared `reusableComponents` map.
 *
 * Previously the editor used a bespoke simplified grid that (a) received no
 * `reusableComponents` and had no `linkedCard` branch — so linked Cards rendered
 * blank in the editor while rendering correctly in public — and (b) used
 * different column/gap/card classes, so the editor layout misrepresented the
 * public output. Both are fixed by reusing the real renderer.
 *
 * The whole preview is wrapped `pointer-events-none` so linked Card / local card
 * internals are never selectable through the host CardsGrid; the outer widget
 * frame stays selectable/draggable. No RGL is mounted (the public renderer is
 * CSS-Grid based), and depth starts at 0 exactly as on the public page.
 */
function EditorCardsGridPreview({
  props,
  mediaAssets,
  reusableComponents,
}: {
  props: CardsGridWidgetProps;
  mediaAssets?: MediaAssetMap;
  reusableComponents?: ReusableComponentMap;
}) {
  const cardsGridT =
    he.admin.pages.detail.structuredEditor.widgetEditor.cardsGrid;

  return (
    <div className="flex h-full flex-col overflow-hidden bg-white p-2">
      <div className="pointer-events-none min-h-0 flex-1 overflow-hidden">
        <CardsGridWidget
          props={props}
          mediaAssets={mediaAssets}
          reusableComponents={reusableComponents}
          depth={0}
        />
      </div>
      <p className="px-1 pt-1 text-[10px] text-zinc-400">
        {cardsGridT.outerPreviewHint}
      </p>
    </div>
  );
}

function EditorVideoPreview({ props }: { props: VideoWidgetProps }) {
  const videoT = he.admin.pages.detail.structuredEditor.widgetEditor.video;
  const normalized = normalizeVideoProps(props);
  const ratioClass = getMediaAspectRatioClass(normalized.aspectRatio);
  const hasSource = Boolean(normalized.mediaAssetId || normalized.src);
  const sourceLabel =
    normalized.title?.trim() ||
    normalized.mediaAssetId ||
    normalized.src ||
    videoT.editorPlaceholder;

  return (
    <div className="flex h-full min-h-16 flex-col overflow-hidden bg-zinc-950 text-white">
      <div
        className={`pointer-events-none flex min-h-0 flex-1 items-center justify-center bg-zinc-900 ${ratioClass}`}
      >
        <div className="flex flex-col items-center gap-2 px-3 text-center">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-sm">
            &gt;
          </span>
          <span className="line-clamp-2 text-xs font-semibold">
            {sourceLabel}
          </span>
          <span className="text-[10px] text-zinc-300">
            {hasSource ? videoT.editorSourceReady : videoT.editorMissingSource}
          </span>
        </div>
      </div>
      <p className="bg-black/70 px-2 py-1 text-[10px] text-zinc-300">
        {videoT.editorPreviewHint}
      </p>
    </div>
  );
}

function EditorEmbedPreview({ props }: { props: EmbedWidgetProps }) {
  const embedT = he.admin.pages.detail.structuredEditor.widgetEditor.embed;
  const normalized = normalizeEmbedProps(props);
  const src = buildEmbedSrc(normalized);
  const providerLabel =
    normalized.provider === "youtube"
      ? embedT.providerLabels.youtube
      : normalized.provider === "vimeo"
        ? embedT.providerLabels.vimeo
        : embedT.providerLabels.unknown;

  return (
    <div className="flex h-full min-h-16 flex-col justify-center gap-2 bg-zinc-50 px-3 text-center">
      <div className="mx-auto rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-zinc-600">
        {providerLabel}
      </div>
      <p className="line-clamp-2 text-xs font-semibold text-zinc-800">
        {normalized.title?.trim() || embedT.editorPreviewTitle}
      </p>
      <p dir="ltr" className="font-mono text-[10px] text-zinc-500">
        {normalized.videoId || embedT.editorMissingId}
      </p>
      <p className={`text-[10px] ${src ? "text-emerald-600" : "text-amber-600"}`}>
        {src ? embedT.editorParsed : embedT.invalidUrl}
      </p>
    </div>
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
  const innerWidget: WidgetInstance = { ...widget, style: undefined };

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
            widget={innerWidget}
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
