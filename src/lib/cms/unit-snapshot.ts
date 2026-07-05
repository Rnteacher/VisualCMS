/**
 * unit-snapshot — pure helpers for E4 live unit thumbnails (#12).
 *
 * A unit's rendered HTML is cached in `unit_snapshots`, keyed by a content hash
 * of its layout so the generator re-renders only when the layout changes. This
 * module owns the deterministic hash + the self-contained thumbnail document
 * wrapper. Pure: no React, no DB, no I/O — assertable.
 */

/**
 * Deterministic, order-stable hash of a unit's layout (a small FNV-1a over a
 * canonical JSON string). Not cryptographic — just enough to detect changes and
 * cache-bust the rendered HTML. Same layout ⇒ same hash across runs.
 */
export function computeLayoutHash(layout: unknown): string {
  const json = stableStringify(layout);
  // FNV-1a 32-bit.
  let h = 0x811c9dc5;
  for (let i = 0; i < json.length; i++) {
    h ^= json.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

/** JSON.stringify with object keys sorted recursively (stable across key order). */
function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value && typeof value === "object") {
    const keys = Object.keys(value as Record<string, unknown>).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify((value as Record<string, unknown>)[k])}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

/** True when a cached hash differs from the current layout's hash (or is absent). */
export function snapshotIsStale(cachedHash: string | null | undefined, currentHash: string): boolean {
  return !cachedHash || cachedHash !== currentHash;
}

/**
 * Wrap rendered body HTML + the design-token CSS into a SELF-CONTAINED document
 * for an `<iframe>` thumbnail: a reset, the tokens, and a non-interactive,
 * top-anchored body. The iframe is sandboxed by the route's headers; this only
 * shapes the document. `bodyHtml` is the already-escaped output of
 * `renderToStaticMarkup`, so it is inserted verbatim.
 */
export function buildThumbnailDocument(bodyHtml: string, tokensCss: string): string {
  return (
    "<!DOCTYPE html><html><head><meta charset=\"utf-8\">" +
    "<meta name=\"viewport\" content=\"width=1200\">" +
    `<style>${THUMBNAIL_RESET}${tokensCss}</style>` +
    "</head><body>" +
    bodyHtml +
    "</body></html>"
  );
}

/** Serialise a `--cms-*` var map (from `buildCssVars`) into a `:root { … }` rule. */
export function cssVarsToRootCss(vars: Record<string, string>): string {
  const decls = Object.entries(vars)
    .filter(([k]) => k.startsWith("--"))
    .map(([k, v]) => `${k}:${v}`)
    .join(";");
  return `:root{${decls}}`;
}

/** Minimal reset for the thumbnail document (keeps previews from inheriting admin CSS). */
export const THUMBNAIL_RESET =
  "*{box-sizing:border-box}html,body{margin:0;padding:0}body{background:var(--cms-color-background,#fff);" +
  "font-family:var(--cms-font-body,system-ui,sans-serif);pointer-events:none;overflow:hidden}";
