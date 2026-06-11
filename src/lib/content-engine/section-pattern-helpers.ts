/**
 * Content Engine — Pure helpers for section patterns.
 *
 * Rules:
 *   - No Supabase import.
 *   - No React import.
 *   - No server-only import.
 *   - No Hebrew strings.
 *   - No side effects.
 *
 * These helpers are used by server-only CRUD helpers for validation, and
 * by future editor UI for copy-on-insert pattern insertion.
 */

import type { GridSection, WidgetPlacement } from "@/lib/grid-cms/schema";
import {
  deepCloneContainerWidgetProps,
  isContainerWidgetType,
} from "@/lib/grid-cms/container-widgets";
import { deepCloneGalleryProps } from "@/lib/grid-cms/gallery-utils";
import { deepCloneSocialLinksProps } from "@/lib/grid-cms/social-links-utils";
import { deepCloneStatsProps } from "@/lib/grid-cms/stats-utils";
import { deepCloneLogoStripProps } from "@/lib/grid-cms/logo-strip-utils";
import { deepCloneFeatureListProps } from "@/lib/grid-cms/feature-list-utils";
import { deepCloneFaqProps } from "@/lib/grid-cms/faq-utils";
import { deepCloneTimelineProps } from "@/lib/grid-cms/timeline-utils";
import { deepCloneTableProps } from "@/lib/grid-cms/table-utils";
import { deepCloneListProps } from "@/lib/grid-cms/list-utils";
import { deepCloneAnchorMenuProps } from "@/lib/grid-cms/anchor-menu-utils";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Maximum allowed length for a pattern name (after trim). */
const PATTERN_NAME_MAX_LENGTH = 200;

/** Maximum allowed length for a pattern category (after trim). */
const PATTERN_CATEGORY_MAX_LENGTH = 80;

// ---------------------------------------------------------------------------
// Normalizers
// ---------------------------------------------------------------------------

/**
 * Normalises a pattern name: trims leading/trailing whitespace.
 * Does NOT validate — callers should pass the result through `isValidPatternName`.
 */
export function normalizePatternName(input: string): string {
  return input.trim();
}

/**
 * Normalises a pattern category: trims whitespace and lowercases.
 * Does NOT validate — callers should pass the result through `isValidPatternCategory`.
 */
export function normalizePatternCategory(input: string): string {
  return input.trim().toLowerCase();
}

// ---------------------------------------------------------------------------
// Validators
// ---------------------------------------------------------------------------

/**
 * Returns `true` when `input` (after normalisation) is a valid pattern name:
 * - Non-empty after trim.
 * - At most `PATTERN_NAME_MAX_LENGTH` characters.
 */
export function isValidPatternName(input: string): boolean {
  const normalized = normalizePatternName(input);
  return normalized.length > 0 && normalized.length <= PATTERN_NAME_MAX_LENGTH;
}

/**
 * Returns `true` when `input` (after normalisation) is a valid pattern category:
 * - Non-empty after trim.
 * - At most `PATTERN_CATEGORY_MAX_LENGTH` characters.
 */
export function isValidPatternCategory(input: string): boolean {
  const normalized = normalizePatternCategory(input);
  return normalized.length > 0 && normalized.length <= PATTERN_CATEGORY_MAX_LENGTH;
}

// ---------------------------------------------------------------------------
// Copy-on-insert clone helper
// ---------------------------------------------------------------------------

/**
 * A factory function that produces a new unique ID string.
 * Accepts an optional factory for testing (deterministic IDs).
 */
export type SectionPatternIdFactory = () => string;

/**
 * Default ID factory — matches the existing project convention in
 * `src/lib/grid-cms/defaults.ts`.  Not cryptographically random; suitable
 * only for in-memory use.  The editor replaces these with server-generated
 * UUIDs when the layout is persisted.
 */
function defaultIdFactory(): string {
  return Math.random().toString(36).slice(2, 10);
}

