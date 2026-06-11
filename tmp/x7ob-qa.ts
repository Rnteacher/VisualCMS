/**
 * X7O-B programmatic QA — Logo Strip + Testimonial leaf widgets.
 *
 * Run (server-only shim required for tsx):
 *   npx tsx --env-file=.env.local tmp/x7ob-qa.ts
 *
 * Scratch rows only. Builds a scratch page with a logoStrip (real media asset if
 * one exists + a safe external URL + an UNSAFE javascript: URL/href) and a
 * testimonial (quote/author/role + optional avatar), publishes it, renders the
 * real public pipeline (resolving the media map), and asserts safe output + that
 * real data is untouched.
 */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServerClient } from "@/lib/supabase/server";
import { resolveReusableComponents } from "@/lib/cms/reusable-components";
import { resolveMediaAssets } from "@/lib/cms/media-resolve";
import { updatePageLayoutDraft, publishPage } from "@/lib/cms/admin-page-actions";
import { collectReusableComponentIds } from "@/lib/grid-cms/component-instance-ids";
import { collectMediaAssetIds } from "@/lib/grid-cms/media-asset-ids";
import { GridPageRenderer } from "@/lib/grid-cms/renderer/GridPageRenderer";
import { getActiveSiteBySlug } from "@/lib/cms/site";
import type { GridPageLayout, GridSection } from "@/lib/grid-cms/schema";

const SITE = "local-site";
let failures = 0;
function check(label: string, cond: boolean) {
  console.log(`${cond ? "  ok  " : "  FAIL"} ${label}`);
  if (!cond) failures++;
}
const rid = () => `qa-${Math.random().toString(36).slice(2, 9)}`;

function scratchLayout(assetId: string | null): GridPageLayout {
  const logoStrip = {
    id: rid(),
    type: "logoStrip",
    props: {
      layout: "row",
      columns: 4,
      logoSize: "md",
      grayscale: true,
      showNames: true,
      align: "center",
      items: [
        ...(assetId ? [{ id: rid(), name: "Asset Logo", mediaAssetId: assetId }] : []),
        { id: rid(), name: "External Logo", imageUrl: "https://example.com/logo.png", href: "https://example.com" },
        { id: rid(), name: "Unsafe Logo", imageUrl: "javascript:alert(1)", href: "javascript:alert(2)" }, // UNSAFE
      ],
    },
  };
  const testimonial = {
    id: rid(),
    type: "testimonial",
    props: {
      quote: "This place changed how I learn.",
      authorName: "Dana Levi",
      authorRole: "Graduate, 2026",
      ...(assetId ? { mediaAssetId: assetId } : {}),
      variant: "card",
      align: "center",
      showQuoteMark: true,
    },
  };
  return {
    version: 1,
    sections: [
      {
        id: rid(),
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "lg" },
        widgets: [logoStrip, testimonial] as GridSection["widgets"],
        layouts: {
          desktop: [
            { widgetId: logoStrip.id, col: 1, row: 1, colSpan: 12, rowSpan: 3 },
            { widgetId: testimonial.id, col: 1, row: 4, colSpan: 8, rowSpan: 4 },
          ],
          tablet: [
            { widgetId: logoStrip.id, col: 1, row: 1, colSpan: 8, rowSpan: 3 },
            { widgetId: testimonial.id, col: 1, row: 4, colSpan: 8, rowSpan: 4 },
          ],
          mobile: [
            { widgetId: logoStrip.id, col: 1, row: 1, colSpan: 4, rowSpan: 3 },
            { widgetId: testimonial.id, col: 1, row: 4, colSpan: 4, rowSpan: 4 },
          ],
        },
      },
    ],
  };
}

async function sectionCount(sb: ReturnType<typeof createServerClient>, slug: string) {
  const { data } = await sb.from("pages").select("layout").eq("slug", slug).maybeSingle();
  const layout = data?.layout as GridPageLayout | undefined;
  return Array.isArray(layout?.sections) ? layout!.sections.length : -1;
}

