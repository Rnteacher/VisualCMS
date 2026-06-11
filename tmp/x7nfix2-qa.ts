/**
 * X7N-Fix-2 programmatic QA — legacy `cards` vs `cardsGrid` disambiguation.
 *
 * Run (server-only shim required for tsx):
 *   npx tsx --env-file=.env.local tmp/x7nfix2-qa.ts
 *
 * Verifies: both widgets registered; labels/descriptions distinct; legacy cards
 * and CardsGrid (with a linked Card) both render publicly RGL-free; real page
 * counts + assignments unchanged. Scratch rows only.
 */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServerClient } from "@/lib/supabase/server";
import {
  createReusableComponent,
  publishReusableComponent,
  resolveReusableComponents,
} from "@/lib/cms/reusable-components";
import { updatePageLayoutDraft, publishPage } from "@/lib/cms/admin-page-actions";
import { collectReusableComponentIds } from "@/lib/grid-cms/component-instance-ids";
import { GridPageRenderer } from "@/lib/grid-cms/renderer/GridPageRenderer";
import { getActiveSiteBySlug } from "@/lib/cms/site";
import { widgetRegistry } from "@/lib/grid-cms/widgets";
import { he } from "@/lib/i18n/he";
import type { GridPageLayout, GridSection } from "@/lib/grid-cms/schema";

const SITE = "local-site";
let failures = 0;
function check(label: string, cond: boolean) {
  console.log(`${cond ? "  ok  " : "  FAIL"} ${label}`);
  if (!cond) failures++;
}
const rid = () => `qa-${Math.random().toString(36).slice(2, 9)}`;

function cardLayout(): GridSection[] {
  const button = { id: rid(), type: "button", props: { label: "Linked CTA", href: "https://example.com/x7nfix2", variant: "primary", size: "md" } };
  return [{
    id: rid(), type: "gridSection", settings: { maxWidth: "normal", background: "default", paddingY: "sm" },
    widgets: [button] as GridSection["widgets"],
    layouts: {
      desktop: [{ widgetId: button.id, col: 1, row: 1, colSpan: 6, rowSpan: 2 }],
      tablet: [{ widgetId: button.id, col: 1, row: 1, colSpan: 4, rowSpan: 2 }],
      mobile: [{ widgetId: button.id, col: 1, row: 1, colSpan: 4, rowSpan: 2 }],
    },
  }];
}

function localSection(): GridSection {
  const h = { id: rid(), type: "heading", props: { text: "Local body text", level: "h3" } };
  return {
    id: rid(), type: "gridSection", settings: { maxWidth: "full", background: "default", paddingY: "sm" },
    widgets: [h] as GridSection["widgets"],
    layouts: { desktop: [{ widgetId: h.id, col: 1, row: 1, colSpan: 12, rowSpan: 2 }], tablet: [{ widgetId: h.id, col: 1, row: 1, colSpan: 8, rowSpan: 2 }], mobile: [{ widgetId: h.id, col: 1, row: 1, colSpan: 4, rowSpan: 2 }] },
  };
}

function pageLayout(cardId: string): GridPageLayout {
  const cg = { id: rid(), type: "cardsGrid", props: { columns: 3, gap: "md", cardAspect: "equal", cards: [
    { id: rid(), title: "Local", mode: "local", sections: [localSection()] },
    { id: rid(), title: "Linked", mode: "linkedCard", componentId: cardId, sections: [] },
  ] } };
  const legacy = { id: rid(), type: "cards", props: { title: "Legacy Simple Cards", columns: 3, items: [{ title: "Item A", text: "x" }] } };
  return { version: 1, sections: [{
    id: rid(), type: "gridSection", settings: { maxWidth: "wide", background: "default", paddingY: "lg" },
    widgets: [cg, legacy] as GridSection["widgets"],
    layouts: {
      desktop: [{ widgetId: cg.id, col: 1, row: 1, colSpan: 12, rowSpan: 8 }, { widgetId: legacy.id, col: 1, row: 9, colSpan: 12, rowSpan: 4 }],
      tablet: [{ widgetId: cg.id, col: 1, row: 1, colSpan: 8, rowSpan: 8 }, { widgetId: legacy.id, col: 1, row: 9, colSpan: 8, rowSpan: 4 }],
      mobile: [{ widgetId: cg.id, col: 1, row: 1, colSpan: 4, rowSpan: 8 }, { widgetId: legacy.id, col: 1, row: 9, colSpan: 4, rowSpan: 4 }],
    },
  }] };
}

