import type {
  BreakpointName,
  GridSection,
  WidgetPlacement,
} from "@/lib/grid-cms/schema";

const breakpointColumns: Record<BreakpointName, number> = {
  mobile: 4,
  tablet: 8,
  desktop: 12,
};

const fallbackOrder: Record<BreakpointName, BreakpointName[]> = {
  mobile: ["mobile", "tablet", "desktop"],
  tablet: ["tablet", "desktop"],
  desktop: ["desktop"],
};

export function clampPlacementToColumns(
  placement: WidgetPlacement,
  columns: number,
): WidgetPlacement {
  const colSpan = Math.max(1, Math.min(placement.colSpan, columns));
  const col = Math.max(
    1,
    Math.min(placement.col, Math.max(1, columns - colSpan + 1)),
  );

  return {
    ...placement,
    col,
    colSpan,
  };
}

export function getPlacementForWidget(
  section: GridSection,
  widgetId: string,
  breakpoint: BreakpointName,
): WidgetPlacement | null {
  for (const candidate of fallbackOrder[breakpoint]) {
    const placement = (section.layouts[candidate] ?? []).find(
      (item) => item.widgetId === widgetId,
    );

    if (placement) {
      return clampPlacementToColumns(
        placement,
        breakpointColumns[breakpoint],
      );
    }
  }

  return null;
}