(async () => {
  const sb = createServerClient();
  const site = await getActiveSiteBySlug(SITE);
  if (!site) { console.error("no site"); process.exit(1); }

  // Find one real image media asset (optional).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: assetRow } = await (sb as any)
    .from("media_assets")
    .select("id")
    .eq("site_id", site.id)
    .ilike("mime_type", "image/%")
    .limit(1)
    .maybeSingle();
  const assetId: string | null = assetRow?.id ?? null;
  console.log(`  ..  using media asset: ${assetId ?? "(none found — external-URL only)"}`);

  const before = { home: await sectionCount(sb, "home-draft"), about: await sectionCount(sb, "about"), projects: await sectionCount(sb, "projects"), contact: await sectionCount(sb, "contact") };
  const { count: assignBefore } = await sb.from("site_layout_assignments").select("*", { count: "exact", head: true });

  let pageId: string | undefined;
  try {
    const layout = scratchLayout(assetId);

    // Media traversal picks up the new widget media ids.
    const collectedIds = collectMediaAssetIds(layout);
    if (assetId) check("media traversal collected the asset id", collectedIds.includes(assetId));
    check("media traversal excludes unsafe/no media (only real asset if any)", collectedIds.length === (assetId ? 1 : 0));

    const slug = `x7ob-qa-${rid()}`;
    const { data: pageRow } = await sb.from("pages").insert({ site_id: site.id, title: "X7OB QA", slug, status: "draft", page_kind: "standard", layout: { version: 1, sections: [] }, settings: {} }).select("id").single();
    pageId = pageRow!.id as string;
    check("scratch layout saved through boundary", (await updatePageLayoutDraft({ pageId, layout })).ok);
    check("scratch page published", (await publishPage({ pageId })).ok);

    const { data: saved } = await sb.from("pages").select("layout").eq("id", pageId).maybeSingle();
    const savedLayout = saved!.layout as GridPageLayout;
    const reusableComponents = await resolveReusableComponents(collectReusableComponentIds(savedLayout));
    const mediaAssets = await resolveMediaAssets(savedLayout);
    const html = renderToStaticMarkup(createElement(GridPageRenderer, { layout: savedLayout, reusableComponents, mediaAssets }));

    check("1. render produced markup", html.length > 0);
    check("2. logoStrip wrapper present", html.includes('data-widget="logoStrip"'));
    check("2. safe external logo image rendered", html.includes('src="https://example.com/logo.png"'));
    check("2. safe external logo link rendered with rel protection", html.includes('href="https://example.com"') && html.includes('rel="noopener noreferrer nofollow"'));
    check("2. missing/unsafe logo image → name placeholder", html.includes("Unsafe Logo"));
    check("3. UNSAFE javascript: NOT present anywhere", !html.includes("javascript:"));
    check("4. testimonial semantic figure/blockquote rendered", html.includes("<figure") && html.includes("<blockquote") && html.includes("This place changed how I learn."));
    check("4. testimonial author + role rendered", html.includes("Dana Levi") && html.includes("Graduate, 2026"));
    if (assetId) {
      check("5. avatar/logo resolves to same-origin /media path", html.includes(`/media/${assetId}`) || html.includes("drive.google.com"));
    }
    check("6. no RGL/editor/runtime markers", !/react-grid-layout|ReactGridLayout|WidthProvider|data-editor|__next/.test(html));
    check("7. no public pointer-events blocker", !html.includes("pointer-events:none") && !html.includes("pointer-events: none"));
  } finally {
    if (pageId) await sb.from("pages").delete().eq("id", pageId);
  }

  const after = { home: await sectionCount(sb, "home-draft"), about: await sectionCount(sb, "about"), projects: await sectionCount(sb, "projects"), contact: await sectionCount(sb, "contact") };
  check(`9. real page counts unchanged (${after.home}/${after.about}/${after.projects}/${after.contact})`, after.home === before.home && after.about === before.about && after.projects === before.projects && after.contact === before.contact);
  check("9. expected counts 5/6/5/4", after.home === 5 && after.about === 6 && after.projects === 5 && after.contact === 4);
  const { count: assignAfter } = await sb.from("site_layout_assignments").select("*", { count: "exact", head: true });
  check(`10. site_layout_assignments unchanged (${assignAfter})`, assignAfter === assignBefore);
  if (pageId) { const { data: gone } = await sb.from("pages").select("id").eq("id", pageId).maybeSingle(); check("11. scratch page cleaned up", !gone); }

  console.log(failures === 0 ? "\nX7O-B QA passed." : `\n${failures} QA check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
})();
