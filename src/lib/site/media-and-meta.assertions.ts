/**
 * media-and-meta.assertions — Phase P1 (media caching + public metadata, pure)
 *
 * Run: npx tsx src/lib/site/media-and-meta.assertions.ts
 */

import {
  computeMediaETag,
  lastModifiedHeader,
  isNotModified,
  mediaCacheHeaders,
  PUBLIC_MEDIA_CACHE_CONTROL,
} from "./media-cache";
import { buildPublicMetadata } from "./page-metadata";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("media caching + public metadata (P1) pure assertions");

const asset = { id: "abc-123", updated_at: "2026-06-01T12:00:00.000Z" };

// --- ETag / Last-Modified ---------------------------------------------------
check("etag is weak + contains id", computeMediaETag(asset).startsWith('W/"') && computeMediaETag(asset).includes("abc-123"));
check("etag changes when updated_at changes", computeMediaETag(asset) !== computeMediaETag({ ...asset, updated_at: "2026-06-02T12:00:00.000Z" }));
check("etag stable for same input", computeMediaETag(asset) === computeMediaETag({ ...asset }));
check("last-modified is an RFC-1123 string", /GMT$/.test(lastModifiedHeader(asset) ?? ""));
check("invalid updated_at → no last-modified", lastModifiedHeader({ id: "x", updated_at: "nope" }) === undefined);
check("invalid updated_at → etag still produced", computeMediaETag({ id: "x", updated_at: "nope" }).includes("x"));

// --- conditional GET --------------------------------------------------------
{
  const etag = computeMediaETag(asset);
  const lm = lastModifiedHeader(asset);
  check("no validators → not 304", !isNotModified({}, etag, lm));
  check("matching If-None-Match → 304", isNotModified({ ifNoneMatch: etag }, etag, lm));
  check("weak-compared If-None-Match → 304", isNotModified({ ifNoneMatch: etag.replace("W/", "") }, etag, lm));
  check("If-None-Match list incl. etag → 304", isNotModified({ ifNoneMatch: `"other", ${etag}` }, etag, lm));
  check("If-None-Match * → 304", isNotModified({ ifNoneMatch: "*" }, etag, lm));
  check("mismatched If-None-Match → not 304", !isNotModified({ ifNoneMatch: '"different"' }, etag, lm));
  check("If-Modified-Since newer than lastmod → 304", isNotModified({ ifModifiedSince: "2026-06-02T00:00:00Z" }, etag, lm));
  check("If-Modified-Since older than lastmod → not 304", !isNotModified({ ifModifiedSince: "2026-05-01T00:00:00Z" }, etag, lm));
}

// --- response headers -------------------------------------------------------
{
  const h = mediaCacheHeaders(asset);
  check("cache headers include Cache-Control", h["Cache-Control"] === PUBLIC_MEDIA_CACHE_CONTROL);
  check("cache headers include ETag", h.ETag === computeMediaETag(asset));
  check("cache headers include Last-Modified", typeof h["Last-Modified"] === "string");
  check("Cache-Control allows public caching + SWR", h["Cache-Control"].includes("public") && h["Cache-Control"].includes("stale-while-revalidate"));
}

// --- public metadata --------------------------------------------------------
{
  const m = buildPublicMetadata({ title: "Hi", description: "  desc  ", path: "/projects/x", baseUrl: "https://acme.com" });
  check("canonical is absolute", m.alternates?.canonical === "https://acme.com/projects/x");
  check("openGraph url matches canonical", (m.openGraph as { url?: string })?.url === "https://acme.com/projects/x");
  check("title carried", m.title === "Hi");
  check("description trimmed", m.description === "desc");
  check("og type website", (m.openGraph as { type?: string })?.type === "website");

  const root = buildPublicMetadata({ title: "Home", path: "/", baseUrl: "https://acme.com" });
  check("root canonical is the base", root.alternates?.canonical === "https://acme.com");
  const blank = buildPublicMetadata({ title: "T", description: "   ", path: "/a", baseUrl: "https://acme.com" });
  check("blank description omitted", blank.description === undefined);
}

if (failures > 0) {
  console.error(`\n✗ ${failures} media/metadata assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ media caching + public metadata (P1) pure assertions passed.");
