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
 *   4. Load content entry (publishedOnly=true — draft/archived → 404).
 *   5. Apply existing resolver pipeline (bindings → field values → widget props).
 *   6. Resolve media assets + theme (parallel).
 *   7. Wrap with ThemeVariables and render via GridPageRenderer.
 *
 * Architectural constraints:
 *   - Public renderer (GridPageRenderer) remains binding-unaware.
 *   - Resolver-before-render pattern preserved.
 *   - No RGL imports.
 *   - No Supabase queries inside GridPageRenderer.
 *   - Literal widget props remain the fallback when bindings are missing.
 *
 * Entry status (Phase 6AA):
 *   Only published entries are served at public single routes.
 *   Draft and archived entries return 404.
 *   The query-param preview route (/preview/[slug]?entryId=...) still works
 *   for draft entries — it does not filter by status.
 */

import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import { ThemeVariables } from "@/components/theme/ThemeVariables";
import { getSiteTheme } from "@/lib/cms/site-theme";
import {
  collectMediaAssetIds,
  collectMediaAssetIdsFromSections,
  resolveMediaAssetsByIds,
} from "@/lib/cms/media-resolve";
import { resolvePageBindingsForEntry } from "@/lib/cms/content-binding-resolver";
import { resolveReusableComponents } from "@/lib/cms/reusable-components";
import { resolveSiteLayoutSlotsForPage } from "@/lib/cms/site-layout-assignments";
import { SiteLayoutComposition } from "@/lib/grid-cms/renderer/SiteLayoutComposition";
import { collectReusableComponentIds } from "@/lib/grid-cms/component-instance-ids";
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
    publishedOnly: true,
  });
  if (!entryResult.ok || !entryResult.entry) return {};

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
  // Phase 6AA: publishedOnly: true — draft and archived entries return 404.
  // The query-param preview route (/preview/[slug]?entryId=...) does not
  // enforce this filter, so draft entries remain accessible for admin preview.
  const entryResult = await getContentEntryBySlugAndContentTypeId({
    siteSlug: SITE_SLUG,
    contentTypeId: template.contentTypeId,
    slug: entrySlug,
    publishedOnly: true,
  });

  if (!entryResult.ok || !entryResult.entry) {
    notFound();
  }

  const entry = entryResult.entry;

  // ── Step 5: apply binding resolver (resolver-before-render) ──────────────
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

  // ── Step 6: resolve theme, page componentInstances, and header/footer slots
  // Slot resolution uses the routeBase + content type + template page context.
  const componentIds = collectReusableComponentIds(layout);
  const [theme, reusableComponents, slots] = await Promise.all([
    getSiteTheme(SITE_SLUG),
    resolveReusableComponents(componentIds),
    resolveSiteLayoutSlotsForPage({
      siteSlug: SITE_SLUG,
      pageId: page.id,
      routeBase: template.routeBase,
      contentTypeId: template.contentTypeId,
    }),
  ]);

  // Collect media IDs from header + page + footer + resolved page components.
  const mediaAssets = await resolveMediaAssetsByIds([
    ...(slots.header
      ? collectMediaAssetIdsFromSections(slots.header.layoutJson)
      : []),
    ...collectMediaAssetIds(layout),
    ...(slots.footer
      ? collectMediaAssetIdsFromSections(slots.footer.layoutJson)
      : []),
    ...Object.values(reusableComponents).flatMap((component) =>
      collectMediaAssetIdsFromSections(component.layoutJson),
    ),
  ]);

  // ── Step 7: render ────────────────────────────────────────────────────────
  return (
    <ThemeVariables theme={theme}>
      <main dir="rtl" className="min-h-screen">
        <header className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
          <h1 className="text-4xl font-bold tracking-normal">{entry.title}</h1>
        </header>
        <SiteLayoutComposition
          layout={layout}
          mediaAssets={mediaAssets}
          reusableComponents={reusableComponents}
          headerSections={slots.header?.layoutJson}
          footerSections={slots.footer?.layoutJson}
        />
      </main>
    </ThemeVariables>
  );
}
