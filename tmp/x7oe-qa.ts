/**
 * X7O-E programmatic QA - Table + Badge leaf widgets.
 *
 * Run:
 *   npx tsx --env-file=.env.local tmp/x7oe-qa.ts
 *
 * Scratch rows only. Builds a scratch page with a semantic table and badge,
 * publishes it, renders the real public pipeline, and asserts safe output plus
 * unchanged real page counts and site_layout_assignments.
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
import { normalizeTableProps } from "@/lib/grid-cms/table-utils";
import type { GridPageLayout, GridSection } from "@/lib/grid-cms/schema";

const SITE = "local-site";
let failures = 0;
function check(label: string, cond: boolean) {
  console.log(`${cond ? "  ok  " : "  FAIL"} ${label}`);
  if (!cond) failures++;
}
const rid = () => `qa-${Math.random().toString(36).slice(2, 9)}`;

function scratchLayout(): GridPageLayout {
  const table = {
    id: rid(),
    type: "table",
    props: {
      caption: "Weekly schedule",
      headers: [
        { id: rid(), text: "Day" },
        { id: rid(), text: "Start" },
        { id: rid(), text: "Topic" },
      ],
      rows: [
        {
          id: rid(),
          cells: [
            { id: rid(), text: "Sunday" },
            { id: rid(), text: "09:00" },
            { id: rid(), text: "Planning <script>alert(1)</script>" },
          ],
        },
        {
          id: rid(),
          cells: [
            { id: rid(), text: "Monday" },
            { id: rid(), text: "10:30" },
            { id: rid(), text: "Workshop" },
          ],
        },
        {
          id: rid(),
          cells: [
            { id: rid(), text: "Tuesday" },
            { id: rid(), text: "12:00" },
            { id: rid(), text: "Review" },
          ],
        },
      ],
      style: "striped",
      density: "normal",
      align: "start",
      firstColumnHeader: true,
    },
  };
  const badge = {
    id: rid(),
    type: "badge",
    props: {
      text: "Open registration",
      variant: "outline",
      tone: "success",
      size: "lg",
    },
  };
  return {
    version: 1,
    sections: [
      {
        id: rid(),
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "lg" },
        widgets: [badge, table] as GridSection["widgets"],
        layouts: {
          desktop: [
            { widgetId: badge.id, col: 1, row: 1, colSpan: 3, rowSpan: 1 },
            { widgetId: table.id, col: 1, row: 2, colSpan: 12, rowSpan: 5 },
          ],
          tablet: [
            { widgetId: badge.id, col: 1, row: 1, colSpan: 4, rowSpan: 1 },
            { widgetId: table.id, col: 1, row: 2, colSpan: 8, rowSpan: 5 },
          ],
          mobile: [
            { widgetId: badge.id, col: 1, row: 1, colSpan: 4, rowSpan: 1 },
            { widgetId: table.id, col: 1, row: 2, colSpan: 4, rowSpan: 5 },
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
  if (!site) {
    console.error("no site");
    process.exit(1);
  }

  const before = {
    home: await sectionCount(sb, "home-draft"),
    about: await sectionCount(sb, "about"),
    projects: await sectionCount(sb, "projects"),
    contact: await sectionCount(sb, "contact"),
  };
  const { count: assignBefore } = await sb
    .from("site_layout_assignments")
    .select("*", { count: "exact", head: true });

  let pageId: string | undefined;
  try {
    const layout = scratchLayout();
    check("media traversal collects 0 ids from table/badge", collectMediaAssetIds(layout).length === 0);
    check("malformed table helper repairs counts", (() => {
      const fixed = normalizeTableProps({
        headers: [{ id: "h", text: "A" }, { id: "h", text: "B" }],
        rows: [{ id: "r", cells: [{ id: "c", text: "1" }] }],
      });
      return fixed.headers.length === 2 && fixed.rows[0].cells.length === 2;
    })());

    const slug = `x7oe-qa-${rid()}`;
    const { data: pageRow } = await sb
      .from("pages")
      .insert({
        site_id: site.id,
        title: "X7OE QA",
        slug,
        status: "draft",
        page_kind: "standard",
        layout: { version: 1, sections: [] },
        settings: {},
      })
      .select("id")
      .single();
    pageId = pageRow!.id as string;
    check("scratch layout saved through boundary", (await updatePageLayoutDraft({ pageId, layout })).ok);
    check("scratch page published", (await publishPage({ pageId })).ok);

    const { data: saved } = await sb.from("pages").select("layout").eq("id", pageId).maybeSingle();
    const savedLayout = saved!.layout as GridPageLayout;
    const reusableComponents = await resolveReusableComponents(collectReusableComponentIds(savedLayout));
    const html = renderToStaticMarkup(createElement(GridPageRenderer, { layout: savedLayout, reusableComponents, mediaAssets: {} }));

    check("1. render produced markup", html.length > 0);
    check("2. table renders semantic tags", html.includes('data-widget="table"') && html.includes("<table") && html.includes("<caption") && html.includes("<thead"));
    check("3. table row headers render", html.includes('scope="row"') && html.includes("Sunday"));
    check("4. badge renders with safe token class", html.includes('data-widget="badge"') && html.includes("Open registration") && html.includes("ring-emerald-500"));
    check("5. raw HTML injection is escaped", html.includes("&lt;script&gt;alert(1)&lt;/script&gt;") && !html.includes("<script>alert"));
    check("6. no dangerous schemes", !/javascript:|data:text\/html|vbscript:/i.test(html));
    check("7. no RGL/editor/runtime markers", !/react-grid-layout|ReactGridLayout|WidthProvider|data-editor/.test(html));
    check("8. no public pointer-events blocker", !html.includes("pointer-events:none") && !html.includes("pointer-events: none"));
  } finally {
    if (pageId) await sb.from("pages").delete().eq("id", pageId);
  }

  const after = {
    home: await sectionCount(sb, "home-draft"),
    about: await sectionCount(sb, "about"),
    projects: await sectionCount(sb, "projects"),
    contact: await sectionCount(sb, "contact"),
  };
  check(`9. real page counts unchanged (${after.home}/${after.about}/${after.projects}/${after.contact})`, after.home === before.home && after.about === before.about && after.projects === before.projects && after.contact === before.contact);
  check("10. expected counts 5/6/5/4", after.home === 5 && after.about === 6 && after.projects === 5 && after.contact === 4);
  const { count: assignAfter } = await sb
    .from("site_layout_assignments")
    .select("*", { count: "exact", head: true });
  check(`11. site_layout_assignments unchanged (${assignAfter})`, assignAfter === assignBefore);
  if (pageId) {
    const { data: gone } = await sb.from("pages").select("id").eq("id", pageId).maybeSingle();
    check("12. scratch page cleaned up", !gone);
  }

  console.log(failures === 0 ? "\nX7O-E QA passed." : `\n${failures} QA check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
})();
