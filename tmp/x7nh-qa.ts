/**
 * X7N-H programmatic QA — inline Card-source creation + legacy-local → source
 * conversion.
 *
 * Run (server-only shim required for tsx):
 *   npx tsx --env-file=.env.local tmp/x7nh-qa.ts
 *
 * Scratch rows only. Drives the real create-card-source route handler, the
 * card-gated resolver, the pure link helper, the shared public renderer, and the
 * save/publish validation boundary; asserts real data is untouched.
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
import { collectReusableComponentIds } from "@/lib/grid-cms/component-instance-ids";
import { CardsGridWidget } from "@/lib/grid-cms/renderer/widgets/CardsGridWidget";
import { GridPageRenderer } from "@/lib/grid-cms/renderer/GridPageRenderer";
import { linkCardsGridCardToSource, normalizeCardsGridProps } from "@/lib/grid-cms/cardsgrid-widgets";
import { POST as createCardSourcePOST } from "@/app/admin/components/create-card-source/route";
import { GET as cardPreviewGET } from "@/app/admin/components/card-preview-source/[componentId]/route";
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

function localCardSection(href: string): GridSection {
  const button = { id: rid(), type: "button", props: { label: "Local CTA", href, variant: "primary", size: "md" } };
  return {
    id: rid(), type: "gridSection", settings: { maxWidth: "full", background: "default", paddingY: "sm" },
    widgets: [button] as GridSection["widgets"],
    layouts: {
      desktop: [{ widgetId: button.id, col: 1, row: 1, colSpan: 12, rowSpan: 2 }],
      tablet: [{ widgetId: button.id, col: 1, row: 1, colSpan: 8, rowSpan: 2 }],
      mobile: [{ widgetId: button.id, col: 1, row: 1, colSpan: 4, rowSpan: 2 }],
    },
  };
}

async function callCreate(body: unknown): Promise<{ status: number; body: Record<string, unknown> }> {
  const res = await createCardSourcePOST(new Request("http://x/admin/components/create-card-source", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
  }));
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}
async function callResolver(componentId: string) {
  const res = await cardPreviewGET(new Request("http://x/"), { params: Promise.resolve({ componentId }) });
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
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

  const created: string[] = [];
  try {
    // 1. Part F — create new (empty) Card source. Should publish + be resolvable.
    const f = await callCreate({ name: `X7NH Empty ${rid()}` });
    const fId = f.body.componentId as string | undefined;
    if (fId) created.push(fId);
    check("1. create empty Card source ⇒ 200 + componentId", f.status === 200 && f.body.ok === true && !!fId);
    check("1b. route returns no layout_json", !("layout_json" in f.body) && !("component" in f.body));
    const fResolved = fId ? await callResolver(fId) : { status: 0, body: {} };
    check("1c. created source is published + resolvable", fResolved.status === 200 && fResolved.body.ok === true);

    // 2. Linking an empty slot to it passes save validation (published).
    const emptyProps: CardsGridWidgetProps = { columns: 3, gap: "md", cardAspect: "auto", cards: [{ id: "e1", title: "E", mode: "linkedCard", componentId: undefined, sections: [] }] };
    const linkedProps = linkCardsGridCardToSource(emptyProps, "e1", fId!);
    const vLinked = await validateCardsGridReferences({ siteSlug: SITE, layout: [{ id: rid(), type: "gridSection", settings: { maxWidth: "full", background: "default", paddingY: "sm" }, widgets: [{ id: rid(), type: "cardsGrid", props: linkedProps }] as GridSection["widgets"], layouts: { desktop: [], tablet: [], mobile: [] } }], hostKind: "page" });
    check("2. linked-to-created-source layout passes save validation", vLinked.ok === true);

    // 3. Part G — convert legacy local card → Card source carrying its content.
    const href = `https://example.com/x7nh-${rid()}`;
    const g = await callCreate({ layout: [localCardSection(href)], name: `X7NH Converted ${rid()}` });
    const gId = g.body.componentId as string | undefined;
    if (gId) created.push(gId);
    check("3. convert local ⇒ Card source created + published", g.status === 200 && g.body.ok === true && !!gId);
    const gResolved = gId ? await callResolver(gId) : { status: 0, body: {} };
    check("3b. converted source resolvable", gResolved.status === 200);
    // Slot conversion applied via the pure helper, then rendered through shared renderer.
    const localProps: CardsGridWidgetProps = { columns: 3, gap: "md", cardAspect: "auto", cards: [{ id: "loc", title: "Old", mode: "local", sections: [localCardSection(href)] }] };
    // 5. existing local card renders BEFORE conversion.
    const preHtml = renderToStaticMarkup(createElement(CardsGridWidget, { props: localProps, reusableComponents: {}, depth: 0 }));
    check("5. existing local card renders before conversion", preHtml.includes(`href="${href}"`));
    const convertedProps = linkCardsGridCardToSource(localProps, "loc", gId!);
    check("3c. converted slot is linkedCard + sections cleared", convertedProps.cards[0].mode === "linkedCard" && convertedProps.cards[0].componentId === gId && convertedProps.cards[0].sections.length === 0);
    const sourceMap = await resolveReusableComponents([gId!]);
    const convHtml = renderToStaticMarkup(createElement(CardsGridWidget, { props: convertedProps, reusableComponents: sourceMap, depth: 0 }));
    check("3d. converted card renders the preserved local content from the source", convHtml.includes(`href="${href}"`));

    // 4. Failed conversion: a layout with a disallowed widget (cardsGrid) is rejected;
    //    the caller would leave the local card unchanged.
    const badConvert = await callCreate({ layout: [{ ...localCardSection(href), widgets: [{ id: rid(), type: "cardsGrid", props: { cards: [] } }] as GridSection["widgets"], layouts: { desktop: [], tablet: [], mobile: [] } }] });
    check("4. convert with disallowed widget rejected (422)", badConvert.status === 422 && badConvert.body.error === "card_source_disallowed_widget");

    // 6. Unresolved slot remains safe (renders nothing broken).
    const unresolved: CardsGridWidgetProps = { columns: 3, gap: "md", cardAspect: "auto", cards: [{ id: "u1", title: "U", mode: "linkedCard", componentId: undefined, sections: [] }] };
    const unHtml = renderToStaticMarkup(createElement(CardsGridWidget, { props: unresolved, reusableComponents: {}, depth: 0 }));
    check("6. unresolved slot safe", unHtml.includes("<article") && !/undefined|\[object Object\]|NaN/.test(unHtml));

    // 7. Negatives still rejected by save validation.
    const draft = await createReusableComponent({ siteSlug: SITE, name: `X7NH Draft ${rid()}`, category: "card", layout: [localCardSection(href)], status: "draft" });
    if (draft.ok) { created.push(draft.component.id); const slotProps: CardsGridWidgetProps = { columns: 3, gap: "md", cardAspect: "auto", cards: [{ id: "d", title: "D", mode: "linkedCard", componentId: draft.component.id, sections: [] }] }; const v = await validateCardsGridReferences({ siteSlug: SITE, layout: [{ id: rid(), type: "gridSection", settings: { maxWidth: "full", background: "default", paddingY: "sm" }, widgets: [{ id: rid(), type: "cardsGrid", props: slotProps }] as GridSection["widgets"], layouts: { desktop: [], tablet: [], mobile: [] } }], hostKind: "page" }); check("7. draft card ref rejected", !v.ok && v.error === "linked_card_not_published"); }
    const gen = await createReusableComponent({ siteSlug: SITE, name: `X7NH Gen ${rid()}`, category: "general", layout: [localCardSection(href)], status: "draft" });
    if (gen.ok) { created.push(gen.component.id); await publishReusableComponent({ siteSlug: SITE, componentId: gen.component.id }); const slotProps: CardsGridWidgetProps = { columns: 3, gap: "md", cardAspect: "auto", cards: [{ id: "g", title: "G", mode: "linkedCard", componentId: gen.component.id, sections: [] }] }; const v = await validateCardsGridReferences({ siteSlug: SITE, layout: [{ id: rid(), type: "gridSection", settings: { maxWidth: "full", background: "default", paddingY: "sm" }, widgets: [{ id: rid(), type: "cardsGrid", props: slotProps }] as GridSection["widgets"], layouts: { desktop: [], tablet: [], mobile: [] } }], hostKind: "page" }); check("7b. general component ref rejected", !v.ok && v.error === "linked_card_invalid_category"); }
    const arch = await createReusableComponent({ siteSlug: SITE, name: `X7NH Arch ${rid()}`, category: "card", layout: [localCardSection(href)], status: "draft" });
    if (arch.ok) { created.push(arch.component.id); await publishReusableComponent({ siteSlug: SITE, componentId: arch.component.id }); await archiveReusableComponent({ siteSlug: SITE, componentId: arch.component.id }); const slotProps: CardsGridWidgetProps = { columns: 3, gap: "md", cardAspect: "auto", cards: [{ id: "a", title: "A", mode: "linkedCard", componentId: arch.component.id, sections: [] }] }; const v = await validateCardsGridReferences({ siteSlug: SITE, layout: [{ id: rid(), type: "gridSection", settings: { maxWidth: "full", background: "default", paddingY: "sm" }, widgets: [{ id: rid(), type: "cardsGrid", props: slotProps }] as GridSection["widgets"], layouts: { desktop: [], tablet: [], mobile: [] } }], hostKind: "page" }); check("7c. archived card ref rejected", !v.ok && v.error === "linked_card_archived"); }

    // 8. Card source containing cardsGrid still rejected at save boundary.
    const badSource = [{ ...localCardSection(href), widgets: [{ id: rid(), type: "cardsGrid", props: { cards: [] } }] as GridSection["widgets"], layouts: { desktop: [], tablet: [], mobile: [] } }];
    const vBad = await validateCardsGridReferences({ siteSlug: SITE, layout: badSource, hostKind: "component", hostComponentId: fId, hostCategory: "card" });
    check("8. Card source with cardsGrid rejected", !vBad.ok && vBad.error === "card_source_disallowed_widget");

    // 10. public render of a real page-style layout is RGL-free.
    const pageLayout: GridPageLayout = { version: 1, sections: [{ id: rid(), type: "gridSection", settings: { maxWidth: "wide", background: "default", paddingY: "lg" }, widgets: [{ id: rid(), type: "cardsGrid", props: convertedProps }] as GridSection["widgets"], layouts: { desktop: [], tablet: [], mobile: [] } }] };
    const pageMap = await resolveReusableComponents(collectReusableComponentIds(pageLayout));
    const pageHtml = renderToStaticMarkup(createElement(GridPageRenderer, { layout: pageLayout, reusableComponents: pageMap, mediaAssets: {} }));
    check("10. public render RGL-free", !/react-grid-layout|ReactGridLayout|WidthProvider|data-editor|__next/.test(pageHtml) && pageHtml.includes(`href="${href}"`));
  } finally {
    for (const id of created) await sb.from("reusable_components").delete().eq("id", id);
  }

  const after = { home: await sectionCount(sb, "home-draft"), about: await sectionCount(sb, "about"), projects: await sectionCount(sb, "projects"), contact: await sectionCount(sb, "contact") };
  check(`9. real page counts unchanged (${after.home}/${after.about}/${after.projects}/${after.contact})`, after.home === before.home && after.about === before.about && after.projects === before.projects && after.contact === before.contact);
  check("9. expected counts 5/6/5/4", after.home === 5 && after.about === 6 && after.projects === 5 && after.contact === 4);
  const { count: assignAfter } = await sb.from("site_layout_assignments").select("*", { count: "exact", head: true });
  check(`9. site_layout_assignments unchanged (${assignAfter})`, assignAfter === assignBefore);
  // scratch cleaned: created components removed.
  if (created.length) { const { data: leftover } = await sb.from("reusable_components").select("id").in("id", created); check("9. scratch components cleaned up", !leftover || leftover.length === 0); }

  console.log(failures === 0 ? "\nX7N-H QA passed." : `\n${failures} QA check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
})();
