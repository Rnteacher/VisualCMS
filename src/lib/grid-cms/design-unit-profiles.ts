/**
 * design-unit-profiles — Phase X7B
 *
 * Pure config foundation for *typed* design units. Every editable unit opens in
 * the SAME editor (`DesignUnitVisualEditor`); a profile describes the per-kind
 * differences: canvas, allowed widgets, settings groups, and the create preset.
 *
 * This module is pure data + pure lookups only:
 *   - no React, no DB, no `server-only`, no editor imports.
 *   - it does NOT create routes, tables, or records.
 *
 * Active today: `page`, `component`. The other kinds (`header`, `footer`,
 * `form`, `template`) exist as *future* profile definitions only — they are
 * `active: false`, have no active create preset, and must not be wired to real
 * creation until their own phase. Actual per-kind canvas *resizing* is deferred
 * to X7C; `canvas.suggested*` values here are advisory config, not enforced.
 */

import type { WidgetType } from "./schema";
import { widgetRegistry } from "./widgets";

// ---------------------------------------------------------------------------
// Kinds
// ---------------------------------------------------------------------------

export type DesignUnitKind =
  | "page"
  | "component"
  | "header"
  | "footer"
  | "hero"
  | "cta"
  | "card"
  | "form"
  | "template";

// ---------------------------------------------------------------------------
// Canvas profile
// ---------------------------------------------------------------------------

export type DesignUnitCanvasProfileId =
  | "page-full"
  | "component-auto"
  | "header-wide-short"
  | "footer-wide"
  | "hero-band"
  | "cta-band"
  | "card-tile"
  | "form-narrow"
  | "section-wide";

export type BreakpointMode = "desktop" | "tablet" | "mobile";

export type DesignUnitCanvasProfile = {
  id: DesignUnitCanvasProfileId;
  /** Key into `he.admin.designUnits.canvasLabels` — resolved in the UI layer. */
  labelKey: string;
  /** Short English description (developer-facing; not user UI text). */
  description: string;
  /**
   * "device-frames" = page-style multi-breakpoint device frames (today's
   * editor). "flow" = auto-height single-flow surface (future).
   */
  frame: "device-frames" | "flow";
  defaultBreakpoint: BreakpointMode;
  allowedBreakpoints: BreakpointMode[];
  /** Advisory only — NOT enforced yet (canvas sizing deferred to X7C). */
  suggestedMaxWidthPx: number | null;
  /** Advisory only — NOT enforced yet. */
  suggestedMinHeightPx: number | null;
};

// ---------------------------------------------------------------------------
// Settings groups
// ---------------------------------------------------------------------------

export type DesignUnitSettingsGroup =
  | "pageMetadata"
  | "seo"
  | "template"
  | "componentMetadata"
  | "assignment"
  | "submission"
  | "templateBinding";

// ---------------------------------------------------------------------------
// Create preset
// ---------------------------------------------------------------------------

export type DesignUnitCreatePreset =
  | { active: true; method: "POST"; createUrl: string }
  | { active: false };

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

export type DesignUnitProfile = {
  kind: DesignUnitKind;
  /** Usable today when true; inactive kinds stay future-only. */
  active: boolean;
  canvas: DesignUnitCanvasProfile;
  /** Palette widgets allowed for this unit. Always registry-valid. */
  allowedWidgetTypes: WidgetType[];
  /** Requires a recursion/depth guard; stays off until that guard exists. */
  allowLinkedComponentInsertion: boolean;
  settingsGroups: DesignUnitSettingsGroup[];
  create: DesignUnitCreatePreset;
};

export type ReusableComponentDesignUnitKind =
  | "component"
  | "header"
  | "footer"
  | "hero"
  | "cta"
  | "card";

// ---------------------------------------------------------------------------
// Widget sets
// ---------------------------------------------------------------------------

const ALL_WIDGET_TYPES = Object.keys(widgetRegistry) as WidgetType[];

/**
 * Standard authoring palette = every registered widget except the generic
 * `componentInstance` (which is never a palette tile — it is inserted by
 * dragging real linked-component tiles). Derived from the registry so it can
 * never drift to an unregistered type.
 */
