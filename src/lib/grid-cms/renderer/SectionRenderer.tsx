import type { CSSProperties } from "react";
import type {
  BreakpointName,
  GridSection,
  WidgetInstance,
  WidgetPlacement,
} from "@/lib/grid-cms/schema";
import {
  getSectionBackgroundClass,
  getSectionMaxWidthClass,
  getSectionPaddingYClass,
} from "@/lib/grid-cms/section-style";
import { getPlacementForWidget } from "./responsive-placement";
import { WidgetRenderer } from "./WidgetRenderer";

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
}: {
  breakpoint: BreakpointName;
  className: string;
  section: GridSection;
  widget: WidgetInstance;
}) {
  const placement = getPlacementForWidget(section, widget.id, breakpoint);

  return (
    <div
      dir="rtl"
      className={className}
      style={placement ? getPlacementStyle(placement) : undefined}
    >
      <WidgetRenderer widget={widget} />
    </div>
  );
}

export function SectionRenderer({ section }: { section: GridSection }) {
  return (
    <section
      className={`${getSectionBackgroundClass(section.settings.background)} ${getSectionPaddingYClass(section.settings.paddingY)}`}
    >
      <div
        className={`mx-auto w-full px-4 sm:px-6 lg:px-8 ${getSectionMaxWidthClass(section.settings.maxWidth)}`}
      >
        <div
          dir="ltr"
          className="grid grid-cols-4 md:grid-cols-8 lg:grid-cols-12"
          style={{ gap: "var(--cms-grid-gap, 1rem)" }}
        >
          {section.widgets.map((widget) => {
            return (
              // Current widgets are server-compatible and stateless. Future
              // interactive widgets may need a single-instance responsive
              // placement strategy instead of breakpoint-specific wrappers.
              <div className="contents" key={widget.id}>
                <ResponsiveWidgetPlacement
                  breakpoint="mobile"
                  className="block md:hidden"
                  section={section}
                  widget={widget}
                />
                <ResponsiveWidgetPlacement
                  breakpoint="tablet"
                  className="hidden md:block lg:hidden"
                  section={section}
                  widget={widget}
                />
                <ResponsiveWidgetPlacement
                  breakpoint="desktop"
                  className="hidden lg:block"
                  section={section}
                  widget={widget}
                />
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
