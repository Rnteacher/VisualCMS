/**
 * site-seo.assertions — Phase P1 (pure site URL / sitemap / security headers)
 *
 * Run: npx tsx src/lib/site/site-seo.assertions.ts
 */

import { normalizeBaseUrl, absoluteUrl } from "./site-url";
import { buildSitemapEntries } from "./sitemap-builder";
import { SECURITY_HEADERS, REQUIRED_SECURITY_HEADER_KEYS } from "./security-headers";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("site SEO/security (P1) pure assertions");

// --- normalizeBaseUrl -------------------------------------------------------
check("blank → localhost fallback", normalizeBaseUrl("") === "http://localhost:3000" && normalizeBaseUrl(undefined) === "http://localhost:3000");
check("strips trailing slashes", normalizeBaseUrl("https://acme.com/") === "https://acme.com" && normalizeBaseUrl("https://acme.com///") === "https://acme.com");
check("trims whitespace", normalizeBaseUrl("  https://acme.com  ") === "https://acme.com");

// --- absoluteUrl ------------------------------------------------------------
check("root path → base only", absoluteUrl("https://acme.com", "/") === "https://acme.com");
check("empty path → base only", absoluteUrl("https://acme.com", "") === "https://acme.com");
check("single slash boundary", absoluteUrl("https://acme.com", "projects/x") === "https://acme.com/projects/x");
check("leading slash collapsed", absoluteUrl("https://acme.com/", "/projects/x") === "https://acme.com/projects/x");

// --- buildSitemapEntries ----------------------------------------------------
{
  const entries = buildSitemapEntries("https://acme.com", [
    { path: "/", priority: 1, changeFrequency: "weekly" },
    { path: "/projects/b", lastModified: "2026-06-01T00:00:00Z" },
    { path: "/projects/a", lastModified: "2026-05-01T00:00:00Z" },
    { path: "/projects/a", lastModified: "2026-05-09T00:00:00Z" }, // dup → dropped
  ]);
  check("de-duplicates by resolved URL", entries.length === 3);
  check("sorted by url", entries.map((e) => e.url).join(",") === "https://acme.com,https://acme.com/projects/a,https://acme.com/projects/b");
  check("absolute urls", entries.every((e) => e.url.startsWith("https://acme.com")));
  check("parses lastModified to Date", entries.find((e) => e.url.endsWith("/projects/b"))?.lastModified instanceof Date);
  check("carries priority/changeFrequency", entries.find((e) => e.url === "https://acme.com")?.priority === 1);
  const bad = buildSitemapEntries("https://acme.com", [{ path: "/x", lastModified: "not-a-date" }]);
  check("invalid lastModified dropped (not NaN Date)", bad[0]?.lastModified === undefined);
}

// --- security headers -------------------------------------------------------
{
  const keys = SECURITY_HEADERS.map((h) => h.key);
  for (const required of REQUIRED_SECURITY_HEADER_KEYS) {
    check(`security header present: ${required}`, keys.includes(required));
  }
  check("HSTS has a long max-age", SECURITY_HEADERS.find((h) => h.key === "Strict-Transport-Security")?.value.includes("max-age=63072000") === true);
  check("X-Content-Type-Options is nosniff", SECURITY_HEADERS.find((h) => h.key === "X-Content-Type-Options")?.value === "nosniff");
  check("no Content-Security-Policy (deferred to P2)", !keys.includes("Content-Security-Policy"));
}

if (failures > 0) {
  console.error(`\n✗ ${failures} site SEO/security assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ site SEO/security (P1) pure assertions passed.");
