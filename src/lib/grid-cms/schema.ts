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
  | "video"
  | "embed"
  | "cta"
  | "heading"
  | "text"
  | "button"
  | "divider"
  | "spacer"
  | "icon"
  | "dynamicField"
  | "nav"
  | "cards"
  | "cardsGrid"
  | "componentInstance"
  | "tabs"
  | "accordion"
  | "gallery"
  | "socialLinks"
  | "stats"
  | "logoStrip"
  | "testimonial"
  | "featureList"
  | "faq"
  | "timeline"
  | "map"
  | "table"
  | "badge"
  | "list"
  | "anchorMenu";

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

export type VideoAspectRatio = "16:9" | "4:3" | "1:1" | "9:16" | "auto";

export type VideoWidgetProps = {
  /** Preferred reference to a registered video media asset. */
  mediaAssetId?: string | null;
  /** Optional safe URL fallback. Normalized before rendering. */
  src?: string;
  /** Preferred reference to a registered poster image media asset. */
  posterMediaAssetId?: string | null;
  /** Optional safe URL fallback for the poster image. */
  posterUrl?: string;
  /** Accessible/video title. */
  title?: string;
  controls?: boolean;
  autoplay?: boolean;
  muted?: boolean;
  loop?: boolean;
  playsInline?: boolean;
  aspectRatio?: VideoAspectRatio;
};

export type EmbedProvider = "youtube" | "vimeo";

export type EmbedAspectRatio = "16:9" | "4:3" | "1:1" | "9:16";

export type EmbedWidgetProps = {
  provider?: EmbedProvider;
  /** Author-entered source URL, kept for editing but never emitted as iframe src. */
  url?: string;
  videoId?: string;
  title?: string;
  aspectRatio?: EmbedAspectRatio;
  privacyEnhanced?: boolean;
};

// ---------------------------------------------------------------------------
// Gallery (X7M-B) — leaf media widget: a responsive grid/strip of image
// media assets. NOT a Design Unit and NOT a Container Widget; no lightbox,
// no carousel, no client JS. Nested layouts/RGL keys are never stored here.
// ---------------------------------------------------------------------------

export type GalleryLayout = "grid" | "strip";
export type GalleryColumns = 2 | 3 | 4;
export type GalleryGap = "none" | "sm" | "md" | "lg";
export type GalleryAspectRatio = "1:1" | "4:3" | "3:2" | "16:9" | "auto";

/** One gallery image item. `id` is stable; media is referenced by asset id. */
export type GalleryItem = {
  id: string;
  /** Reference to a registered image media asset. */
  mediaAssetId?: string | null;
  alt?: string;
  caption?: string;
};

export type GalleryWidgetProps = {
  items: GalleryItem[];
  layout?: GalleryLayout;
  columns?: GalleryColumns;
  gap?: GalleryGap;
  aspectRatio?: GalleryAspectRatio;
  showCaptions?: boolean;
};

// ---------------------------------------------------------------------------
// Social Links (X7O-A) — leaf widget: a row/column/grid of curated social /
// contact links. NOT a Design Unit and NOT a Container Widget. No arbitrary
// SVG/HTML, no nested layouts, no raw RGL. Platforms come from a fixed
// allowlist; hrefs are sanitised per-platform before rendering.
// ---------------------------------------------------------------------------

/** Curated allowlist of social/contact platforms. No arbitrary platforms. */
export type SocialLinkPlatform =
  | "website"
  | "email"
  | "phone"
  | "whatsapp"
  | "instagram"
  | "facebook"
  | "youtube"
  | "tiktok"
  | "linkedin"
  | "github";

export type SocialLinkItem = {
  id: string;
  platform: SocialLinkPlatform;
  /** Optional visible label; falls back to the platform display name. */
  label?: string;
  /** Destination. Sanitised per-platform; unsafe values render non-clickable. */
  href: string;
};

export type SocialLinksLayout = "row" | "column" | "grid";
export type SocialLinksSize = "sm" | "md" | "lg";
export type SocialLinksAlign = "start" | "center" | "end";

export type SocialLinksWidgetProps = {
  links: SocialLinkItem[];
  layout?: SocialLinksLayout;
  size?: SocialLinksSize;
  showLabels?: boolean;
  align?: SocialLinksAlign;
};

