/**
 * Content Engine — Pure helpers for reusable components and site layout slots.
 *
 * Rules:
 *   - No Supabase import.
 *   - No React import.
 *   - No server-only import.
 *   - No Hebrew strings.
 *   - No side effects.
 *
 * These helpers are used by server-only CRUD helpers for validation, and by
 * future editor UI. The layout validator mirrors the strict checks needed
 * after the Phase 6AN recovery (malformed sections missing `layouts` crashed
 * the editor): a component's `layout_json` must be a well-formed array of
 * GridSection objects with complete breakpoint layouts and no raw RGL coords.
 */

import type {
  GridSection,
  WidgetPlacement,
} from "@/lib/grid-cms/schema";
import type {
  ReusableComponentStatus,
} from "./reusable-component-db-types";
import type {
  SiteLayoutSlot,
  SiteLayoutAssignmentScope,
} from "./site-layout-assignment-db-types";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Maximum allowed length for a component name (after trim). */
const COMPONENT_NAME_MAX_LENGTH = 200;

/** Maximum allowed length for a component category (after trim). */
const COMPONENT_CATEGORY_MAX_LENGTH = 80;

/**
 * Accepted route-base format for slot assignments:
 *   - lowercase ASCII
 *   - starts with a letter
 *   - may contain letters, digits, hyphens
 * Mirrors the DB CHECK `site_layout_assignments_route_base_format` and the
 * existing content_templates route-base format.
 */
const ASSIGNMENT_ROUTE_BASE_PATTERN = /^[a-z][a-z0-9-]*$/;

// ---------------------------------------------------------------------------
// Name / category normalizers + validators
// ---------------------------------------------------------------------------

/**
 * Normalises a component name: trims leading/trailing whitespace.
 * Does NOT validate — pass the result through `isValidReusableComponentName`.
 */
export function normalizeReusableComponentName(input: string): string {
  return input.trim();
}

/**
 * Normalises a component category: trims whitespace and lowercases.
 * Does NOT validate — pass the result through `isValidReusableComponentCategory`.
 */
export function normalizeReusableComponentCategory(input: string): string {
  return input.trim().toLowerCase();
}

/**
 * Returns `true` when `input` (after normalisation) is a valid component name:
 * non-empty after trim, at most `COMPONENT_NAME_MAX_LENGTH` characters.
 */
export function isValidReusableComponentName(input: string): boolean {
  const normalized = normalizeReusableComponentName(input);
  return normalized.length > 0 && normalized.length <= COMPONENT_NAME_MAX_LENGTH;
}

/**
 * Returns `true` when `input` (after normalisation) is a valid component
 * category: non-empty after trim, at most `COMPONENT_CATEGORY_MAX_LENGTH` chars.
 */
export function isValidReusableComponentCategory(input: string): boolean {
  const normalized = normalizeReusableComponentCategory(input);
  return (
    normalized.length > 0 && normalized.length <= COMPONENT_CATEGORY_MAX_LENGTH
  );
}

// ---------------------------------------------------------------------------
// Status / slot / scope validators
// ---------------------------------------------------------------------------

/** Returns `true` when `value` is a known reusable component status. */
export function isValidReusableComponentStatus(
  value: string,
): value is ReusableComponentStatus {
  return value === "draft" || value === "published" || value === "archived";
}

/** Returns `true` when `value` is a known site layout slot. */
export function isValidSiteLayoutSlot(value: string): value is SiteLayoutSlot {
  return value === "header" || value === "footer";
}

/** Returns `true` when `value` is a known site layout assignment scope. */
export function isValidSiteLayoutAssignmentScope(
  value: string,
): value is SiteLayoutAssignmentScope {
  return (
    value === "all" ||
    value === "page" ||
    value === "route_base" ||
    value === "content_type"
  );
}

// ---------------------------------------------------------------------------
// Assignment route-base + priority helpers
// ---------------------------------------------------------------------------

/**
 * Normalises a candidate assignment route-base string: trims and lowercases.
 * Does NOT validate — pass the output through the format check where needed.
 */
export function normalizeAssignmentRouteBase(value: string): string {
  return value.trim().toLowerCase();
}

/**
 * Returns `true` when `value` satisfies the assignment route-base format
 * (lowercase ASCII, starts with a letter, letters/digits/hyphens). Does not
 * trim or normalise the input.
 */
export function isValidAssignmentRouteBase(value: string): boolean {
  return ASSIGNMENT_ROUTE_BASE_PATTERN.test(value);
}

/**
 * Returns `true` when `priority` is a valid assignment priority:
 * a non-negative integer (>= 0). Mirrors the DB CHECK
 * `site_layout_assignments_priority_nonneg`.
 */
export function isValidAssignmentPriority(priority: number): boolean {
  return Number.isInteger(priority) && priority >= 0;
}

// ---------------------------------------------------------------------------
// Layout JSON validator
// ---------------------------------------------------------------------------

/**
 * Result of validating a reusable component's `layout_json` value.
 */
