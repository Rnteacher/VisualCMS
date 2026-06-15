/**
 * media-cache.ts — PURE HTTP caching logic for the public media route (P1).
 *
 * No DB/Next imports — unit-testable. The `/media/[assetId]` route uses these to
 * emit a strong validator (ETag + Last-Modified) and answer conditional GETs
 * with 304, so browsers/CDNs revalidate cheaply instead of re-streaming Drive
 * bytes on every request.
 *
 * NOTE on "signed" URLs: the route only serves KNOWN, image/* media assets
 * looked up by their unguessable UUID — it is not an open Drive proxy — so a
 * signed-URL scheme (HMAC) is deliberately NOT added here (marginal benefit,
 * real complexity). See the P1 doc.
 */

export type MediaCacheValidator = { id: string; updated_at: string };

/** 1 day fresh + 1 week stale-while-revalidate (asset bytes change ⇒ ETag changes). */
export const PUBLIC_MEDIA_CACHE_CONTROL =
  "public, max-age=86400, stale-while-revalidate=604800";

/** A weak ETag derived from the asset id + its last-modified time. */
export function computeMediaETag(asset: MediaCacheValidator): string {
  const ts = Date.parse(asset.updated_at);
  const stamp = Number.isNaN(ts) ? "0" : ts.toString(36);
  return `W/"${asset.id}-${stamp}"`;
}

/** RFC-1123 Last-Modified value, or undefined when the date is unparseable. */
export function lastModifiedHeader(asset: MediaCacheValidator): string | undefined {
  const ts = Date.parse(asset.updated_at);
  return Number.isNaN(ts) ? undefined : new Date(ts).toUTCString();
}

/**
 * Whether the request's validators already match (⇒ respond 304). Honors
 * `If-None-Match` (ETag, exact or weak-compared) and `If-Modified-Since`.
 */
export function isNotModified(
  reqHeaders: { ifNoneMatch?: string | null; ifModifiedSince?: string | null },
  etag: string,
  lastModified: string | undefined,
): boolean {
  const inm = reqHeaders.ifNoneMatch?.trim();
  if (inm) {
    // Compare ignoring the weak prefix; support comma-separated lists and "*".
    const normalize = (v: string) => v.trim().replace(/^W\//, "");
    const target = normalize(etag);
    const matched = inm
      .split(",")
      .map(normalize)
      .some((t) => t === "*" || t === target);
    if (matched) return true;
  }
  const ims = reqHeaders.ifModifiedSince?.trim();
  if (ims && lastModified) {
    const since = Date.parse(ims);
    const mod = Date.parse(lastModified);
    if (!Number.isNaN(since) && !Number.isNaN(mod) && mod <= since) return true;
  }
  return false;
}

/** Headers to attach to a 200 media response (caching + validators). */
export function mediaCacheHeaders(asset: MediaCacheValidator): Record<string, string> {
  const headers: Record<string, string> = {
    "Cache-Control": PUBLIC_MEDIA_CACHE_CONTROL,
    ETag: computeMediaETag(asset),
  };
  const lm = lastModifiedHeader(asset);
  if (lm) headers["Last-Modified"] = lm;
  return headers;
}