/**
 * Deep-clones an array of `GridSection` objects for copy-on-insert pattern
 * insertion.
 *
 * What this does:
 *   - Generates a fresh `id` for each cloned section.
 *   - Generates a fresh `id` for every widget inside each section.
 *   - Remaps all placement `widgetId` references to point at the new widget IDs.
 *   - Deep-clones widget `props` so the caller cannot accidentally share object
 *     references with the original pattern data.
 *   - For Container Widgets (`tabs`/`accordion`): regenerates EVERY nested id
 *     (panel ids, nested section ids, nested widget ids, and nested placement
 *     widgetIds) via `deepCloneContainerWidgetProps`, so inserting the same
 *     pattern twice can never produce duplicate nested ids. That same call also
 *     normalizes the nested model — dropping any disallowed nested widget types
 *     and stripping raw RGL keys — so an old/hand-crafted pattern cannot smuggle
 *     a nested container, componentInstance, or raw `x/y/w/h` into a page.
 *   - Copies `settings` as a shallow clone (all setting values are primitives).
 *
 * What this does NOT do:
 *   - Does not mutate the input sections array or any of its nested objects.
 *   - Does not persist any data (pure function — no Supabase, no I/O).
 *   - Does not store raw RGL `x/y/w/h` values (canonical placement shape only).
 *
 * @param sections   The source sections from the pattern's `sectionJson`.
 * @param idFactory  Optional ID factory for deterministic testing.
 *                   Defaults to a short random alphanumeric string.
 * @returns          A new array of sections safe to merge into a page layout.
 */
export function cloneSectionsForPatternInsert(
  sections: GridSection[],
  idFactory: SectionPatternIdFactory = defaultIdFactory,
): GridSection[] {
  return sections.map((section) => {
    // New section ID.
    const newSectionId = idFactory();

    // Build a mapping from old widget ID → new widget ID.
    const widgetIdMap = new Map<string, string>();
    for (const widget of section.widgets) {
      widgetIdMap.set(widget.id, idFactory());
    }

    // Clone widgets: new ID + deep-cloned props.
    const newWidgets = section.widgets.map((widget) => ({
      ...widget,
      id: widgetIdMap.get(widget.id)!,
      // Container Widgets must regenerate all NESTED ids (panels/sections/widgets/
      // placements) so a pattern inserted twice never yields duplicate nested ids;
      // this also normalizes the nested model (drops disallowed types, strips raw
      // RGL keys). Gallery widgets regenerate their item ids (same media assets).
      // Other leaf widgets keep a plain JSON deep-clone of their props.
      props: isContainerWidgetType(widget.type)
        ? (deepCloneContainerWidgetProps(
            widget.type,
            widget.props,
          ) as typeof widget.props)
        : widget.type === "gallery"
          ? (deepCloneGalleryProps(widget.props) as typeof widget.props)
          : widget.type === "socialLinks"
            ? (deepCloneSocialLinksProps(widget.props) as typeof widget.props)
            : widget.type === "stats"
              ? (deepCloneStatsProps(widget.props) as typeof widget.props)
              : widget.type === "logoStrip"
                ? (deepCloneLogoStripProps(widget.props) as typeof widget.props)
                : widget.type === "featureList"
                  ? (deepCloneFeatureListProps(widget.props) as typeof widget.props)
                  : widget.type === "faq"
                    ? (deepCloneFaqProps(widget.props) as typeof widget.props)
                    : widget.type === "timeline"
                      ? (deepCloneTimelineProps(widget.props) as typeof widget.props)
                      : widget.type === "table"
                        ? (deepCloneTableProps(widget.props) as typeof widget.props)
                        : widget.type === "list"
                          ? (deepCloneListProps(widget.props) as typeof widget.props)
                          : widget.type === "anchorMenu"
                            ? (deepCloneAnchorMenuProps(widget.props) as typeof widget.props)
                            : (JSON.parse(JSON.stringify(widget.props)) as typeof widget.props),
    }));

    // Remap placement widgetId references within each breakpoint.
    const remapPlacements = (
      placements: WidgetPlacement[],
    ): WidgetPlacement[] =>
      placements.map((p) => ({
        ...p,
        widgetId: widgetIdMap.get(p.widgetId) ?? p.widgetId,
      }));

    // Clone layouts: only copy breakpoints that were present in the source.
    const newLayouts: GridSection["layouts"] = {};
    for (const bp of ["desktop", "tablet", "mobile"] as const) {
      const placements = section.layouts[bp];
      if (placements !== undefined) {
        newLayouts[bp] = remapPlacements(placements);
      }
    }

    return {
      ...section,
      id: newSectionId,
      // Shallow-clone settings (all values are string literals — primitives).
      settings: { ...section.settings },
      layouts: newLayouts,
      widgets: newWidgets,
    };
  });
}