// ---------------------------------------------------------------------------
// Stats / Counter (X7O-A) — leaf widget: a small grid of static stats. SSR-only
// text values (no client counter JS required). NOT a Design Unit / Container.
// ---------------------------------------------------------------------------

export type StatItem = {
  id: string;
  /** The headline value, e.g. "120", "98%", "1.2k". Rendered as text. */
  value: string;
  label: string;
  suffix?: string;
  prefix?: string;
  description?: string;
};

export type StatsColumns = 2 | 3 | 4;
export type StatsAlign = "start" | "center" | "end";
export type StatsStyle = "plain" | "cards" | "strip";

export type StatsWidgetProps = {
  items: StatItem[];
  columns?: StatsColumns;
  align?: StatsAlign;
  style?: StatsStyle;
  /**
   * Reserved for a future progressive-enhancement count-up. The MVP renderer
   * ALWAYS renders final values as text and ignores this flag, so content is
   * fully visible with zero client JS. Persisted for forward-compatibility.
   */
  animate?: boolean;
};

// ---------------------------------------------------------------------------
// Logo Strip (X7O-B) — leaf widget: a row/grid of partner/supporter/press logos.
// NOT a Design Unit / Container Widget. No nested layouts, no raw RGL. Logos
// reference image media assets (preferred) or a safe http(s) image URL; optional
// per-logo link is safe http(s) only. No SVG upload, no carousel, no client JS.
// ---------------------------------------------------------------------------

export type LogoStripLayout = "row" | "grid";
export type LogoStripColumns = 3 | 4 | 5 | 6;
export type LogoStripLogoSize = "sm" | "md" | "lg";
export type LogoStripAlign = "start" | "center" | "end";

export type LogoStripItem = {
  id: string;
  name: string;
  /** Preferred reference to a registered image media asset. */
  mediaAssetId?: string | null;
  /** Optional safe http(s) image URL fallback. */
  imageUrl?: string;
  /** Optional safe http(s) link. */
  href?: string;
};

export type LogoStripWidgetProps = {
  items: LogoStripItem[];
  layout?: LogoStripLayout;
  columns?: LogoStripColumns;
  logoSize?: LogoStripLogoSize;
  grayscale?: boolean;
  showNames?: boolean;
  align?: LogoStripAlign;
};

// ---------------------------------------------------------------------------
// Testimonial (X7O-B) — leaf widget: a single static quote block. NOT a rotating
// carousel and NOT a list. Optional avatar references an image media asset
// (preferred) or a safe http(s) URL. Plain-string fields escaped by React; no
// raw HTML, no rating schema, no Content Engine binding, no client JS.
// ---------------------------------------------------------------------------

export type TestimonialVariant = "quote" | "card" | "spotlight";
export type TestimonialAlign = "start" | "center" | "end";

export type TestimonialWidgetProps = {
  quote: string;
  authorName?: string;
  authorRole?: string;
  /** Preferred reference to a registered image media asset (avatar). */
  mediaAssetId?: string | null;
  /** Optional safe http(s) avatar URL fallback. */
  imageUrl?: string;
  variant?: TestimonialVariant;
  align?: TestimonialAlign;
  showQuoteMark?: boolean;
};

// ---------------------------------------------------------------------------
// Feature List (X7O-C) — leaf widget: a structured list/grid of benefits or
// principles (icon/number/check + title + text). NOT a Design Unit / Container
// Widget; no media, no nested widgets, no raw RGL. Icons come ONLY from the
// curated icon allowlist (`icon` is validated against it; unknown ids drop).
// ---------------------------------------------------------------------------

export type FeatureListLayout = "list" | "grid";
export type FeatureListIconStyle = "none" | "icon" | "number" | "check";
export type FeatureListColumns = 1 | 2 | 3;

export type FeatureListItem = {
  id: string;
  title: string;
  text?: string;
  /** Curated icon id (validated against the icon allowlist). Used when
   *  `iconStyle: "icon"`; unknown ids are dropped during normalization. */
  icon?: string;
};

export type FeatureListWidgetProps = {
  items: FeatureListItem[];
  layout?: FeatureListLayout;
  columns?: FeatureListColumns;
  iconStyle?: FeatureListIconStyle;
  align?: "start" | "center";
};

// ---------------------------------------------------------------------------
// FAQ (X7O-C) — leaf widget: structured question/answer items rendered as native
// <details>/<summary> (like the Accordion public renderer) but stored directly in
// props. NOT the Accordion Container Widget — no nested layouts/sections, no raw
// RGL, no rich nested widgets. Answers are plain text (line breaks preserved).
// ---------------------------------------------------------------------------

