/**
 * Pure layout mutation helpers for the structured editor.
 *
 * All functions accept a GridPageLayout and return a NEW GridPageLayout.
 * They never mutate the input. The editor component calls these and then
 * replaces its local state.
 *
 * These helpers are intentionally framework-free (no React, no Supabase)
 * so they are easy to unit-test and reuse across editor components.
 */

import { createDefaultGridSection, createDefaultWidget } from "./defaults";
import { widgetRegistry } from "./widgets";
import type {
  BreakpointName,
  CtaWidgetProps,
  GridPageLayout,
  GridSectionSettings,
  HeroWidgetProps,
  ImageWidgetProps,
  RichTextWidgetProps,
  WidgetInstance,
  WidgetPlacement,
  WidgetType,
} from "./schema";

// ---------------------------------------------------------------------------
// Shared prop-update type
// ---------------------------------------------------------------------------

/**
 * A partial update payload for any one of the four MVP widget types.
 * Used as the argument type for `updateWidgetProps` and as the `onChange`
 * payload type in `WidgetPropsEditor`.
 */
export type WidgetPartialProps =
  | Partial<HeroWidgetProps>
  | Partial<RichTextWidgetProps>
  | Partial<ImageWidgetProps>
  | Partial<CtaWidgetProps>;

export function findWidgetById(
  layout: GridPageLayout,
  widgetId: string,
): { sectionId: string; widget: WidgetInstance } | null {
  for (const section of layout.sections) {
    const widget = section.widgets.find((item) => item.id === widgetId);
    if (widget) {
      return { sectionId: section.id, widget };
    }
  }

  return null;
}

// ---------------------------------------------------------------------------
// ensureAtLeastOneSection
// ---------------------------------------------------------------------------

/**
 * If the layout has no sections, returns a new layout with one default
 * section added. Otherwise returns the original layout unchanged.
 */
export function ensureAtLeastOneSection(
  layout: GridPageLayout,
): GridPageLayout {
  if (layout.sections.length > 0) {
    return layout;
  }
  return {
    ...layout,
    sections: [createDefaultGridSection()],
  };
}

// ---------------------------------------------------------------------------
// Section helpers
// ---------------------------------------------------------------------------

/**
 * Appends one empty default grid section.
 */
export function addSection(layout: GridPageLayout): GridPageLayout {
  return {
    ...layout,
    sections: [...layout.sections, createDefaultGridSection()],
  };
}

/**
 * Removes a section by id. The editor must always leave at least one section.
 */
export function removeSection(
  layout: GridPageLayout,
  sectionId: string,
): GridPageLayout {
  if (layout.sections.length <= 1) return layout;

  const sectionExists = layout.sections.some((section) => section.id === sectionId);
  if (!sectionExists) return layout;

  return {
    ...layout,
    sections: layout.sections.filter((section) => section.id !== sectionId),
  };
}

/**
 * Merges visual/layout settings into one section.
 */
export function updateSectionSettings(
  layout: GridPageLayout,
  sectionId: string,
  nextSettings: Partial<GridSectionSettings>,
): GridPageLayout {
  const sectionExists = layout.sections.some((section) => section.id === sectionId);
  if (!sectionExists) return layout;

  return {
    ...layout,
    sections: layout.sections.map((section) =>
      section.id === sectionId
        ? {
            ...section,
            settings: {
              ...section.settings,
              ...nextSettings,
            },
          }
        : section,
    ),
  };
}

// ---------------------------------------------------------------------------
// addWidgetToSection
// ---------------------------------------------------------------------------

/**
 * Adds a new default widget of the given type to the target section.
 *
 * Placement strategy for the desktop breakpoint:
 *   - col and colSpan come from the widget registry's defaultPlacement.
 *   - row is set to the row AFTER the last occupied row so widgets stack
 *     vertically rather than overlapping.
 *
 * Tablet and mobile placements are left empty; the renderer falls back to the
 * desktop layout for those breakpoints until responsive editing is implemented.
 */
