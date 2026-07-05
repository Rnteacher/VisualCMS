/**
 * unit-snapshots — server service for E4 live unit thumbnails (#12).
 *
 * Resolves a unit's layout (page / reusable component), renders it to static HTML
 * via the SAME public `GridPageRenderer`, wraps it in a self-contained thumbnail
 * document (tokens + reset), and caches it in `unit_snapshots` keyed by a content
 * hash so repeat views skip the render. Service-role only (RLS-locked table).
 */

import "server-only";
import { createElement } from "react";
import { createServerClient } from "@/lib/supabase/server";
import { GridPageRenderer } from "@/lib/grid-cms/renderer/GridPageRenderer";
import { buildCssVars } from "@/lib/theme";
import { getSiteTheme } from "./site-theme";
import { getActiveSiteBySlug } from "./site";
import { getAdminPageById } from "./admin-pages";
import { getReusableComponentById } from "./reusable-components";
import {
  computeLayoutHash,
  snapshotIsStale,
  buildThumbnailDocument,
  cssVarsToRootCss,
} from "./unit-snapshot";

/** Load a unit's layout JSON by `(kind, id)`. `page` → pages; else → components. */
async function loadUnitLayout(
  siteSlug: string,
  kind: string,
  id: string,
): Promise<unknown | null> {
  if (kind === "page") {
    const page = await getAdminPageById(id);
    return page?.layout ?? null;
  }
  // header / footer / hero / cta / card / component all live in reusable_components.
  const result = await getReusableComponentById({ siteSlug, componentId: id });
  if (!result.ok) return null;
  return { version: 1, sections: result.component.layoutJson };
}

type SnapshotRow = { content_hash: string; html: string };

async function readSnapshot(siteId: string, kind: string, id: string): Promise<SnapshotRow | null> {
  const supabase = createServerClient();
  const { data, error } = await supabase
    .from("unit_snapshots")
    .select("content_hash, html")
    .eq("site_id", siteId)
    .eq("unit_kind", kind)
    .eq("unit_id", id)
    .maybeSingle();
  if (error) {
    console.error("[readSnapshot]", error.message);
    return null;
  }
  return (data as SnapshotRow | null) ?? null;
}

async function writeSnapshot(
  siteId: string,
  kind: string,
  id: string,
  contentHash: string,
  html: string,
): Promise<void> {
  const supabase = createServerClient();
  const { error } = await supabase
    .from("unit_snapshots")
    .upsert(
      { site_id: siteId, unit_kind: kind, unit_id: id, content_hash: contentHash, html },
      { onConflict: "site_id,unit_kind,unit_id" },
    );
  if (error) console.error("[writeSnapshot]", error.message);
}

/** Render a unit's layout to the self-contained thumbnail document. */
async function renderThumbnailDocument(layout: unknown, tokensCss: string): Promise<string> {
  // `react-dom/server` is dynamically imported so it stays OUT of the App Router
  // static module graph (Next forbids statically importing it into the RSC graph).
  const { renderToStaticMarkup } = await import("react-dom/server");
  const body = renderToStaticMarkup(
    createElement(GridPageRenderer, { layout, suppressRuntimeScripts: true }),
  );
  return buildThumbnailDocument(body, tokensCss);
}

/**
 * The cached (or freshly-rendered) thumbnail HTML document for a unit, or `null`
 * when the unit can't be resolved. Re-renders + re-caches only when the layout's
 * content hash changed since the cached snapshot. Best-effort: a cache write
 * failure still returns freshly-rendered HTML.
 */
export async function getUnitThumbnail(
  siteSlug: string,
  kind: string,
  id: string,
): Promise<string | null> {
  const site = await getActiveSiteBySlug(siteSlug);
  if (!site) return null;

  const layout = await loadUnitLayout(siteSlug, kind, id);
  if (layout == null) return null;

  const contentHash = computeLayoutHash(layout);
  const cached = await readSnapshot(site.id, kind, id);
  if (cached && !snapshotIsStale(cached.content_hash, contentHash)) {
    return cached.html;
  }

  const theme = await getSiteTheme(siteSlug);
  const tokensCss = cssVarsToRootCss(buildCssVars(theme));
  const html = await renderThumbnailDocument(layout, tokensCss);
  await writeSnapshot(site.id, kind, id, contentHash, html);
  return html;
}
