/**
 * X7O-F programmatic QA - List + AnchorMenu leaf widgets.
 *
 * Run:
 *   npx tsx --env-file=.env.local tmp/x7of-qa.ts
 *
 * Scratch rows only. Builds a scratch page with manual section anchors, a
 * plain-text list, and an internal anchor menu; publishes it, renders the real
 * public pipeline, and asserts safe output plus unchanged real page counts and
 * site_layout_assignments.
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
import { normalizeAnchorMenuProps } from "@/lib/grid-cms/anchor-menu-utils";
import { normalizeListProps } from "@/lib/grid-cms/list-utils";
import type { GridPageLayout, GridSection } from "@/lib/grid-cms/schema";

const SITE = "local-site";
let failures = 0;
function check(label: string, cond: boolean) {
  console.log(`${cond ? "  ok  " : "  FAIL"} ${label}`);
  if (!cond) failures++;
}
const rid = () => `qa-${Math.random().toString(36).slice(2, 9)}`;

function textWidget(id: string, text: string) {
  return { id, type: "text", props: { text } };
}

function scratchLayout(): GridPageLayout {
  const menuId = rid();
  const listId = rid();
  const overviewTextId = rid();
  const requirementsTextId = rid();
  const contactTextId = rid();

  const anchorMenu = {
    id: menuId,
    type: "anchorMenu",
    props: {
      title: "Jump to",
      layout: "horizontal",
      style: "pills",
      items: [
        { id: rid(), label: "Overview", anchorId: "#overview" },
        { id: rid(), label: "Requirements", anchorId: "requirements" },
        { id: rid(), label: "Contact", anchorId: "contact-section" },
        { id: rid(), label: "", anchorId: "skip-empty-label" },
        { id: rid(), label: "Bad", anchorId: "https://evil.example/#bad" },
      ],
    },
  };
  const list = {
    id: listId,
    type: "list",
    props: {
      kind: "check",
      density: "normal",
      markerTone: "success",
      items: [
        { id: rid(), text: "Bring notes" },
        { id: rid(), text: "Confirm schedule" },
        { id: rid(), text: "Plain <script>alert(1)</script>" },
        { id: rid(), text: "Share feedback" },
      ],
    },
  };

  return {
    version: 1,
    sections: [
      {
        id: rid(),
        type: "gridSection",
        settings: {
          maxWidth: "wide",
          background: "default",
          paddingY: "lg",
          anchorId: "overview",
        },
        widgets: [textWidget(overviewTextId, "Overview"), anchorMenu] as GridSection["widgets"],
        layouts: {
          desktop: [
            { widgetId: overviewTextId, col: 1, row: 1, colSpan: 8, rowSpan: 2 },
            { widgetId: menuId, col: 1, row: 3, colSpan: 8, rowSpan: 2 },
          ],
          tablet: [
            { widgetId: overviewTextId, col: 1, row: 1, colSpan: 8, rowSpan: 2 },
            { widgetId: menuId, col: 1, row: 3, colSpan: 8, rowSpan: 2 },
          ],
          mobile: [
            { widgetId: overviewTextId, col: 1, row: 1, colSpan: 4, rowSpan: 2 },
            { widgetId: menuId, col: 1, row: 3, colSpan: 4, rowSpan: 3 },
          ],
        },
      },
      {
        id: rid(),
        type: "gridSection",
        settings: {
          maxWidth: "normal",
          background: "muted",
          paddingY: "md",
          anchorId: "requirements",
        },
        widgets: [textWidget(requirementsTextId, "Requirements"), list] as GridSection["widgets"],
        layouts: {
          desktop: [
            { widgetId: requirementsTextId, col: 1, row: 1, colSpan: 8, rowSpan: 2 },
            { widgetId: listId, col: 1, row: 3, colSpan: 6, rowSpan: 3 },
          ],
          tablet: [
            { widgetId: requirementsTextId, col: 1, row: 1, colSpan: 8, rowSpan: 2 },
            { widgetId: listId, col: 1, row: 3, colSpan: 6, rowSpan: 3 },
          ],
          mobile: [
            { widgetId: requirementsTextId, col: 1, row: 1, colSpan: 4, rowSpan: 2 },
            { widgetId: listId, col: 1, row: 3, colSpan: 4, rowSpan: 4 },
          ],
        },
      },
      {
        id: rid(),
        type: "gridSection",
        settings: {
          maxWidth: "normal",
          background: "default",
          paddingY: "md",
          anchorId: "contact-section",
        },
        widgets: [textWidget(contactTextId, "Contact")] as GridSection["widgets"],
        layouts: {
          desktop: [{ widgetId: contactTextId, col: 1, row: 1, colSpan: 8, rowSpan: 2 }],
          tablet: [{ widgetId: contactTextId, col: 1, row: 1, colSpan: 8, rowSpan: 2 }],
          mobile: [{ widgetId: contactTextId, col: 1, row: 1, colSpan: 4, rowSpan: 2 }],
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
    check("media traversal collects 0 ids from list/anchorMenu", collectMediaAssetIds(layout).length === 0);
    check("list helper keeps plain text and normalizes options", (() => {
      const fixed = normalizeListProps({
        kind: "check",
        density: "bad",
        items: [{ id: "x", text: "<b>A</b>" }],
      });
      return fixed.kind === "check" && fixed.density === "normal" && fixed.items[0]?.text === "<b>A</b>";
    })());
    check("anchor helper normalizes hash ids and removes URL schemes", (() => {
      const fixed = normalizeAnchorMenuProps({
        items: [
          { id: "a", label: "A", anchorId: "#Overview" },
          { id: "b", label: "B", anchorId: "https://evil.example/#bad" },
        ],
      });
      return fixed.items[0]?.anchorId === "overview" && fixed.items.every((item) => !item.anchorId.includes("://"));
    })());

    const slug = `x7of-qa-${rid()}`;
    const { data: pageRow } = await sb
      .from("pages")
      .insert({
        site_id: site.id,
        title: "X7OF QA",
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
    check("2. list renders semantic ul", html.includes('data-widget="list"') && html.includes("<ul") && !html.includes("<input"));
    check("3. anchorMenu renders semantic nav", html.includes('data-widget="anchorMenu"') && html.includes("<nav"));
    check("4. anchorMenu emits internal hash hrefs", html.includes('href="#overview"') && html.includes('href="#requirements"') && html.includes('href="#contact-section"') && !html.includes('href="https://'));
    check("5. raw HTML injection is escaped", html.includes("&lt;script&gt;alert(1)&lt;/script&gt;") && !html.includes("<script>alert"));
    check("6. empty anchor label is skipped", !html.includes('href="#skip-empty-label"'));
    check("7. section anchors render as ids", html.includes('id="overview"') && html.includes('id="requirements"') && html.includes('id="contact-section"'));
    check("8. no dangerous schemes", !/javascript:|data:text\/html|vbscript:/i.test(html));
    check("9. no RGL/editor/runtime markers", !/react-grid-layout|ReactGridLayout|WidthProvider|data-editor/.test(html));
    check("10. no public pointer-events blocker", !html.includes("pointer-events:none") && !html.includes("pointer-events: none"));
  } finally {
    if (pageId) await sb.from("pages").delete().eq("id", pageId);
  }

  const after = {
    home: await sectionCount(sb, "home-draft"),
    about: await sectionCount(sb, "about"),
    projects: await sectionCount(sb, "projects"),
    contact: await sectionCount(sb, "contact"),
  };
  check(`11. real page counts unchanged (${after.home}/${after.about}/${after.projects}/${after.contact})`, after.home === before.home && after.about === before.about && after.projects === before.projects && after.contact === before.contact);
  check("12. expected counts 5/6/5/4", after.home === 5 && after.about === 6 && after.projects === 5 && after.contact === 4);
  const { count: assignAfter } = await sb
    .from("site_layout_assignments")
    .select("*", { count: "exact", head: true });
  check(`13. site_layout_assignments unchanged (${assignAfter})`, assignAfter === assignBefore);
  if (pageId) {
    const { data: gone } = await sb.from("pages").select("id").eq("id", pageId).maybeSingle();
    check("14. scratch page cleaned up", !gone);
  }

  console.log(failures === 0 ? "\nX7O-F QA passed." : `\n${failures} QA check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
})();
