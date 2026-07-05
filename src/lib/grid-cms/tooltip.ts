/**
 * tooltip — pure model for `advanced.tooltip` (Milestone 1, vision §16 "Tooltip global").
 *
 * A whole-widget tooltip shown on hover/focus. PURE CSS, zero-JS: the public
 * renderer stamps `data-tooltip="<text>"` + a `vc-tooltip vc-tooltip-<placement>`
 * class on the widget wrapper; `globals.css` renders the bubble via
 * `::after { content: attr(data-tooltip) }` on `:hover` / `:focus-within`. The
 * text is exposed only as a data attribute (CSS `attr()` renders it as plain
 * text), so there is **no HTML-injection surface**. Reduced-motion neutralises the
 * fade. With JS off the tooltip still works (it is pure CSS).
 *
 * Pure: no React, no Supabase, no `server-only`, no Hebrew.
 */

export type TooltipPlacement = "top" | "bottom" | "left" | "right";
export const TOOLTIP_PLACEMENTS: readonly TooltipPlacement[] = ["top", "bottom", "left", "right"];

const DEFAULT_PLACEMENT: TooltipPlacement = "top";
const MAX_TOOLTIP_TEXT = 200;

export type WidgetTooltip = {
  text: string;
  placement: TooltipPlacement;
};

function isPlacement(value: unknown): value is TooltipPlacement {
  return typeof value === "string" && (TOOLTIP_PLACEMENTS as readonly string[]).includes(value);
}

/** Normalizes a tooltip; drops it when the text is empty. Default placement = top. */
export function normalizeTooltip(value: unknown): WidgetTooltip | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const raw = value as { text?: unknown; placement?: unknown };
  if (typeof raw.text !== "string") return undefined;
  const text = raw.text.trim().slice(0, MAX_TOOLTIP_TEXT);
  if (!text) return undefined;
  return { text, placement: isPlacement(raw.placement) ? raw.placement : DEFAULT_PLACEMENT };
}

/** `data-tooltip="<text>"` for a tooltip, or `undefined`. Text is plain (no markup). */
export function getTooltipAttributes(
  tooltip: WidgetTooltip | undefined,
): { "data-tooltip": string } | undefined {
  return tooltip && tooltip.text ? { "data-tooltip": tooltip.text } : undefined;
}

/** `vc-tooltip vc-tooltip-<placement>` class for a tooltip, or `undefined`. */
export function getTooltipClassName(tooltip: WidgetTooltip | undefined): string | undefined {
  return tooltip && tooltip.text ? `vc-tooltip vc-tooltip-${tooltip.placement}` : undefined;
}
