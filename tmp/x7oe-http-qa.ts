import { createServerClient } from "@/lib/supabase/server";
import { getActiveSiteBySlug } from "@/lib/cms/site";
import { publishPage, updatePageLayoutDraft } from "@/lib/cms/admin-page-actions";
import type { GridPageLayout, GridSection } from "@/lib/grid-cms/schema";

const SITE = "local-site";
const BASE_URL = process.env.X7OE_PREVIEW_BASE_URL ?? "http://127.0.0.1:3107";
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
  const badgeId = rid();
  const tableId = rid();
  const badge = {
    id: badgeId,
    type: "badge",
    props: { text: "Open registration", variant: "outline", tone: "success", size: "lg" },
  };
  const table = {
    id: tableId,
    type: "table",
    props: {
      caption: "Weekly schedule",
      headers: [
        { id: rid(), text: "Day" },
        { id: rid(), text: "Start" },
        { id: rid(), text: "Topic" },
      ],
      rows: [
        { id: rid(), cells: [{ id: rid(), text: "Sunday" }, { id: rid(), text: "09:00" }, { id: rid(), text: "Planning <script>alert(1)</script>" }] },
        { id: rid(), cells: [{ id: rid(), text: "Monday" }, { id: rid(), text: "10:30" }, { id: rid(), text: "Workshop" }] },
        { id: rid(), cells: [{ id: rid(), text: "Tuesday" }, { id: rid(), text: "12:00" }, { id: rid(), text: "Review" }] },
      ],
      style: "striped",
      density: "normal",
      align: "start",
      firstColumnHeader: true,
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
            { widgetId: badgeId, col: 1, row: 1, colSpan: 3, rowSpan: 1 },
            { widgetId: tableId, col: 1, row: 2, colSpan: 12, rowSpan: 5 },
          ],
          tablet: [
            { widgetId: badgeId, col: 1, row: 1, colSpan: 4, rowSpan: 1 },
            { widgetId: tableId, col: 1, row: 2, colSpan: 8, rowSpan: 5 },
          ],
          mobile: [
            { widgetId: badgeId, col: 1, row: 1, colSpan: 4, rowSpan: 1 },
            { widgetId: tableId, col: 1, row: 2, colSpan: 4, rowSpan: 5 },
          ],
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
  const slug = `x7oe-http-${rid()}`;

  try {
    const { data: row, error } = await supabase
      .from("pages")
      .insert({
        site_id: site.id,
        title: "X7OE HTTP QA",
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
    check("scratch preview renders table", scratch.html.includes("<table") && scratch.html.includes("<caption") && scratch.html.includes("<thead"));
    check("scratch preview renders row headers", scratch.html.includes('scope="row"') && scratch.html.includes("Sunday"));
    check("scratch preview renders badge", scratch.html.includes('data-widget="badge"') && scratch.html.includes("Open registration"));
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

  console.log(failures === 0 ? "\nX7O-E HTTP QA passed." : `\n${failures} HTTP QA check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
})();
