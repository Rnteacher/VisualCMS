/**
 * X7O-C programmatic QA — Feature List + FAQ leaf widgets.
 *
 * Run (server-only shim required for tsx):
 *   npx tsx --env-file=.env.local tmp/x7oc-qa.ts
 *
 * Scratch rows only. Builds a scratch page with a featureList (icons) and a faq
 * (with one initiallyOpen item), publishes it, renders the real public pipeline,
 * and asserts safe semantic output + that real data is untouched.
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
  const featureList = {
    id: rid(),
    type: "featureList",
    props: {
      layout: "grid",
      columns: 3,
      iconStyle: "icon",
      align: "start",
      items: [
        { id: rid(), title: "Hands-on learning", text: "Real projects, real tools.", icon: "lightbulb" },
        { id: rid(), title: "Mentorship", text: "Guidance from practitioners.", icon: "users" },
        { id: rid(), title: "Community", text: "A supportive cohort.", icon: "heart" },
      ],
    },
  };
  const faq = {
    id: rid(),
    type: "faq",
    props: {
      behavior: "single",
      style: "cards",
      items: [
        { id: rid(), question: "Who can join?", answer: "Anyone curious.\nNo prior experience required.", initiallyOpen: true },
        { id: rid(), question: "How much does it cost?", answer: "Reach out for details." },
        { id: rid(), question: "Where is it?", answer: "On campus and online." },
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
        widgets: [featureList, faq] as GridSection["widgets"],
        layouts: {
          desktop: [
            { widgetId: featureList.id, col: 1, row: 1, colSpan: 12, rowSpan: 4 },
            { widgetId: faq.id, col: 1, row: 5, colSpan: 12, rowSpan: 5 },
          ],
          tablet: [
            { widgetId: featureList.id, col: 1, row: 1, colSpan: 8, rowSpan: 4 },
            { widgetId: faq.id, col: 1, row: 5, colSpan: 8, rowSpan: 5 },
          ],
          mobile: [
            { widgetId: featureList.id, col: 1, row: 1, colSpan: 4, rowSpan: 4 },
            { widgetId: faq.id, col: 1, row: 5, colSpan: 4, rowSpan: 5 },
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

    const slug = `x7oc-qa-${rid()}`;
    const { data: pageRow } = await sb.from("pages").insert({ site_id: site.id, title: "X7OC QA", slug, status: "draft", page_kind: "standard", layout: { version: 1, sections: [] }, settings: {} }).select("id").single();
    pageId = pageRow!.id as string;
    check("scratch layout saved through boundary", (await updatePageLayoutDraft({ pageId, layout })).ok);
    check("scratch page published", (await publishPage({ pageId })).ok);

    const { data: saved } = await sb.from("pages").select("layout").eq("id", pageId).maybeSingle();
    const savedLayout = saved!.layout as GridPageLayout;
    const reusableComponents = await resolveReusableComponents(collectReusableComponentIds(savedLayout));
    const html = renderToStaticMarkup(createElement(GridPageRenderer, { layout: savedLayout, reusableComponents, mediaAssets: {} }));

    check("1. render produced markup", html.length > 0);
    check("2. featureList wrapper + titles/text render", html.includes('data-widget="featureList"') && html.includes("Hands-on learning") && html.includes("Real projects, real tools."));
    check("2. featureList icons render as svg", html.includes('data-widget="featureList"') && html.includes("<svg"));
    check("3. faq wrapper + native details/summary render", html.includes('data-widget="faq"') && html.includes("<details") && html.includes("<summary"));
    check("3. faq questions + answers SSR-visible", html.includes("Who can join?") && html.includes("No prior experience required.") && html.includes("How much does it cost?"));
    check("4. initiallyOpen renders an open <details>", /<details[^>]*\sopen/.test(html));
    check("5. no RGL/editor/runtime markers", !/react-grid-layout|ReactGridLayout|WidthProvider|data-editor|__next/.test(html));
    check("5. no <script>", !html.includes("<script"));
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

  console.log(failures === 0 ? "\nX7O-C QA passed." : `\n${failures} QA check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
})();
