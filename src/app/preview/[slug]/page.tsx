import { connection } from "next/server";
import { ThemeVariables } from "@/components/theme/ThemeVariables";
import { getPublishedPageBySlug } from "@/lib/cms/pages";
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
import type { GridPageLayout } from "@/lib/grid-cms/schema";
import { he } from "@/lib/i18n/he";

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
  const page = await getPublishedPageBySlug("local-site", slug);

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
  // page.layout is typed as Record<string, unknown> by the CMS layer.
  // The resolver and renderer both expect GridPageLayout; cast once here.
  let layout = page.layout as unknown as GridPageLayout;

  const hasEntryId = typeof sp.entryId === "string" && sp.entryId.trim() !== "";
  const hasSlugLookup =
    typeof sp.contentType === "string" &&
    sp.contentType.trim() !== "" &&
    typeof sp.entry === "string" &&
    sp.entry.trim() !== "";

  if ((hasEntryId || hasSlugLookup) && page.id) {
    const resolverInput = hasEntryId
      ? { pageId: page.id, entryId: sp.entryId!.trim(), layout }
      : {
          pageId: page.id,
          contentTypeKey: sp.contentType!.trim(),
          entrySlug: sp.entry!.trim(),
          layout,
        };

    const resolved = await resolvePageBindingsForEntry(resolverInput);
    layout = resolved.layout as GridPageLayout;
  }

  // Collect page-level componentInstance IDs, resolve those components, and
  // resolve the assigned header/footer slot components (Phase X5) — all in
  // parallel with the theme load.
  const componentIds = collectReusableComponentIds(layout);

  const [theme, reusableComponents, slots] = await Promise.all([
    getSiteTheme("local-site"),
    resolveReusableComponents(componentIds),
    resolveSiteLayoutSlotsForPage({ siteSlug: "local-site", pageId: page.id }),
  ]);

  // Collect media IDs from header + page + footer + resolved page components,
  // then resolve them once into a single shared map.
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

  return (
    <ThemeVariables theme={theme}>
      <main dir="rtl" className="min-h-screen">
        <header className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
          <h1 className="text-4xl font-bold tracking-normal">{page.title}</h1>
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
