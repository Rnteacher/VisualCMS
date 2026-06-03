/**
 * Internal grid layout schema — library-agnostic.
 *
 * This is the canonical data model stored in the database and used by the
 * public renderer. It must not reference React Grid Layout or any other
 * editor-only library. If a visual editor is used, it must adapt to/from
 * this schema via an adapter layer.
 */

import type { DesignAdvanced, DesignStyle } from "./design-style";

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------

/** Named breakpoints used for responsive layouts. */
export type BreakpointName = "desktop" | "tablet" | "mobile";

/** All supported widget types in the MVP widget registry. */
export type WidgetType =
  | "hero"
  | "richText"
  | "image"
  | "cta"
  | "heading"
  | "text"
  | "button"
  | "dynamicField"
  | "nav"
  | "cards"
  | "componentInstance";

// ---------------------------------------------------------------------------
// Section settings
// ---------------------------------------------------------------------------

/**
 * Layout and visual settings that apply to an entire grid section.
 * Uses semantic tokens rather than raw pixel values so the renderer can
 * map them to Tailwind classes or CSS variables.
 */
export type GridSectionSettings = {
  /** Constrains the inner content width of this section. */
  maxWidth: "narrow" | "normal" | "wide" | "full";
  /** Background style token. */
  background: "default" | "muted" | "dark" | "brand";
  /** Vertical padding token (top and bottom). */
  paddingY: "none" | "sm" | "md" | "lg" | "xl";
  /** Horizontal padding token (left and right). */
  paddingX?: "none" | "sm" | "md" | "lg" | "xl";
  /**
   * Optional HTML `id` attribute for this section, enabling anchor navigation
   * (e.g. a nav link with `href="#manifesto"` scrolls to the section with
   * `anchorId="manifesto"`).
   *
   * Must contain only letters, digits, hyphens, or underscores.
   * Leading `#` and unsafe characters are stripped by
   * `normalizeSectionAnchorId` before the id is emitted in the public renderer.
   *
   * Generic — not hard-coded to any specific Chamama section name.
   * Existing layouts without this field render unchanged.
   */
  anchorId?: string;
};

// ---------------------------------------------------------------------------
// Responsive grid placement
// ---------------------------------------------------------------------------

/**
 * Describes where one widget sits in the grid at a single breakpoint.
 *
 * Uses library-agnostic names (col/row/colSpan/rowSpan) instead of the
 * React Grid Layout convention (x/y/w/h). An adapter layer converts between
 * the two when the visual editor is active.
 */
export type WidgetPlacement = {
  /** The widget this placement belongs to. */
  widgetId: string;
  /** 1-based column start position. */
  col: number;
  /** 1-based row start position. */
  row: number;
  /** Number of columns this widget spans. */
  colSpan: number;
  /** Number of rows this widget spans. */
  rowSpan: number;
};

/**
 * All breakpoint-specific placement overrides for every widget in a section.
 * A missing breakpoint key means the renderer should fall back to the next
 * larger breakpoint (desktop → tablet → mobile).
 */
export type ResponsiveGridLayouts = {
  [B in BreakpointName]?: WidgetPlacement[];
};

// ---------------------------------------------------------------------------
// Widget props — one type per WidgetType
// ---------------------------------------------------------------------------

export type HeroWidgetProps = {
  heading: string;
  subheading: string;
  ctaLabel: string;
  ctaHref: string;
  backgroundImageUrl: string | null;
  /** 0–1 overlay opacity applied over the background image. */
  overlayOpacity: number;
  /**
   * Optional reference to a registered media asset.
   * When present and the asset can be resolved, the renderer prefers the
   * asset's URL over `backgroundImageUrl`.  Raw URL fallback is preserved.
   * Additive — existing layouts without this field continue to work unchanged.
   */
  backgroundMediaAssetId?: string | null;
};

export type RichTextWidgetProps = {
  /** Sanitised HTML string produced by a rich-text editor. */
  html: string;
};

export type ImageWidgetProps = {
  src: string;
  alt: string;
  caption: string | null;
  aspectRatio: "auto" | "1/1" | "4/3" | "16/9" | "3/2";
  objectFit: "cover" | "contain";
  /**
   * Optional reference to a registered media asset.
   * When present and the asset can be resolved, the renderer prefers the
   * asset's URL over `src`.  Raw URL fallback is preserved.
   * Additive — existing layouts without this field continue to work unchanged.
   */
  mediaAssetId?: string | null;
};

export type CtaWidgetProps = {
  heading: string;
  body: string;
  buttonLabel: string;
  buttonHref: string;
  align: "start" | "center" | "end";
};

export type HeadingWidgetProps = {
  text: string;
  level: "h1" | "h2" | "h3" | "h4";
};

export type TextWidgetProps = {
  text: string;
};

export type ButtonWidgetProps = {
  label: string;
  href: string;
  variant?: "primary" | "secondary" | "accent";
};

/**
 * A single item in a `cards` widget.
 *
 * All fields except `title` are optional so authors can compose minimal cards
 * (title-only) or richly-composed cards with image, body text, and a CTA link.
 */
export type CardsWidgetItem = {
  /** Required visible title for this card. */
  title: string;
  /** Optional short body text below the title. */
  text?: string;
  /** Optional link destination. Sanitised by safeCardHref before rendering. */
  href?: string;
  /** Optional CTA label. Falls back to a generic locale string when omitted. */
  linkLabel?: string;
  /**
   * Optional raw image URL.
   * Used as a fallback when `mediaAssetId` is absent or cannot be resolved.
   */
  imageUrl?: string;
  /**
   * Optional reference to a registered media asset.
   * When present and the asset can be resolved, the renderer prefers the
   * asset's URL over `imageUrl`. Raw URL fallback is preserved.
   * Additive — existing layouts without this field continue to work unchanged.
   */
  mediaAssetId?: string | null;
};

