/**
 * Public single-entry route — Phase 6U
 *
 * Handles: GET /<routeBase>/<entrySlug>
 * Example: GET /projects/demo-project
 *
 * Resolution flow:
 *   1. Validate routeBase is not a reserved segment.
 *   2. Resolve active single content_template by routeBase.
 *   3. Load the template page (must be published).
 *   4. Load the content entry by slug + content_type_id.
 *   5. Archived entries return 404; draft entries render (entry publish UI deferred).
 *   6. Apply existing resolver pipeline (bindings → field values → hero props).
 *   7. Resolve media assets.
 *   8. Wrap with ThemeVariables and render via GridPageRenderer.
 *
 * Architectural constraints:
 *   - Public renderer (GridPageRenderer) remains binding-unaware.
 *   - Resolver-before-render pattern preserved.
 *   - No RGL imports.
 *   - No Supabase queries inside GridPageRenderer.
 *   - Literal widget props remain the fallback when bindings are missing.
 *
 * Entry status note (MVP):
 *   Entries are currently always created as "draft" — there is no entry
 *   publish UI yet.  Draft entries render at public single routes in this phase.
 *   Archived entries return 404.  A proper entry publish/unpublish flow is
 *   deferred to a future phase; at that point this route should add
 *   `entry.status !== "published"` → notFound().
 */

import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import { ThemeVariables } from "@/components/theme/ThemeVariables";
import { getSiteTheme } from "@/lib/cms/site-theme";
import { resolveMediaAssets } from "@/lib/cms/media-resolve";
import { resolvePageBindingsForEntry } from "@/lib/cms/content-binding-resolver";
import { GridPageRenderer } from "@/lib/grid-cms/renderer/GridPageRenderer";
import { getActiveSingleTemplateByRouteBase } from "@/lib/cms/content-templates";
import { getPublishedPageById } from "@/lib/cms/pages";
import { getContentEntryBySlugAndContentTypeId } from "@/lib/cms/content-entries";
import { isReservedRouteBase } from "@/lib/content-engine/template-db-types";
import type { GridPageLayout } from "@/lib/grid-cms/schema";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const SITE_SLUG = "local-site";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type Props = {
  params: Promise<{ routeBase: string; entrySlug: string }>;
};

// ---------------------------------------------------------------------------
// Metadata
// ---------------------------------------------------------------------------

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { routeBase, entrySlug } = await params;

  // Quick guards — avoid DB calls for reserved or invalid segments.
  if (isReservedRouteBase(routeBase)) return {};

  const templateResult = await getActiveSingleTemplateByRouteBase({
    siteSlug: SITE_SLUG,
    routeBase,
  });
  if (!templateResult.ok || !templateResult.template) return {};

  const template = templateResult.template;
  const page = await getPublishedPageById(SITE_SLUG, template.pageId);
  if (!page) return {};

  const entryResult = await getContentEntryBySlugAndContentTypeId({
    siteSlug: SITE_SLUG,
    contentTypeId: template.contentTypeId,
    slug: entrySlug,
  });
  if (!entryResult.ok || !entryResult.entry) return {};
  if (entryResult.entry.status === "archived") return {};

  const entryTitle = entryResult.entry.title;
  const siteTitle = page.seo_title ?? page.title;

  return {
    title: entryTitle ? `${entryTitle} | ${siteTitle}` : siteTitle,
    description: page.seo_description ?? undefined,
  };
}

// ---------------------------------------------------------------------------
// Page component
// ---------------------------------------------------------------------------

export default async function SingleEntryPage({ params }: Props) {
  await connection();

  const { routeBase, entrySlug } = await params;

  // ── Step 1: guard reserved route bases ────────────────────────────────────
  // Next.js static routes (/admin, /preview, /auth, /media, /debug) already
  // take priority in the file-system router.  This guard is a defensive
  // fallback for any edge case or future reserved segment addition.
  if (isReservedRouteBase(routeBase)) {
    notFound();
  }

  // ── Step 2: resolve active single template by routeBase ───────────────────
  const templateResult = await getActiveSingleTemplateByRouteBase({
    siteSlug: SITE_SLUG,
    routeBase,
  });

  if (!templateResult.ok || !templateResult.template) {
    notFound();
  }

  const template = templateResult.template;

  // ── Step 3: load template page (must be published) ────────────────────────
  const page = await getPublishedPageById(SITE_SLUG, template.pageId);
  if (!page) {
    // Template exists but its page is draft/archived — treat as not found.
    notFound();
  }

  // ── Step 4: load content entry by slug + content_type_id ─────────────────
  const entryResult = await getContentEntryBySlugAndContentTypeId({
    siteSlug: SITE_SLUG,
    contentTypeId: template.contentTypeId,
    slug: entrySlug,
  });

  if (!entryResult.ok || !entryResult.entry) {
    notFound();
  }

  const entry = entryResult.entry;

  // ── Step 5: status gate ───────────────────────────────────────────────────
  // Archived entries never render publicly.
  // Draft entries render (see file header — entry publish UI is deferred).
  if (entry.status === "archived") {
    notFound();
  }

  // ── Step 6: apply binding resolver (resolver-before-render) ──────────────
  let layout = page.layout as unknown as GridPageLayout;

  if (entry.id && page.id) {
    const resolved = await resolvePageBindingsForEntry({
      pageId: page.id,
      entryId: entry.id,
      layout,
    });
    // resolved.layout is always defined (falls back to original on error).
    layout = resolved.layout as GridPageLayout;
  }

  // ── Step 7: resolve media assets + theme (parallel) ───────────────────────
  const [theme, mediaAssets] = await Promise.all([
    getSiteTheme(SITE_SLUG),
    resolveMediaAssets(layout),
  ]);

  // ── Step 8: render ────────────────────────────────────────────────────────
  return (
    <ThemeVariables theme={theme}>
      <main dir="rtl" className="min-h-screen">
        <header className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
          <h1 className="text-4xl font-bold tracking-normal">{entry.title}</h1>
        </header>
        <GridPageRenderer layout={layout} mediaAssets={mediaAssets} />
      </main>
    </ThemeVariables>
  );
}