async function sectionCount(sb: ReturnType<typeof createServerClient>, slug: string) {
  const { data } = await sb.from("pages").select("layout").eq("slug", slug).maybeSingle();
  const layout = data?.layout as GridPageLayout | undefined;
  return Array.isArray(layout?.sections) ? layout!.sections.length : -1;
}

(async () => {
  // 1/2. Registry + label/description distinctness (no DB).
  check("1. registry contains cards", widgetRegistry.cards?.type === "cards");
  check("1. registry contains cardsGrid", widgetRegistry.cardsGrid?.type === "cardsGrid");
  const labels = he.admin.pages.detail.structuredEditor.widgetLabels;
  const desc = he.admin.pages.detail.structuredEditor.widgetDescriptions;
  check("2. palette labels distinct", String(labels.cards) !== String(labels.cardsGrid));
  check("2. descriptions distinct", String(desc.cards) !== String(desc.cardsGrid));
  check("2. cards desc signals legacy/simple", /פשוט|ישן|קבוע/.test(desc.cards));
  check("2. cardsGrid desc signals local+linked", /מקומי/.test(desc.cardsGrid) && /מקושר/.test(desc.cardsGrid));

  const sb = createServerClient();
  const site = await getActiveSiteBySlug(SITE);
  if (!site) { console.error("no site"); process.exit(1); }

  const before = { home: await sectionCount(sb, "home-draft"), about: await sectionCount(sb, "about"), projects: await sectionCount(sb, "projects"), contact: await sectionCount(sb, "contact") };
  const { count: assignBefore } = await sb.from("site_layout_assignments").select("*", { count: "exact", head: true });

  const created: { components: string[]; pageId?: string } = { components: [] };
  try {
    const cardRes = await createReusableComponent({ siteSlug: SITE, name: `X7NFix2 Card ${rid()}`, category: "card", layout: cardLayout(), status: "draft" });
    if (!cardRes.ok) throw new Error(cardRes.error);
    const cardId = cardRes.component.id;
    created.components.push(cardId);
    check("card source published", (await publishReusableComponent({ siteSlug: SITE, componentId: cardId })).ok);

    const slug = `x7nfix2-qa-${rid()}`;
    const { data: pageRow } = await sb.from("pages").insert({ site_id: site.id, title: "X7NFix2 QA", slug, status: "draft", page_kind: "standard", layout: { version: 1, sections: [] }, settings: {} }).select("id").single();
    const pageId = pageRow!.id as string;
    created.pageId = pageId;
    check("valid layout saved", (await updatePageLayoutDraft({ pageId, layout: pageLayout(cardId) })).ok);
    check("scratch page published", (await publishPage({ pageId })).ok);

    const { data: saved } = await sb.from("pages").select("layout").eq("id", pageId).maybeSingle();
    const layout = saved!.layout as GridPageLayout;
    const reusableComponents = await resolveReusableComponents(collectReusableComponentIds(layout));
    const html = renderToStaticMarkup(createElement(GridPageRenderer, { layout, reusableComponents, mediaAssets: {} }));

    check("3. legacy cards renders publicly", html.includes("Legacy Simple Cards") || html.includes("Item A"));
    check("4. cardsGrid renders publicly", html.includes('data-widget="cardsGrid"') && html.includes("Local body text"));
    check("5. linked Card in CardsGrid works", html.includes('href="https://example.com/x7nfix2"'));
    check("8. no public RGL/editor markers", !/react-grid-layout|ReactGridLayout|WidthProvider|data-editor|__next/.test(html));
  } finally {
    if (created.pageId) await sb.from("pages").delete().eq("id", created.pageId);
    for (const id of created.components) await sb.from("reusable_components").delete().eq("id", id);
  }

  const after = { home: await sectionCount(sb, "home-draft"), about: await sectionCount(sb, "about"), projects: await sectionCount(sb, "projects"), contact: await sectionCount(sb, "contact") };
  check(`6. real page counts unchanged (${after.home}/${after.about}/${after.projects}/${after.contact})`, after.home === before.home && after.about === before.about && after.projects === before.projects && after.contact === before.contact);
  check(`6. expected counts 5/6/5/4`, after.home === 5 && after.about === 6 && after.projects === 5 && after.contact === 4);
  const { count: assignAfter } = await sb.from("site_layout_assignments").select("*", { count: "exact", head: true });
  check(`7. site_layout_assignments unchanged (${assignAfter})`, assignAfter === assignBefore);
  if (created.pageId) { const { data: gone } = await sb.from("pages").select("id").eq("id", created.pageId).maybeSingle(); check("scratch page cleaned up", !gone); }

  console.log(failures === 0 ? "\nX7N-Fix-2 QA passed." : `\n${failures} QA check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
})();
