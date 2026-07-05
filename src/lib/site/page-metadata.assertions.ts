/**
 * page-metadata.assertions — public-page SEO metadata, incl. #19 per-page OG image.
 * Run: npx tsx src/lib/site/page-metadata.assertions.ts
 */

import { buildPublicMetadata, normalizeOgImage } from "./page-metadata";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("page-metadata assertions");

const BASE = "https://example.com";

// --- base metadata ----------------------------------------------------------
{
  const m = buildPublicMetadata({ title: "Home", description: "Desc", path: "/", baseUrl: BASE });
  check("title carried", m.title === "Home");
  check("canonical is absolute", m.alternates?.canonical === "https://example.com");
  check("openGraph has no images by default", !(m.openGraph as { images?: unknown }).images);
  check("trims blank description to undefined", buildPublicMetadata({ title: "T", description: "  ", path: "/x", baseUrl: BASE }).description === undefined);
}

// --- normalizeOgImage -------------------------------------------------------
check("accepts a relative /media path", normalizeOgImage("/media/abc") === "/media/abc");
check("accepts an http(s) url", normalizeOgImage("https://cdn.example/og.png") === "https://cdn.example/og.png");
check("rejects an anchor / mailto / tel (sanitizeHref allows them, OG doesn't)", normalizeOgImage("#x") === null && normalizeOgImage("mailto:a@b.co") === null && normalizeOgImage("tel:123") === null);
check("rejects javascript: / protocol-relative / non-string", normalizeOgImage("javascript:alert(1)") === null && normalizeOgImage("//evil.co/x.png") === null && normalizeOgImage(undefined) === null);

// --- OG image in metadata ---------------------------------------------------
{
  const rel = buildPublicMetadata({ title: "T", path: "/p", baseUrl: BASE, ogImage: "/media/x.png" });
  const relImages = (rel.openGraph as { images?: Array<{ url: string }> }).images;
  check("relative OG image is resolved to absolute", relImages?.[0]?.url === "https://example.com/media/x.png");

  const abs = buildPublicMetadata({ title: "T", path: "/p", baseUrl: BASE, ogImage: "https://cdn.example/og.png" });
  const absImages = (abs.openGraph as { images?: Array<{ url: string }> }).images;
  check("absolute OG image is used as-is", absImages?.[0]?.url === "https://cdn.example/og.png");

  const none = buildPublicMetadata({ title: "T", path: "/p", baseUrl: BASE, ogImage: "javascript:bad" });
  check("unsafe OG image emits no images", !(none.openGraph as { images?: unknown }).images);
  check("absent OG image emits no images", !(buildPublicMetadata({ title: "T", path: "/p", baseUrl: BASE }).openGraph as { images?: unknown }).images);
}

if (failures > 0) {
  console.error(`\n✗ ${failures} page-metadata assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ page-metadata assertions passed.");
