import Link from "next/link";
import { connection } from "next/server";
import { ComponentEditorShell } from "@/components/admin/components/ComponentEditorShell";
import { getReusableComponentById, resolveReusableComponents } from "@/lib/cms/reusable-components";
import {
  collectMediaAssetIds,
  collectMediaAssetIdsFromSections,
  resolveMediaAssetsByIds,
} from "@/lib/cms/media-resolve";
import { collectReusableComponentIds } from "@/lib/grid-cms/component-instance-ids";
import type { GridPageLayout } from "@/lib/grid-cms/schema";
import { he } from "@/lib/i18n/he";

export default async function AdminComponentEditorPage({
  params,
}: {
  params: Promise<{ componentId: string }>;
}) {
  await connection();

  const { componentId } = await params;
  const result = await getReusableComponentById({
    siteSlug: "local-site",
    componentId,
  });

  if (!result.ok) {
    return (
      <main dir="rtl" className="mx-auto max-w-3xl px-6 py-16">
        <Link
          href="/admin"
          className="text-sm font-medium text-zinc-600 hover:text-zinc-950 hover:underline"
        >
          {he.admin.components.editor.backToAdmin}
        </Link>
        <section className="mt-6 rounded-lg border border-dashed border-zinc-300 bg-white p-8 text-center">
          <h1 className="text-2xl font-bold text-zinc-950">
            {he.admin.components.editor.componentNotFoundTitle}
          </h1>
          <p className="mt-3 text-sm leading-6 text-zinc-600">
            {he.admin.components.editor.componentNotFoundDescription}
          </p>
        </section>
      </main>
    );
  }

  const component = result.component;
  const initialLayout: GridPageLayout = {
    version: 1,
    sections: component.layoutJson,
  };
  const reusableComponents = await resolveReusableComponents(
    collectReusableComponentIds(initialLayout).filter((id) => id !== component.id),
  );
  const mediaAssets = await resolveMediaAssetsByIds([
    ...collectMediaAssetIds(initialLayout),
    ...Object.values(reusableComponents).flatMap((resolvedComponent) =>
      collectMediaAssetIdsFromSections(resolvedComponent.layoutJson),
    ),
  ]);

  return (
    <ComponentEditorShell
      componentId={component.id}
      name={component.name}
      status={component.status}
      category={component.category}
      version={component.version}
      initialLayout={initialLayout}
      mediaAssets={mediaAssets}
      reusableComponents={reusableComponents}
    />
  );
}
