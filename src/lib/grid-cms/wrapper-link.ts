/**
 * wrapper-link — pure model for `advanced.wrapperLink` (Phase W1, vision §16).
 *
 * Makes a whole widget a clickable link. The href goes through a strict
 * allowlist (relative / anchor / http(s) / mailto / tel) — `javascript:`,
 * `data:`, protocol-relative `//`, backslashes, and control chars are rejected,
 * so no unsafe URL ever reaches the DOM. Applied by the public renderer as an
 * `<a>` wrapper around the widget; only non-interactive content widgets are
 * eligible (so we never nest anchors / buttons).
 *
 * Pure: no React, no Supabase, no `server-only`, no Hebrew.
 */

import type { WidgetType } from "./schema";

export type WrapperLink = {
  href: string;
  /** Open in a new tab (adds target=_blank + rel=noopener noreferrer). */
  newTab?: boolean;
};

/**
 * Widget types a wrapper link may be applied to — non-interactive content only,
 * so the wrapping `<a>` never contains another anchor or a button. The inspector
 * shows the control for exactly these, and the renderer guards on the same set.
 */
export const WRAPPER_LINK_ELIGIBLE_TYPES: readonly WidgetType[] = [
  "image",
  "heading",
  "text",
  "icon",
  "shape",
  "badge",
  "frame",
  "stats",
  "chart",
  "countdown",
  "divider",
];

const ELIGIBLE_SET = new Set<WidgetType>(WRAPPER_LINK_ELIGIBLE_TYPES);

export function isWrapperLinkEligible(type: WidgetType): boolean {
  return ELIGIBLE_SET.has(type);
}

const MAX_HREF_LENGTH = 2048;
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\x00-\x1f\x7f]/;

/**
 * Returns a safe href string, or `null` when empty/unsafe. Allowlist: a relative
 * path (`/…` but not `//…`), an anchor (`#…`), `http(s)://`, `mailto:`, `tel:`.
 */
export function sanitizeHref(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_HREF_LENGTH) return null;
  if (trimmed.includes("\\") || CONTROL_CHARS.test(trimmed)) return null;
  if (trimmed.startsWith("//")) return null; // protocol-relative
  if (
    trimmed.startsWith("/") ||
    trimmed.startsWith("#") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("mailto:") ||
    trimmed.startsWith("tel:")
  ) {
    return trimmed;
  }
  return null;
}

/** Normalizes a wrapper link; drops it when the href is empty/unsafe. */
export function normalizeWrapperLink(value: unknown): WrapperLink | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const raw = value as { href?: unknown; newTab?: unknown };
  const href = sanitizeHref(raw.href);
  if (!href) return undefined;
  return raw.newTab === true ? { href, newTab: true } : { href };
}

/**
 * `<a>` attributes for a wrapper link, or `null` when there is none. New-tab
 * links always get `rel="noopener noreferrer"` (tab-nabbing safe).
 */
export function getWrapperLinkAttributes(
  link: WrapperLink | undefined,
): { href: string; target?: string; rel?: string } | null {
  if (!link) return null;
  const href = sanitizeHref(link.href);
  if (!href) return null;
  return link.newTab
    ? { href, target: "_blank", rel: "noopener noreferrer" }
    : { href };
}
