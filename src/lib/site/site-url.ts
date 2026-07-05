/**
 * site-url.ts — canonical public base URL + absolute URL building (Phase P1).
 *
 * The public base URL comes from `NEXT_PUBLIC_SITE_URL` (set per environment),
 * falling back to localhost for dev. Used by metadata, robots, and sitemap.
 * The string helpers are pure (asserted in site-url.assertions.ts).
 */

const DEV_FALLBACK = "http://localhost:3000";

/** Strip a trailing slash so we can join paths without doubling it. */
export function normalizeBaseUrl(raw: string | undefined | null): string {
  const value = (raw ?? "").trim();
  if (!value) return DEV_FALLBACK;
  return value.replace(/\/+$/, "");
}

/** Join a base URL and a path into one absolute URL (single slash boundary). */
export function absoluteUrl(base: string, path: string): string {
  const b = normalizeBaseUrl(base);
  const p = String(path ?? "");
  if (!p || p === "/") return b;
  return `${b}/${p.replace(/^\/+/, "")}`;
}

/** The configured public base URL for this environment. */
export function getSiteBaseUrl(): string {
  return normalizeBaseUrl(process.env.NEXT_PUBLIC_SITE_URL);
}

/** Slug of the page served at the site root (`/`). Mirrors app/page.tsx. */
export const HOME_PAGE_SLUG = "home";

/**
 * Public PATH for a published page: the home slug maps to `/`, every other slug
 * to `/<slug>` (root-served scheme, Phase P1). Pure — no base URL.
 */
export function pagePublicPath(slug: string): string {
  const s = (slug ?? "").trim();
  return s === HOME_PAGE_SLUG || s === "" ? "/" : `/${s.replace(/^\/+/, "")}`;
}

/** Absolute visitor URL for a published page (base + public path). */
export function pagePublicUrl(baseUrl: string, slug: string): string {
  return absoluteUrl(baseUrl, pagePublicPath(slug));
}