// Form v2 (Phase F): `formContainer` is now an insertable palette tile (a Form
// container). `formField` is NEVER a top-level tile — it is insertable ONLY from
// the form's nested palette (field-containment policy in form-v2.ts).
const FORM_V2_PALETTE_EXCLUDED: WidgetType[] = ["formField"];

const STANDARD_PALETTE_WIDGETS: WidgetType[] = ALL_WIDGET_TYPES.filter(
  (type) => type !== "componentInstance" && !FORM_V2_PALETTE_EXCLUDED.includes(type),
);

// ---------------------------------------------------------------------------
// Canvas presets
// ---------------------------------------------------------------------------

const CANVAS_PROFILES: Record<
  DesignUnitCanvasProfileId,
  DesignUnitCanvasProfile
> = {
  "page-full": {
    id: "page-full",
    labelKey: "page",
    description: "Full page canvas with desktop / tablet / mobile frames.",
    frame: "device-frames",
    defaultBreakpoint: "desktop",
    allowedBreakpoints: ["desktop", "tablet", "mobile"],
    suggestedMaxWidthPx: null,
    suggestedMinHeightPx: null,
  },
  "component-auto": {
    id: "component-auto",
    labelKey: "component",
    description: "Flexible reusable-component canvas — narrower than a full page.",
    frame: "device-frames",
    defaultBreakpoint: "desktop",
    allowedBreakpoints: ["desktop", "tablet", "mobile"],
    // Capped (vs page-full's unconstrained) so the desktop component canvas
    // reads as a component surface, not a full page. Enforced by X7C.
    suggestedMaxWidthPx: 880,
    suggestedMinHeightPx: 320,
  },
  "header-wide-short": {
    id: "header-wide-short",
    labelKey: "header",
    description: "Wide, short canvas suited to a top navigation bar.",
    frame: "device-frames",
    defaultBreakpoint: "desktop",
    allowedBreakpoints: ["desktop", "tablet", "mobile"],
    suggestedMaxWidthPx: null,
    suggestedMinHeightPx: 88,
  },
  "footer-wide": {
    id: "footer-wide",
    labelKey: "footer",
    description: "Wide, taller canvas suited to a multi-column footer.",
    frame: "device-frames",
    defaultBreakpoint: "desktop",
    allowedBreakpoints: ["desktop", "tablet", "mobile"],
    suggestedMaxWidthPx: null,
    suggestedMinHeightPx: 240,
  },
  "hero-band": {
    id: "hero-band",
    labelKey: "hero",
    description: "Wide, tall hero band — wider than a component, taller than a footer.",
    frame: "device-frames",
    defaultBreakpoint: "desktop",
    allowedBreakpoints: ["desktop", "tablet", "mobile"],
    // Wide but capped (distinct from the full-width header/footer and the
    // narrower 880px component canvas); taller than the footer's 240px min.
    suggestedMaxWidthPx: 1280,
    suggestedMinHeightPx: 360,
  },
  "cta-band": {
    id: "cta-band",
    labelKey: "cta",
    description: "Compact call-to-action band — shorter than hero, wider than component.",
    frame: "device-frames",
    defaultBreakpoint: "desktop",
    allowedBreakpoints: ["desktop", "tablet", "mobile"],
    suggestedMaxWidthPx: 1120,
    suggestedMinHeightPx: 240,
  },
  "card-tile": {
    id: "card-tile",
    labelKey: "card",
    description: "Narrow reusable card source canvas for future CardsGrid linkage.",
    frame: "device-frames",
    defaultBreakpoint: "desktop",
    allowedBreakpoints: ["desktop", "tablet", "mobile"],
    suggestedMaxWidthPx: 420,
    suggestedMinHeightPx: 260,
  },
  "form-narrow": {
    id: "form-narrow",
    labelKey: "form",
    description: "Narrow centered canvas suited to a single form.",
    frame: "flow",
    defaultBreakpoint: "desktop",
    allowedBreakpoints: ["desktop", "mobile"],
    suggestedMaxWidthPx: 560,
    suggestedMinHeightPx: null,
  },
  "section-wide": {
    id: "section-wide",
    labelKey: "section",
    description: "Wide single-section canvas.",
    frame: "device-frames",
    defaultBreakpoint: "desktop",
    allowedBreakpoints: ["desktop", "tablet", "mobile"],
    suggestedMaxWidthPx: null,
    suggestedMinHeightPx: null,
  },
};

