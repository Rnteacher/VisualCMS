import { connection } from "next/server";
import { ThemeVariables } from "@/components/theme/ThemeVariables";
import { getPublishedPageBySlug, getPreviewPageBySlug } from "@/lib/cms/pages";
import { getSiteTheme } from "@/lib/cms/site-theme";
import {
  collectMediaAssetIds,
  collectMediaAssetIdsFromSections,
  resolveMediaAssetsByIds,
} from "@/lib/cms/media-resolve";
import { resolvePageBindingsForEntry } from "@/lib/cms/content-binding-resolver";
import { resolveListingDataForLayout } from "@/lib/cms/listing-data-resolver";
import {
  documentToSections,
  normalizeGridDocument,
  redistributeSectionsToDocument,
} from "@/lib/grid-cms/document-model";
import { resolveReusableComponents } from "@/lib/cms/reusable-components";
import { resolveSiteLayoutSlotsForPage } from "@/lib/cms/site-layout-assignments";
import { SiteLayoutComposition } from "@/lib/grid-cms/renderer/SiteLayoutComposition";
import { collectReusableComponentIds } from "@/lib/grid-cms/component-instance-ids";
import type { GridPageLayout } from "@/lib/grid-cms/schema";
import { he } from "@/lib/i18n/he";
import { getActivePublicSiteSlug } from "@/lib/cms/active-public-project";
import { getCurrentUser } from "@/lib/cms/ownership";

export default async function PreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    contentType?: string;
    entry?: string;
    entryId?: string;
  }>;
}) {
  await connection();

  const { slug } = await params;
  const siteSlug = await getActivePublicSiteSlug();
  // Preview shows the signed-in owner's work-in-progress (draft OR published)
  // within their own project; an anonymous visitor gets published-only, so no
  // other tenant's drafts leak. Editing reverts a page to `draft`, so a
  // published-only preview would break immediately after any edit.
  const user = await getCurrentUser();
  const page = user
    ? await getPreviewPageBySlug(siteSlug, slug)
    : await getPublishedPageBySlug(siteSlug, slug);

  if (!page) {
    return (
      <main dir="rtl" className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="text-3xl font-bold tracking-normal text-neutral-950">
          {he.preview.notFoundTitle}
        </h1>
        <p className="mt-4 text-base leading-7 text-neutral-600">
          {he.preview.notFoundDescription}
        </p>
      </main>
    );
  }

  // ---------------------------------------------------------------------------
  // Phase 6F: runtime binding resolution (prototype).
  //
  // Triggered only when explicit query params are present:
  //   ?contentType=project&entry=demo-project   (lookup by slug)
  //   ?entryId=<uuid>                           (lookup by UUID)
  //
  // Without either param set, the layout passes through unchanged, preserving
  // the exact existing render behaviour.
  // ---------------------------------------------------------------------------

  const sp = await searchParams;
  // page.layout may be a v1 layout OR a v2 multi-canvas document (M1b). Normalise
  // to a document and run the page resolvers (binding/listing) over a FLAT view
  // (all canvases' sections) — they map sections 1:1, so the patched flat list is
  // redistributed back into the document's canvases for render. v1 renders the
  // flat layout directly; v2 renders the (patched) document segmented.
  const rawLayout = page.layout as unknown;
  const doc = normalizeGridDocument(rawLayout);
  const isV2Document =
    typeof rawLayout === "object" && rawLayout !== null && (rawLayout as { version?: unknown }).version === 2;
  let flat: GridPageLayout = { version: 1, sections: documentToSections(doc) };

  const hasEntryId = typeof sp.entryId === "string" && sp.entryId.trim() !== "";
  const hasSlugLookup =
    typeof sp.contentType === "string" &&
    sp.contentType.trim() !== "" &&
    typeof sp.entry === "string" &&
    sp.entry.trim() !== "";

  if ((hasEntryId || hasSlugLookup) && page.id) {
    const resolverInput = hasEntryId
      ? { pageId: page.id, entryId: sp.entryId!.trim(), layout: flat }
      : {
          pageId: page.id,
          contentTypeKey: sp.contentType!.trim(),
          entrySlug: sp.entry!.trim(),
          layout: flat,
        };

    const resolved = await resolvePageBindingsForEntry(resolverInput);
    flat = resolved.layout as GridPageLayout;
  }

  // H3: resolve `listing` widgets — inject published entries as cards (and
  // server-pagination meta, reading the page from the request query).
  flat = await resolveListingDataForLayout(flat, {
    searchParams: sp as Record<string, string | string[] | undefined>,
  });

  // Render the flat layout (v1) or the document with the patched sections
  // redistributed back into its canvases (v2).
  const renderLayout: unknown = isV2Document
    ? redistributeSectionsToDocument(doc, flat.sections)
    : flat;

  // Collect page-level componentInstance IDs, resolve those components, and
  // resolve the assigned header/footer slot components (Phase X5) — all in
  // parallel with the theme load. Collectors use the FLAT view so they cover
  // every canvas of a v2 document too.
  const componentIds = collectReusableComponentIds(flat);

  const [theme, reusableComponents, slots] = await Promise.all([
    getSiteTheme(siteSlug),
    resolveReusableComponents(componentIds),
    resolveSiteLayoutSlotsForPage({ siteSlug, pageId: page.id }),
  ]);

  // Collect media IDs from header + page + footer + resolved page components,
  // then resolve them once into a single shared map.
  const mediaAssets = await resolveMediaAssetsByIds([
    ...(slots.header
      ? collectMediaAssetIdsFromSections(slots.header.layoutJson)
      : []),
    ...collectMediaAssetIds(flat),
    ...(slots.footer
      ? collectMediaAssetIdsFromSections(slots.footer.layoutJson)
      : []),
    ...Object.values(reusableComponents).flatMap((component) =>
      collectMediaAssetIdsFromSections(component.layoutJson),
    ),
  ]);

  return (
    <ThemeVariables theme={theme}>
      <main dir="rtl" className="min-h-screen">
        <header className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
          <h1 className="text-4xl font-bold tracking-normal">{page.title}</h1>
        </header>
        <SiteLayoutComposition
          layout={renderLayout}
          mediaAssets={mediaAssets}
          reusableComponents={reusableComponents}
          headerSections={slots.header?.layoutJson}
          footerSections={slots.footer?.layoutJson}
          headerBehavior={theme.chrome.headerBehavior}
          pageId={page.id}
        />
      </main>
    </ThemeVariables>
  );
}
