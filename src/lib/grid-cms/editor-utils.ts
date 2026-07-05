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
import { deepCloneWidgetProps } from "./widget-deep-clone";
import type { WidgetAnimation } from "./animation";
import {
  normalizeDesignStyle,
  type DesignAdvanced,
  type DesignStyle,
} from "./design-style";
import type {
  AccordionWidgetProps,
  BreakpointName,
  ButtonWidgetProps,
  CardsGridWidgetProps,
  ComponentInstanceWidgetProps,
  DividerWidgetProps,
  DynamicFieldWidgetProps,
  EmbedWidgetProps,
  FaqWidgetProps,
  FeatureListWidgetProps,
  GalleryWidgetProps,
  GridPageLayout,
  GridSectionSettings,
  HeadingWidgetProps,
  ImageWidgetProps,
  IconWidgetProps,
  LogoStripWidgetProps,
  MapWidgetProps,
  NavWidgetProps,
  RichTextWidgetProps,
  SocialLinksWidgetProps,
  SpacerWidgetProps,
  StatsWidgetProps,
  TabsWidgetProps,
  TableWidgetProps,
  ListWidgetProps,
  AnchorMenuWidgetProps,
  BadgeWidgetProps,
  AlertWidgetProps,
  PricingWidgetProps,
  FormWidgetProps,
  ListingWidgetProps,
  ProgressWidgetProps,
  RatingWidgetProps,
  ImageCompareWidgetProps,
  FlipCardWidgetProps,
  TestimonialWidgetProps,
  TimelineWidgetProps,
  TextWidgetProps,
  VideoWidgetProps,
  WidgetInstance,
  WidgetPlacement,
  WidgetType,
} from "./schema";

// ---------------------------------------------------------------------------
// Shared prop-update type
// ---------------------------------------------------------------------------

/**
 * A partial update payload for any one of the supported widget types.
 * Used as the argument type for `updateWidgetProps` and as the `onChange`
 * payload type in `WidgetPropsEditor`.
 */
export type WidgetPartialProps =
  | Partial<RichTextWidgetProps>
  | Partial<ImageWidgetProps>
  | Partial<VideoWidgetProps>
  | Partial<EmbedWidgetProps>
  | Partial<HeadingWidgetProps>
  | Partial<TextWidgetProps>
  | Partial<ButtonWidgetProps>
  | Partial<DividerWidgetProps>
  | Partial<SpacerWidgetProps>
  | Partial<IconWidgetProps>
  | Partial<DynamicFieldWidgetProps>
  | Partial<NavWidgetProps>
  | Partial<CardsGridWidgetProps>
  | Partial<ComponentInstanceWidgetProps>
  | Partial<TabsWidgetProps>
  | Partial<AccordionWidgetProps>
  | Partial<GalleryWidgetProps>
  | Partial<SocialLinksWidgetProps>
  | Partial<StatsWidgetProps>
  | Partial<LogoStripWidgetProps>
  | Partial<TestimonialWidgetProps>
  | Partial<FeatureListWidgetProps>
  | Partial<FaqWidgetProps>
  | Partial<TimelineWidgetProps>
  | Partial<MapWidgetProps>
  | Partial<TableWidgetProps>
  | Partial<ListWidgetProps>
  | Partial<AnchorMenuWidgetProps>
  | Partial<BadgeWidgetProps>
  | Partial<AlertWidgetProps>
  | Partial<PricingWidgetProps>
  | Partial<FormWidgetProps>
  | Partial<ListingWidgetProps>
  | Partial<ProgressWidgetProps>
  | Partial<RatingWidgetProps>
  | Partial<ImageCompareWidgetProps>
  | Partial<FlipCardWidgetProps>;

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
 * Placement strategy:
 *   - Desktop: col/colSpan from the widget registry defaultPlacement; row is
 *     set to the row after the last occupied row so widgets stack vertically.
 *   - Tablet (8 cols): desktop placement clamped to 8 columns; row computed
 *     from the existing tablet placements.
 *   - Mobile (4 cols): desktop placement clamped to 4 columns; row computed
 *     from the existing mobile placements.
 *
 * All three breakpoints receive an explicit placement so the widget is
 * immediately visible when the editor switches breakpoints.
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

  const existingDesktopPlacements = targetSection.layouts.desktop ?? [];
  const existingTabletPlacements = targetSection.layouts.tablet ?? [];
  const existingMobilePlacements = targetSection.layouts.mobile ?? [];

  // Base desktop placement (col/colSpan from registry, row stacked below last widget).
  const desktopPlacement: WidgetPlacement = {
    widgetId: newWidget.id,
    col: registryPlacement.col,
    row: getNextRowForPlacements(existingDesktopPlacements),
    colSpan: registryPlacement.colSpan,
    rowSpan: registryPlacement.rowSpan,
  };

  // Tablet and mobile: clamp the desktop placement to fit the narrower column
  // count, then stack below the last row already used on that breakpoint.
  const tabletPlacement: WidgetPlacement = clampPlacementToColumnCount(
    { ...desktopPlacement, row: getNextRowForPlacements(existingTabletPlacements) },
    8,
  );
  const mobilePlacement: WidgetPlacement = clampPlacementToColumnCount(
    { ...desktopPlacement, row: getNextRowForPlacements(existingMobilePlacements) },
    4,
  );

  const updatedSection = {
    ...targetSection,
    widgets: [...targetSection.widgets, newWidget],
    layouts: {
      ...targetSection.layouts,
      desktop: [...existingDesktopPlacements, desktopPlacement],
      tablet: [...existingTabletPlacements, tabletPlacement],
      mobile: [...existingMobilePlacements, mobilePlacement],
    },
  };

  return {
    ...layout,
    sections: layout.sections.map((section) =>
      section.id === sectionId ? updatedSection : section,
    ),
  };
}

