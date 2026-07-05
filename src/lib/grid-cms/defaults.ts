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
import {
  createDefaultAccordionProps,
  createDefaultCarouselProps,
  createDefaultFrameProps,
  createDefaultTabsProps,
} from "./container-widgets";
import { createDefaultCardsGridProps } from "./cardsgrid-widgets";
import {
  createDefaultFormContainerProps,
  createDefaultFormFieldProps,
} from "./form-v2";
import { createDefaultSocialLinksProps } from "./social-links-utils";
import { createDefaultStatsProps } from "./stats-utils";
import { createDefaultPricingProps } from "./pricing-utils";
import { createDefaultFormProps } from "./form-utils";
import { createDefaultProgressProps } from "./progress-utils";
import { createDefaultLogoStripProps } from "./logo-strip-utils";
import { createDefaultTestimonialProps } from "./testimonial-utils";
import { createDefaultFeatureListProps } from "./feature-list-utils";
import { createDefaultFaqProps } from "./faq-utils";
import { createDefaultTimelineProps } from "./timeline-utils";
import { createDefaultMapProps } from "./map-utils";
import { createDefaultTableProps } from "./table-utils";
import { createDefaultListProps } from "./list-utils";
import { createDefaultAnchorMenuProps } from "./anchor-menu-utils";
import { he } from "@/lib/i18n/he";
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
  // Container widgets (tabs) need freshly-generated nested ids per instance, so
  // they cannot use the shared static registry placeholder. Build real default
  // panels here instead.
  if (type === "tabs") {
    return {
      id: generateId(),
      type,
      props: createDefaultTabsProps(),
    } as WidgetInstance<TType>;
  }
  if (type === "accordion") {
    return {
      id: generateId(),
      type,
      props: createDefaultAccordionProps(),
    } as WidgetInstance<TType>;
  }
  if (type === "cardsGrid") {
    return {
      id: generateId(),
      type,
      props: createDefaultCardsGridProps(),
    } as WidgetInstance<TType>;
  }
  if (type === "carousel") {
    return {
      id: generateId(),
      type,
      props: createDefaultCarouselProps(),
    } as WidgetInstance<TType>;
  }
  if (type === "frame") {
    return {
      id: generateId(),
      type,
      props: createDefaultFrameProps(),
    } as WidgetInstance<TType>;
  }
  // Form v2 (Phase F): fresh formId + panel / fresh option ids per instance.
  if (type === "formContainer") {
    return {
      id: generateId(),
      type,
      props: createDefaultFormContainerProps(),
    } as WidgetInstance<TType>;
  }
  if (type === "formField") {
    return {
      id: generateId(),
      type,
      props: createDefaultFormFieldProps(),
    } as WidgetInstance<TType>;
  }
  // Leaf marketing widgets (X7O-A) — seed starter items with fresh unique ids
  // so two instances never share link/stat ids.
  if (type === "socialLinks") {
    return {
      id: generateId(),
      type,
      props: createDefaultSocialLinksProps(),
    } as WidgetInstance<TType>;
  }
  if (type === "stats") {
    return {
      id: generateId(),
      type,
      props: createDefaultStatsProps(),
    } as WidgetInstance<TType>;
  }
  if (type === "logoStrip") {
    return {
      id: generateId(),
      type,
      props: createDefaultLogoStripProps(),
    } as WidgetInstance<TType>;
  }
  if (type === "testimonial") {
    return {
      id: generateId(),
      type,
      props: createDefaultTestimonialProps(),
    } as WidgetInstance<TType>;
  }
  if (type === "featureList") {
    return {
      id: generateId(),
      type,
      props: createDefaultFeatureListProps(),
    } as WidgetInstance<TType>;
  }
  if (type === "faq") {
    return {
      id: generateId(),
      type,
      props: createDefaultFaqProps(),
    } as WidgetInstance<TType>;
  }
  if (type === "pricing") {
    return {
      id: generateId(),
      type,
      props: createDefaultPricingProps(),
    } as WidgetInstance<TType>;
  }
  if (type === "form") {
    return {
      id: generateId(),
      type,
      props: createDefaultFormProps(),
    } as WidgetInstance<TType>;
  }
  if (type === "progress") {
    return {
      id: generateId(),
      type,
      props: createDefaultProgressProps(),
    } as WidgetInstance<TType>;
  }
  if (type === "timeline") {
    return {
      id: generateId(),
      type,
      props: createDefaultTimelineProps(),
    } as WidgetInstance<TType>;
  }
  if (type === "map") {
    return {
      id: generateId(),
      type,
      props: createDefaultMapProps(),
    } as WidgetInstance<TType>;
  }
  if (type === "table") {
    return {
      id: generateId(),
      type,
      props: createDefaultTableProps(),
    } as WidgetInstance<TType>;
  }
  if (type === "list") {
    return {
      id: generateId(),
      type,
      props: createDefaultListProps(),
    } as WidgetInstance<TType>;
  }
  if (type === "anchorMenu") {
    return {
      id: generateId(),
      type,
      props: createDefaultAnchorMenuProps(),
    } as WidgetInstance<TType>;
  }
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

