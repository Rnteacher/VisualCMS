import { createServerClient } from "../src/lib/supabase/server";
import { createDefaultWidget } from "../src/lib/grid-cms/defaults";
import type { GridPageLayout, GridSection, WidgetPlacement } from "../src/lib/grid-cms/schema";

const baseUrl = process.argv.find((arg) => arg.startsWith("--base="))?.slice("--base=".length) ?? "http://localhost:3200";
const slug = `x7ma-media-qa-${Date.now()}`;

function assert(label: string, condition: boolean) {
  if (!condition) throw new Error(`QA failed: ${label}`);
  console.log(`ok ${label}`);
}

function placement(widgetId: string, row: number, colSpan: number, rowSpan: number): WidgetPlacement {
  return { widgetId, col: 1, row, colSpan, rowSpan };
}

function makeLayout(): GridPageLayout {
  const video = createDefaultWidget("video");
  video.props.title = "QA video";
  video.props.src = "https://cdn.example.com/demo.mp4";
  video.props.posterUrl = "/poster.jpg";

  const youtube = createDefaultWidget("embed");
  youtube.props.url = "https://www.youtube.com/watch?v=abc123";
  youtube.props.title = "QA YouTube";
  youtube.props.privacyEnhanced = true;

  const vimeo = createDefaultWidget("embed");
  vimeo.props.url = "https://vimeo.com/123456";
  vimeo.props.title = "QA Vimeo";

  const section: GridSection = {
    id: "x7ma-section",
    type: "gridSection",
    settings: { maxWidth: "wide", background: "default", paddingY: "md" },
    widgets: [video, youtube, vimeo],
    layouts: {
      desktop: [
        placement(video.id, 1, 12, 6),
        placement(youtube.id, 7, 12, 6),
        placement(vimeo.id, 13, 12, 6),
      ],
      tablet: [
        placement(video.id, 1, 8, 6),
        placement(youtube.id, 7, 8, 6),
        placement(vimeo.id, 13, 8, 6),
      ],
      mobile: [
        placement(video.id, 1, 4, 6),
        placement(youtube.id, 7, 4, 6),
        placement(vimeo.id, 13, 4, 6),
      ],
    },
  };

  return { version: 1, sections: [section] };
}

function hasRawRglKeys(layout: GridPageLayout): boolean {
  return layout.sections.some((section) =>
    (["desktop", "tablet", "mobile"] as const).some((bp) =>
      (section.layouts[bp] ?? []).some((p) =>
        ["x", "y", "w", "h"].some((key) => key in p),
      ),
    ),
  );
}

async function fetchHtml(path: string): Promise<{ status: number; html: string }> {
  const res = await fetch(`${baseUrl}${path}`);
  return { status: res.status, html: await res.text() };
}