/**
 * Where a palette-dropped widget should land (Phase C1a). The cell is in the
 * `breakpoint`'s coordinate space (1-based col/row); the other breakpoints keep
 * the default stacked placement. Absent ⇒ legacy "append below" behaviour for
 * every breakpoint.
 */
export type WidgetDropCell = {
  breakpoint: BreakpointName;
  col: number;
  row: number;
};

export function addWidgetToTargetSection(
  layout: GridPageLayout,
  sectionIdOrNull: string | null,
  widgetType: WidgetType,
  dropCell?: WidgetDropCell,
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
      dropCell,
    );
    return result;
  }

  const newWidget = createDefaultWidget(widgetType);
  const registryPlacement = widgetRegistry[widgetType].defaultPlacement;

  const existingDesktopPlacements = targetSection.layouts.desktop ?? [];
  const existingTabletPlacements = targetSection.layouts.tablet ?? [];
  const existingMobilePlacements = targetSection.layouts.mobile ?? [];

  // Per-breakpoint placement: the dropped breakpoint lands at the drop cell;
  // every other breakpoint stacks below its last widget. All are clamped to the
  // breakpoint's column count (a no-op for the legacy registry-default path).
  function buildPlacement(
    breakpoint: BreakpointName,
    existing: WidgetPlacement[],
  ): WidgetPlacement {
    const useDrop = dropCell?.breakpoint === breakpoint;
    return clampPlacementToColumnCount(
      {
        widgetId: newWidget.id,
        col: useDrop ? Math.max(1, dropCell.col) : registryPlacement.col,
        row: useDrop
          ? Math.max(1, dropCell.row)
          : getNextRowForPlacements(existing),
        colSpan: registryPlacement.colSpan,
        rowSpan: registryPlacement.rowSpan,
      },
      getBreakpointColumnCount(breakpoint),
    );
  }

  const desktopPlacement = buildPlacement("desktop", existingDesktopPlacements);
  const tabletPlacement = buildPlacement("tablet", existingTabletPlacements);
  const mobilePlacement = buildPlacement("mobile", existingMobilePlacements);

  const updatedSection = {
    ...targetSection,
    widgets: [...targetSection.widgets, newWidget],
    layouts: {
      ...targetSection.layouts,
      desktop: [...existingDesktopPlacements, desktopPlacement],
      tablet: [...existingTabletPlacements, tabletPlacement],
      mobile: [...existingMobilePlacements, mobilePlacement],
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

  // Deep-clone the widget's props so the duplicate shares NO internal ids
  // (container panels, gallery/stats/etc. item ids) with the original.
  const clonedProps = deepCloneWidgetProps(sourceWidget.type, sourceWidget.props);

  const newWidget = {
    ...createDefaultWidget(sourceWidget.type),
    props: clonedProps,
    ...(sourceWidget.style ? { style: sourceWidget.style } : {}),
    ...(sourceWidget.advanced ? { advanced: sourceWidget.advanced } : {}),
  } as WidgetInstance;

  const existingDesktopPlacements = sourceSection.layouts.desktop ?? [];
  const existingTabletPlacements = sourceSection.layouts.tablet ?? [];
  const existingMobilePlacements = sourceSection.layouts.mobile ?? [];

  const registryDefault = widgetRegistry[sourceWidget.type].defaultPlacement;

  // For each breakpoint, use that breakpoint's existing source placement if
  // available (so the duplicate inherits the same col/colSpan/rowSpan as the
  // original on that breakpoint). Fall back to a clamped registry default.
  const sourceDesktopPlacement =
    existingDesktopPlacements.find((p) => p.widgetId === widgetId) ??
    ({ widgetId, ...registryDefault } as WidgetPlacement);

  const sourceTabletPlacement =
    existingTabletPlacements.find((p) => p.widgetId === widgetId) ??
    clampPlacementToColumnCount({ widgetId, ...registryDefault }, 8);

  const sourceMobilePlacement =
    existingMobilePlacements.find((p) => p.widgetId === widgetId) ??
    clampPlacementToColumnCount({ widgetId, ...registryDefault }, 4);

  // Stack the duplicate below all existing widgets on each breakpoint.
  const desktopPlacement: WidgetPlacement = {
    widgetId: newWidget.id,
    col: sourceDesktopPlacement.col,
    row: getNextRowForPlacements(existingDesktopPlacements),
    colSpan: sourceDesktopPlacement.colSpan,
    rowSpan: sourceDesktopPlacement.rowSpan,
  };

  const tabletPlacement: WidgetPlacement = {
    widgetId: newWidget.id,
    col: sourceTabletPlacement.col,
    row: getNextRowForPlacements(existingTabletPlacements),
    colSpan: sourceTabletPlacement.colSpan,
    rowSpan: sourceTabletPlacement.rowSpan,
  };

  const mobilePlacement: WidgetPlacement = {
    widgetId: newWidget.id,
    col: sourceMobilePlacement.col,
    row: getNextRowForPlacements(existingMobilePlacements),
    colSpan: sourceMobilePlacement.colSpan,
    rowSpan: sourceMobilePlacement.rowSpan,
  };

  const updatedSection = {
    ...sourceSection,
    widgets: [...sourceSection.widgets, newWidget],
    layouts: {
      ...sourceSection.layouts,
      desktop: [...existingDesktopPlacements, desktopPlacement],
      tablet: [...existingTabletPlacements, tabletPlacement],
      mobile: [...existingMobilePlacements, mobilePlacement],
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
// clampPlacementToColumnCount
// ---------------------------------------------------------------------------

/**
 * Returns a copy of `placement` clamped so it fits inside `columnCount`
 * columns.
 *
 * Rules:
 *   1. colSpan is reduced so it never exceeds `columnCount`.
 *   2. col is shifted left when col + colSpan - 1 would exceed `columnCount`.
 *   3. col is always >= 1.
 *   4. row, rowSpan, and widgetId are preserved unchanged.
 *
 * Pure — does not mutate the input.
 */
export function clampPlacementToColumnCount(
  placement: WidgetPlacement,
  columnCount: number,
): WidgetPlacement {
  const colSpan = Math.max(1, Math.min(placement.colSpan, columnCount));
  const col = Math.max(1, Math.min(placement.col, columnCount - colSpan + 1));
  return { ...placement, col, colSpan };
}

// ---------------------------------------------------------------------------
// getNextRowForPlacements (private helper)
// ---------------------------------------------------------------------------

/**
 * Returns the 1-based row index that comes immediately after the last
 * occupied row in `placements`. Returns 1 when the array is empty.
 */
function getNextRowForPlacements(placements: WidgetPlacement[]): number {
  if (placements.length === 0) return 1;
  return placements.reduce((max, p) => Math.max(max, p.row + p.rowSpan), 1);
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

      const clampedPlacements: WidgetPlacement[] = sourcePlacements.map((p) =>
        clampPlacementToColumnCount(p, targetCols),
      );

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
  /**
   * C1b (#18): the page grid density. The desktop column cap doubles to 24 at
   * dense density; absent ⇒ 12 (base), so existing editing is byte-identical.
   */
  density?: 12 | 24;
}): GridPageLayout {
  const { layout, widgetId, breakpoint, nextPlacement, density = 12 } = input;
  // The desktop column cap the clamp uses (preserves the historical 12 cap at
  // base density regardless of breakpoint; doubles to 24 when dense).
  const maxCols = density === 24 ? 24 : 12;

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
      col = Math.max(1, Math.min(maxCols, Math.round(col)));
      row = Math.max(1, Math.round(row));
      colSpan = Math.max(
        constraints.minColSpan,
        Math.min(constraints.maxColSpan, Math.min(maxCols, Math.round(colSpan))),
      );
      rowSpan = Math.max(
        constraints.minRowSpan,
        Math.min(constraints.maxRowSpan, Math.round(rowSpan)),
      );

      // Ensure the widget does not overflow the last column.
      if (col + colSpan - 1 > maxCols) {
        colSpan = maxCols - col + 1;
        // Re-apply min in case reducing colSpan went below the floor.
        colSpan = Math.max(constraints.minColSpan, colSpan);
        // If minColSpan still overflows, shift col left.
        if (col + colSpan - 1 > maxCols) {
          col = maxCols - colSpan + 1;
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

/**
 * Merges `nextStyle` into the styling of the widget identified by `widgetId`.
 * If nextStyle is undefined, the style property is removed from the widget.
 * Does not mutate the input layout.
 */
export function updateWidgetStyle(
  layout: GridPageLayout,
  widgetId: string,
  nextStyle: Partial<DesignStyle> | undefined,
): GridPageLayout {
  return {
    ...layout,
    sections: layout.sections.map((section) => ({
      ...section,
      widgets: section.widgets.map((widget) => {
        if (widget.id !== widgetId) return widget;
        const currentStyle = widget.style ?? {};
        let mergedStyle =
          nextStyle === undefined
            ? undefined
            : ({ ...currentStyle, ...nextStyle } as DesignStyle);

        // Drop keys explicitly set to undefined by the caller (e.g. clearing a
        // group), then collapse an empty style object away entirely so the
        // widget keeps no dangling `style` field.
        if (mergedStyle) {
          for (const key of Object.keys(mergedStyle) as (keyof DesignStyle)[]) {
            if (mergedStyle[key] === undefined) {
              delete mergedStyle[key];
            }
          }
          if (Object.keys(mergedStyle).length === 0) {
            mergedStyle = undefined;
          }
          mergedStyle = normalizeDesignStyle(mergedStyle);
        }

        const updatedWidget = {
          ...widget,
        };
        if (mergedStyle === undefined) {
          delete (updatedWidget as any).style;
        } else {
          updatedWidget.style = mergedStyle;
        }
        return updatedWidget;
      }),
    })),
  };
}

/**
 * Merges `nextAdvanced` into the advanced settings of the widget identified by
 * `widgetId`. If nextAdvanced is undefined, the advanced property is removed
 * from the widget. Does not mutate the input layout.
 */
export function updateWidgetAdvanced(
  layout: GridPageLayout,
  widgetId: string,
  nextAdvanced: Partial<DesignAdvanced> | undefined,
): GridPageLayout {
  return {
    ...layout,
    sections: layout.sections.map((section) => ({
      ...section,
      widgets: section.widgets.map((widget) => {
        if (widget.id !== widgetId) return widget;
        const currentAdvanced = widget.advanced ?? {};
        const mergedAdvanced =
          nextAdvanced === undefined
            ? undefined
            : { ...currentAdvanced, ...nextAdvanced };

        const updatedWidget = {
          ...widget,
        };
        if (mergedAdvanced === undefined) {
          delete (updatedWidget as any).advanced;
        } else {
          updatedWidget.advanced = mergedAdvanced;
        }
        return updatedWidget;
      }),
    })),
  };
}

/**
 * Replaces a widget's `animation` (Phase B2). `undefined` removes it. Unlike
 * advanced/style this is a whole-object set — the control builds the full
 * animation object.
 */
export function updateWidgetAnimation(
  layout: GridPageLayout,
  widgetId: string,
  nextAnimation: WidgetAnimation | undefined,
): GridPageLayout {
  return {
    ...layout,
    sections: layout.sections.map((section) => ({
      ...section,
      widgets: section.widgets.map((widget) => {
        if (widget.id !== widgetId) return widget;
        const updatedWidget = { ...widget };
        if (nextAnimation === undefined) {
          delete (updatedWidget as { animation?: unknown }).animation;
        } else {
          updatedWidget.animation = nextAnimation;
        }
        return updatedWidget;
      }),
    })),
  };
}

/**
 * Sets (or clears, when `undefined`) the visual preset id of a widget (Phase W3).
 * Pure; returns a new layout.
 */
export function updateWidgetPreset(
  layout: GridPageLayout,
  widgetId: string,
  nextPresetId: string | undefined,
): GridPageLayout {
  return {
    ...layout,
    sections: layout.sections.map((section) => ({
      ...section,
      widgets: section.widgets.map((widget) => {
        if (widget.id !== widgetId) return widget;
        const updatedWidget = { ...widget };
        if (nextPresetId === undefined) {
          delete (updatedWidget as { presetId?: unknown }).presetId;
        } else {
          updatedWidget.presetId = nextPresetId;
        }
        return updatedWidget;
      }),
    })),
  };
}
