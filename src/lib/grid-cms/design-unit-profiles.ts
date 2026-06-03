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

export type ReusableComponentDesignUnitKind = "component" | "header";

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
const STANDARD_PALETTE_WIDGETS: WidgetType[] = ALL_WIDGET_TYPES.filter(
  (type) => type !== "componentInstance",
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
    allowedWidgetTypes: ["nav", "image", "text", "button", "heading"],
    allowLinkedComponentInsertion: false,
    settingsGroups: ["componentMetadata", "assignment"],
    create: {
      active: true,
      method: "POST",
      createUrl: "/admin/components/create?kind=header",
    },
  },

  // ---- Future-only profiles (active: false, no active create preset) -------
  footer: {
    kind: "footer",
    active: false,
    canvas: CANVAS_PROFILES["footer-wide"],
    allowedWidgetTypes: ["nav", "text", "richText", "image", "button"],
    allowLinkedComponentInsertion: false,
    settingsGroups: ["assignment", "componentMetadata"],
    create: { active: false },
  },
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
 * units. Category `header` activates the Header profile; all other categories
 * remain normal reusable components.
 */
export function getReusableComponentDesignUnitKind(
  category: string | null | undefined,
): ReusableComponentDesignUnitKind {
  return category?.trim().toLowerCase() === "header" ? "header" : "component";
}
