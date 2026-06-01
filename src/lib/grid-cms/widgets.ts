/**
 * Widget registry — metadata and defaults for every widget type.
 *
 * This file contains only type definitions and static data.
 * No UI rendering, no React components, no editor-only imports.
 * Rendering and editor controls are added in later phases.
 */

import type {
  WidgetType,
  WidgetPropsByType,
  WidgetPlacement,
} from "./schema";
import { he } from "@/lib/i18n/he";

// ---------------------------------------------------------------------------
// Constraint and capability descriptors
// ---------------------------------------------------------------------------

/**
 * Grid constraints that the editor enforces when a widget is resized or
 * placed. Values are expressed in grid columns/rows, not pixels.
 */
export type WidgetConstraints = {
  minColSpan: number;
  maxColSpan: number;
  minRowSpan: number;
  maxRowSpan: number;
};

/**
 * Optional capabilities that inform the editor UI (e.g. whether to show a
 * "Background" picker or an "Animation" panel for this widget type).
 */
export type WidgetCapabilities = {
  /** Whether this widget type accepts its own background style override. */
  canHaveBackground: boolean;
  /** Whether this widget type supports entrance/scroll animations. */
  canAnimate: boolean;
  /** Whether this widget type can carry a primary click-through link. */
  canLink: boolean;
};

// ---------------------------------------------------------------------------
// Widget definition
// ---------------------------------------------------------------------------

/**
 * Static definition for one widget type.
 * Generic over `TType` so `defaultProps` is precisely typed.
 */
export type WidgetDefinition<TType extends WidgetType> = {
  type: TType;
  /**
   * Default placement used when the widget is first dropped onto a section.
   * The `widgetId` field is omitted here; it is filled in by the factory at
   * creation time.
   */
  defaultPlacement: Omit<WidgetPlacement, "widgetId">;
  /** Starter props pre-filled when a new instance of this type is created. */
  defaultProps: WidgetPropsByType[TType];
  /** Grid resize/placement constraints. */
  constraints: WidgetConstraints;
  /** Editor capability flags. */
  capabilities: WidgetCapabilities;
};

// ---------------------------------------------------------------------------
// Registry type
// ---------------------------------------------------------------------------

/** Maps every WidgetType to its WidgetDefinition. */
export type WidgetRegistry = {
  [TType in WidgetType]: WidgetDefinition<TType>;
};

const widgetDefaults = he.admin.pages.detail.structuredEditor.widgetDefaults;

// ---------------------------------------------------------------------------
// Registry data
// ---------------------------------------------------------------------------

/**
 * The canonical widget registry.
 *
 * Each entry describes one widget type: its default grid placement,
 * its starter props, its grid constraints, and its editor capabilities.
 * Default text comes from the centralized Hebrew message catalog because these
 * starter values are visible when authors add a new widget.
 */
