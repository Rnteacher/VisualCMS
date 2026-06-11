import { createServerClient } from "@/lib/supabase/server";
import { getActiveSiteBySlug } from "@/lib/cms/site";
import { publishPage, updatePageLayoutDraft } from "@/lib/cms/admin-page-actions";
import type { GridPageLayout, GridSection } from "@/lib/grid-cms/schema";

const SITE = "local-site";
const BASE_URL = process.env.X7OF_PREVIEW_BASE_URL ?? "http://127.0.0.1:3108";
let failures = 0;

function check(label: string, condition: boolean) {
  console.log(`${condition ? "  ok  " : "  FAIL"} ${label}`);
  if (!condition) failures++;
}

function rid() {
  return `qa-${Math.random().toString(36).slice(2, 9)}`;
}

async function fetchPreview(slug: string) {
  const response = await fetch(`${BASE_URL}/preview/${slug}`, { redirect: "manual" });
  const html = await response.text();
  return { status: response.status, html };
}

function scratchLayout(): GridPageLayout {
  const menuId = rid();
  const listId = rid();
  const textAId = rid();
  const textBId = rid();
  const textCId = rid();
  const anchorMenu = {
    id: menuId,
    type: "anchorMenu",
    props: {
      title: "Jump to",
      layout: "horizontal",
      style: "boxed",
      items: [
        { id: rid(), label: "Overview", anchorId: "#overview" },
        { id: rid(), label: "Requirements", anchorId: "requirements" },
        { id: rid(), label: "Contact", anchorId: "contact-section" },
      ],
    },
  };
  const list = {
    id: listId,
    type: "list",
    props: {
      kind: "ordered",
      density: "normal",
      markerTone: "brand",
      items: [
        { id: rid(), text: "First item" },
        { id: rid(), text: "Second item" },
        { id: rid(), text: "Plain <script>alert(1)</script>" },
      ],
    },
  };

  return {
    version: 1,
    sections: [
      {
        id: rid(),
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "lg", anchorId: "overview" },
        widgets: [
          { id: textAId, type: "text", props: { text: "Overview" } },
          anchorMenu,
        ] as GridSection["widgets"],
        layouts: {
          desktop: [
            { widgetId: textAId, col: 1, row: 1, colSpan: 8, rowSpan: 2 },
            { widgetId: menuId, col: 1, row: 3, colSpan: 8, rowSpan: 2 },
          ],
          tablet: [
            { widgetId: textAId, col: 1, row: 1, colSpan: 8, rowSpan: 2 },
            { widgetId: menuId, col: 1, row: 3, colSpan: 8, rowSpan: 2 },
          ],
          mobile: [
            { widgetId: textAId, col: 1, row: 1, colSpan: 4, rowSpan: 2 },
            { widgetId: menuId, col: 1, row: 3, colSpan: 4, rowSpan: 3 },
          ],
        },
      },
      {
        id: rid(),
        type: "gridSection",
        settings: { maxWidth: "normal", background: "muted", paddingY: "md", anchorId: "requirements" },
        widgets: [
          { id: textBId, type: "text", props: { text: "Requirements" } },
          list,
        ] as GridSection["widgets"],
        layouts: {
          desktop: [
            { widgetId: textBId, col: 1, row: 1, colSpan: 8, rowSpan: 2 },
            { widgetId: listId, col: 1, row: 3, colSpan: 6, rowSpan: 3 },
          ],
          tablet: [
            { widgetId: textBId, col: 1, row: 1, colSpan: 8, rowSpan: 2 },
            { widgetId: listId, col: 1, row: 3, colSpan: 6, rowSpan: 3 },
          ],
          mobile: [
            { widgetId: textBId, col: 1, row: 1, colSpan: 4, rowSpan: 2 },
            { widgetId: listId, col: 1, row: 3, colSpan: 4, rowSpan: 4 },
          ],
        },
      },
      {
        id: rid(),
        type: "gridSection",
        settings: { maxWidth: "normal", background: "default", paddingY: "md", anchorId: "contact-section" },
        widgets: [{ id: textCId, type: "text", props: { text: "Contact" } }] as GridSection["widgets"],
        layouts: {
          desktop: [{ widgetId: textCId, col: 1, row: 1, colSpan: 8, rowSpan: 2 }],
          tablet: [{ widgetId: textCId, col: 1, row: 1, colSpan: 8, rowSpan: 2 }],
          mobile: [{ widgetId: textCId, col: 1, row: 1, colSpan: 4, rowSpan: 2 }],
        },
      },
    ],
  };
}

(async () => {
  const supabase = createServerClient();
  const site = await getActiveSiteBySlug(SITE);
  if (!site) {
    throw new Error("Missing local-site");
  }

  let pageId: string | undefined;
  const slug = `x7of-http-${rid()}`;

  try {
    const { data: row, error } = await supabase
      .from("pages")
      .insert({
        site_id: site.id,
        title: "X7OF HTTP QA",
        slug,
        status: "draft",
        page_kind: "standard",
        layout: { version: 1, sections: [] },
        settings: {},
      })
      .select("id")
      .single();
    if (error) throw error;
    pageId = row.id as string;

    check("scratch layout saved", (await updatePageLayoutDraft({ pageId, layout: scratchLayout() })).ok);
    check("scratch page published", (await publishPage({ pageId })).ok);

    const scratch = await fetchPreview(slug);
    check("scratch preview HTTP 200", scratch.status === 200);
    check("scratch preview renders list", scratch.html.includes('data-widget="list"') && scratch.html.includes("<ol"));
    check("scratch preview renders anchorMenu", scratch.html.includes('data-widget="anchorMenu"') && scratch.html.includes("<nav"));
    check("scratch preview emits internal anchors", scratch.html.includes('href="#overview"') && scratch.html.includes('href="#requirements"') && scratch.html.includes('href="#contact-section"') && !scratch.html.includes('href="https://'));
    check("scratch preview escapes raw HTML", scratch.html.includes("&lt;script&gt;alert(1)&lt;/script&gt;") && !scratch.html.includes("<script>alert"));
    check("scratch preview has no public RGL markers", !/react-grid-layout|ReactGridLayout|WidthProvider|data-editor/.test(scratch.html));
    check("scratch preview has no public pointer-events blocker", !scratch.html.includes("pointer-events:none") && !scratch.html.includes("pointer-events: none"));

    for (const existingSlug of ["home-draft", "about", "projects", "contact", "component-instance-scratch"]) {
      const result = await fetchPreview(existingSlug);
      check(`/preview/${existingSlug} HTTP 200`, result.status === 200);
    }
  } finally {
    if (pageId) {
      await supabase.from("pages").delete().eq("id", pageId);
      const { data: gone } = await supabase.from("pages").select("id").eq("id", pageId).maybeSingle();
      check("scratch page cleaned up", !gone);
    }
  }

  console.log(failures === 0 ? "\nX7O-F HTTP QA passed." : `\n${failures} HTTP QA check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
})();
