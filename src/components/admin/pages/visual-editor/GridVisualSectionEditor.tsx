"use client";

import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";

import { GridLayout, noCompactor, useContainerWidth } from "react-grid-layout";
import type { Layout } from "react-grid-layout";
import { applyRglLayoutToSection, toRglLayout } from "@/lib/grid-cms/adapters";
import type { GridSection, WidgetPlacement } from "@/lib/grid-cms/schema";
import { WidgetRenderer } from "@/lib/grid-cms/renderer/WidgetRenderer";
import { widgetRegistry } from "@/lib/grid-cms/widgets";
import { he } from "@/lib/i18n/he";

type Props = {
  section: GridSection;
  sectionIndex: number;
  onSectionChange: (nextSection: GridSection) => void;
};

function arePlacementsEqual(
  first: WidgetPlacement[],
  second: WidgetPlacement[],
) {
  return JSON.stringify(first) === JSON.stringify(second);
}

export function GridVisualSectionEditor({
  section,
  sectionIndex,
  onSectionChange,
}: Props) {
  const { containerRef, width } = useContainerWidth({ initialWidth: 960 });
  const t = he.admin.pages.detail.visualEditor;
  const desktopPlacements = section.layouts.desktop ?? [];
  const widgetsById = new Map(section.widgets.map((widget) => [widget.id, widget]));
  const layout = toRglLayout(desktopPlacements).map((item) => ({
    ...item,
    ...(() => {
      const widget = widgetsById.get(item.i);
      if (!widget) return {};

      const constraints = widgetRegistry[widget.type].constraints;
      return {
        minW: constraints.minColSpan,
        maxW: constraints.maxColSpan,
        minH: constraints.minRowSpan,
        maxH: constraints.maxRowSpan,
      };
    })(),
    static: false,
    isDraggable: true,
    isResizable: true,
  }));
  const visibleItems = layout.filter((item) => widgetsById.has(item.i));

  function handleLayoutChange(nextLayout: Layout) {
    const rglLayout = nextLayout.map((item) => ({
      i: item.i,
      x: item.x,
      y: item.y,
      w: item.w,
      h: item.h,
    }));
    const nextSection = applyRglLayoutToSection(section, rglLayout);

    if (
      arePlacementsEqual(
        nextSection.layouts.desktop ?? [],
        section.layouts.desktop ?? [],
      )
    ) {
      return;
    }

    onSectionChange(nextSection);
  }

  const sectionTitle = `${t.sectionLabel} ${sectionIndex + 1}`;
  const hasWidgets = section.widgets.length > 0;
  const hasVisibleItems = visibleItems.length > 0;

  return (
    <section className="rounded-lg border border-sky-100 bg-white/70 p-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <h3 className="text-sm font-semibold text-zinc-900">{sectionTitle}</h3>
        <p className="text-sm text-zinc-600">
          {t.widgetCount}: {section.widgets.length}
        </p>
      </div>

      {!hasWidgets || !hasVisibleItems ? (
        <div className="mt-3 rounded-md border border-dashed border-zinc-300 bg-white py-8 text-center text-sm text-zinc-500">
          {t.emptyState}
        </div>
      ) : (
        <div ref={containerRef} dir="ltr" className="mt-3 overflow-x-auto">
          <GridLayout
            width={Math.max(width, 720)}
            layout={layout}
            autoSize
            // Stage 2B preserves authored row positions exactly; no compaction.
            compactor={noCompactor}
            gridConfig={{
              cols: 12,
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
                  className="overflow-hidden rounded-md border border-zinc-200 bg-white shadow-sm"
                >
                  <div className="h-full overflow-auto">
                    <WidgetRenderer widget={widget} />
                  </div>
                </div>
              );
            })}
          </GridLayout>
        </div>
      )}
    </section>
  );
}
