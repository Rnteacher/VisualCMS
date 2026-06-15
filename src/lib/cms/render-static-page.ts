/**
 * render-static-page.ts — server-only: render a published PAGE to a complete,
 * framework-free HTML document (Phase P2 / Decision D1).
 *
 * Resolves the page exactly like the SSR path (`resolvePublicPageRender`) and
 * turns the SYNC `PublicPageComposition` into static markup via
 * `renderToStaticMarkup` — no React hydration, no Next bundle — then wraps it in
 * a standalone document. This is the unit the publish pipeline will persist and
 * the static-serve mode will return.
 */

import "server-only";
import { createElement } from "react";
import type { Page } from "./pages";
import { resolvePublicPageRender } from "./public-page-render";
import { PublicPageComposition } from "@/components/public/PublicPageComposition";
import { buildStaticHtmlDocument } from "@/lib/site/static-export";

export async function renderStaticPageHtml(
  page: Page,
  opts: { cssHref?: string | null; canonical?: string | null } = {},
): Promise<string> {
  const resolved = await resolvePublicPageRender(page);
  // `react-dom/server` is dynamically imported so it stays OUT of the App Router
  // static module graph (Next 16 forbids statically importing it into the RSC
  // tree). This is the static-export render — intentionally to a string.
  const { renderToStaticMarkup } = await import("react-dom/server");
  const bodyHtml = renderToStaticMarkup(createElement(PublicPageComposition, { resolved }));

  return buildStaticHtmlDocument({
    lang: "he",
    dir: "rtl",
    title: page.seo_title ?? page.title,
    description: page.seo_description,
    bodyHtml,
    cssHref: opts.cssHref ?? null,
    canonical: opts.canonical ?? null,
  });
}
