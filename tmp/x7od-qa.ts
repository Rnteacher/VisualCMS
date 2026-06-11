/**
 * X7O-D programmatic QA — Timeline + Map leaf widgets.
 *
 * Run (server-only shim required for tsx):
 *   npx tsx --env-file=.env.local tmp/x7od-qa.ts
 *
 * Scratch rows only. Builds a scratch page with a timeline (4 items), a valid
 * map, and an invalid map (to prove the safe placeholder), publishes it, renders
 * the real public pipeline, and asserts safe output + that real data is untouched.
 */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServerClient } from "@/lib/supabase/server";
import { resolveReusableComponents } from "@/lib/cms/reusable-components";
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

const GOOD_MAP = "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3-x7od";

function scratchLayout(): GridPageLayout {
  const timeline = {
    id: rid(),
    type: "timeline",
    props: {
      layout: "vertical",
      markerStyle: "number",
      align: "start",
      items: [
        { id: rid(), title: "Apply", text: "Submit the short form.", meta: "Step 1" },
        { id: rid(), title: "Interview", text: "Meet the team.", meta: "Step 2" },
        { id: rid(), title: "Trial week", text: "Join a real cohort.", meta: "Step 3" },
        { id: rid(), title: "Start", text: "Begin the program.", meta: "Step 4" },
      ],
    },
  };
  const goodMap = {
    id: rid(),
    type: "map",
    props: { provider: "googleMaps", embedUrl: GOOD_MAP, title: "Our campus", aspectRatio: "16:9" },
  };
  const badMap = {
    id: rid(),
    type: "map",
    props: { provider: "googleMaps", embedUrl: "javascript:alert(1)", title: "", aspectRatio: "4:3" },
  };
  return {
    version: 1,
    sections: [
      {
        id: rid(),
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "lg" },
        widgets: [timeline, goodMap, badMap] as GridSection["widgets"],
        layouts: {
          desktop: [
            { widgetId: timeline.id, col: 1, row: 1, colSpan: 12, rowSpan: 5 },
            { widgetId: goodMap.id, col: 1, row: 6, colSpan: 6, rowSpan: 5 },
            { widgetId: badMap.id, col: 7, row: 6, colSpan: 6, rowSpan: 5 },
          ],
          tablet: [
            { widgetId: timeline.id, col: 1, row: 1, colSpan: 8, rowSpan: 5 },
            { widgetId: goodMap.id, col: 1, row: 6, colSpan: 8, rowSpan: 5 },
            { widgetId: badMap.id, col: 1, row: 11, colSpan: 8, rowSpan: 5 },
          ],
          mobile: [
            { widgetId: timeline.id, col: 1, row: 1, colSpan: 4, rowSpan: 5 },
            { widgetId: goodMap.id, col: 1, row: 6, colSpan: 4, rowSpan: 5 },
            { widgetId: badMap.id, col: 1, row: 11, colSpan: 4, rowSpan: 5 },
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

  const before = { home: await sectionCount(sb, "home-draft"), about: await sectionCount(sb, "about"), projects: await sectionCount(sb, "projects"), contact: await sectionCount(sb, "contact") };
  const { count: assignBefore } = await sb.from("site_layout_assignments").select("*", { count: "exact", head: true });

  let pageId: string | undefined;
  try {
    const layout = scratchLayout();
    check("media traversal collects 0 ids from these widgets", collectMediaAssetIds(layout).length === 0);

    const slug = `x7od-qa-${rid()}`;
    const { data: pageRow } = await sb.from("pages").insert({ site_id: site.id, title: "X7OD QA", slug, status: "draft", page_kind: "standard", layout: { version: 1, sections: [] }, settings: {} }).select("id").single();
    pageId = pageRow!.id as string;
    check("scratch layout saved through boundary", (await updatePageLayoutDraft({ pageId, layout })).ok);
    check("scratch page published", (await publishPage({ pageId })).ok);

    const { data: saved } = await sb.from("pages").select("layout").eq("id", pageId).maybeSingle();
    const savedLayout = saved!.layout as GridPageLayout;
    const reusableComponents = await resolveReusableComponents(collectReusableComponentIds(savedLayout));
    const html = renderToStaticMarkup(createElement(GridPageRenderer, { layout: savedLayout, reusableComponents, mediaAssets: {} }));

    check("1. render produced markup", html.length > 0);
    check("2. timeline wrapper + titles/text/meta render", html.includes('data-widget="timeline"') && html.includes("Trial week") && html.includes("Join a real cohort.") && html.includes("Step 4"));
    check("3. valid map renders an iframe with allowlisted src", html.includes('data-widget="map"') && html.includes("<iframe") && html.includes("https://www.google.com/maps/embed"));
    check("4. invalid map renders NO iframe for the unsafe URL", !html.includes("javascript:"));
    check("5. no raw iframe payload / dangerous schemes", !/javascript:|data:text\/html|vbscript:/.test(html));
    check("6. no RGL/editor/runtime markers", !/react-grid-layout|ReactGridLayout|WidthProvider|data-editor|__next/.test(html));
    check("6. no <script>", !html.includes("<script"));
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

  console.log(failures === 0 ? "\nX7O-D QA passed." : `\n${failures} QA check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
})();