export function addWidgetToSection(
  layout: GridPageLayout,
  sectionId: string,
  widgetType: WidgetType,
): GridPageLayout {
  const targetSection = layout.sections.find((section) => section.id === sectionId);
  if (!targetSection) return layout;

  const newWidget = createDefaultWidget(widgetType);
  const registryPlacement = widgetRegistry[widgetType].defaultPlacement;

  // Stack widgets: find the row that comes after the last occupied row.
  const existingDesktopPlacements = targetSection.layouts.desktop ?? [];
  const nextRow =
    existingDesktopPlacements.length === 0
      ? 1
      : existingDesktopPlacements.reduce(
          (max, p) => Math.max(max, p.row + p.rowSpan),
          1,
        );

  const placement: WidgetPlacement = {
    widgetId: newWidget.id,
    col: registryPlacement.col,
    row: nextRow,
    colSpan: registryPlacement.colSpan,
    rowSpan: registryPlacement.rowSpan,
  };

  const updatedSection = {
    ...targetSection,
    widgets: [...targetSection.widgets, newWidget],
    layouts: {
      ...targetSection.layouts,
      desktop: [...existingDesktopPlacements, placement],
    },
  };

  return {
    ...layout,
    sections: layout.sections.map((section) =>
      section.id === sectionId ? updatedSection : section,
    ),
  };
}

export function addWidgetToTargetSection(
  layout: GridPageLayout,
  sectionIdOrNull: string | null,
  widgetType: WidgetType,
): { layout: GridPageLayout; widgetId: string; sectionId: string } {
  const withSection = ensureAtLeastOneSection(layout);
  const targetSection =
    withSection.sections.find((section) => section.id === sectionIdOrNull) ??
    withSection.sections[0];

  if (!targetSection) {
    const fallbackSection = createDefaultGridSection();
    const fallbackLayout = { ...withSection, sections: [fallbackSection] };
    const result = addWidgetToTargetSection(
      fallbackLayout,
      fallbackSection.id,
      widgetType,
    );
    return result;
  }

  const newWidget = createDefaultWidget(widgetType);
  const registryPlacement = widgetRegistry[widgetType].defaultPlacement;
  const existingDesktopPlacements = targetSection.layouts.desktop ?? [];
  const nextRow =
    existingDesktopPlacements.length === 0
      ? 1
      : existingDesktopPlacements.reduce(
          (max, p) => Math.max(max, p.row + p.rowSpan),
          1,
        );

  const placement: WidgetPlacement = {
    widgetId: newWidget.id,
    col: registryPlacement.col,
    row: nextRow,
    colSpan: registryPlacement.colSpan,
    rowSpan: registryPlacement.rowSpan,
  };

  const updatedSection = {
    ...targetSection,
    widgets: [...targetSection.widgets, newWidget],
    layouts: {
      ...targetSection.layouts,
      desktop: [...existingDesktopPlacements, placement],
    },
  };

  return {
    layout: {
      ...withSection,
      sections: withSection.sections.map((section) =>
        section.id === targetSection.id ? updatedSection : section,
      ),
    },
    widgetId: newWidget.id,
    sectionId: targetSection.id,
  };
}

// ---------------------------------------------------------------------------
// addWidgetToFirstSection
// ---------------------------------------------------------------------------

/**
 * Compatibility helper for older structured-editor callers.
 */
export function addWidgetToFirstSection(
  layout: GridPageLayout,
  widgetType: WidgetType,
): GridPageLayout {
  const withSection = ensureAtLeastOneSection(layout);
  const firstSection = withSection.sections[0];
  if (!firstSection) return withSection;

  return addWidgetToSection(withSection, firstSection.id, widgetType);
}

// ---------------------------------------------------------------------------
// removeWidgetFromLayout
// ---------------------------------------------------------------------------

/**
 * Removes a widget (identified by widgetId) from every section in the layout.
 * Also removes all matching placement entries from every breakpoint in every
 * section so no orphaned placements remain.
 *
 * Returns a new layout — the input is not mutated.
 */
export function removeWidgetFromLayout(
  layout: GridPageLayout,
  widgetId: string,
): GridPageLayout {
  return {
    ...layout,
    sections: layout.sections.map((section) => ({
      ...section,
      widgets: section.widgets.filter((w) => w.id !== widgetId),
      layouts: {
        desktop: (section.layouts.desktop ?? []).filter(
          (p) => p.widgetId !== widgetId,
        ),
        tablet: (section.layouts.tablet ?? []).filter(
          (p) => p.widgetId !== widgetId,
        ),
        mobile: (section.layouts.mobile ?? []).filter(
          (p) => p.widgetId !== widgetId,
        ),
      },
    })),
  };
}

