/**
 * Default layout factories.
 *
 * These functions return valid, fully-typed GridCMS objects populated with
 * sensible defaults. They are used when:
 *   - A new page is created and has no saved layout yet.
 *   - The saved layout JSON fails validation and needs to be replaced.
 *   - A new widget is added to a section.
 *   - A new section is added to a page.
 *
 * Widget starter text is sourced from the registry. Hebrew-visible defaults
 * must come from the centralized message catalog.
 */

import { widgetRegistry } from "./widgets";
import type {
  GridPageLayout,
  GridSection,
  GridSectionSettings,
  WidgetPlacement,
  WidgetInstance,
  WidgetType,
} from "./schema";

// ---------------------------------------------------------------------------
// ID generation
// ---------------------------------------------------------------------------

/**
 * Generates a short random alphanumeric ID suitable for in-memory use.
 * Not cryptographically random — replace with a proper UUID generator when
 * IDs must be globally unique or stored to the database.
 */
function generateId(): string {
  return Math.random().toString(36).slice(2, 10);
}

// ---------------------------------------------------------------------------
// Section setting defaults
// ---------------------------------------------------------------------------

const DEFAULT_SECTION_SETTINGS: GridSectionSettings = {
  maxWidth: "normal",
  background: "default",
  paddingY: "md",
};

// ---------------------------------------------------------------------------
// Factories
// ---------------------------------------------------------------------------

/**
 * Creates a new WidgetInstance for the given type, pre-filled with the
 * widget registry defaults and a fresh unique ID.
 */
export function createDefaultWidget<TType extends WidgetType>(
  type: TType,
): WidgetInstance<TType> {
  const definition = widgetRegistry[type];
  return {
    id: generateId(),
    type,
    // Spread so callers receive an independent copy, not a reference to the
    // shared registry object.
    props: { ...definition.defaultProps },
  } as WidgetInstance<TType>;
}

/**
 * Creates an empty GridSection with default settings and no widgets.
 * Both `layouts` and `widgets` start empty so the editor or test code can
 * populate them explicitly.
 */
export function createDefaultGridSection(): GridSection {
  return {
    id: generateId(),
    type: "gridSection",
    settings: { ...DEFAULT_SECTION_SETTINGS },
    layouts: {
      desktop: [],
      tablet: [],
      mobile: [],
    },
    widgets: [],
  };
}

/**
 * Creates a GridPageLayout with version 1 and no sections.
 * This is the correct starting point for a brand-new page.
 */
export function createDefaultGridPageLayout(): GridPageLayout {
  return {
    version: 1,
    sections: [],
  };
}

/**
 * Creates the MVP default layout for a Header design unit. It is stored as a
 * reusable component source (`reusable_components.layout_json`) but shaped as a
 * normal array of GridSection objects: one section, one nav widget, complete
 * desktop/tablet/mobile layouts, no editor/RGL coordinates.
 */
export function createDefaultHeaderSections(): GridSection[] {
  const section = createDefaultGridSection();
  const nav = createDefaultWidget("nav");
  const navPlacement = widgetRegistry.nav.defaultPlacement;

  function placement(): WidgetPlacement {
    return {
      widgetId: nav.id,
      col: navPlacement.col,
      row: navPlacement.row,
      colSpan: navPlacement.colSpan,
      rowSpan: navPlacement.rowSpan,
    };
  }

  return [
    {
      ...section,
      settings: {
        ...section.settings,
        maxWidth: "full",
        paddingY: "none",
        paddingX: "md",
      },
      widgets: [nav],
      layouts: {
        desktop: [placement()],
        tablet: [placement()],
        mobile: [placement()],
      },
    },
  ];
}
