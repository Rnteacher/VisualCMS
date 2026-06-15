/**
 * nav-utils — Phase H2 (nav dropdowns / mega-menu)
 *
 * Pure, dependency-free helpers for the `nav` widget. They model an optional
 * ONE-LEVEL dropdown under each top-level link: a link may carry a flat list of
 * `children` (sub-links) and an optional `mega` flag that lays those children in
 * a multi-column grid panel instead of a single column.
 *
 * Design constraints:
 *   - Dropdowns are rendered with a native `<details>`/`<summary>` disclosure in
 *     the widget — **zero client JS**, works with scripting off. So there is no
 *     runtime gate here (unlike animation/conditions/header).
 *   - Nesting is capped at a single level: children are leaf links with no
 *     further `children`. This keeps the markup and the inspector flat.
 *   - Href safety is centralised in `sanitizeNavHref` and shared by the widget.
 */

/** A leaf sub-link inside a dropdown. No further nesting. */
export type NavSubLink = {
  label: string;
  href: string;
};

/** A top-level nav link, optionally a dropdown parent. */
export type NavLink = {
  label: string;
  href: string;
  /** Optional one-level dropdown children. */
  children?: NavSubLink[];
  /** Lay the dropdown children in a multi-column "mega" grid panel. */
  mega?: boolean;
};

/** Inspector cap on top-level links. */
export const MAX_NAV_LINKS = 6;
/** Inspector cap on dropdown children per link. */
export const MAX_NAV_CHILDREN = 8;

/**
 * Sanitise a link href — fall back to "#" for empty or clearly unsafe values.
 * Accepts relative paths, anchors, absolute http/https, and mailto/tel. Rejects
 * `javascript:`, `data:`, protocol-relative `//`, backslashes, and control
 * bytes. Shared by the desktop and mobile renders so the policy lives in one
 * place.
 */
export function sanitizeNavHref(raw: string | undefined): string {
  if (!raw || !raw.trim()) return "#";
  const trimmed = raw.trim();
  // Reject control bytes outright.
  if (/[\x00-\x1f\x7f]/.test(trimmed)) return "#";
  // Reject protocol-relative and backslash tricks.
  if (trimmed.startsWith("//") || trimmed.includes("\\")) return "#";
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
  return "#";
}

/** A child is usable iff it has a non-blank label. */
function isUsableSubLink(child: NavSubLink | undefined | null): boolean {
  return Boolean(child && typeof child.label === "string" && child.label.trim().length > 0);
}

/**
 * Normalise a single top-level link: trim strings, drop blank-label children,
 * cap children, and clear `mega`/`children` when no usable children remain.
 * Returns `null` when the link itself has no usable label.
 */
export function normalizeNavLink(link: NavLink | undefined | null): NavLink | null {
  if (!link || typeof link.label !== "string" || link.label.trim().length === 0) {
    return null;
  }
  const out: NavLink = {
    label: link.label.trim(),
    href: typeof link.href === "string" ? link.href.trim() : "",
  };

  const children = Array.isArray(link.children)
    ? link.children
        .filter(isUsableSubLink)
        .slice(0, MAX_NAV_CHILDREN)
        .map((c) => ({ label: c.label.trim(), href: typeof c.href === "string" ? c.href.trim() : "" }))
    : [];

  if (children.length > 0) {
    out.children = children;
    if (link.mega === true) out.mega = true;
  }
  return out;
}

/** Normalise the full link list: drop unusable links and cap at MAX_NAV_LINKS. */
export function normalizeNavLinks(links: NavLink[] | undefined | null): NavLink[] {
  if (!Array.isArray(links)) return [];
  const out: NavLink[] = [];
  for (const link of links) {
    const n = normalizeNavLink(link);
    if (n) out.push(n);
    if (out.length >= MAX_NAV_LINKS) break;
  }
  return out;
}

/** True when a (normalised) link has at least one usable dropdown child. */
export function navLinkHasChildren(link: NavLink): boolean {
  return Array.isArray(link.children) && link.children.length > 0;
}

/** True when any link in the list is a dropdown parent. */
export function navHasDropdowns(links: NavLink[] | undefined | null): boolean {
  return Array.isArray(links) && links.some((l) => navLinkHasChildren(l));
}
