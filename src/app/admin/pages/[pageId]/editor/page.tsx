import type { CSSProperties } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { VisualPageEditorShell } from "@/components/admin/pages/visual-editor/VisualPageEditorShell";
import { getAdminPageById } from "@/lib/cms/admin-pages";
import { getSiteTheme } from "@/lib/cms/site-theme";
import { buildCssVars } from "@/lib/theme";
import { resolveReusableComponents } from "@/lib/cms/reusable-components";
import { resolveSiteLayoutSlotsForPage } from "@/lib/cms/site-layout-assignments";
import {
  collectMediaAssetIds,
  collectMediaAssetIdsFromSections,
  resolveMediaAssetsByIds,
} from "@/lib/cms/media-resolve";
import { collectReusableComponentIds } from "@/lib/grid-cms/component-instance-ids";
import { documentToSections, normalizeGridDocument } from "@/lib/grid-cms/document-model";
import { he } from "@/lib/i18n/he";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";
import { currentUserOwnsPage } from "@/lib/cms/admin-page-actions";

export default async function AdminVisualPageEditorPage({
  params,
}: {
  params: Promise<{ pageId: string }>;
}) {
  await connection();

  const { pageId } = await params;
  const page = await getAdminPageById(pageId);

  // Owner-gating (M7): only load a page that belongs to the current user's
  // workspace — otherwise treat it as not found (no cross-tenant read).
  if (!page || !(await currentUserOwnsPage(pageId))) {
    return (
      <div dir="rtl" className="space-y-6">
        <Link
          href="/admin/pages"
          className="text-sm font-medium text-zinc-600 hover:text-zinc-950 hover:underline"
        >
          {he.admin.pages.detail.backToList}
        </Link>

        <section className="rounded-lg border border-dashed border-zinc-300 bg-white p-8 text-center">
          <h1 className="text-2xl font-bold text-zinc-950">
            {he.admin.pages.detail.notFoundTitle}
          </h1>
          <p className="mt-3 text-sm leading-6 text-zinc-600">
            {he.admin.pages.detail.notFoundDescription}
          </p>
        </section>
      </div>
    );
  }

  // M1b: load the page as a multi-canvas document (a v1 layout wraps to a single
  // canvas). The editor edits the ACTIVE canvas (`initialLayout` = first canvas);
  // collectors run over the FLAT view (all canvases) so media/components resolve.
  const initialDocument = normalizeGridDocument(page.layout);
  const initialLayout = {
    version: 1 as const,
    sections: initialDocument.canvases[0].sections,
  };
  const flatLayout = { version: 1 as const, sections: documentToSections(initialDocument) };
  const siteSlug = await getActiveAdminSiteSlug();
  const siteLayoutSlots = await resolveSiteLayoutSlotsForPage({
    siteSlug,
    pageId: page.id,
  });
  // Theme-token preview: expose the site theme's `--cms-color-*` / `--cms-font-*`
  // custom properties to the whole editor so widget styles that reference tokens
  // (e.g. text color = primary) PREVIEW correctly on the canvas, matching the
  // live render. `buildCssVars` emits ONLY custom properties, and the editor
  // chrome uses `--vc-*`/Tailwind (never `--cms-color-*`), so this is inert for
  // the chrome. `display:contents` keeps the wrapper out of layout entirely.
  const themeVars = buildCssVars(await getSiteTheme(siteSlug));
  const reusableComponents = await resolveReusableComponents(
    collectReusableComponentIds(flatLayout),
  );
  const mediaAssetIds = [
    ...collectMediaAssetIdsFromSections(siteLayoutSlots.header?.layoutJson ?? []),
    ...collectMediaAssetIds(flatLayout),
    ...collectMediaAssetIdsFromSections(siteLayoutSlots.footer?.layoutJson ?? []),
    ...Object.values(reusableComponents).flatMap((component) =>
      collectMediaAssetIdsFromSections(component.layoutJson),
    ),
  ];
  const mediaAssets = await resolveMediaAssetsByIds(mediaAssetIds);

  return (
    <div style={{ display: "contents", ...themeVars } as CSSProperties}>
      <VisualPageEditorShell
        pageId={page.id}
        initialLayout={initialLayout}
        initialDocument={initialDocument}
        title={page.title}
        slug={page.slug}
        status={page.status}
        seoTitle={page.seo_title}
        seoDescription={page.seo_description}
        mediaAssets={mediaAssets}
        reusableComponents={reusableComponents}
        siteLayoutSlots={siteLayoutSlots}
      />
    </div>
  );
}
