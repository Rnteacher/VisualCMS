/**
 * X7N-F programmatic QA — CardsGrid linked/local polish.
 *
 * Run (server-only shim required for tsx):
 *   printf '{"name":"server-only","version":"0.0.1","main":"index.js"}' > node_modules/server-only/package.json  # if missing
 *   npx tsx --env-file=.env.local tmp/x7nf-qa.ts
 *
 * Scratch rows only. Exercises the real public render pipeline, the card-gated
 * editor resolver route handler, validation negatives, and invariants.
 */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServerClient } from "@/lib/supabase/server";
import {
  createReusableComponent,
  publishReusableComponent,
  archiveReusableComponent,
  resolveReusableComponents,
} from "@/lib/cms/reusable-components";
import { validateCardsGridReferences } from "@/lib/cms/cardsgrid-linked-card-validation";
import { updatePageLayoutDraft, publishPage } from "@/lib/cms/admin-page-actions";
import { collectReusableComponentIds } from "@/lib/grid-cms/component-instance-ids";
import { GridPageRenderer } from "@/lib/grid-cms/renderer/GridPageRenderer";
import { getActiveSiteBySlug } from "@/lib/cms/site";
import { GET as cardPreviewGET } from "@/app/admin/components/card-preview-source/[componentId]/route";
import type { GridPageLayout, GridSection } from "@/lib/grid-cms/schema";

const SITE = "local-site";
let failures = 0;
function check(label: string, cond: boolean) {
  console.log(`${cond ? "  ok  " : "  FAIL"} ${label}`);
  if (!cond) failures++;
}
const rid = () => `qa-${Math.random().toString(36).slice(2, 9)}`;

function cardLayout(): GridSection[] {
  const icon = { id: rid(), type: "icon", props: { name: "star", size: "md", color: "default" } };
  const button = { id: rid(), type: "button", props: { label: "Card CTA", href: "https://example.com/x7nf", variant: "primary", size: "md" } };
  const widgets = [icon, button];
  const place = (w: { id: string }, row: number, cols: number) => ({ widgetId: w.id, col: 1, row, colSpan: cols, rowSpan: 2 });
  return [{
    id: rid(), type: "gridSection", settings: { maxWidth: "normal", background: "default", paddingY: "sm" },
    widgets: widgets as GridSection["widgets"],
    layouts: { desktop: [place(icon, 1, 12), place(button, 3, 6)], tablet: [place(icon, 1, 8), place(button, 3, 4)], mobile: [place(icon, 1, 4), place(button, 3, 4)] },
  }];
}

function localSection(): GridSection {
  const h = { id: rid(), type: "heading", props: { text: "Local card body", level: "h3" } };
  return {
    id: rid(), type: "gridSection", settings: { maxWidth: "full", background: "default", paddingY: "sm" },
    widgets: [h] as GridSection["widgets"],
    layouts: { desktop: [{ widgetId: h.id, col: 1, row: 1, colSpan: 12, rowSpan: 2 }], tablet: [{ widgetId: h.id, col: 1, row: 1, colSpan: 8, rowSpan: 2 }], mobile: [{ widgetId: h.id, col: 1, row: 1, colSpan: 4, rowSpan: 2 }] },
  };
}

function pageLayout(cardId: string): GridPageLayout {
  const cg = {
    id: rid(), type: "cardsGrid",
    props: {
      columns: 3, gap: "md", cardAspect: "equal",
      cards: [
        { id: rid(), title: "Local", mode: "local", sections: [localSection()] },
        { id: rid(), title: "Linked", mode: "linkedCard", componentId: cardId, sections: [] },
        { id: rid(), title: "Empty linked", mode: "linkedCard", sections: [] }, // no componentId → unresolved slot
      ],
    },
  };
  const legacy = { id: rid(), type: "cards", props: { title: "Legacy", columns: 3, items: [{ title: "Item A", text: "x" }] } };
  return {
    version: 1,
    sections: [{
      id: rid(), type: "gridSection", settings: { maxWidth: "wide", background: "default", paddingY: "lg" },
      widgets: [cg, legacy] as GridSection["widgets"],
      layouts: {
        desktop: [{ widgetId: cg.id, col: 1, row: 1, colSpan: 12, rowSpan: 8 }, { widgetId: legacy.id, col: 1, row: 9, colSpan: 12, rowSpan: 4 }],
        tablet: [{ widgetId: cg.id, col: 1, row: 1, colSpan: 8, rowSpan: 8 }, { widgetId: legacy.id, col: 1, row: 9, colSpan: 8, rowSpan: 4 }],
        mobile: [{ widgetId: cg.id, col: 1, row: 1, colSpan: 4, rowSpan: 8 }, { widgetId: legacy.id, col: 1, row: 9, colSpan: 4, rowSpan: 4 }],
      },
    }],
  };
}