export type FaqBehavior = "multiple" | "single";
export type FaqStyle = "plain" | "cards";

export type FaqItem = {
  id: string;
  question: string;
  answer: string;
  initiallyOpen?: boolean;
};

export type FaqWidgetProps = {
  items: FaqItem[];
  behavior?: FaqBehavior;
  style?: FaqStyle;
};

// ---------------------------------------------------------------------------
// Timeline / Process (X7O-D) — leaf widget: an ordered sequence of steps /
// milestones / events (marker + title + optional text + optional meta). NOT a
// Design Unit / Container Widget; no media, no nested widgets, no raw RGL. Icons
// come ONLY from the curated icon allowlist (unknown ids drop).
// ---------------------------------------------------------------------------

export type TimelineLayout = "vertical" | "horizontal";
export type TimelineMarkerStyle = "number" | "dot" | "icon";
export type TimelineAlign = "start" | "center";

export type TimelineItem = {
  id: string;
  title: string;
  text?: string;
  /** Short optional label/date/stage. */
  meta?: string;
  /** Curated icon id (validated against the allowlist). Used when
   *  `markerStyle: "icon"`; unknown ids are dropped during normalization. */
  icon?: string;
};

export type TimelineWidgetProps = {
  items: TimelineItem[];
  layout?: TimelineLayout;
  markerStyle?: TimelineMarkerStyle;
  align?: TimelineAlign;
};

// ---------------------------------------------------------------------------
// Map (X7O-D) — leaf widget: a safe embedded map. The iframe `src` is accepted
// ONLY through a strict provider host/path allowlist (`sanitizeMapEmbedUrl`);
// raw <iframe> input and dangerous schemes are rejected, falling back to a safe
// placeholder. NOT a Design Unit / Container Widget; no scripts, no SDK.
// ---------------------------------------------------------------------------

export type MapProvider = "googleMaps" | "openStreetMap";
export type MapAspectRatio = "16:9" | "4:3" | "1:1";

export type MapWidgetProps = {
  provider?: MapProvider;
  /** Author-entered embed URL. Validated against the allowlist before render. */
  embedUrl?: string;
  title?: string;
  aspectRatio?: MapAspectRatio;
};

// ---------------------------------------------------------------------------
// Table (X7O-E) - leaf structured widget: a simple semantic text table.
// NOT a Design Unit / Container Widget; no rich text, no sorting/filtering,
// no formulas/imports, no merged cells, no raw HTML.
// ---------------------------------------------------------------------------

export type TableAlign = "start" | "center" | "end";
export type TableDensity = "compact" | "normal" | "spacious";
export type TableStyle = "plain" | "striped" | "bordered";

export type TableCell = {
  id: string;
  text: string;
};

export type TableRow = {
  id: string;
  cells: TableCell[];
};

export type TableWidgetProps = {
  caption?: string;
  headers: TableCell[];
  rows: TableRow[];
  style?: TableStyle;
  density?: TableDensity;
  align?: TableAlign;
  firstColumnHeader?: boolean;
};

// ---------------------------------------------------------------------------
// Badge / Label (X7O-E) - leaf widget: a small token-styled text label.
// Plain text only; no icon, no link, no arbitrary colors, no raw HTML.
// ---------------------------------------------------------------------------

export type BadgeVariant = "solid" | "soft" | "outline";
export type BadgeTone =
  | "default"
  | "brand"
  | "success"
  | "warning"
  | "danger"
  | "muted";
export type BadgeSize = "sm" | "md" | "lg";

export type BadgeWidgetProps = {
  text: string;
  variant?: BadgeVariant;
  tone?: BadgeTone;
  size?: BadgeSize;
};

// ---------------------------------------------------------------------------
// List (X7O-F) - leaf structured widget: a semantic plain-text list.
// NOT a Design Unit / Container Widget; no nested lists, rich text, links,
// raw HTML, markdown parsing, or arbitrary icons.
// ---------------------------------------------------------------------------

export type ListKind = "unordered" | "ordered" | "check";
export type ListDensity = "compact" | "normal" | "spacious";
export type ListMarkerTone =
  | "default"
  | "brand"
  | "success"
  | "warning"
  | "muted";

