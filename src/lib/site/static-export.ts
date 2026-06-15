/**
 * static-export.ts — PURE static-HTML assembly + the strict public CSP (Phase
 * P2, Decision D1 "no framework bytes").
 *
 * `buildStaticHtmlDocument` wraps an already-rendered body (from
 * `renderToStaticMarkup`) into a complete, standalone HTML document — plain
 * HTML + CSS + the vanilla `/runtime/*.js` interaction scripts, with ZERO
 * Next.js/React framework bytes (no hydration payload, no `_next` bundle). This
 * is the export the publish pipeline will persist + serve.
 *
 * No DB/React imports — unit-testable. The server-only render wrapper lives in
 * `src/lib/cms/render-static-page.ts`.
 */

export function htmlEscape(value: string): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export type StaticHtmlDocInput = {
  lang?: string;
  dir?: "rtl" | "ltr";
  title: string;
  description?: string | null;
  /** Body HTML from renderToStaticMarkup (already escaped/structured). */
  bodyHtml: string;
  /** Optional compiled-CSS href. When absent the export carries no stylesheet
   *  link (CSS bundling is the deferred build-pipeline step). */
  cssHref?: string | null;
  /** Optional canonical URL. */
  canonical?: string | null;
};

/** Assemble a complete, framework-free HTML document. */
export function buildStaticHtmlDocument(input: StaticHtmlDocInput): string {
  const lang = input.lang ?? "he";
  const dir = input.dir ?? "rtl";
  const desc = input.description?.trim();
  const head = [
    `<meta charset="utf-8">`,
    `<meta name="viewport" content="width=device-width, initial-scale=1">`,
    `<title>${htmlEscape(input.title)}</title>`,
    desc ? `<meta name="description" content="${htmlEscape(desc)}">` : "",
    input.canonical ? `<link rel="canonical" href="${htmlEscape(input.canonical)}">` : "",
    input.cssHref ? `<link rel="stylesheet" href="${htmlEscape(input.cssHref)}">` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return `<!DOCTYPE html>
<html lang="${lang}" dir="${dir}">
<head>
${head}
</head>
<body>
${input.bodyHtml}
</body>
</html>
`;
}

/**
 * Strict Content-Security-Policy for the framework-free static output. Safe to
 * apply ONLY to statically-served public pages (no Next inline bootstrap):
 * scripts are same-origin only (the `/runtime/*.js` interaction scripts), inline
 * scripts are forbidden. Inline STYLES are allowed because widgets use `style`
 * attributes and the theme injects CSS variables inline.
 */
export const STATIC_PUBLIC_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "form-action 'self' https:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");