export function duplicateWidgetInLayout(
  layout: GridPageLayout,
  widgetId: string,
): { layout: GridPageLayout; widgetId: string; sectionId: string } | null {
  const sourceSection = layout.sections.find((section) =>
    section.widgets.some((widget) => widget.id === widgetId),
  );
  if (!sourceSection) return null;

  const sourceWidget = sourceSection.widgets.find(
    (widget) => widget.id === widgetId,
  );
  if (!sourceWidget) return null;

  const newWidget = {
    ...createDefaultWidget(sourceWidget.type),
    props: { ...sourceWidget.props },
  } as WidgetInstance;

  const existingDesktopPlacements = sourceSection.layouts.desktop ?? [];
  const sourcePlacement = existingDesktopPlacements.find(
    (placement) => placement.widgetId === widgetId,
  );
  const registryPlacement = widgetRegistry[sourceWidget.type].defaultPlacement;
  const basePlacement = sourcePlacement ?? {
    widgetId,
    ...registryPlacement,
  };
  const nextRow =
    existingDesktopPlacements.length === 0
      ? Math.max(1, basePlacement.row + basePlacement.rowSpan)
      : existingDesktopPlacements.reduce(
          (max, placement) =>
            Math.max(max, placement.row + placement.rowSpan),
          1,
        );
  const placement: WidgetPlacement = {
    widgetId: newWidget.id,
    col: basePlacement.col,
    row: nextRow,
    colSpan: basePlacement.colSpan,
    rowSpan: basePlacement.rowSpan,
  };

  const updatedSection = {
    ...sourceSection,
    widgets: [...sourceSection.widgets, newWidget],
    layouts: {
      ...sourceSection.layouts,
      desktop: [...existingDesktopPlacements, placement],
    },
  };

  return {
    layout: {
      ...layout,
      sections: layout.sections.map((section) =>
        section.id === sourceSection.id ? updatedSection : section,
      ),
    },
    widgetId: newWidget.id,
    sectionId: sourceSection.id,
  };
}

// ---------------------------------------------------------------------------
// updateWidgetProps
// ---------------------------------------------------------------------------

/**
 * Merges `nextProps` into the props of the widget identified by `widgetId`.
 *
 * - Searches all sections; returns the layout unchanged if the widget is not
 *   found.
 * - Does not mutate the input layout.
 * - Preserves the widget's `type` and `id`.
 * - The cast is intentional: `nextProps` is always derived from the same
 *   widget's existing props so the shapes are compatible at runtime.
 */
export function updateWidgetProps(
  layout: GridPageLayout,
  widgetId: string,
  nextProps: WidgetPartialProps,
): GridPageLayout {
  return {
    ...layout,
    sections: layout.sections.map((section) => ({
      ...section,
      widgets: section.widgets.map((widget) => {
        if (widget.id !== widgetId) return widget;
        return {
          ...widget,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          props: { ...widget.props, ...(nextProps as any) } as typeof widget.props,
        };
      }),
    })),
  };
}

// ---------------------------------------------------------------------------
// getBreakpointColumnCount
// ---------------------------------------------------------------------------

/**
 * Returns the canonical column count for a given breakpoint.
 *
 *   desktop → 12
 *   tablet  →  8
 *   mobile  →  4
 */
export function getBreakpointColumnCount(breakpoint: BreakpointName): 12 | 8 | 4 {
  if (breakpoint === "desktop") return 12;
  if (breakpoint === "tablet") return 8;
  return 4;
}

// ---------------------------------------------------------------------------
// copyBreakpointLayout
// ---------------------------------------------------------------------------

/**
 * Copies all section placements from the `from` breakpoint to the `to`
 * breakpoint across every section in the layout.
 *
 * Clamping rules applied to each placement:
 *   - colSpan is reduced to fit within the target column count.
 *   - col is shifted left when col + colSpan - 1 would exceed the column count.
 *   - col is always >= 1.
 *   - row and rowSpan are preserved unchanged.
 *   - widgetId is preserved unchanged.
 *
 * If the source breakpoint has no placements for a section, the target
 * breakpoint is set to an empty array (not a fallback — explicit reset).
 *
 * Does not mutate input. Preserves widgets, section settings, and all other
 * breakpoints. Does not use RGL x/y/w/h.
 */