async function main() {
  const supabase = createServerClient();
  const { data: site, error: siteError } = await supabase
    .from("sites")
    .select("id")
    .eq("slug", "local-site")
    .maybeSingle();
  if (siteError) throw siteError;
  if (!site) throw new Error("local-site not found");

  const { count: assignmentCountBefore } = await supabase
    .from("site_layout_assignments")
    .select("id", { count: "exact", head: true });

  const realSlugs = ["home-draft", "about", "projects", "contact"] as const;
  const expectedCounts: Record<(typeof realSlugs)[number], number> = {
    "home-draft": 5,
    about: 6,
    projects: 5,
    contact: 4,
  };

  const { data: realPagesBefore, error: realBeforeError } = await supabase
    .from("pages")
    .select("slug, layout")
    .eq("site_id", site.id)
    .in("slug", [...realSlugs]);
  if (realBeforeError) throw realBeforeError;
  const hashesBefore = new Map(
    (realPagesBefore ?? []).map((page) => [page.slug, JSON.stringify(page.layout)]),
  );

  const layout = makeLayout();
  assert("scratch layout has no raw RGL keys", !hasRawRglKeys(layout));
  assert("scratch layout has complete desktop placements", (layout.sections[0].layouts.desktop ?? []).length === 3);
  assert("scratch layout has complete tablet placements", (layout.sections[0].layouts.tablet ?? []).length === 3);
  assert("scratch layout has complete mobile placements", (layout.sections[0].layouts.mobile ?? []).length === 3);

  let scratchId: string | null = null;
  try {
    const { data: page, error: insertError } = await supabase
      .from("pages")
      .insert({
        site_id: site.id,
        title: "X7M-A Media QA",
        slug,
        status: "published",
        page_kind: "standard",
        layout,
        settings: {},
        published_at: new Date().toISOString(),
      })
      .select("id")
      .single();
    if (insertError) throw insertError;
    scratchId = page.id;

    const scratch = await fetchHtml(`/preview/${slug}`);
    assert("scratch preview returns HTTP 200", scratch.status === 200);
    assert("scratch preview renders video element", scratch.html.includes("<video"));
    assert("scratch preview renders iframes", (scratch.html.match(/<iframe/g) ?? []).length >= 2);
    assert("YouTube iframe uses allowlisted nocookie src", scratch.html.includes("https://www.youtube-nocookie.com/embed/abc123"));
    assert("Vimeo iframe uses allowlisted player src", scratch.html.includes("https://player.vimeo.com/video/123456"));
    assert("raw YouTube watch URL is not emitted", !scratch.html.includes("youtube.com/watch?v=abc123"));
    assert("no javascript/data URLs emitted", !/javascript:|data:text\/html/i.test(scratch.html));
    assert("no raw iframe HTML/script payload emitted", !/&lt;iframe|<script>alert|alert\(1\)/i.test(scratch.html));
    assert("no RGL markers in scratch preview", !/react-grid-layout|ReactGridLayout|WidthProvider/.test(scratch.html));
    assert("no editor chrome in scratch preview", !/data-editor|EditorVideoPreview|EditorEmbedPreview/.test(scratch.html));
    assert("no pointer-events blocker in scratch preview", !/pointer-events\s*:\s*none|pointer-events-none/.test(scratch.html));

    for (const realSlug of [...realSlugs, "component-instance-scratch"] as const) {
      const preview = await fetchHtml(`/preview/${realSlug}`);
      assert(`${realSlug} preview returns HTTP 200`, preview.status === 200);
      assert(`${realSlug} has no RGL markers`, !/react-grid-layout|ReactGridLayout|WidthProvider/.test(preview.html));
      assert(`${realSlug} has no editor chrome`, !/data-editor|EditorVideoPreview|EditorEmbedPreview/.test(preview.html));
    }

    const { data: realPagesAfter, error: realAfterError } = await supabase
      .from("pages")
      .select("slug, layout")
      .eq("site_id", site.id)
      .in("slug", [...realSlugs]);
    if (realAfterError) throw realAfterError;
    for (const page of realPagesAfter ?? []) {
      const sectionCount = Array.isArray((page.layout as GridPageLayout).sections)
        ? (page.layout as GridPageLayout).sections.length
        : -1;
      assert(`${page.slug} section count unchanged`, sectionCount === expectedCounts[page.slug as keyof typeof expectedCounts]);
      assert(`${page.slug} layout unchanged`, JSON.stringify(page.layout) === hashesBefore.get(page.slug));
    }

    const { count: assignmentCountAfter } = await supabase
      .from("site_layout_assignments")
      .select("id", { count: "exact", head: true });
    assert("site_layout_assignments count unchanged", assignmentCountAfter === assignmentCountBefore);
  } finally {
    if (scratchId) {
      const { error: deleteError } = await supabase
        .from("pages")
        .delete()
        .eq("id", scratchId);
      if (deleteError) throw deleteError;
      console.log(`cleaned scratch page ${slug}`);
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