export const widgetRegistry = {
  hero: {
    type: "hero",
    defaultPlacement: { col: 1, row: 1, colSpan: 12, rowSpan: 4 },
    defaultProps: {
      heading: "Page Heading",
      subheading: "A brief description of this page.",
      ctaLabel: "Learn More",
      ctaHref: "#",
      backgroundImageUrl: null,
      overlayOpacity: 0.4,
    },
    constraints: {
      minColSpan: 4,
      maxColSpan: 12,
      minRowSpan: 2,
      maxRowSpan: 12,
    },
    capabilities: {
      canHaveBackground: true,
      canAnimate: true,
      canLink: true,
    },
  },

  richText: {
    type: "richText",
    defaultPlacement: { col: 1, row: 1, colSpan: 6, rowSpan: 3 },
    defaultProps: {
      html: "<p>Start writing here.</p>",
    },
    constraints: {
      minColSpan: 2,
      maxColSpan: 12,
      minRowSpan: 1,
      maxRowSpan: 20,
    },
    capabilities: {
      canHaveBackground: false,
      canAnimate: false,
      canLink: false,
    },
  },

  image: {
    type: "image",
    defaultPlacement: { col: 1, row: 1, colSpan: 4, rowSpan: 4 },
    defaultProps: {
      src: "",
      alt: "",
      caption: null,
      aspectRatio: "16/9",
      objectFit: "cover",
    },
    constraints: {
      minColSpan: 2,
      maxColSpan: 12,
      minRowSpan: 2,
      maxRowSpan: 12,
    },
    capabilities: {
      canHaveBackground: false,
      canAnimate: true,
      canLink: true,
    },
  },

  cta: {
    type: "cta",
    defaultPlacement: { col: 1, row: 1, colSpan: 6, rowSpan: 3 },
    defaultProps: {
      heading: "Ready to get started?",
      body: "Join us today.",
      buttonLabel: "Get Started",
      buttonHref: "#",
      align: "center",
    },
    constraints: {
      minColSpan: 2,
      maxColSpan: 12,
      minRowSpan: 1,
      maxRowSpan: 8,
    },
    capabilities: {
      canHaveBackground: true,
      canAnimate: false,
      canLink: true,
    },
  },

  heading: {
    type: "heading",
    defaultPlacement: { col: 1, row: 1, colSpan: 6, rowSpan: 2 },
    defaultProps: {
      text: widgetDefaults.headingText,
      level: "h2",
    },
    constraints: {
      minColSpan: 2,
      maxColSpan: 12,
      minRowSpan: 1,
      maxRowSpan: 6,
    },
    capabilities: {
      canHaveBackground: false,
      canAnimate: true,
      canLink: false,
    },
  },

  text: {
    type: "text",
    defaultPlacement: { col: 1, row: 1, colSpan: 6, rowSpan: 3 },
    defaultProps: {
      text: widgetDefaults.textText,
    },
    constraints: {
      minColSpan: 2,
      maxColSpan: 12,
      minRowSpan: 2,
      maxRowSpan: 12,
    },
    capabilities: {
      canHaveBackground: false,
      canAnimate: false,
      canLink: false,
    },
  },

  button: {
    type: "button",
    defaultPlacement: { col: 1, row: 1, colSpan: 3, rowSpan: 2 },
    defaultProps: {
      label: widgetDefaults.buttonLabel,
      href: "#",
      variant: "primary",
    },
    constraints: {
      minColSpan: 2,
      maxColSpan: 6,
      minRowSpan: 1,
      maxRowSpan: 3,
    },
    capabilities: {
      canHaveBackground: false,
      canAnimate: true,
      canLink: true,
    },
  },

  dynamicField: {
    type: "dynamicField",
    defaultPlacement: { col: 1, row: 1, colSpan: 6, rowSpan: 2 },
    defaultProps: {
      fallbackText: widgetDefaults.dynamicFieldFallback,
      display: "plain",
    },
    constraints: {
      minColSpan: 2,
      maxColSpan: 12,
      minRowSpan: 1,
      maxRowSpan: 6,
    },
    capabilities: {
      canHaveBackground: false,
      canAnimate: false,
      canLink: false,
    },
  },

  nav: {
    type: "nav",
    // Full-width, single row — sits naturally at the top of a nav section.
    defaultPlacement: { col: 1, row: 1, colSpan: 12, rowSpan: 2 },
    defaultProps: {
      title: widgetDefaults.navTitle,
      links: [
        { label: widgetDefaults.navLinkHome, href: "/" },
        { label: widgetDefaults.navLinkAbout, href: "#manifesto" },
        { label: widgetDefaults.navLinkProjects, href: "#projects" },
        { label: widgetDefaults.navLinkContact, href: "#contact" },
      ],
      layout: "horizontal",
    },
    constraints: {
      minColSpan: 4,
      maxColSpan: 12,
      minRowSpan: 1,
      maxRowSpan: 4,
    },
    capabilities: {
      canHaveBackground: true,
      canAnimate: false,
      canLink: false,
    },
  },

  cards: {
    type: "cards",
    // Full-width by default; 6 rows to hold a title + 3-card grid comfortably.
    defaultPlacement: { col: 1, row: 1, colSpan: 12, rowSpan: 6 },
    defaultProps: {
      title: widgetDefaults.cardsSectionTitle,
      columns: 3,
      items: [
        {
          title: widgetDefaults.cardsItemTitle,
          text: widgetDefaults.cardsItemText,
        },
        {
          title: widgetDefaults.cardsItemTitle,
          text: widgetDefaults.cardsItemText,
        },
        {
          title: widgetDefaults.cardsItemTitle,
          text: widgetDefaults.cardsItemText,
        },
      ],
    },
    constraints: {
      minColSpan: 4,
      maxColSpan: 12,
      minRowSpan: 3,
      maxRowSpan: 20,
    },
    capabilities: {
      canHaveBackground: false,
      canAnimate: false,
      canLink: true,
    },
  },

  componentInstance: {
    type: "componentInstance",
    // Full-width by default; 4 rows gives enough height to show inner content.
    defaultPlacement: { col: 1, row: 1, colSpan: 12, rowSpan: 4 },
    defaultProps: {
      label: widgetDefaults.componentInstanceLabel,
    },
    constraints: {
      minColSpan: 2,
      maxColSpan: 12,
      minRowSpan: 2,
      maxRowSpan: 20,
    },
    capabilities: {
      canHaveBackground: false,
      canAnimate: false,
      canLink: false,
    },
  },
} as const satisfies WidgetRegistry;
