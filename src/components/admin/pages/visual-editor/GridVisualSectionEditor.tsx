"use client";

import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";

import { GridLayout, noCompactor, useContainerWidth } from "react-grid-layout";
import type { Layout } from "react-grid-layout";
import { applyRglLayoutToSection, toRglLayout } from "@/lib/grid-cms/adapters";
import type {
  BreakpointName,
  GridSection,
  WidgetPlacement,
} from "@/lib/grid-cms/schema";
import { WidgetRenderer } from "@/lib/grid-cms/renderer/WidgetRenderer";
import {
  getSectionBackgroundClass,
  getSectionMaxWidthClass,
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

/** null means "no constraint — fill available width" */
const BREAKPOINT_MAX_WIDTH_PX: Record<BreakpointName, number | null> = {
  desktop: null,
  tablet: 768,
  mobile: 390,
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function arePlacementsEqual(
  first: WidgetPlacement[],
  second: WidgetPlacement[],
) {
  return JSON.stringify(first) === JSON.stringify(second);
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
  const { containerRef, width } = useContainerWidth({ initialWidth: 960 });
  const t = he.admin.pages.detail.visualEditor;
  const fullT = he.admin.pages.detail.fullScreenEditor;

  const cols = BREAKPOINT_COLS[activeBreakpoint];
  const maxWidthPx = BREAKPOINT_MAX_WIDTH_PX[activeBreakpoint];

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
      return {
        minW: constraints.minColSpan,
        maxW: Math.min(constraints.maxColSpan, cols),
        minH: constraints.minRowSpan,
        maxH: constraints.maxRowSpan,
      };
    })(),
    static: false,
    isDraggable: true,
    isResizable: true,
  }));
  const visibleItems = layout.filter((item) => widgetsById.has(item.i));

  // Canvas pixel width: constrain to breakpoint max-width when set.
  const canvasWidth =
    maxWidthPx !== null
      ? Math.min(Math.max(width, 320), maxWidthPx)
      : Math.max(width, 720);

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

      {!hasWidgets || !hasVisibleItems ? (
        <div className="mt-3 rounded-md border border-dashed border-zinc-300 bg-white py-8 text-center text-sm text-zinc-500">
          {t.emptyState}
        </div>
      ) : (
        <div
          className={`mt-3 overflow-x-auto rounded-md ${getSectionBackgroundClass(
            section.settings.background,
          )} ${getSectionPaddingYClass(section.settings.paddingY)}`}
        >
          <div
            className={`mx-auto w-full px-4 sm:px-6 lg:px-8 ${getSectionMaxWidthClass(section.settings.maxWidth)}`}
          >
            <div
              ref={containerRef}
              dir="ltr"
              className={
                maxWidthPx !== null
                  ? "mx-auto overflow-hidden rounded-xl shadow-lg ring-1 ring-zinc-300"
                  : undefined
              }
              style={maxWidthPx !== null ? { maxWidth: maxWidthPx } : undefined}
            >
              {maxWidthPx !== null ? (
                <div className="flex h-6 items-center justify-center gap-1 border-b border-zinc-200 bg-zinc-100 px-3">
                  <span className="h-2 w-2 rounded-full bg-zinc-300" />
                  <span className="h-2 w-2 rounded-full bg-zinc-300" />
                  <span className="h-2 w-2 rounded-full bg-zinc-300" />
                </div>
              ) : null}
              <GridLayout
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

                  return (
                    <div
                      key={item.i}
                      dir="rtl"
                      onClick={(event) => {
                        event.stopPropagation();
                        onSelectSection?.(section.id);
                        onSelectWidget?.(item.i);
                      }}
                      className={`overflow-hidden rounded-md border bg-white shadow-sm ${
                        selectedWidgetId === item.i
                          ? "border-sky-500 ring-2 ring-sky-400"
                          : "border-zinc-200"
                      }`}
                    >
                      <div className="h-full overflow-auto">
                        <WidgetRenderer widget={widget} />
                      </div>
                    </div>
                  );
                })}
              </GridLayout>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