// ---------------------------------------------------------------------------
// Profiles
// ---------------------------------------------------------------------------

const PROFILES: Record<DesignUnitKind, DesignUnitProfile> = {
  page: {
    kind: "page",
    active: true,
    canvas: CANVAS_PROFILES["page-full"],
    allowedWidgetTypes: STANDARD_PALETTE_WIDGETS,
    allowLinkedComponentInsertion: true,
    settingsGroups: ["pageMetadata", "seo", "template"],
    create: { active: true, method: "POST", createUrl: "/admin/pages/create" },
  },
  component: {
    kind: "component",
    active: true,
    canvas: CANVAS_PROFILES["component-auto"],
    allowedWidgetTypes: STANDARD_PALETTE_WIDGETS,
    // No recursion guard yet → keep nested linked-component insertion off.
    allowLinkedComponentInsertion: false,
    settingsGroups: ["componentMetadata"],
    create: {
      active: true,
      method: "POST",
      createUrl: "/admin/components/create",
    },
  },

  // ---- Reusable-component-backed units ------------------------------------
  header: {
    kind: "header",
    active: true,
    canvas: CANVAS_PROFILES["header-wide-short"],
    allowedWidgetTypes: ["nav", "image", "text", "button", "heading", "icon"],
    allowLinkedComponentInsertion: false,
    settingsGroups: ["componentMetadata", "assignment"],
    create: {
      active: true,
      method: "POST",
      createUrl: "/admin/components/create?kind=header",
    },
  },
  footer: {
    kind: "footer",
    active: true,
    canvas: CANVAS_PROFILES["footer-wide"],
    allowedWidgetTypes: [
      "nav",
      "text",
      "richText",
      "image",
      "button",
      "heading",
      "divider",
      "spacer",
      "icon",
      // X7O-A: Social Links is compact + safe in a footer. Stats is excluded
      // (footers rarely carry stat blocks; keep this phase conservative).
      "socialLinks",
      // X7O-E: Badge is a compact token-based label and is safe in footer
      // chrome. Table is excluded from footer/header/restricted profiles.
      "badge",
      // X7O-F: Plain text lists are acceptable for footer link/text groups.
      // Anchor menus are page navigation and stay excluded from footer chrome.
      "list",
    ],
    allowLinkedComponentInsertion: false,
    settingsGroups: ["componentMetadata", "assignment"],
    create: {
      active: true,
      method: "POST",
      createUrl: "/admin/components/create?kind=footer",
    },
  },

  hero: {
    kind: "hero",
    active: true,
    canvas: CANVAS_PROFILES["hero-band"],
    // Hero is composed from primitive widgets — no monolithic `hero` widget,
    // no componentInstance (palette is profile-limited, never includes it).
    allowedWidgetTypes: [
      "heading",
      "text",
      "richText",
      "image",
      "button",
      "spacer",
      "icon",
    ],
    // No recursion guard yet → a Hero may not contain linked components.
    allowLinkedComponentInsertion: false,
    // Hero is inserted into pages as a linked componentInstance; it is NOT a
    // site-layout slot, so it has no `assignment` settings group.
    settingsGroups: ["componentMetadata"],
    create: {
      active: true,
      method: "POST",
      createUrl: "/admin/components/create?kind=hero",
    },
  },
  cta: {
    kind: "cta",
    active: true,
    canvas: CANVAS_PROFILES["cta-band"],
    // CTA is composed from primitives. The legacy monolithic `cta` widget stays
    // valid for existing/page layouts but is not part of the CTA unit palette.
    allowedWidgetTypes: [
      "heading",
      "text",
      "richText",
      "image",
      "button",
      "spacer",
      "icon",
    ],
    // No recursion guard yet → a CTA may not contain linked components.
    allowLinkedComponentInsertion: false,
    // CTA is inserted into pages as a linked componentInstance; it is NOT a
    // site-layout slot and has no assignment settings group.
    settingsGroups: ["componentMetadata"],
    create: {
      active: true,
      method: "POST",
      createUrl: "/admin/components/create?kind=cta",
    },
  },
  card: {
    kind: "card",
    active: true,
    canvas: CANVAS_PROFILES["card-tile"],
    // Card is a source unit composed from primitives only. It is not a widget
    // and it may not contain linked components or container widgets.
    allowedWidgetTypes: [
      "heading",
      "text",
      "richText",
      "image",
      "button",
      "divider",
      "spacer",
      "icon",
      // X7O-E: Badge is a compact status/category label suitable for cards.
      // Table stays excluded from card sources.
      "badge",
      // X7O-F: Plain text list is safe for compact card details.
      // Anchor menus are page-level navigation and stay excluded.
      "list",
    ],
    allowLinkedComponentInsertion: false,
    settingsGroups: ["componentMetadata"],
    create: {
      active: true,
      method: "POST",
      createUrl: "/admin/components/create?kind=card",
    },
  },

  // ---- Future-only profiles (active: false, no active create preset) -------
  form: {
    kind: "form",
    active: false,
    canvas: CANVAS_PROFILES["form-narrow"],
    // No active form widgets exist yet.
    allowedWidgetTypes: [],
    allowLinkedComponentInsertion: false,
    settingsGroups: ["submission"],
    create: { active: false },
  },
  template: {
    kind: "template",
    active: false,
    canvas: CANVAS_PROFILES["page-full"],
    // Page-like; dynamicField is already part of the standard palette.
    allowedWidgetTypes: STANDARD_PALETTE_WIDGETS,
    allowLinkedComponentInsertion: true,
    settingsGroups: ["templateBinding", "template"],
    create: { active: false },
  },
};