/**
 * Creates the MVP default layout for a Hero design unit. Stored as a reusable
 * component source (`reusable_components.layout_json`), shaped as a normal array
 * of GridSection objects: one section composed from primitive widgets only
 * (heading + text + button + image), with complete desktop/tablet/mobile
 * placements, no editor/RGL coordinates, and no componentInstance. Hero is a
 * composition of primitives — never the legacy monolithic `hero` widget.
 */
export function createDefaultHeroSections(): GridSection[] {
  const section = createDefaultGridSection();
  const heading = createDefaultWidget("heading");
  const text = createDefaultWidget("text");
  const button = createDefaultWidget("button");
  const image = createDefaultWidget("image");

  heading.props.text = he.admin.designUnits.defaultHeroHeadingText;
  heading.props.level = "h1";
  text.props.text = he.admin.designUnits.defaultHeroBodyText;
  button.props.label = he.admin.designUnits.defaultHeroButtonText;

  // Stacked composition. Column spans are clamped per breakpoint (12 / 8 / 4)
  // by the responsive resolver, so the same col/colSpan values are safe to
  // reuse; rows keep the widgets from overlapping.
  function p(
    widgetId: string,
    row: number,
    rowSpan: number,
    colSpan: number,
  ): WidgetPlacement {
    return { widgetId, col: 1, row, colSpan, rowSpan };
  }

  return [
    {
      ...section,
      settings: {
        ...section.settings,
        maxWidth: "wide",
        background: "muted",
        paddingY: "xl",
        paddingX: "md",
      },
      widgets: [heading, text, button, image],
      layouts: {
        desktop: [
          p(heading.id, 1, 2, 8),
          p(text.id, 3, 2, 8),
          p(button.id, 5, 1, 3),
          p(image.id, 7, 4, 12),
        ],
        tablet: [
          p(heading.id, 1, 2, 8),
          p(text.id, 3, 2, 8),
          p(button.id, 5, 1, 4),
          p(image.id, 7, 4, 8),
        ],
        mobile: [
          p(heading.id, 1, 2, 4),
          p(text.id, 3, 2, 4),
          p(button.id, 5, 1, 4),
          p(image.id, 7, 4, 4),
        ],
      },
    },
  ];
}

/**
 * Creates the MVP default layout for a CTA design unit. Stored as a reusable
 * component source (`reusable_components.layout_json`), shaped as one compact
 * band composed from primitive widgets only (heading + text + button). It has
 * complete desktop/tablet/mobile placements, no editor/RGL coordinates, and no
 * componentInstance. CTA is never the legacy monolithic `cta` widget here.
 */
