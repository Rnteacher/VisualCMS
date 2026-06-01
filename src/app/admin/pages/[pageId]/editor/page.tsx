import Link from "next/link";
import { connection } from "next/server";
import { VisualPageEditorShell } from "@/components/admin/pages/visual-editor/VisualPageEditorShell";
import { getAdminPageById } from "@/lib/cms/admin-pages";
import { resolveReusableComponents } from "@/lib/cms/reusable-components";
import {
  collectMediaAssetIds,
  collectMediaAssetIdsFromSections,
  resolveMediaAssetsByIds,
} from "@/lib/cms/media-resolve";
import { collectReusableComponentIds } from "@/lib/grid-cms/component-instance-ids";
import { normalizeGridPageLayout } from "@/lib/grid-cms/validate";
import { he } from "@/lib/i18n/he";

export default async function AdminVisualPageEditorPage({
  params,
}: {
  params: Promise<{ pageId: string }>;
}) {
  await connection();

  const { pageId } = await params;
  const page = await getAdminPageById(pageId);

  if (!page) {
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

  const initialLayout = normalizeGridPageLayout(page.layout);
  const reusableComponents = await resolveReusableComponents(
    collectReusableComponentIds(initialLayout),
  );
  const mediaAssetIds = [
    ...collectMediaAssetIds(initialLayout),
    ...Object.values(reusableComponents).flatMap((component) =>
      collectMediaAssetIdsFromSections(component.layoutJson),
    ),
  ];
  const mediaAssets = await resolveMediaAssetsByIds(mediaAssetIds);

  return (
    <VisualPageEditorShell
      pageId={page.id}
      initialLayout={initialLayout}
      title={page.title}
      slug={page.slug}
      status={page.status}
      seoTitle={page.seo_title}
      seoDescription={page.seo_description}
      mediaAssets={mediaAssets}
      reusableComponents={reusableComponents}
    />
  );
}
