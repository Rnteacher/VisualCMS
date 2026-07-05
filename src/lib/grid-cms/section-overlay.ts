/**
 * section-overlay — pure model for page-level overlay sections (#14, modal /
 * off-canvas). A section marked `settings.overlay` renders as a `:target`-driven
 * overlay (zero-JS open/close via anchor links) instead of inline; the runtime
 * `runtime/modal.js` enhances it (ESC / scroll-lock / focus).
 *
 * Pure: no React, no Supabase, no `server-only`, no Hebrew. The public renderer
 * (`GridPageRenderer`) reads these to wrap the top-level section; the runtime
 * gate (`RuntimeScripts`) reads `sectionsNeedModalRuntime`.
 */

import type { GridSection, GridSectionSettings } from "./schema";
import { normalizeSectionAnchorId } from "./section-style";

export type SectionOverlayMode = "modal" | "offCanvas";
export const SECTION_OVERLAY_MODES: readonly SectionOverlayMode[] = ["modal", "offCanvas"];

/** Normalise a raw overlay value to a known mode, or `undefined`. */
export function normalizeSectionOverlay(value: unknown): SectionOverlayMode | undefined {
  return SECTION_OVERLAY_MODES.includes(value as SectionOverlayMode)
    ? (value as SectionOverlayMode)
    : undefined;
}

/**
 * The ACTIVE overlay for a section, or `undefined`. An overlay is only active
 * when it has both a valid mode AND a valid `anchorId` (its open target — without
 * one nothing could open it, so it falls back to a normal inline section).
 */
export function getActiveSectionOverlay(
  settings: Pick<GridSectionSettings, "overlay" | "anchorId">,
): { mode: SectionOverlayMode; anchorId: string } | undefined {
  const mode = normalizeSectionOverlay(settings.overlay);
  const anchorId = normalizeSectionAnchorId(settings.anchorId);
  if (!mode || !anchorId) return undefined;
  return { mode, anchorId };
}

/** The wrapper modifier class for an overlay mode. */
export function overlayModeClass(mode: SectionOverlayMode): string {
  return mode === "offCanvas" ? "vc-overlay-offcanvas" : "vc-overlay-modal";
}

/**
 * True when any TOP-LEVEL section is an active overlay (⇒ load `runtime/modal.js`).
 * Overlays are page-level only (a modal nested in a tab is nonsensical), so no
 * deep scan. Pure; never throws.
 */
export function sectionsNeedModalRuntime(
  sections: readonly GridSection[] | undefined,
): boolean {
  if (!Array.isArray(sections)) return false;
  return sections.some((s) => getActiveSectionOverlay(s.settings) !== undefined);
}
