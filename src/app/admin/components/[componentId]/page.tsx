import type { CSSProperties } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ComponentEditorShell } from "@/components/admin/components/ComponentEditorShell";
import { getSiteTheme } from "@/lib/cms/site-theme";
import { buildCssVars } from "@/lib/theme";
import { getReusableComponentById, resolveReusableComponents } from "@/lib/cms/reusable-components";
import {
  collectMediaAssetIds,
  collectMediaAssetIdsFromSections,
  resolveMediaAssetsByIds,
} from "@/lib/cms/media-resolve";
import { collectReusableComponentIds } from "@/lib/grid-cms/component-instance-ids";
import type { GridPageLayout } from "@/lib/grid-cms/schema";
import { he } from "@/lib/i18n/he";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

/**
 * Only allow internal admin return paths — no open redirects. Must start with
 * "/admin/" and contain no scheme or protocol-relative prefix.
 */
function sanitizeReturnTo(value: string | undefined): string | null {
  if (!value) return null;
  if (!value.startsWith("/admin/")) return null;
  if (value.startsWith("/admin//")) return null;
  if (value.includes("://") || value.includes("\\")) return null;
  return value;
}

export default async function AdminComponentEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ componentId: string }>;
  searchParams?: Promise<{ from?: string; returnTo?: string }>;
}) {
  await connection();

  const { componentId } = await params;
  const query = searchParams ? await searchParams : {};
  const returnTo = sanitizeReturnTo(query.returnTo);
  const componentEditorT = he.admin.components.editor;
  // Back navigation: edit-source returnTo (page editor) > site-layout context
  // (now the retired site-layout page → design-units library) > admin.
  const backHref = returnTo
    ? returnTo
    : query.from === "site-layout"
      ? "/admin/design-units"
      : "/admin";
  const backLabel = returnTo
    ? componentEditorT.backToPage
    : query.from === "site-layout"
      ? componentEditorT.backToSiteLayout
      : componentEditorT.backToAdmin;
  const siteSlug = await getActiveAdminSiteSlug();
  const result = await getReusableComponentById({
    siteSlug,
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
  // Theme-token preview: expose the site theme's `--cms-*` custom properties to
  // the component editor so token-based widget styles preview on the canvas
  // (matches the page editor + the live render). `display:contents` keeps the
  // wrapper out of layout; the chrome uses `--vc-*`/Tailwind so it's inert there.
  const themeVars = buildCssVars(await getSiteTheme(siteSlug));

  return (
    <div style={{ display: "contents", ...themeVars } as CSSProperties}>
      <ComponentEditorShell
        componentId={component.id}
        name={component.name}
        status={component.status}
        category={component.category}
        version={component.version}
        initialLayout={initialLayout}
        mediaAssets={mediaAssets}
        reusableComponents={reusableComponents}
        backHref={backHref}
        backLabel={backLabel}
      />
    </div>
  );
}