// ---------------------------------------------------------------------------
// Pure lookups (no mutation of internal state)
// ---------------------------------------------------------------------------

/** All profiles in definition order. */
export function listDesignUnitProfiles(): DesignUnitProfile[] {
  return Object.values(PROFILES);
}

/** Kinds usable today. */
export function getActiveDesignUnitKinds(): DesignUnitKind[] {
  return listDesignUnitProfiles()
    .filter((profile) => profile.active)
    .map((profile) => profile.kind);
}

/**
 * Kinds that can be created today from the unified library — active profiles
 * whose create preset is active. This is the single source for "what can I
 * create, and how" (`getDesignUnitProfile(kind).create.createUrl`).
 */
export function listCreatableDesignUnitKinds(): DesignUnitKind[] {
  return listDesignUnitProfiles()
    .filter((profile) => profile.active && profile.create.active)
    .map((profile) => profile.kind);
}

/**
 * Returns the profile for a kind, with a safe fallback to the `page` profile
 * for any unknown/invalid kind so callers never crash on bad input.
 */
export function getDesignUnitProfile(kind: string): DesignUnitProfile {
  return (PROFILES as Record<string, DesignUnitProfile>)[kind] ?? PROFILES.page;
}

/**
 * Returns a FRESH copy of a kind's allowed widget types, so callers can pass it
 * to the editor without risk of mutating the shared profile config.
 */
export function getAllowedWidgetTypes(kind: string): WidgetType[] {
  return [...getDesignUnitProfile(kind).allowedWidgetTypes];
}

/**
 * Reusable components are the temporary backing store for component-like design
 * units. Category `header` activates the Header profile; category `footer`
 * activates the Footer profile; category `hero` activates the Hero profile;
 * category `cta` activates the CTA profile; category `card` activates the Card
 * source profile; all other categories remain normal reusable components.
 */
export function getReusableComponentDesignUnitKind(
  category: string | null | undefined,
): ReusableComponentDesignUnitKind {
  const cat = category?.trim().toLowerCase();
  if (cat === "header") return "header";
  if (cat === "footer") return "footer";
  if (cat === "hero") return "hero";
  if (cat === "cta") return "cta";
  if (cat === "card") return "card";
  return "component";
}