async function sectionCount(sb: ReturnType<typeof createServerClient>, slug: string) {
  const { data } = await sb.from("pages").select("layout").eq("slug", slug).maybeSingle();
  const layout = data?.layout as GridPageLayout | undefined;
  return Array.isArray(layout?.sections) ? layout!.sections.length : -1;
}

async function callResolver(componentId: string) {
  const res = await cardPreviewGET(new Request("http://x/"), { params: Promise.resolve({ componentId }) });
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

(async () => {
  const sb = createServerClient();
  const site = await getActiveSiteBySlug(SITE);
  if (!site) { console.error("no site"); process.exit(1); }

  const before = { home: await sectionCount(sb, "home-draft"), about: await sectionCount(sb, "about"), projects: await sectionCount(sb, "projects"), contact: await sectionCount(sb, "contact") };
  const { count: assignBefore } = await sb.from("site_layout_assignments").select("*", { count: "exact", head: true });

  const created: { components: string[]; pageId?: string } = { components: [] };
  try {
    // Published Card source.
    const cardRes = await createReusableComponent({ siteSlug: SITE, name: `X7NF Card ${rid()}`, category: "card", layout: cardLayout(), status: "draft" });
    check("card source created", cardRes.ok);
    if (!cardRes.ok) throw new Error(cardRes.error);
    const cardId = cardRes.component.id;
    created.components.push(cardId);
    check("card source published", (await publishReusableComponent({ siteSlug: SITE, componentId: cardId })).ok);

    // 5. Resolver route — published card accepted, safe shape.
    const okRes = await callResolver(cardId);
    check("resolver: published card → 200", okRes.status === 200 && okRes.body.ok === true);
    check("resolver: returns component + mediaAssets only", !!okRes.body.component && "mediaAssets" in okRes.body && !("supabase" in okRes.body));

    // Draft / archived / general rejected by resolver.
    const draftRes = await createReusableComponent({ siteSlug: SITE, name: `X7NF Draft ${rid()}`, category: "card", layout: cardLayout(), status: "draft" });
    if (draftRes.ok) { created.components.push(draftRes.component.id); const r = await callResolver(draftRes.component.id); check("resolver: draft card → 404", r.status === 404); }
    const archRes = await createReusableComponent({ siteSlug: SITE, name: `X7NF Arch ${rid()}`, category: "card", layout: cardLayout(), status: "draft" });
    if (archRes.ok) { created.components.push(archRes.component.id); await publishReusableComponent({ siteSlug: SITE, componentId: archRes.component.id }); await archiveReusableComponent({ siteSlug: SITE, componentId: archRes.component.id }); const r = await callResolver(archRes.component.id); check("resolver: archived card → 404", r.status === 404); }
    const genRes = await createReusableComponent({ siteSlug: SITE, name: `X7NF Gen ${rid()}`, category: "general", layout: cardLayout(), status: "draft" });
    if (genRes.ok) { created.components.push(genRes.component.id); await publishReusableComponent({ siteSlug: SITE, componentId: genRes.component.id }); const r = await callResolver(genRes.component.id); check("resolver: general component → 404", r.status === 404); }

    // 2/3. Scratch page with local + linked + empty linked + legacy cards.
    const slug = `x7nf-qa-${rid()}`;
    const { data: pageRow } = await sb.from("pages").insert({ site_id: site.id, title: "X7NF QA", slug, status: "draft", page_kind: "standard", layout: { version: 1, sections: [] }, settings: {} }).select("id").single();
    const pageId = pageRow!.id as string;
    created.pageId = pageId;
    check("valid layout saved through boundary", (await updatePageLayoutDraft({ pageId, layout: pageLayout(cardId) })).ok);
    check("scratch page published", (await publishPage({ pageId })).ok);

    const { data: saved } = await sb.from("pages").select("layout").eq("id", pageId).maybeSingle();
    const layout = saved!.layout as GridPageLayout;
    const reusableComponents = await resolveReusableComponents(collectReusableComponentIds(layout));
    const html = renderToStaticMarkup(createElement(GridPageRenderer, { layout, reusableComponents, mediaAssets: {} }));

    check("HTTP-equivalent render produced markup", html.length > 0);
    check("data-widget=cardsGrid present", html.includes('data-widget="cardsGrid"'));
    check("local card renders", html.includes("Local card body"));
    check("linked Card renders (button)", html.includes('href="https://example.com/x7nf"'));
    // The empty/unresolved linked slot must render minimally: its <article> wrapper
    // is present (cards always render an article) but it never emits error text or
    // broken output. (Exact <article> counts are intentionally not asserted — the
    // renderer SSRs all 3 breakpoints and the sibling legacy `cards` widget also
    // emits articles.)
    check("empty/unresolved linked slot renders minimal (no broken/error text)", html.includes("<article") && !/undefined|\[object Object\]|NaN/.test(html));
    check("legacy cards still renders", html.includes("Legacy") || html.includes("Item A"));
    check("no RGL/editor/runtime markers", !/react-grid-layout|ReactGridLayout|WidthProvider|data-editor|__next/.test(html));
    check("no pointer-events blocker", !html.includes("pointer-events:none") && !html.includes("pointer-events: none"));

    // 4. Validation negatives.
    if (draftRes.ok) check("draft card rejected on save", (await validateCardsGridReferences({ siteSlug: SITE, layout: pageLayout(draftRes.component.id), hostKind: "page" })) as unknown as { ok: boolean } && !(await validateCardsGridReferences({ siteSlug: SITE, layout: pageLayout(draftRes.component.id), hostKind: "page" })).ok);
    if (archRes.ok) { const v = await validateCardsGridReferences({ siteSlug: SITE, layout: pageLayout(archRes.component.id), hostKind: "page" }); check("archived card rejected on save", !v.ok && v.error === "linked_card_archived"); }
    if (genRes.ok) { const v = await validateCardsGridReferences({ siteSlug: SITE, layout: pageLayout(genRes.component.id), hostKind: "page" }); check("general component rejected on save", !v.ok && v.error === "linked_card_invalid_category"); }
    const badCard = [{ ...cardLayout()[0], widgets: [{ id: rid(), type: "cardsGrid", props: { cards: [] } }] as GridSection["widgets"], layouts: { desktop: [], tablet: [], mobile: [] } }];
    const badV = await validateCardsGridReferences({ siteSlug: SITE, layout: badCard, hostKind: "component", hostComponentId: cardId, hostCategory: "card" });
    check("Card source with cardsGrid rejected", !badV.ok && badV.error === "card_source_disallowed_widget");
  } finally {
    if (created.pageId) await sb.from("pages").delete().eq("id", created.pageId);
    for (const id of created.components) await sb.from("reusable_components").delete().eq("id", id);
  }

  const after = { home: await sectionCount(sb, "home-draft"), about: await sectionCount(sb, "about"), projects: await sectionCount(sb, "projects"), contact: await sectionCount(sb, "contact") };
  check(`real page counts unchanged (${after.home}/${after.about}/${after.projects}/${after.contact})`, after.home === before.home && after.about === before.about && after.projects === before.projects && after.contact === before.contact);
  const { count: assignAfter } = await sb.from("site_layout_assignments").select("*", { count: "exact", head: true });
  check(`site_layout_assignments unchanged (${assignAfter})`, assignAfter === assignBefore);
  if (created.pageId) { const { data: gone } = await sb.from("pages").select("id").eq("id", created.pageId).maybeSingle(); check("scratch page cleaned up", !gone); }

  console.log(failures === 0 ? "\nX7N-F QA passed." : `\n${failures} QA check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
})();
