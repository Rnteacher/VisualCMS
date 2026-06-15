/**
 * header-behavior — pure model + render helpers for site header chrome (Phase H1).
 *
 * A site-level setting (stored in the theme jsonb under `chrome.headerBehavior`)
 * controlling how the assigned header slot behaves on scroll:
 *   - "static"   : normal flow (default; unchanged).
 *   - "sticky"   : `position: sticky; top: 0` — pure CSS, no JS.
 *   - "autoHide" : sticky + hidden when scrolling down, shown when scrolling up
 *                  (the `runtime/header.js` enhancement; degrades to sticky).
 *
 * Pure: type-only React import for `CSSProperties`; no Supabase, no `server-only`,
 * no Hebrew.
 */

import type { CSSProperties } from "react";

export type HeaderBehavior = "static" | "sticky" | "autoHide";

export const HEADER_BEHAVIORS: readonly HeaderBehavior[] = [
  "static",
  "sticky",
  "autoHide",
];

const DEFAULT_BEHAVIOR: HeaderBehavior = "static";

/** Z-index for a pinned header slot — above flow content, below modals. */
export const HEADER_SLOT_Z_INDEX = 40;

export function normalizeHeaderBehavior(value: unknown): HeaderBehavior {
  return (HEADER_BEHAVIORS as readonly string[]).includes(value as string)
    ? (value as HeaderBehavior)
    : DEFAULT_BEHAVIOR;
}

/** Inline style for the header slot wrapper, or `undefined` for `static`. */
export function resolveHeaderSlotStyle(
  behavior: HeaderBehavior,
): CSSProperties | undefined {
  if (behavior === "sticky" || behavior === "autoHide") {
    return { position: "sticky", top: 0, zIndex: HEADER_SLOT_Z_INDEX };
  }
  return undefined;
}

/** Curated class for the header slot wrapper, or `undefined`. */
export function getHeaderSlotClassName(
  behavior: HeaderBehavior,
): string | undefined {
  return behavior === "autoHide" ? "vc-header-autohide" : undefined;
}

/** `data-*` attributes for the header slot (for the runtime + QA), or `undefined`. */
export function getHeaderSlotDataAttributes(
  behavior: HeaderBehavior,
): { "data-header-behavior": HeaderBehavior } | undefined {
  return behavior === "static"
    ? undefined
    : { "data-header-behavior": behavior };
}

/** Only `autoHide` needs `runtime/header.js`; sticky is pure CSS. */
export function headerBehaviorNeedsRuntime(behavior: HeaderBehavior): boolean {
  return behavior === "autoHide";
}
