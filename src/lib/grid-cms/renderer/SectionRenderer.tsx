import type { CSSProperties } from "react";
import type {
  GridSection,
  GridSectionSettings,
  WidgetPlacement,
} from "@/lib/grid-cms/schema";
import { WidgetRenderer } from "./WidgetRenderer";

const maxWidthClasses: Record<GridSectionSettings["maxWidth"], string> = {
  narrow: "max-w-3xl",
  normal: "max-w-5xl",
  wide: "max-w-7xl",
  full: "max-w-none",
};

const paddingYClasses: Record<GridSectionSettings["paddingY"], string> = {
  none: "py-0",
  sm: "py-6",
  md: "py-10",
  lg: "py-16",
  xl: "py-24",
};

const backgroundClasses: Record<GridSectionSettings["background"], string> = {
  default: "bg-transparent",
  muted: "bg-neutral-50",
  dark: "bg-neutral-950 text-white",
  brand: "bg-emerald-950 text-white",
};

function getPlacementStyle(placement: WidgetPlacement): CSSProperties {
  return {
    gridColumn: `${placement.col} / span ${placement.colSpan}`,
    gridRow: `${placement.row} / span ${placement.rowSpan}`,
  };
}

export function SectionRenderer({ section }: { section: GridSection }) {
  const desktopPlacements = section.layouts.desktop ?? [];
  const placementsByWidgetId = new Map(
    desktopPlacements.map((placement) => [placement.widgetId, placement]),
  );
  const hasDesktopPlacements = desktopPlacements.length > 0;

  return (
    <section
      className={`${backgroundClasses[section.settings.background]} ${paddingYClasses[section.settings.paddingY]}`}
    >
      <div
        className={`mx-auto w-full px-4 sm:px-6 lg:px-8 ${maxWidthClasses[section.settings.maxWidth]}`}
      >
        <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
          {section.widgets.map((widget) => {
            const placement = placementsByWidgetId.get(widget.id);

            return (
              <div
                key={widget.id}
                style={
                  hasDesktopPlacements && placement
                    ? getPlacementStyle(placement)
                    : undefined
                }
              >
                <WidgetRenderer widget={widget} />
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