export function copyBreakpointLayout(input: {
  layout: GridPageLayout;
  from: BreakpointName;
  to: BreakpointName;
}): GridPageLayout {
  const { layout, from, to } = input;
  const targetCols = getBreakpointColumnCount(to);

  return {
    ...layout,
    sections: layout.sections.map((section) => {
      const sourcePlacements = section.layouts[from] ?? [];

      const clampedPlacements: WidgetPlacement[] = sourcePlacements.map((p) => {
        // 1. Reduce colSpan so it fits within target columns.
        const colSpan = Math.max(1, Math.min(p.colSpan, targetCols));
        // 2. Shift col left if it now overflows.
        const col = Math.max(1, Math.min(p.col, targetCols - colSpan + 1));
        return { ...p, col, colSpan };
      });

      return {
        ...section,
        layouts: {
          ...section.layouts,
          [to]: clampedPlacements,
        },
      };
    }),
  };
}

// ---------------------------------------------------------------------------
// updateWidgetPlacement
// ---------------------------------------------------------------------------

/**
 * Merges `nextPlacement` into the placement of `widgetId` at the given
 * breakpoint, then applies clamping rules:
 *
 *   col       → 1..12
 *   row       → ≥ 1
 *   colSpan   → registry minColSpan..maxColSpan, capped so col+colSpan-1 ≤ 12
 *   rowSpan   → registry minRowSpan..maxRowSpan
 *
 * If no placement exists for the widget at that breakpoint, one is created
 * from the registry's defaultPlacement.
 *
 * Returns the layout unchanged if the widget is not found.
 * Does not mutate the input layout.
 */
export function updateWidgetPlacement(input: {
  layout: GridPageLayout;
  widgetId: string;
  breakpoint: BreakpointName;
  nextPlacement: Partial<Omit<WidgetPlacement, "widgetId">>;
}): GridPageLayout {
  const { layout, widgetId, breakpoint, nextPlacement } = input;

  // Find the widget's type so we can apply registry constraints.
  let widgetType: WidgetType | null = null;
  for (const section of layout.sections) {
    const found = section.widgets.find((w) => w.id === widgetId);
    if (found) {
      widgetType = found.type;
      break;
    }
  }
  if (widgetType === null) return layout; // widget not found — return unchanged

  const { constraints, defaultPlacement: regDefault } = widgetRegistry[widgetType];

  return {
    ...layout,
    sections: layout.sections.map((section) => {
      const hasWidget = section.widgets.some((w) => w.id === widgetId);
      if (!hasWidget) return section;

      const existingPlacements: WidgetPlacement[] = section.layouts[breakpoint] ?? [];
      const existing = existingPlacements.find((p) => p.widgetId === widgetId);

      // Base: use existing placement or fall back to registry default.
      const base: WidgetPlacement = existing ?? { widgetId, ...regDefault };

      // Merge caller's update (preserve widgetId).
      const merged: WidgetPlacement = { ...base, ...nextPlacement, widgetId };

      // Guard against NaN from string-to-number conversions in the editor.
      let col = isFinite(merged.col) ? merged.col : regDefault.col;
      let row = isFinite(merged.row) ? merged.row : regDefault.row;
      let colSpan = isFinite(merged.colSpan) ? merged.colSpan : regDefault.colSpan;
      let rowSpan = isFinite(merged.rowSpan) ? merged.rowSpan : regDefault.rowSpan;

      // Clamp each axis.
      col = Math.max(1, Math.min(12, Math.round(col)));
      row = Math.max(1, Math.round(row));
      colSpan = Math.max(
        constraints.minColSpan,
        Math.min(constraints.maxColSpan, Math.min(12, Math.round(colSpan))),
      );
      rowSpan = Math.max(
        constraints.minRowSpan,
        Math.min(constraints.maxRowSpan, Math.round(rowSpan)),
      );

      // Ensure the widget does not overflow column 12.
      if (col + colSpan - 1 > 12) {
        colSpan = 12 - col + 1;
        // Re-apply min in case reducing colSpan went below the floor.
        colSpan = Math.max(constraints.minColSpan, colSpan);
        // If minColSpan still overflows, shift col left.
        if (col + colSpan - 1 > 12) {
          col = 12 - colSpan + 1;
        }
      }

      const clamped: WidgetPlacement = { widgetId, col, row, colSpan, rowSpan };

      const newPlacements = existing
        ? existingPlacements.map((p) => (p.widgetId === widgetId ? clamped : p))
        : [...existingPlacements, clamped];

      return {
        ...section,
        layouts: {
          ...section.layouts,
          [breakpoint]: newPlacements,
        },
      };
    }),
  };
}
