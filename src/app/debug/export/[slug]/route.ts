/**
 * GET /debug/export/[slug] — Phase P2 verification route.
 *
 * Renders a published page to the framework-free static HTML document the
 * publish pipeline will persist, and serves it with the strict static CSP. This
 * is a verification/preview surface (under /debug, robots-disallowed,
 * X-Robots-Tag noindex) — NOT the production static-serve path (which exports at
 * publish-time to storage; deferred). CSS bundling is also deferred, so the
 * preview is structural (framework-free) HTML without the compiled stylesheet.
 */

import { type NextRequest, NextResponse } from "next/server";
import { getPublishedPageBySlug } from "@/lib/cms/pages";
import { getActiveProjectSlug } from "@/lib/cms/active-project";
import { getSiteBaseUrl, absoluteUrl } from "@/lib/site/site-url";
import { renderStaticPageHtml } from "@/lib/cms/render-static-page";
import { STATIC_PUBLIC_CSP } from "@/lib/site/static-export";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const page = await getPublishedPageBySlug(getActiveProjectSlug(), slug);
  if (!page) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  }

  const canonical = absoluteUrl(getSiteBaseUrl(), slug === "home" ? "/" : `/${slug}`);

  // The static export requires the page to be FULLY server-renderable. The
  // known D1 client-component leaks (icon→lucide, tabs→TabsClient) have been
  // converted to server-safe inline SVG / runtime-driven widgets, so this should
  // succeed; the guard remains in case a future widget reintroduces a leak.
  let html: string;
  try {
    html = await renderStaticPageHtml(page, { canonical });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        exportable: false,
        reason: "client_component_in_tree",
        detail: err instanceof Error ? err.message : String(err),
        note: "A widget in this page renders a client component; make it server-renderable (inline SVG / runtime-driven) — Decision D1.",
      },
      { status: 200 },
    );
  }

  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": STATIC_PUBLIC_CSP,
      "X-Robots-Tag": "noindex",
    },
  });
}