export function createDefaultCtaSections(): GridSection[] {
  const section = createDefaultGridSection();
  const heading = createDefaultWidget("heading");
  const text = createDefaultWidget("text");
  const button = createDefaultWidget("button");

  heading.props.text = he.admin.designUnits.defaultCtaHeadingText;
  heading.props.level = "h2";
  text.props.text = he.admin.designUnits.defaultCtaBodyText;
  button.props.label = he.admin.designUnits.defaultCtaButtonText;
  button.props.href = "#contact";

  function p(
    widgetId: string,
    row: number,
    rowSpan: number,
    colSpan: number,
    col = 1,
  ): WidgetPlacement {
    return { widgetId, col, row, colSpan, rowSpan };
  }

  return [
    {
      ...section,
      settings: {
        ...section.settings,
        maxWidth: "wide",
        background: "brand",
        paddingY: "lg",
        paddingX: "md",
      },
      widgets: [heading, text, button],
      layouts: {
        desktop: [
          p(heading.id, 1, 2, 7),
          p(text.id, 3, 2, 7),
          p(button.id, 2, 1, 3, 9),
        ],
        tablet: [
          p(heading.id, 1, 2, 8),
          p(text.id, 3, 2, 8),
          p(button.id, 5, 1, 4),
        ],
        mobile: [
          p(heading.id, 1, 2, 4),
          p(text.id, 3, 2, 4),
          p(button.id, 5, 1, 4),
        ],
      },
    },
  ];
}

/**
 * Creates the X7N-D default layout for a Card source design unit. Stored as a
 * reusable component source (`reusable_components.layout_json`), shaped as one
 * compact tile composed from primitive widgets only. No componentInstance,
 * CardsGrid, legacy cards, tabs, accordion, dynamicField, or raw RGL keys.
 */
export function createDefaultCardSections(): GridSection[] {
  const section = createDefaultGridSection();
  const icon = createDefaultWidget("icon");
  const heading = createDefaultWidget("heading");
  const text = createDefaultWidget("text");
  const button = createDefaultWidget("button");

  icon.props.icon = "star";
  icon.props.size = "lg";
  icon.props.tone = "primary";
  icon.props.decorative = true;
  heading.props.text = he.admin.designUnits.defaultCardHeadingText;
  heading.props.level = "h3";
  text.props.text = he.admin.designUnits.defaultCardBodyText;
  button.props.label = he.admin.designUnits.defaultCardButtonText;
  button.props.href = "#";

  function p(
    widgetId: string,
    row: number,
    rowSpan: number,
    colSpan: number,
    col = 1,
  ): WidgetPlacement {
    return { widgetId, col, row, colSpan, rowSpan };
  }

  return [
    {
      ...section,
      settings: {
        ...section.settings,
        maxWidth: "normal",
        background: "default",
        paddingY: "md",
        paddingX: "md",
      },
      widgets: [icon, heading, text, button],
      layouts: {
        desktop: [
          p(icon.id, 1, 2, 2),
          p(heading.id, 3, 2, 12),
          p(text.id, 5, 2, 12),
          p(button.id, 7, 1, 6),
        ],
        tablet: [
          p(icon.id, 1, 2, 2),
          p(heading.id, 3, 2, 8),
          p(text.id, 5, 2, 8),
          p(button.id, 7, 1, 4),
        ],
        mobile: [
          p(icon.id, 1, 2, 2),
          p(heading.id, 3, 2, 4),
          p(text.id, 5, 2, 4),
          p(button.id, 7, 1, 4),
        ],
      },
    },
  ];
}

/**
 * Creates the MVP default layout for a Footer design unit. It is stored as a
 * reusable component source (`reusable_components.layout_json`) but shaped as a
 * normal array of GridSection objects: one section, one richText widget, complete
 * desktop/tablet/mobile layouts, no editor/RGL coordinates.
 */
export function createDefaultFooterSections(): GridSection[] {
  const section = createDefaultGridSection();
  const richText = createDefaultWidget("richText");
  const richTextPlacement = widgetRegistry.richText.defaultPlacement;

  // Initial minimal footer HTML text.
  richText.props.html = `<div style="text-align: center;"><p>© ${new Date().getFullYear()} ${he.admin.designUnits.defaultFooterCopyrightText}</p></div>`;

  function placement(): WidgetPlacement {
    return {
      widgetId: richText.id,
      col: richTextPlacement.col,
      row: richTextPlacement.row,
      colSpan: richTextPlacement.colSpan,
      rowSpan: richTextPlacement.rowSpan,
    };
  }

  return [
    {
      ...section,
      settings: {
        ...section.settings,
        maxWidth: "full",
        paddingY: "md",
        paddingX: "md",
      },
      widgets: [richText],
      layouts: {
        desktop: [placement()],
        tablet: [placement()],
        mobile: [placement()],
      },
    },
  ];
}
