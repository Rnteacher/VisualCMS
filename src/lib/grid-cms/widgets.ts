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
  ContainerPanel,
  AccordionPanel,
  CardsGridCard,
  SocialLinkItem,
  StatItem,
  LogoStripItem,
  FeatureListItem,
  FaqItem,
  TimelineItem,
  TableCell,
  TableRow,
  ListItem,
  AnchorMenuItem,
  PricingPlan,
  FormField,
  ProgressItem,
} from "./schema";
import { he } from "@/lib/i18n/he";
import type { IconName } from "./foundation-widgets";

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

  video: {
    type: "video",
    defaultPlacement: { col: 1, row: 1, colSpan: 12, rowSpan: 6 },
    defaultProps: {
      mediaAssetId: null,
      src: "",
      posterMediaAssetId: null,
      posterUrl: "",
      title: "",
      controls: true,
      autoplay: false,
      muted: false,
      loop: false,
      playsInline: true,
      aspectRatio: "16:9",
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
      canLink: false,
    },
  },

  embed: {
    type: "embed",
    defaultPlacement: { col: 1, row: 1, colSpan: 12, rowSpan: 6 },
    defaultProps: {
      provider: undefined,
      url: "",
      videoId: "",
      title: "",
      aspectRatio: "16:9",
      privacyEnhanced: true,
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
      canLink: false,
    },
  },

  gallery: {
    type: "gallery",
    // Full-width by default; tall enough to hold a multi-row image grid.
    defaultPlacement: { col: 1, row: 1, colSpan: 12, rowSpan: 6 },
    defaultProps: {
      items: [],
      layout: "grid",
      columns: 3,
      gap: "md",
      aspectRatio: "4:3",
      showCaptions: false,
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
      canLink: false,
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

  divider: {
    type: "divider",
    defaultPlacement: { col: 1, row: 1, colSpan: 12, rowSpan: 1 },
    defaultProps: {
      orientation: "horizontal",
      thickness: "thin",
      style: "solid",
      tone: "muted",
      label: "",
      decorative: true,
    },
    constraints: {
      minColSpan: 1,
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

  spacer: {
    type: "spacer",
    // X7K-Fix: Spacer is frame-size-driven. A 2-row default gives visible,
    // selectable vertical space that the author resizes directly in the editor.
    // There is no `size` prop; height follows the grid frame (rowSpan).
    defaultPlacement: { col: 1, row: 1, colSpan: 12, rowSpan: 2 },
    defaultProps: {},
    constraints: {
      minColSpan: 1,
      maxColSpan: 12,
      minRowSpan: 1,
      maxRowSpan: 12,
    },
    capabilities: {
      canHaveBackground: false,
      canAnimate: false,
      canLink: false,
    },
  },

  icon: {
    type: "icon",
    defaultPlacement: { col: 1, row: 1, colSpan: 2, rowSpan: 2 },
    defaultProps: {
      icon: "star" satisfies IconName,
      size: "md",
      tone: "primary",
      decorative: true,
      label: "",
    },
    constraints: {
      minColSpan: 1,
      maxColSpan: 4,
      minRowSpan: 1,
      maxRowSpan: 4,
    },
    capabilities: {
      canHaveBackground: false,
      canAnimate: true,
      canLink: false,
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

  cardsGrid: {
    type: "cardsGrid",
    // Full-width, tall enough for three editable card previews.
    defaultPlacement: { col: 1, row: 1, colSpan: 12, rowSpan: 8 },
    defaultProps: { cards: [] as CardsGridCard[], columns: 3, gap: "md", cardAspect: "auto" },
    constraints: {
      minColSpan: 4,
      maxColSpan: 12,
      minRowSpan: 4,
      maxRowSpan: 30,
    },
    capabilities: {
      canHaveBackground: false,
      canAnimate: false,
      canLink: false,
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

  // Container Widget (X7L-B). The registry default props are an EMPTY
  // placeholder; real default panels (with fresh unique ids) are built by
  // `createDefaultWidget("tabs")` so two tabs widgets never share panel/widget
  // ids. `widgets.ts` intentionally does not import `container-widgets` (that
  // module imports this registry — importing back would be a cycle).
  tabs: {
    type: "tabs",
    // Full-width, tall enough to show the tab strip + a panel preview.
    defaultPlacement: { col: 1, row: 1, colSpan: 12, rowSpan: 8 },
    defaultProps: { panels: [] as ContainerPanel[] },
    constraints: {
      minColSpan: 4,
      maxColSpan: 12,
      minRowSpan: 4,
      maxRowSpan: 30,
    },
    capabilities: {
      canHaveBackground: false,
      canAnimate: false,
      canLink: false,
    },
  },

  // Container Widget (X7L-C). Like `tabs`, the registry default props are an
  // empty placeholder; real default panels are built by
  // `createDefaultWidget("accordion")`.
  accordion: {
    type: "accordion",
    // Full-width, tall enough to show multiple panel headers + one open panel.
    defaultPlacement: { col: 1, row: 1, colSpan: 12, rowSpan: 8 },
    defaultProps: { behavior: "multiple", panels: [] as AccordionPanel[] },
    constraints: {
      minColSpan: 4,
      maxColSpan: 12,
      minRowSpan: 3,
      maxRowSpan: 30,
    },
    capabilities: {
      canHaveBackground: false,
      canAnimate: false,
      canLink: false,
    },
  },

  // Container Widget (W2). Slides = nested panels (like tabs), but the public
  // renderer is pure HTML + CSS scroll-snap with a vanilla `runtime/carousel.js`
  // (zero React). Registry default props are an empty placeholder; real slides
  // are built by `createDefaultWidget("carousel")`.
  carousel: {
    type: "carousel",
    // Full-width, tall enough to show a slide + controls.
    defaultPlacement: { col: 1, row: 1, colSpan: 12, rowSpan: 8 },
    defaultProps: { panels: [] as ContainerPanel[] },
    constraints: {
      minColSpan: 4,
      maxColSpan: 12,
      minRowSpan: 4,
      maxRowSpan: 30,
    },
    capabilities: {
      canHaveBackground: false,
      canAnimate: false,
      canLink: false,
    },
  },

  // Container Widget (W1). Single decorative panel wrapped in a curated skin
  // (CSS class only). Registry default props are an empty placeholder; the real
  // default panel is built by `createDefaultWidget("frame")`.
  frame: {
    type: "frame",
    defaultPlacement: { col: 1, row: 1, colSpan: 6, rowSpan: 4 },
    defaultProps: { panels: [] as ContainerPanel[], variant: "subtle" },
    constraints: {
      minColSpan: 2,
      maxColSpan: 12,
      minRowSpan: 2,
      maxRowSpan: 30,
    },
    capabilities: {
      canHaveBackground: false,
      canAnimate: true,
      canLink: false,
    },
  },

  // Leaf marketing widget (X7O-A). Curated social/contact links. Registry holds
  // an EMPTY placeholder; `createDefaultWidget("socialLinks")` seeds starter
  // links with fresh unique ids (so two instances never share link ids).
  socialLinks: {
    type: "socialLinks",
    // Medium width, short height.
    defaultPlacement: { col: 1, row: 1, colSpan: 6, rowSpan: 2 },
    defaultProps: {
      links: [] as SocialLinkItem[],
      layout: "row",
      size: "md",
      showLabels: false,
      align: "start",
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

  // Leaf marketing widget (X7O-A). Static stats/counters rendered as text (zero
  // client JS). Registry holds an EMPTY placeholder; `createDefaultWidget`
  // seeds starter stats with fresh unique ids.
  stats: {
    type: "stats",
    // Full / near-full width, medium height.
    defaultPlacement: { col: 1, row: 1, colSpan: 12, rowSpan: 4 },
    defaultProps: {
      items: [] as StatItem[],
      columns: 3,
      align: "center",
      style: "plain",
      animate: false,
    },
    constraints: {
      minColSpan: 4,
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

  // Leaf marketing widget (X7O-B). Strip/grid of partner/supporter logos.
  // Registry holds an EMPTY-ish placeholder; `createDefaultWidget("logoStrip")`
  // seeds starter items with fresh unique ids.
  logoStrip: {
    type: "logoStrip",
    // Full / near-full width, short-medium height.
    defaultPlacement: { col: 1, row: 1, colSpan: 12, rowSpan: 3 },
    defaultProps: {
      items: [] as LogoStripItem[],
      layout: "row",
      columns: 4,
      logoSize: "md",
      grayscale: false,
      showNames: false,
      align: "center",
    },
    constraints: {
      minColSpan: 4,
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

  // Leaf marketing widget (X7O-B). A single static quote block (no carousel).
  testimonial: {
    type: "testimonial",
    // Medium / full width, medium height.
    defaultPlacement: { col: 1, row: 1, colSpan: 8, rowSpan: 4 },
    defaultProps: {
      quote: "",
      variant: "card",
      align: "center",
      showQuoteMark: true,
    },
    constraints: {
      minColSpan: 3,
      maxColSpan: 12,
      minRowSpan: 2,
      maxRowSpan: 16,
    },
    capabilities: {
      canHaveBackground: false,
      canAnimate: false,
      canLink: false,
    },
  },

  // Leaf structured widget (X7O-C). Title/text/icon feature list or grid.
  // Registry holds an EMPTY-ish placeholder; `createDefaultWidget("featureList")`
  // seeds starter items with fresh unique ids.
  featureList: {
    type: "featureList",
    // Full / near-full width, medium height.
    defaultPlacement: { col: 1, row: 1, colSpan: 12, rowSpan: 4 },
    defaultProps: {
      items: [] as FeatureListItem[],
      layout: "grid",
      columns: 3,
      iconStyle: "check",
      align: "start",
    },
    constraints: {
      minColSpan: 3,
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

  // Leaf structured widget (X7O-C). Native <details>/<summary> Q&A. NOT the
  // Accordion Container Widget — Q/A stored directly in props, no nested layouts.
  faq: {
    type: "faq",
    // Full / near-full width, medium height.
    defaultPlacement: { col: 1, row: 1, colSpan: 12, rowSpan: 5 },
    defaultProps: {
      items: [] as FaqItem[],
      behavior: "multiple",
      style: "cards",
    },
    constraints: {
      minColSpan: 4,
      maxColSpan: 12,
      minRowSpan: 3,
      maxRowSpan: 30,
    },
    capabilities: {
      canHaveBackground: false,
      canAnimate: false,
      canLink: false,
    },
  },

  // Leaf structured widget (X7O-D). Ordered steps/milestones. Registry holds an
  // EMPTY-ish placeholder; `createDefaultWidget("timeline")` seeds starter items
  // with fresh unique ids.
  timeline: {
    type: "timeline",
    defaultPlacement: { col: 1, row: 1, colSpan: 12, rowSpan: 5 },
    defaultProps: {
      items: [] as TimelineItem[],
      layout: "vertical",
      markerStyle: "number",
      align: "start",
    },
    constraints: {
      minColSpan: 3,
      maxColSpan: 12,
      minRowSpan: 2,
      maxRowSpan: 30,
    },
    capabilities: {
      canHaveBackground: false,
      canAnimate: false,
      canLink: false,
    },
  },

  // Leaf widget (X7O-D). Allowlist-only embedded map iframe. No scripts/SDK.
  map: {
    type: "map",
    defaultPlacement: { col: 1, row: 1, colSpan: 12, rowSpan: 5 },
    defaultProps: {
      provider: "googleMaps",
      embedUrl: "",
      title: "",
      aspectRatio: "16:9",
    },
    constraints: {
      minColSpan: 3,
      maxColSpan: 12,
      minRowSpan: 3,
      maxRowSpan: 20,
    },
    capabilities: {
      canHaveBackground: false,
      canAnimate: false,
      canLink: false,
    },
  },

  // Leaf structured widget (X7O-E). Static semantic text table. Registry holds
  // an EMPTY-ish placeholder; `createDefaultWidget("table")` seeds starter
  // headers/rows/cells with fresh unique ids.
  table: {
    type: "table",
    defaultPlacement: { col: 1, row: 1, colSpan: 12, rowSpan: 5 },
    defaultProps: {
      caption: "",
      headers: [] as TableCell[],
      rows: [] as TableRow[],
      style: "plain",
      density: "normal",
      align: "start",
      firstColumnHeader: false,
    },
    constraints: {
      minColSpan: 4,
      maxColSpan: 12,
      minRowSpan: 3,
      maxRowSpan: 30,
    },
    capabilities: {
      canHaveBackground: false,
      canAnimate: false,
      canLink: false,
    },
  },

  // Leaf widget (X7O-E). Token-styled plain text label/pill.
  badge: {
    type: "badge",
    defaultPlacement: { col: 1, row: 1, colSpan: 3, rowSpan: 1 },
    defaultProps: {
      text: widgetDefaults.badgeText,
      variant: "soft",
      tone: "default",
      size: "md",
    },
    constraints: {
      minColSpan: 1,
      maxColSpan: 6,
      minRowSpan: 1,
      maxRowSpan: 3,
    },
    capabilities: {
      canHaveBackground: false,
      canAnimate: false,
      canLink: false,
    },
  },

  // Leaf decorative widget (W1). A single curated SVG shape with token fill.
  // SSR-only, zero JS; fills its grid cell and is purely decorative.
  shape: {
    type: "shape",
    defaultPlacement: { col: 1, row: 1, colSpan: 3, rowSpan: 3 },
    defaultProps: {
      kind: "blob",
      tone: "primary",
      opacity: 100,
    },
    constraints: {
      minColSpan: 1,
      maxColSpan: 12,
      minRowSpan: 1,
      maxRowSpan: 12,
    },
    capabilities: {
      canHaveBackground: false,
      canAnimate: true,
      canLink: false,
    },
  },

  // Leaf data-viz widget (W2). Single-series bar/line chart as in-house SSR SVG.
  chart: {
    type: "chart",
    defaultPlacement: { col: 1, row: 1, colSpan: 6, rowSpan: 4 },
    defaultProps: {
      type: "bar",
      tone: "primary",
      points: [
        { label: "A", value: 8 },
        { label: "B", value: 14 },
        { label: "C", value: 6 },
        { label: "D", value: 11 },
      ],
      showValues: false,
    },
    constraints: {
      minColSpan: 2,
      maxColSpan: 12,
      minRowSpan: 2,
      maxRowSpan: 10,
    },
    capabilities: {
      canHaveBackground: true,
      canAnimate: true,
      canLink: false,
    },
  },

  // Leaf widget (W2). Live countdown to a target datetime (SSR snapshot + a tiny
  // runtime tick). No external library.
  countdown: {
    type: "countdown",
    defaultPlacement: { col: 1, row: 1, colSpan: 6, rowSpan: 2 },
    defaultProps: {
      target: "",
      title: "",
      endedText: "",
    },
    constraints: {
      minColSpan: 2,
      maxColSpan: 12,
      minRowSpan: 1,
      maxRowSpan: 4,
    },
    capabilities: {
      canHaveBackground: true,
      canAnimate: true,
      canLink: false,
    },
  },

  // Leaf widget (W2). Semantic info/success/warning/error callout box. Pure
  // HTML + CSS (variant skins in globals.css), no runtime, no library.
  alert: {
    type: "alert",
    defaultPlacement: { col: 1, row: 1, colSpan: 6, rowSpan: 2 },
    defaultProps: {
      variant: "info",
      title: "",
      text: "",
      showIcon: true,
    },
    constraints: {
      minColSpan: 2,
      maxColSpan: 12,
      minRowSpan: 1,
      maxRowSpan: 4,
    },
    capabilities: {
      canHaveBackground: false,
      canAnimate: true,
      canLink: false,
    },
  },

  // Leaf widget (W2). A row of pricing plans/tiers. Pure HTML + CSS, no runtime.
  // `createDefaultWidget("pricing")` seeds starter plans with fresh unique ids.
  pricing: {
    type: "pricing",
    defaultPlacement: { col: 1, row: 1, colSpan: 12, rowSpan: 5 },
    defaultProps: {
      columns: 3,
      plans: [] as PricingPlan[],
    },
    constraints: {
      minColSpan: 4,
      maxColSpan: 12,
      minRowSpan: 3,
      maxRowSpan: 12,
    },
    capabilities: {
      canHaveBackground: true,
      canAnimate: true,
      canLink: false,
    },
  },

  // Leaf widget (W2). A stack of labelled progress / skill bars. Pure HTML + CSS.
  // `createDefaultWidget("progress")` seeds starter bars with fresh unique ids.
  progress: {
    type: "progress",
    defaultPlacement: { col: 1, row: 1, colSpan: 6, rowSpan: 3 },
    defaultProps: {
      showValue: true,
      items: [] as ProgressItem[],
    },
    constraints: {
      minColSpan: 2,
      maxColSpan: 12,
      minRowSpan: 1,
      maxRowSpan: 10,
    },
    capabilities: {
      canHaveBackground: false,
      canAnimate: true,
      canLink: false,
    },
  },

  // Leaf widget (W2). A two-faced card that flips on hover/focus. Pure CSS 3D.
  flipCard: {
    type: "flipCard",
    defaultPlacement: { col: 1, row: 1, colSpan: 4, rowSpan: 3 },
    defaultProps: {
      frontHeading: "",
      frontText: "",
      backHeading: "",
      backText: "",
      height: 220,
    },
    constraints: {
      minColSpan: 2,
      maxColSpan: 12,
      minRowSpan: 2,
      maxRowSpan: 10,
    },
    capabilities: {
      canHaveBackground: false,
      canAnimate: false,
      canLink: false,
    },
  },

  // Leaf widget (W2). A before/after image slider. SSR static split + a gated
  // runtime/compare.js for dragging.
  imageCompare: {
    type: "imageCompare",
    defaultPlacement: { col: 1, row: 1, colSpan: 6, rowSpan: 4 },
    defaultProps: {
      startPosition: 50,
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
      canLink: false,
    },
  },

  // Leaf widget (W2). A star rating with fractional fill. Pure SVG/CSS, no JS.
  rating: {
    type: "rating",
    defaultPlacement: { col: 1, row: 1, colSpan: 4, rowSpan: 1 },
    defaultProps: {
      value: 4.5,
      max: 5,
      showValue: true,
    },
    constraints: {
      minColSpan: 2,
      maxColSpan: 12,
      minRowSpan: 1,
      maxRowSpan: 3,
    },
    capabilities: {
      canHaveBackground: false,
      canAnimate: true,
      canLink: false,
    },
  },

  // Leaf widget (H3). A card grid of published content entries of a chosen
  // content type. Entry data is injected server-side before render; the renderer
  // is pure + SSR (page 1 works JS-off). No runtime, no library.
  listing: {
    type: "listing",
    defaultPlacement: { col: 1, row: 1, colSpan: 12, rowSpan: 5 },
    defaultProps: {
      limit: 6,
      sort: "newest",
      columns: 3,
    },
    constraints: {
      minColSpan: 4,
      maxColSpan: 12,
      minRowSpan: 3,
      maxRowSpan: 16,
    },
    capabilities: {
      canHaveBackground: true,
      canAnimate: true,
      canLink: false,
    },
  },

  // Leaf widget (F1). A plain HTML contact form posting to an author-configured
  // action (Netlify-Forms compatible). Pure HTML + native validation, no runtime.
  // `createDefaultWidget("form")` seeds starter fields with fresh unique ids.
  form: {
    type: "form",
    defaultPlacement: { col: 1, row: 1, colSpan: 8, rowSpan: 5 },
    defaultProps: {
      method: "post",
      honeypot: true,
      fields: [] as FormField[],
    },
    constraints: {
      minColSpan: 3,
      maxColSpan: 12,
      minRowSpan: 3,
      maxRowSpan: 16,
    },
    capabilities: {
      canHaveBackground: true,
      canAnimate: true,
      canLink: false,
    },
  },

  // Leaf structured widget (X7O-F). Semantic plain-text list. Registry holds
  // an EMPTY-ish placeholder; `createDefaultWidget("list")` seeds starter
  // items with fresh unique ids.
  list: {
    type: "list",
    defaultPlacement: { col: 1, row: 1, colSpan: 6, rowSpan: 3 },
    defaultProps: {
      items: [] as ListItem[],
      kind: "unordered",
      density: "normal",
      markerTone: "default",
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

  // Leaf structured widget (X7O-F). Manual internal-anchor navigation only.
  anchorMenu: {
    type: "anchorMenu",
    defaultPlacement: { col: 1, row: 1, colSpan: 8, rowSpan: 2 },
    defaultProps: {
      title: "",
      items: [] as AnchorMenuItem[],
      layout: "vertical",
      style: "plain",
    },
    constraints: {
      minColSpan: 3,
      maxColSpan: 12,
      minRowSpan: 1,
      maxRowSpan: 8,
    },
    capabilities: {
      canHaveBackground: false,
      canAnimate: false,
      canLink: false,
    },
  },
} as const satisfies WidgetRegistry;
