/**
 * X7N-E programmatic QA — controlled linked Card insertion into CardsGrid.
 *
 * Run:
 *   npx tsx --env-file=.env.local tmp/x7ne-qa.ts
 *
 * Uses scratch rows only. Renders the real public pipeline
 * (resolveReusableComponents + GridPageRenderer) — the exact code path the
 * /preview/[slug] route runs — instead of standing up an HTTP server, then runs
 * negative validation against the DB and cleans up.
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
import type { GridPageLayout, GridSection } from "@/lib/grid-cms/schema";

const SITE = "local-site";
let failures = 0;
function check(label: string, cond: boolean) {
  console.log(`${cond ? "  ok  " : "  FAIL"} ${label}`);
  if (!cond) failures++;
}

const rid = () => `qa-${Math.random().toString(36).slice(2, 9)}`;

function cardSourceLayout(): GridSection[] {
  const icon = { id: rid(), type: "icon", props: { name: "star", size: "md", color: "default" } };
  const heading = { id: rid(), type: "heading", props: { text: "Linked Card", level: "h3" } };
  const button = {
    id: rid(),
    type: "button",
    props: { label: "Card CTA", href: "https://example.com/linked", variant: "primary", size: "md" },
  };
  const widgets = [icon, heading, button];
  const place = (w: { id: string }, row: number, cols: number) => ({ widgetId: w.id, col: 1, row, colSpan: cols, rowSpan: 2 });
  return [
    {
      id: rid(),
      type: "gridSection",
      settings: { maxWidth: "normal", background: "default", paddingY: "sm" },
      widgets: widgets as GridSection["widgets"],
      layouts: {
        desktop: [place(icon, 1, 12), place(heading, 3, 12), place(button, 5, 6)],
        tablet: [place(icon, 1, 8), place(heading, 3, 8), place(button, 5, 4)],
        mobile: [place(icon, 1, 4), place(heading, 3, 4), place(button, 5, 4)],
      },
    },
  ];
}

function localCardSection(): GridSection {
  const h = { id: rid(), type: "heading", props: { text: "Local card", level: "h3" } };
  return {
    id: rid(),
    type: "gridSection",
    settings: { maxWidth: "full", background: "default", paddingY: "sm" },
    widgets: [h] as GridSection["widgets"],
    layouts: {
      desktop: [{ widgetId: h.id, col: 1, row: 1, colSpan: 12, rowSpan: 2 }],
      tablet: [{ widgetId: h.id, col: 1, row: 1, colSpan: 8, rowSpan: 2 }],
      mobile: [{ widgetId: h.id, col: 1, row: 1, colSpan: 4, rowSpan: 2 }],
    },
  };
}

function pageLayoutWith(cardId: string): GridPageLayout {
  const cg = {
    id: rid(),
    type: "cardsGrid",
    props: {
      columns: 3,
      gap: "md",
      cardAspect: "auto",
      cards: [
        { id: rid(), title: "Local", mode: "local", sections: [localCardSection()] },
        { id: rid(), title: "Linked", mode: "linkedCard", componentId: cardId, sections: [] },
      ],
    },
  };
  const legacy = {
    id: rid(),
    type: "cards",
    props: { title: "Legacy", columns: 3, items: [{ title: "Item A", text: "x" }] },
  };
  return {
    version: 1,
    sections: [
      {
        id: rid(),
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "lg" },
        widgets: [cg, legacy] as GridSection["widgets"],
        layouts: {
          desktop: [
            { widgetId: cg.id, col: 1, row: 1, colSpan: 12, rowSpan: 8 },
            { widgetId: legacy.id, col: 1, row: 9, colSpan: 12, rowSpan: 4 },
          ],
          tablet: [
            { widgetId: cg.id, col: 1, row: 1, colSpan: 8, rowSpan: 8 },
            { widgetId: legacy.id, col: 1, row: 9, colSpan: 8, rowSpan: 4 },
          ],
          mobile: [
            { widgetId: cg.id, col: 1, row: 1, colSpan: 4, rowSpan: 8 },
            { widgetId: legacy.id, col: 1, row: 9, colSpan: 4, rowSpan: 4 },
          ],
        },
      },
    ],
  };
}

async function sectionCount(sb: ReturnType<typeof createServerClient>, slug: string): Promise<number> {
  const { data } = await sb.from("pages").select("layout").eq("slug", slug).maybeSingle();
  const layout = (data?.layout as GridPageLayout | undefined);
  return Array.isArray(layout?.sections) ? layout!.sections.length : -1;
}

(async () => {
  const sb = createServerClient();
  const site = await getActiveSiteBySlug(SITE);
  if (!site) { console.error("no site"); process.exit(1); }

  // Baselines.
  const before = {
    home: await sectionCount(sb, "home-draft"),
    about: await sectionCount(sb, "about"),
    projects: await sectionCount(sb, "projects"),
    contact: await sectionCount(sb, "contact"),
  };
  const { count: assignBefore } = await sb
    .from("site_layout_assignments")
    .select("*", { count: "exact", head: true });

  const created: { components: string[]; pageId?: string } = { components: [] };

  try {
    // 1. Published Card source with button + icon.
    const cardRes = await createReusableComponent({
      siteSlug: SITE,
      name: `QA Linked Card ${rid()}`,
      category: "card",
      layout: cardSourceLayout(),
      status: "draft",
    });
    check("1. card source created", cardRes.ok);
    if (!cardRes.ok) throw new Error("card create failed: " + cardRes.error);
    const cardId = cardRes.component.id;
    created.components.push(cardId);
    const pub = await publishReusableComponent({ siteSlug: SITE, componentId: cardId });
    check("1b. card source published", pub.ok);

    // 2. Scratch page with CardsGrid (local + linkedCard) + legacy cards.
    const slug = `x7ne-qa-${rid()}`;
    const { data: pageRow, error: pageErr } = await sb
      .from("pages")
      .insert({ site_id: site.id, title: "X7NE QA", slug, status: "draft", page_kind: "standard", layout: { version: 1, sections: [] }, settings: {} })
      .select("id")
      .single();
    check("2. scratch page row created", !pageErr && !!pageRow);
    const pageId = pageRow!.id as string;
    created.pageId = pageId;

    // Save the layout through the real save boundary (proves valid layout passes).
    const save = await updatePageLayoutDraft({ pageId, layout: pageLayoutWith(cardId) });
    check("2b. valid page→CardsGrid→Card layout saved through validation boundary", save.ok);
    const pubPage = await publishPage({ pageId });
    check("2c. scratch page published", pubPage.ok);

    // 3. Render via the real public pipeline.
    const { data: saved } = await sb.from("pages").select("layout").eq("id", pageId).maybeSingle();
    const layout = saved!.layout as GridPageLayout;
    const ids = collectReusableComponentIds(layout);
    check("3. linked card id collected for resolution", ids.includes(cardId));
    const reusableComponents = await resolveReusableComponents(ids);
    check("3b. linked card source resolved (published)", !!reusableComponents[cardId]);
    const html = renderToStaticMarkup(
      createElement(GridPageRenderer, { layout, reusableComponents, mediaAssets: {} }),
    );

    check("data-widget=cardsGrid present", html.includes('data-widget="cardsGrid"'));
    check("local card renders", html.includes("Local card"));
    check("linked Card renders", html.includes("Linked Card"));
    check("linked Card button/link is clickable in HTML", html.includes('href="https://example.com/linked"'));
    check("legacy cards still renders", html.includes("Legacy") || html.includes("Item A"));
    check("no RGL/editor markers", !/react-grid-layout|ReactGridLayout|WidthProvider|data-editor|__next/.test(html));
    check("no pointer-events blocker", !html.includes("pointer-events:none") && !html.includes("pointer-events: none"));

    // 4. Negative QA — draft / archived / general rejected at save boundary.
    const draftRes = await createReusableComponent({ siteSlug: SITE, name: `QA Draft Card ${rid()}`, category: "card", layout: cardSourceLayout(), status: "draft" });
    if (draftRes.ok) {
      created.components.push(draftRes.component.id);
      const v = await validateCardsGridReferences({ siteSlug: SITE, layout: pageLayoutWith(draftRes.component.id), hostKind: "page" });
      check("draft Card rejected", !v.ok && v.error === "linked_card_not_published");
    }

    const archRes = await createReusableComponent({ siteSlug: SITE, name: `QA Arch Card ${rid()}`, category: "card", layout: cardSourceLayout(), status: "draft" });
    if (archRes.ok) {
      created.components.push(archRes.component.id);
      await publishReusableComponent({ siteSlug: SITE, componentId: archRes.component.id });
      await archiveReusableComponent({ siteSlug: SITE, componentId: archRes.component.id });
      const v = await validateCardsGridReferences({ siteSlug: SITE, layout: pageLayoutWith(archRes.component.id), hostKind: "page" });
      check("archived Card rejected", !v.ok && v.error === "linked_card_archived");
    }

    const genRes = await createReusableComponent({ siteSlug: SITE, name: `QA General ${rid()}`, category: "general", layout: cardSourceLayout(), status: "draft" });
    if (genRes.ok) {
      created.components.push(genRes.component.id);
      await publishReusableComponent({ siteSlug: SITE, componentId: genRes.component.id });
      const v = await validateCardsGridReferences({ siteSlug: SITE, layout: pageLayoutWith(genRes.component.id), hostKind: "page" });
      check("general component rejected as linked card", !v.ok && v.error === "linked_card_invalid_category");
    }

    // Card source containing cardsGrid/componentInstance rejected on save.
    const badCardLayout = [
      { ...cardSourceLayout()[0], widgets: [{ id: rid(), type: "cardsGrid", props: { cards: [] } }] as GridSection["widgets"], layouts: { desktop: [], tablet: [], mobile: [] } },
    ];
    const badV = await validateCardsGridReferences({ siteSlug: SITE, layout: badCardLayout, hostKind: "component", hostComponentId: cardId, hostCategory: "card" });
    check("Card source containing cardsGrid rejected", !badV.ok && badV.error === "card_source_disallowed_widget");
  } finally {
    // Cleanup scratch rows.
    if (created.pageId) await sb.from("pages").delete().eq("id", created.pageId);
    for (const id of created.components) await sb.from("reusable_components").delete().eq("id", id);
  }

  // Invariants unchanged.
  const after = {
    home: await sectionCount(sb, "home-draft"),
    about: await sectionCount(sb, "about"),
    projects: await sectionCount(sb, "projects"),
    contact: await sectionCount(sb, "contact"),
  };
  check(`real page counts unchanged (home-draft=${after.home}, about=${after.about}, projects=${after.projects}, contact=${after.contact})`,
    after.home === before.home && after.about === before.about && after.projects === before.projects && after.contact === before.contact);
  const { count: assignAfter } = await sb.from("site_layout_assignments").select("*", { count: "exact", head: true });
  check(`site_layout_assignments unchanged (${assignAfter})`, assignAfter === assignBefore);

  // Confirm cleanup.
  if (created.pageId) {
    const { data: gone } = await sb.from("pages").select("id").eq("id", created.pageId).maybeSingle();
    check("scratch page cleaned up", !gone);
  }

  console.log(failures === 0 ? "\nX7N-E QA passed." : `\n${failures} QA check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
})();