export type ReusableComponentLayoutValidation =
  | { ok: true }
  | { ok: false; errors: string[] };

const BREAKPOINTS = ["desktop", "tablet", "mobile"] as const;

/**
 * Validates the `layout_json` value of a reusable component.
 *
 * The chosen storage shape (migration Option A) is a JSON ARRAY of GridSection
 * objects. This validator enforces, conservatively but strictly:
 *
 *   - value is an array (the migration's jsonb_typeof CHECK guarantees this at
 *     the DB level; this catches it before write).
 *   - the array is non-empty.
 *   - section IDs are present, strings, and unique across the array.
 *   - each section has a `widgets` array.
 *   - widget IDs are present, strings, and unique across ALL sections.
 *   - each section has `layouts.desktop`, `layouts.tablet`, `layouts.mobile`,
 *     each an array (this is the exact invariant whose absence caused the
 *     Phase 6AN editor crash).
 *   - no placement contains raw RGL coordinates (`x` / `y` / `w` / `h`).
 *   - every placement has a non-empty `widgetId`.
 *   - every placement's `widgetId` references a widget that exists in the same
 *     section.
 *
 * It does NOT deeply validate widget props or placement numeric ranges — those
 * are the renderer/editor's concern and out of scope for this foundation phase.
 *
 * Returns `{ ok: true }` or `{ ok: false, errors }` with all errors collected.
 */
export function validateReusableComponentLayoutJson(
  value: unknown,
): ReusableComponentLayoutValidation {
  const errors: string[] = [];

  if (!Array.isArray(value)) {
    return { ok: false, errors: ["layout_json must be an array of sections"] };
  }

  if (value.length === 0) {
    errors.push("layout_json must contain at least one section");
  }

  const seenSectionIds = new Set<string>();
  const seenWidgetIds = new Set<string>();

  value.forEach((rawSection, sectionIndex) => {
    const label = `section[${sectionIndex}]`;

    if (rawSection === null || typeof rawSection !== "object") {
      errors.push(`${label} must be an object`);
      return;
    }

    const section = rawSection as Partial<GridSection>;

    // --- Section ID ---
    if (typeof section.id !== "string" || section.id.trim() === "") {
      errors.push(`${label} must have a non-empty string id`);
    } else if (seenSectionIds.has(section.id)) {
      errors.push(`${label} has duplicate section id "${section.id}"`);
    } else {
      seenSectionIds.add(section.id);
    }

    // --- Widgets ---
    const sectionWidgetIds = new Set<string>();
    if (!Array.isArray(section.widgets)) {
      errors.push(`${label} must have a widgets array`);
    } else {
      section.widgets.forEach((rawWidget, widgetIndex) => {
        const wLabel = `${label}.widgets[${widgetIndex}]`;
        if (rawWidget === null || typeof rawWidget !== "object") {
          errors.push(`${wLabel} must be an object`);
          return;
        }
        const widget = rawWidget as { id?: unknown };
        if (typeof widget.id !== "string" || widget.id.trim() === "") {
          errors.push(`${wLabel} must have a non-empty string id`);
          return;
        }
        if (seenWidgetIds.has(widget.id)) {
          errors.push(`${wLabel} has duplicate widget id "${widget.id}"`);
        } else {
          seenWidgetIds.add(widget.id);
        }
        sectionWidgetIds.add(widget.id);
      });
    }

    // --- Layouts / breakpoints ---
    const layouts = (section as { layouts?: unknown }).layouts;
    if (layouts === null || typeof layouts !== "object") {
      errors.push(`${label} must have a layouts object`);
    } else {
      const layoutsObj = layouts as Record<string, unknown>;
      for (const bp of BREAKPOINTS) {
        const placements = layoutsObj[bp];
        if (!Array.isArray(placements)) {
          errors.push(`${label}.layouts.${bp} must be an array`);
          continue;
        }
        placements.forEach((rawPlacement, placementIndex) => {
          const pLabel = `${label}.layouts.${bp}[${placementIndex}]`;
          if (rawPlacement === null || typeof rawPlacement !== "object") {
            errors.push(`${pLabel} must be an object`);
            return;
          }
          const placement = rawPlacement as Record<string, unknown> &
            Partial<WidgetPlacement>;

          // Forbid raw RGL coordinates.
          for (const rglKey of ["x", "y", "w", "h"] as const) {
            if (rglKey in placement) {
              errors.push(
                `${pLabel} contains raw RGL coordinate "${rglKey}" (use col/row/colSpan/rowSpan)`,
              );
            }
          }

          // widgetId must be present and reference an existing widget.
          if (
            typeof placement.widgetId !== "string" ||
            placement.widgetId.trim() === ""
          ) {
            errors.push(`${pLabel} must have a non-empty widgetId`);
          } else if (
            sectionWidgetIds.size > 0 &&
            !sectionWidgetIds.has(placement.widgetId)
          ) {
            errors.push(
              `${pLabel} references unknown widgetId "${placement.widgetId}"`,
            );
          }
        });
      }
    }
  });

  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return { ok: true };
}
