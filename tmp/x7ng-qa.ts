/**
 * X7N-G programmatic QA — CardsGrid Card-source-only direction + editor/public
 * render parity.
 *
 * Run (server-only shim required for tsx):
 *   npx tsx --env-file=.env.local tmp/x7ng-qa.ts
 *
 * Scratch rows only. Proves: linked Card renders through the SHARED public
 * CardsGridWidget (the same component the editor host preview now uses), local
 * transitional cards still render, unresolved slots are safe, validation
 * negatives hold, and real data is untouched.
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
import { CardsGridWidget } from "@/lib/grid-cms/renderer/widgets/CardsGridWidget";
import { addCardsGridCard, normalizeCardsGridProps } from "@/lib/grid-cms/cardsgrid-widgets";
import { getActiveSiteBySlug } from "@/lib/cms/site";
import type { CardsGridWidgetProps, GridPageLayout, GridSection } from "@/lib/grid-cms/schema";
import type { ReusableComponentMap } from "@/lib/content-engine/reusable-component-db-types";

const SITE = "local-site";
let failures = 0;
function check(label: string, cond: boolean) {
  console.log(`${cond ? "  ok  " : "  FAIL"} ${label}`);
  if (!cond) failures++;
}
const rid = () => `qa-${Math.random().toString(36).slice(2, 9)}`;

function cardLayout(): GridSection[] {
  const button = { id: rid(), type: "button", props: { label: "Source CTA", href: "https://example.com/x7ng", variant: "primary", size: "md" } };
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
  const h = { id: rid(), type: "heading", props: { text: "Legacy local body", level: "h3" } };
  return {
    id: rid(), type: "gridSection", settings: { maxWidth: "full", background: "default", paddingY: "sm" },
    widgets: [h] as GridSection["widgets"],
    layouts: { desktop: [{ widgetId: h.id, col: 1, row: 1, colSpan: 12, rowSpan: 2 }], tablet: [{ widgetId: h.id, col: 1, row: 1, colSpan: 8, rowSpan: 2 }], mobile: [{ widgetId: h.id, col: 1, row: 1, colSpan: 4, rowSpan: 2 }] },
  };
}

function pageLayout(cardId: string): GridPageLayout {
  const cg = { id: rid(), type: "cardsGrid", props: { columns: 3, gap: "md", cardAspect: "equal", cards: [
    { id: rid(), title: "Linked", mode: "linkedCard", componentId: cardId, sections: [] },
    { id: rid(), title: "Legacy local", mode: "local", sections: [localSection()] },
    { id: rid(), title: "Unresolved", mode: "linkedCard", sections: [] }, // no componentId
  ] } };
  return { version: 1, sections: [{
    id: rid(), type: "gridSection", settings: { maxWidth: "wide", background: "default", paddingY: "lg" },
    widgets: [cg] as GridSection["widgets"],
    layouts: {
      desktop: [{ widgetId: cg.id, col: 1, row: 1, colSpan: 12, rowSpan: 8 }],
      tablet: [{ widgetId: cg.id, col: 1, row: 1, colSpan: 8, rowSpan: 8 }],
      mobile: [{ widgetId: cg.id, col: 1, row: 1, colSpan: 4, rowSpan: 8 }],
    },
  }] };
}

async function sectionCount(sb: ReturnType<typeof createServerClient>, slug: string) {
  const { data } = await sb.from("pages").select("layout").eq("slug", slug).maybeSingle();
  const layout = data?.layout as GridPageLayout | undefined;
  return Array.isArray(layout?.sections) ? layout!.sections.length : -1;
}

(async () => {
  // Part H — new cards default to an unresolved linked (source-selection) slot.
  const added = addCardsGridCard(normalizeCardsGridProps({ cards: [{ id: "c1", title: "T", mode: "linkedCard", componentId: undefined, sections: [] }] }));
  const newCard = added.cards[added.cards.length - 1];
  check("H. addCardsGridCard ⇒ unresolved linked slot", newCard.mode === "linkedCard" && newCard.componentId === undefined && newCard.sections.length === 0);

  const sb = createServerClient();
  const site = await getActiveSiteBySlug(SITE);
  if (!site) { console.error("no site"); process.exit(1); }

  const before = { home: await sectionCount(sb, "home-draft"), about: await sectionCount(sb, "about"), projects: await sectionCount(sb, "projects"), contact: await sectionCount(sb, "contact") };
  const { count: assignBefore } = await sb.from("site_layout_assignments").select("*", { count: "exact", head: true });

  const created: { components: string[]; pageId?: string } = { components: [] };
  try {
    const cardRes = await createReusableComponent({ siteSlug: SITE, name: `X7NG Card ${rid()}`, category: "card", layout: cardLayout(), status: "draft" });
    if (!cardRes.ok) throw new Error(cardRes.error);
    const cardId = cardRes.component.id;
    created.components.push(cardId);
    check("card source published", (await publishReusableComponent({ siteSlug: SITE, componentId: cardId })).ok);

    // Part K.3 — editor-preview source path: render the SHARED CardsGridWidget
    // (the component the editor host preview now uses) with the resolved map.
    const editorMap: ReusableComponentMap = {
      [cardId]: { id: cardId, siteId: site.id, name: "Card", category: "card", layoutJson: cardLayout(), status: "published", version: 1, isArchived: false, createdAt: "x", updatedAt: "x" },
    };
    const editorProps: CardsGridWidgetProps = { columns: 3, gap: "md", cardAspect: "equal", cards: [{ id: "l1", title: "L", mode: "linkedCard", componentId: cardId, sections: [] }] };
    const editorHtml = renderToStaticMarkup(createElement(CardsGridWidget, { props: editorProps, reusableComponents: editorMap, depth: 0 }));
    check("K3. editor source path renders linked Card", editorHtml.includes('href="https://example.com/x7ng"') && editorHtml.includes('data-widget="cardsGrid"'));

    // Part K.2/4 — scratch page + public render.
    const slug = `x7ng-qa-${rid()}`;
    const { data: pageRow } = await sb.from("pages").insert({ site_id: site.id, title: "X7NG QA", slug, status: "draft", page_kind: "standard", layout: { version: 1, sections: [] }, settings: {} }).select("id").single();
    const pageId = pageRow!.id as string;
    created.pageId = pageId;
    check("valid layout saved (linked + local + unresolved)", (await updatePageLayoutDraft({ pageId, layout: pageLayout(cardId) })).ok);
    check("scratch page published", (await publishPage({ pageId })).ok);

    const { data: saved } = await sb.from("pages").select("layout").eq("id", pageId).maybeSingle();
    const layout = saved!.layout as GridPageLayout;
    const reusableComponents = await resolveReusableComponents(collectReusableComponentIds(layout));
    const publicHtml = renderToStaticMarkup(createElement(GridPageRenderer, { layout, reusableComponents, mediaAssets: {} }));

    check("4. public linked Card renders + clickable", publicHtml.includes('href="https://example.com/x7ng"'));
    check("4. public legacy local card renders", publicHtml.includes("Legacy local body"));
    check("4. unresolved slot is safe (no broken text)", publicHtml.includes("<article") && !/undefined|\[object Object\]|NaN/.test(publicHtml));
    check("4. parity: editor + public both data-widget=cardsGrid", editorHtml.includes('data-widget="cardsGrid"') && publicHtml.includes('data-widget="cardsGrid"'));
    check("4. no RGL/editor/runtime markers", !/react-grid-layout|ReactGridLayout|WidthProvider|data-editor|__next/.test(publicHtml));

    // Part K.6 — validation negatives.
    const draftRes = await createReusableComponent({ siteSlug: SITE, name: `X7NG Draft ${rid()}`, category: "card", layout: cardLayout(), status: "draft" });
    if (draftRes.ok) { created.components.push(draftRes.component.id); const v = await validateCardsGridReferences({ siteSlug: SITE, layout: pageLayout(draftRes.component.id), hostKind: "page" }); check("6. draft card rejected", !v.ok && v.error === "linked_card_not_published"); }
    const archRes = await createReusableComponent({ siteSlug: SITE, name: `X7NG Arch ${rid()}`, category: "card", layout: cardLayout(), status: "draft" });
    if (archRes.ok) { created.components.push(archRes.component.id); await publishReusableComponent({ siteSlug: SITE, componentId: archRes.component.id }); await archiveReusableComponent({ siteSlug: SITE, componentId: archRes.component.id }); const v = await validateCardsGridReferences({ siteSlug: SITE, layout: pageLayout(archRes.component.id), hostKind: "page" }); check("6. archived card rejected", !v.ok && v.error === "linked_card_archived"); }
    const genRes = await createReusableComponent({ siteSlug: SITE, name: `X7NG Gen ${rid()}`, category: "general", layout: cardLayout(), status: "draft" });
    if (genRes.ok) { created.components.push(genRes.component.id); await publishReusableComponent({ siteSlug: SITE, componentId: genRes.component.id }); const v = await validateCardsGridReferences({ siteSlug: SITE, layout: pageLayout(genRes.component.id), hostKind: "page" }); check("6. general component rejected", !v.ok && v.error === "linked_card_invalid_category"); }
    const badCard = [{ ...cardLayout()[0], widgets: [{ id: rid(), type: "cardsGrid", props: { cards: [] } }] as GridSection["widgets"], layouts: { desktop: [], tablet: [], mobile: [] } }];
    const badV = await validateCardsGridReferences({ siteSlug: SITE, layout: badCard, hostKind: "component", hostComponentId: cardId, hostCategory: "card" });
    check("6. Card source with cardsGrid rejected", !badV.ok && badV.error === "card_source_disallowed_widget");
  } finally {
    if (created.pageId) await sb.from("pages").delete().eq("id", created.pageId);
    for (const id of created.components) await sb.from("reusable_components").delete().eq("id", id);
  }

  const after = { home: await sectionCount(sb, "home-draft"), about: await sectionCount(sb, "about"), projects: await sectionCount(sb, "projects"), contact: await sectionCount(sb, "contact") };
  check(`7. real page counts unchanged (${after.home}/${after.about}/${after.projects}/${after.contact})`, after.home === before.home && after.about === before.about && after.projects === before.projects && after.contact === before.contact);
  check("7. expected counts 5/6/5/4", after.home === 5 && after.about === 6 && after.projects === 5 && after.contact === 4);
  const { count: assignAfter } = await sb.from("site_layout_assignments").select("*", { count: "exact", head: true });
  check(`8. site_layout_assignments unchanged (${assignAfter})`, assignAfter === assignBefore);
  if (created.pageId) { const { data: gone } = await sb.from("pages").select("id").eq("id", created.pageId).maybeSingle(); check("9. scratch page cleaned up", !gone); }

  console.log(failures === 0 ? "\nX7N-G QA passed." : `\n${failures} QA check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
})();
