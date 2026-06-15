/**
 * robots.txt (Phase P1) — allow public content, keep tooling/internal routes
 * out of the index, and point crawlers at the sitemap.
 */

import type { MetadataRoute } from "next";
import { getSiteBaseUrl } from "@/lib/site/site-url";
import { absoluteUrl } from "@/lib/site/site-url";

export default function robots(): MetadataRoute.Robots {
  const base = getSiteBaseUrl();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Admin tooling, API endpoints, auth, preview, media proxy, debug — never
      // index these.
      disallow: ["/admin", "/api", "/auth", "/preview", "/media", "/debug"],
    },
    sitemap: absoluteUrl(base, "/sitemap.xml"),
    host: base,
  };
}
