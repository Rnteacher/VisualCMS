/**
 * X7O-A programmatic QA — Social Links + Stats leaf widgets.
 *
 * Run (server-only shim required for tsx):
 *   npx tsx --env-file=.env.local tmp/x7oa-qa.ts
 *
 * Scratch rows only. Builds a scratch page with a socialLinks widget (website +
 * email + whatsapp + an UNSAFE javascript: link) and a stats widget, publishes
 * it, renders the real public pipeline, and asserts safe output + that real data
 * is untouched.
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

function scratchLayout(): GridPageLayout {
  const social = {
    id: rid(),
    type: "socialLinks",
    props: {
      layout: "row",
      size: "md",
      showLabels: true,
      align: "center",
      links: [
        { id: rid(), platform: "website", href: "https://example.com/x7oa" },
        { id: rid(), platform: "email", href: "hello@example.com" },
        { id: rid(), platform: "whatsapp", href: "https://wa.me/972500000000" },
        { id: rid(), platform: "website", href: "javascript:alert(1)" }, // UNSAFE
      ],
    },
  };
  const stats = {
    id: rid(),
    type: "stats",
    props: {
      columns: 3,
      align: "center",
      style: "cards",
      animate: true, // must be ignored → static text
      items: [
        { id: rid(), value: "120", suffix: "+", label: "Members" },
        { id: rid(), prefix: "$", value: "2.5", suffix: "M", label: "Raised" },
        { id: rid(), value: "98", suffix: "%", label: "Happy", description: "survey 2026" },
      ],
    },
  };
  return {
    version: 1,
    sections: [
      {
        id: rid(),
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "lg" },
        widgets: [social, stats] as GridSection["widgets"],
        layouts: {
          desktop: [
            { widgetId: social.id, col: 1, row: 1, colSpan: 12, rowSpan: 2 },
            { widgetId: stats.id, col: 1, row: 3, colSpan: 12, rowSpan: 4 },
          ],
          tablet: [
            { widgetId: social.id, col: 1, row: 1, colSpan: 8, rowSpan: 2 },
            { widgetId: stats.id, col: 1, row: 3, colSpan: 8, rowSpan: 4 },
          ],
          mobile: [
            { widgetId: social.id, col: 1, row: 1, colSpan: 4, rowSpan: 2 },
            { widgetId: stats.id, col: 1, row: 3, colSpan: 4, rowSpan: 4 },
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

    // Media traversal unaffected by the new widgets.
    check("media traversal collects 0 ids from these widgets", collectMediaAssetIds(layout).length === 0);

    const slug = `x7oa-qa-${rid()}`;
    const { data: pageRow } = await sb.from("pages").insert({ site_id: site.id, title: "X7OA QA", slug, status: "draft", page_kind: "standard", layout: { version: 1, sections: [] }, settings: {} }).select("id").single();
    pageId = pageRow!.id as string;
    check("scratch layout saved through boundary", (await updatePageLayoutDraft({ pageId, layout })).ok);
    check("scratch page published", (await publishPage({ pageId })).ok);

    const { data: saved } = await sb.from("pages").select("layout").eq("id", pageId).maybeSingle();
    const savedLayout = saved!.layout as GridPageLayout;
    const reusableComponents = await resolveReusableComponents(collectReusableComponentIds(savedLayout));
    const html = renderToStaticMarkup(createElement(GridPageRenderer, { layout: savedLayout, reusableComponents, mediaAssets: {} }));

    check("1. render produced markup", html.length > 0);
    check("2. socialLinks safe website link rendered", html.includes('href="https://example.com/x7oa"'));
    check("2. socialLinks email rendered as mailto", html.includes('href="mailto:hello@example.com"'));
    check("2. socialLinks whatsapp wa.me rendered", html.includes('href="https://wa.me/972500000000"'));
    check("3. UNSAFE javascript link NOT rendered", !html.includes("javascript:"));
    check("3. unsafe link is a non-clickable placeholder", html.includes('aria-disabled="true"'));
    check("4. stats values render as text", html.includes("120") && html.includes("2.5") && html.includes("98"));
    check("4. stats labels + prefix/suffix render", html.includes("Members") && html.includes("$") && html.includes("%"));
    check("4. stats description renders", html.includes("survey 2026"));
    check("4. data-widget markers present", html.includes('data-widget="socialLinks"') && html.includes('data-widget="stats"'));
    check("5. no RGL/editor/runtime markers", !/react-grid-layout|ReactGridLayout|WidthProvider|data-editor|__next/.test(html));
    check("5. no <script> / animate not emitted as JS", !html.includes("<script"));
    check("6. no public pointer-events blocker", !html.includes("pointer-events:none") && !html.includes("pointer-events: none"));
  } finally {
    if (pageId) await sb.from("pages").delete().eq("id", pageId);
  }

  const after = { home: await sectionCount(sb, "home-draft"), about: await sectionCount(sb, "about"), projects: await sectionCount(sb, "projects"), contact: await sectionCount(sb, "contact") };
  check(`8. real page counts unchanged (${after.home}/${after.about}/${after.projects}/${after.contact})`, after.home === before.home && after.about === before.about && after.projects === before.projects && after.contact === before.contact);
  check("8. expected counts 5/6/5/4", after.home === 5 && after.about === 6 && after.projects === 5 && after.contact === 4);
  const { count: assignAfter } = await sb.from("site_layout_assignments").select("*", { count: "exact", head: true });
  check(`9. site_layout_assignments unchanged (${assignAfter})`, assignAfter === assignBefore);
  if (pageId) { const { data: gone } = await sb.from("pages").select("id").eq("id", pageId).maybeSingle(); check("10. scratch page cleaned up", !gone); }

  console.log(failures === 0 ? "\nX7O-A QA passed." : `\n${failures} QA check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
})();