export type ListItem = {
  id: string;
  text: string;
};

export type ListWidgetProps = {
  items: ListItem[];
  kind?: ListKind;
  density?: ListDensity;
  markerTone?: ListMarkerTone;
};

// ---------------------------------------------------------------------------
// Anchor Menu (X7O-F) - leaf widget: manual internal-anchor navigation.
// NOT a Design Unit / Container Widget; no auto page scanning, external URLs,
// scripts, raw HTML, or dynamic TOC generation.
// ---------------------------------------------------------------------------

export type AnchorMenuLayout = "vertical" | "horizontal";
export type AnchorMenuStyle = "plain" | "pills" | "boxed";

export type AnchorMenuItem = {
  id: string;
  label: string;
  /** Stored without "#"; normalized with normalizeSectionAnchorId. */
  anchorId: string;
};

export type AnchorMenuWidgetProps = {
  title?: string;
  items: AnchorMenuItem[];
  layout?: AnchorMenuLayout;
  style?: AnchorMenuStyle;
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

export type DividerWidgetProps = {
  orientation?: "horizontal" | "vertical";
  thickness?: "thin" | "medium" | "thick";
  style?: "solid" | "dashed" | "dotted";
  tone?: "muted" | "primary" | "accent" | "text";
  label?: string;
  decorative?: boolean;
};

export type SpacerWidgetProps = {
  /**
   * @deprecated X7K-Fix — Spacer height is now driven by the widget's grid frame
   * (rowSpan), not by a token size. This field is retained ONLY for backward
   * compatibility with previously-saved spacers; it is ignored at render time
   * and is no longer exposed in the inspector. Do not add new readers of it.
   */
  size?: "xs" | "sm" | "md" | "lg" | "xl" | "2xl";
};

export type IconWidgetProps = {
  icon?:
    | "arrowRight"
    | "arrowLeft"
    | "check"
    | "plus"
    | "externalLink"
    | "mail"
    | "phone"
    | "mapPin"
    | "play"
    | "star"
    | "heart"
    | "users"
    | "lightbulb"
    | "bookOpen"
    | "image"
    | "calendar"
    | "home"
    | "menu"
    | "search"
    | "chevronDown"
    | "chevronUp"
    | "chevronRight"
    | "chevronLeft"
    | "globe";
  size?: "sm" | "md" | "lg" | "xl";
  tone?: "muted" | "text" | "primary" | "accent";
  decorative?: boolean;
  label?: string;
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

// ---------------------------------------------------------------------------
// CardsGrid (X7N-C) - local Container Widget: editable card slots
// ---------------------------------------------------------------------------

export type CardsGridColumns = 2 | 3 | 4;
export type CardsGridGap = "sm" | "md" | "lg";
export type CardsGridCardAspect = "auto" | "equal";

/**
 * How a `cardsGrid` card slot stores its content (X7N-E).
 *
 * - `"local"`      — the card owns editable local `sections` (the X7N-C model).
 * - `"linkedCard"` — the card references a published `category: "card"` reusable
 *   component by `componentId`. Its content is edited at the Card source, never
 *   locally. This is the ONLY nested linked-component case enabled in the
 *   platform; generic nested `componentInstance` remains disabled everywhere.
 */
export type CardsGridCardMode = "local" | "linkedCard";

/**
 * One card inside a `cardsGrid` Container Widget.
 *
 * Additive dual-mode model (X7N-E):
 *   - A card with no `mode` (legacy X7N-C data) is treated as `"local"`.
 *   - `"local"` cards use `sections` (MVP: exactly one). `componentId` is unset.
 *   - `"linkedCard"` cards use `componentId` (a published Card source) and carry
 *     no editable local `sections` — normalization clears them so the linked
 *     source is the single content of truth.
 *
 * `sections` stays a required `GridSection[]` (empty for linked cards) so the
 * persisted shape never breaks older readers.
 */
export type CardsGridCard = {
  id: string;
  title?: string;
  /** Storage mode. Absent ⇒ legacy local card. */
  mode?: CardsGridCardMode;
  /** Local-mode content. Empty array for linked cards. */
  sections: GridSection[];
  /** linkedCard-mode source. A published `category: "card"` component id. */
  componentId?: string;
};

/**
 * Props for the `cardsGrid` local Container Widget.
 *
 * Distinct from the legacy flat `cards` widget. Local cards allow only the
 * restricted nested leaf palette (no componentInstance, nested containers,
 * dynamic fields, or media widgets beyond image). Linked cards reference a
 * published Card design unit under graph-aware validation (X7N-E).
 */
export type CardsGridWidgetProps = {
  cards: CardsGridCard[];
  columns?: CardsGridColumns;
  gap?: CardsGridGap;
  cardAspect?: CardsGridCardAspect;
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

// ---------------------------------------------------------------------------
// Container widgets (X7L-B) — nested editable layouts inside one host widget
// ---------------------------------------------------------------------------

/**
 * One panel inside a Container Widget (Tabs today; Accordion next).
 *
 * A panel owns its own internal canonical layout: an array of `GridSection`
 * objects using the EXACT same schema as top-level sections (settings +
 * responsive `layouts` + `widgets`), scoped inside the host widget's props.
 *
 * X7L-B MVP constraint: exactly ONE section per panel. The field is typed as an
 * array so a panel can grow to multiple sections later with no shape change.
 * IDs (panel id, nested section ids, nested widget ids) are stable and unique;
 * nested widget ids are kept globally unique across the host layout so
 * duplication can regenerate them safely.
 *
 * Nested content lives entirely here in `widget.props` — there is no separate
 * table, route, or migration. The public renderer renders `sections` through
 * the same RGL-free `SectionRenderer` used for top-level sections.
 */
export type ContainerPanel = {
  /** Stable unique panel id. */
  id: string;
  /** Author-facing panel/tab title. */
  title: string;
  /** Nested canonical layout. MVP: exactly one section. */
  sections: GridSection[];
};

/**
 * Props for the `tabs` Container Widget.
 *
 * `panels` holds the tab panels (>= 1). `activePanelId` is an authoring hint and
 * the public default-selected tab; it must reference an existing panel or the
 * renderer falls back to the first panel. No raw RGL fields are ever stored.
 */
export type TabsWidgetProps = {
  /** Editor/default-open selected panel; falls back to first panel if invalid. */
  activePanelId?: string;
  /** Tab panels, each with its own nested canonical layout. */
  panels: ContainerPanel[];
};

/** Accordion open behavior. "multiple" = independent panels; "single" = one open. */
export type AccordionBehavior = "single" | "multiple";

/**
 * An accordion panel — a `ContainerPanel` plus an optional `initiallyOpen` flag
 * mapped to the native `<details open>` attribute by the public renderer.
 */
export type AccordionPanel = ContainerPanel & {
  initiallyOpen?: boolean;
};

/**
 * Props for the `accordion` Container Widget (X7L-C). Reuses `ContainerPanel`
 * (via `AccordionPanel`); each panel holds its own nested canonical layout.
 * `behavior` defaults to "multiple". No raw RGL fields are ever stored.
 */
export type AccordionWidgetProps = {
  behavior?: AccordionBehavior;
  panels: AccordionPanel[];
};

/**
 * Maps every WidgetType to its specific props shape.
 * Used to make WidgetInstance generic and type-safe.
 */
export type WidgetPropsByType = {
  hero: HeroWidgetProps;
  richText: RichTextWidgetProps;
  image: ImageWidgetProps;
  video: VideoWidgetProps;
  embed: EmbedWidgetProps;
  cta: CtaWidgetProps;
  heading: HeadingWidgetProps;
  text: TextWidgetProps;
  button: ButtonWidgetProps;
  divider: DividerWidgetProps;
  spacer: SpacerWidgetProps;
  icon: IconWidgetProps;
  dynamicField: DynamicFieldWidgetProps;
  nav: NavWidgetProps;
  cards: CardsWidgetProps;
  cardsGrid: CardsGridWidgetProps;
  componentInstance: ComponentInstanceWidgetProps;
  tabs: TabsWidgetProps;
  accordion: AccordionWidgetProps;
  gallery: GalleryWidgetProps;
  socialLinks: SocialLinksWidgetProps;
  stats: StatsWidgetProps;
  logoStrip: LogoStripWidgetProps;
  testimonial: TestimonialWidgetProps;
  featureList: FeatureListWidgetProps;
  faq: FaqWidgetProps;
  timeline: TimelineWidgetProps;
  map: MapWidgetProps;
  table: TableWidgetProps;
  badge: BadgeWidgetProps;
  list: ListWidgetProps;
  anchorMenu: AnchorMenuWidgetProps;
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