/**
 * Props for the `cards` atomic widget.
 *
 * Renders a responsive grid of static cards.  Cards are authored manually in
 * the inspector — there is no dynamic data source or Content Engine binding.
 *
 * MVP limitations:
 *   - Max 6 cards (enforced by the inspector).
 *   - No per-card design controls.
 *   - No drag-reorder UI.
 */
export type CardsWidgetProps = {
  /** Optional section heading rendered above the cards grid. */
  title?: string;
  /** Optional one-line intro text rendered below the section heading. */
  intro?: string;
  /** Number of columns on large (desktop) breakpoints. Clamped to 2–4. */
  columns?: 2 | 3 | 4;
  /** The card items. Filtered to non-empty titles before rendering. */
  items?: CardsWidgetItem[];
};

/**
 * Props for the `nav` atomic widget.
 *
 * Renders a simple horizontal site-navigation bar with an optional title and
 * a flat list of links.  This is a plain widget in the page grid — there is
 * no global navigation system, DB backing, or auto-sync across pages.
 *
 * Limitations (MVP):
 *   - "horizontal" layout only (single row of links)
 *   - No nested dropdowns
 *   - No active-route detection
 *   - No logo/media asset
 *   - No hamburger / mobile collapse
 *   - Links are capped at 6 by the inspector
 */
export type NavWidgetProps = {
  /** Site name or short label displayed as the nav "logo". */
  title?: string;
  /** Flat list of navigation links.  Max 6 enforced by the inspector. */
  links?: Array<{ label: string; href: string }>;
  /** Layout variant.  Only "horizontal" is supported in the MVP. */
  layout?: "horizontal";
};

/**
 * Props for the `componentInstance` widget.
 *
 * A component instance places a reusable component SOURCE into a page as a
 * single, read-only outer grid item. The host page holds only this reference
 * (`componentId`); the actual inner layout is resolved from the
 * `reusable_components` table at render time.
 *
 * Phase X3 scope (MVP):
 *   - No overrides.
 *   - No version pinning (always renders the current source).
 *   - Inner widgets are NOT editable from the host page.
 *   - The component editor route is deferred to Phase X4.
 *
 * `label` is an optional author-supplied display name shown in the editor canvas
 * and inspector as a fallback when the referenced component cannot be resolved.
 * It is NOT rendered publicly.
 */
export type ComponentInstanceWidgetProps = {
  /** UUID of the `reusable_components` row to render. */
  componentId?: string;
  /** Optional editor-only label for display in the canvas / inspector. */
  label?: string;
};

/**
 * Props for the `dynamicField` atomic widget.
 *
 * The field connection lives in `content_template_bindings` (propPath="value").
 * `value` is injected by the server-side resolver before render — authors do
 * not edit it directly.  Only `fallbackText` and `display` are author-editable.
 */
export type DynamicFieldWidgetProps = {
  /** Shown when no resolved value is available. */
  fallbackText?: string;
  /** Rendering mode. Currently only "plain" is supported. */
  display?: "plain";
  /**
   * Resolver output — patched by the server-side binding resolver before
   * render. Never authored directly. Not stored in layout JSON for new widgets;
   * only present in the resolved (in-memory) layout snapshot.
   */
  value?: string;
};

/**
 * Maps every WidgetType to its specific props shape.
 * Used to make WidgetInstance generic and type-safe.
 */
export type WidgetPropsByType = {
  hero: HeroWidgetProps;
  richText: RichTextWidgetProps;
  image: ImageWidgetProps;
  cta: CtaWidgetProps;
  heading: HeadingWidgetProps;
  text: TextWidgetProps;
  button: ButtonWidgetProps;
  dynamicField: DynamicFieldWidgetProps;
  nav: NavWidgetProps;
  cards: CardsWidgetProps;
  componentInstance: ComponentInstanceWidgetProps;
};

// ---------------------------------------------------------------------------
// Widget instance
// ---------------------------------------------------------------------------

/**
 * A single widget placed inside a section. Carries identity, type, and props.
 * Placement data lives separately in `GridSection.layouts` so it can vary per
 * breakpoint without duplicating the widget record.
 */
export type WidgetInstance<TType extends WidgetType = WidgetType> = {
  id: string;
  type: TType;
  props: WidgetPropsByType[TType];
  /**
   * Optional token-first visual styling. Absent means legacy/default rendering.
   */
  style?: DesignStyle;
  /**
   * Optional behavior/technical attributes. Absent means legacy/default behavior.
   */
  advanced?: DesignAdvanced;
};

// ---------------------------------------------------------------------------
// Section
// ---------------------------------------------------------------------------

/**
 * A grid section is the primary layout container inside a page.
 * It holds settings that apply to the whole section, a responsive placement
 * map for its widgets, and the widget instances themselves.
 */
export type GridSection = {
  id: string;
  type: "gridSection";
  settings: GridSectionSettings;
  /** Responsive placement map. Keys are breakpoints; values are arrays of
   *  WidgetPlacement — one entry per widget in this section. */
  layouts: ResponsiveGridLayouts;
  /** All widget instances that belong to this section. */
  widgets: WidgetInstance[];
};

// ---------------------------------------------------------------------------
// Page layout (root)
// ---------------------------------------------------------------------------

/**
 * The top-level layout object stored in the `pages.layout` JSONB column.
 *
 * `version` must be `1` for this shape. If the schema evolves, bump the
 * version and write a migration/normalizer so old layouts still load.
 */
export type GridPageLayout = {
  version: 1;
  sections: GridSection[];
};
