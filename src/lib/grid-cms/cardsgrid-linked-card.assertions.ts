/**
 * X7N-E — Controlled linked Card insertion into CardsGrid assertions.
 *
 * Run:
 *   npx tsx src/lib/grid-cms/cardsgrid-linked-card.assertions.ts
 *
 * Covers the dual-mode storage model, the reusable-component reference graph,
 * the containment exception (CardsGrid → Card only), linked-card normalization /
 * duplication / pattern-insert safety, the RGL-free interactive public renderer,
 * and the source boundaries of the new save/route validation modules.
 */

import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { cloneSectionsForPatternInsert } from "@/lib/content-engine/section-pattern-helpers";
import { createDefaultWidget } from "./defaults";
import { duplicateWidgetInLayout } from "./editor-utils";
import { widgetRegistry } from "./widgets";
import { getAllowedNestedWidgetTypes } from "./container-widgets";
import { isPageLinkedComponentCategory } from "./linked-component-insertion-policy";
import {
  collectCardsGridLinkedComponentIds,
  deepCloneCardsGridProps,
  normalizeCardsGridProps,
  setCardsGridCardComponent,
  setCardsGridCardMode,
} from "./cardsgrid-widgets";
import {
  buildComponentReferenceGraph,
  collectReusableComponentReferenceIdsFromLayout,
  findDisallowedCardSourceEdges,
  findDisallowedContainmentEdges,
  validateComponentGraphForInsertion,
} from "./containment-policy";
import { CardsGridWidget } from "./renderer/widgets/CardsGridWidget";
import type { ReusableComponentMap } from "@/lib/content-engine/reusable-component-db-types";
import type {
  CardsGridWidgetProps,
  GridPageLayout,
  GridSection,
  WidgetType,
} from "./schema";

const RGL_RE = new RegExp(
  [["react", "grid", "layout"].join("-"), "ReactGrid" + "Layout", "Width" + "Provider"].join("|"),
);

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ok  ${label}`);
  else {
    console.error(`  FAIL  ${label}`);
    failures++;
  }
}

function sectionWith(widgets: GridSection["widgets"]): GridSection {
  return {
    id: `sec-${Math.random().toString(36).slice(2, 8)}`,
    type: "gridSection",
    settings: { maxWidth: "wide", background: "default", paddingY: "md" },
    widgets,
    layouts: {
      desktop: widgets.map((w, i) => ({ widgetId: w.id, col: 1, row: i + 1, colSpan: 12, rowSpan: 2 })),
      tablet: widgets.map((w, i) => ({ widgetId: w.id, col: 1, row: i + 1, colSpan: 8, rowSpan: 2 })),
      mobile: widgets.map((w, i) => ({ widgetId: w.id, col: 1, row: i + 1, colSpan: 4, rowSpan: 2 })),
    },
  };
}

console.log("cardsgrid-linked-card (X7N-E) assertions");

// --- 1/2: legacy + local unchanged ----------------------------------------
{
  check("1. legacy cards widget still registered", "cards" in widgetRegistry);
  const props = (createDefaultWidget("cardsGrid").props as CardsGridWidgetProps);
  const normalized = normalizeCardsGridProps(props);
  check(
    "2. local CardsGrid cards still work (default cards are local with sections)",
    normalized.cards.every((c) => c.mode === "local" && c.sections.length === 1),
  );
}

// --- 3/19/20: dual-mode storage + normalization repair ---------------------
{
  const repaired = normalizeCardsGridProps({
    cards: [
      { id: "local-1", title: "Local", sections: [] },
      { id: "linked-1", title: "Linked", mode: "linkedCard", componentId: "  card-x  ", sections: [{ id: "leak", type: "gridSection", settings: { maxWidth: "normal", background: "default", paddingY: "md" }, widgets: [], layouts: { desktop: [], tablet: [], mobile: [] } }] },
      { id: "linked-2", title: "Linked no source", mode: "linkedCard", sections: [] },
      { id: "bogus", title: "Bogus mode", mode: "weird", sections: [] },
    ],
  } as unknown);

  const local = repaired.cards[0];
  const linked = repaired.cards[1];
  const linkedNoSrc = repaired.cards[2];
  const bogus = repaired.cards[3];

  check("3. CardsGrid linkedCard mode exists", linked.mode === "linkedCard");
  check("19. local card normalization preserved (mode local + sections)", local.mode === "local" && local.sections.length === 1);
  check("20a. linkedCard trims componentId + drops local sections", linked.componentId === "card-x" && linked.sections.length === 0);
  check("20b. linkedCard without source repaired to undefined componentId", linkedNoSrc.mode === "linkedCard" && linkedNoSrc.componentId === undefined);
  check("20c. invalid mode repaired to local", bogus.mode === "local" && bogus.sections.length === 1);

  // mode + component helpers
  const toLinked = setCardsGridCardMode(repaired, "local-1", "linkedCard");
  const linkedNow = toLinked.cards.find((c) => c.id === "local-1");
  check("setCardsGridCardMode → linkedCard clears sections + componentId", linkedNow?.mode === "linkedCard" && linkedNow?.sections.length === 0 && linkedNow?.componentId === undefined);
  const withSrc = setCardsGridCardComponent(toLinked, "local-1", "card-y");
  check("setCardsGridCardComponent sets linked source", withSrc.cards.find((c) => c.id === "local-1")?.componentId === "card-y");
  const backLocal = setCardsGridCardMode(withSrc, "local-1", "local");
  const localAgain = backLocal.cards.find((c) => c.id === "local-1");
  check("setCardsGridCardMode → local drops componentId + seeds a section", localAgain?.mode === "local" && localAgain?.componentId === undefined && localAgain!.sections.length === 1);

  check("collectCardsGridLinkedComponentIds collects only linked refs", JSON.stringify(collectCardsGridLinkedComponentIds(repaired)) === JSON.stringify(["card-x"]));
}

// --- 9/10: Card SOURCE may not contain componentInstance or cardsGrid ------
{
  const ciLayout = [sectionWith([{ id: "ci", type: "componentInstance", props: { componentId: "x" } } as never])];
  const cgLayout = [sectionWith([{ id: "cg", type: "cardsGrid", props: { cards: [] } } as never])];
  const cleanLayout = [sectionWith([{ id: "h", type: "heading", props: { text: "Hi", level: "h2" } } as never])];
  check("9. Card source containing componentInstance is flagged", findDisallowedCardSourceEdges(ciLayout).some((e) => e.widgetType === "componentInstance"));
  check("10. Card source containing cardsGrid is flagged", findDisallowedCardSourceEdges(cgLayout).some((e) => e.widgetType === "cardsGrid"));
  check("Card source with only primitives is clean", findDisallowedCardSourceEdges(cleanLayout).length === 0);
}

// --- 11/12: CardsGrid local sections reject componentInstance + containers --
{
  const smuggled: GridPageLayout = {
    version: 1,
    sections: [
      sectionWith([
        {
          id: "cg",
          type: "cardsGrid",
          props: {
            cards: [
              {
                id: "card-1",
                title: "Card",
                mode: "local",
                sections: [
                  {
                    id: "nested",
                    type: "gridSection",
                    settings: { maxWidth: "normal", background: "default", paddingY: "md" },
                    widgets: [
                      { id: "ci", type: "componentInstance", props: { componentId: "x" } },
                      { id: "tb", type: "tabs", props: { panels: [] } },
                    ],
                    layouts: { desktop: [], tablet: [], mobile: [] },
                  },
                ],
              },
            ],
          },
        } as never,
      ]),
    ],
  };
  const disallowed = findDisallowedContainmentEdges(smuggled, "page").filter((e) => e.path.includes("/card:"));
  check("11. componentInstance smuggled into CardsGrid local section is flagged", disallowed.some((e) => e.widgetType === "componentInstance"));
  check("12. nested container smuggled into CardsGrid local section is flagged", disallowed.some((e) => e.widgetType === "tabs"));

  // Normalization also drops them outright.
  const norm = normalizeCardsGridProps((smuggled.sections[0].widgets[0] as { props: unknown }).props);
  check("normalization drops disallowed widgets from local CardsGrid section", norm.cards[0].sections[0].widgets.length === 0);
}

// --- 13/14: reference graph builder ----------------------------------------
{
  const cardsGridLinked = [
    sectionWith([
      {
        id: "cg",
        type: "cardsGrid",
        props: { cards: [{ id: "slot", title: "S", mode: "linkedCard", componentId: "card-x", sections: [] }] },
      } as never,
    ]),
  ];
  const withCi = [sectionWith([{ id: "ci", type: "componentInstance", props: { componentId: "comp-y" } } as never])];

  const graph = buildComponentReferenceGraph([
    { id: "host-a", layout: cardsGridLinked },
    { id: "host-b", layout: withCi },
  ]);
  check("13. graph builder includes CardsGrid linked Card edge", graph["host-a"].includes("card-x"));
  check("14. graph builder includes ordinary componentInstance edge", graph["host-b"].includes("comp-y"));
  check("reference id collector returns linked card id", collectReusableComponentReferenceIdsFromLayout({ sections: cardsGridLinked }).includes("card-x"));
}

// --- 15/16/17/18: insertion validation (cycle / depth / valid) -------------
{
  check("15. direct self-cycle rejected (host === candidate)", !validateComponentGraphForInsertion({ hostComponentId: "A", candidateComponentId: "A", graph: {} }).allowed);
  check("15b. self-reference in graph rejected", !validateComponentGraphForInsertion({ candidateComponentId: "A", graph: { A: ["A"] } }).allowed);
  check("16. indirect cycle rejected", !validateComponentGraphForInsertion({ hostComponentId: "host", candidateComponentId: "A", graph: { A: ["B"], B: ["host"] } }).allowed);
  const deep = validateComponentGraphForInsertion({ candidateComponentId: "A", graph: { A: ["B"], B: ["C"], C: ["D"], D: [] } });
  check("17. max depth exceeded rejected", !deep.allowed && deep.code === "depth_exceeded");
  check("18. valid page → CardsGrid → Card accepted", validateComponentGraphForInsertion({ candidateComponentId: "card-x", graph: {} }).allowed);
  check("missing candidate rejected", !validateComponentGraphForInsertion({ candidateComponentId: "", graph: {} }).allowed);
  check("malformed graph fails closed", !validateComponentGraphForInsertion({ candidateComponentId: "A", graph: { A: [1] } as unknown as Record<string, string[]> }).allowed);
}

// --- 21/22: duplicate + pattern-insert preserve linked componentId ---------
{
  const props: CardsGridWidgetProps = {
    columns: 3,
    gap: "md",
    cardAspect: "auto",
    cards: [
      { id: "local-1", title: "Local", mode: "local", sections: (createDefaultWidget("cardsGrid").props as CardsGridWidgetProps).cards[0].sections },
      { id: "linked-1", title: "Linked", mode: "linkedCard", componentId: "card-x", sections: [] },
    ],
  };
  const cloned = deepCloneCardsGridProps(props);
  check("21a. duplicate regenerates card ids", cloned.cards.every((c, i) => c.id !== props.cards[i].id));
  check("21b. duplicate preserves linked componentId", cloned.cards[1].mode === "linkedCard" && cloned.cards[1].componentId === "card-x");

  const layout: GridSection[] = [sectionWith([{ id: "cg", type: "cardsGrid", props } as never])];
  const first = cloneSectionsForPatternInsert(layout);
  const second = cloneSectionsForPatternInsert(layout);
  const firstProps = first[0].widgets[0].props as CardsGridWidgetProps;
  const secondProps = second[0].widgets[0].props as CardsGridWidgetProps;
  check("22a. pattern insert regenerates card ids", firstProps.cards[1].id !== props.cards[1].id && secondProps.cards[1].id !== firstProps.cards[1].id);
  check("22b. pattern insert preserves linked componentId", firstProps.cards[1].componentId === "card-x" && secondProps.cards[1].componentId === "card-x");

  // duplicateWidgetInLayout path
  const pageLayout: GridPageLayout = { version: 1, sections: [sectionWith([{ id: "cg2", type: "cardsGrid", props } as never])] };
  const dup = duplicateWidgetInLayout(pageLayout, "cg2");
  const dupProps = dup?.layout.sections[0].widgets.find((w) => w.id === dup.widgetId)?.props as CardsGridWidgetProps | undefined;
  check("21c. duplicateWidgetInLayout preserves linked componentId", dupProps?.cards[1].componentId === "card-x");
}

// --- 23/24/25: public renderer (RGL-free, interactive, sealed) -------------
{
  const buttonWidget = createDefaultWidget("button");
  const linkedSource = sectionWith([buttonWidget]);
  const map: ReusableComponentMap = {
    "card-x": {
      id: "card-x",
      siteId: "s",
      name: "My Card",
      category: "card",
      layoutJson: [linkedSource],
      status: "published",
      version: 1,
      isArchived: false,
      createdAt: "2026-01-01",
      updatedAt: "2026-01-01",
    },
  };
  const props: CardsGridWidgetProps = {
    columns: 3,
    gap: "md",
    cardAspect: "auto",
    cards: [
      { id: "linked-1", title: "Linked", mode: "linkedCard", componentId: "card-x", sections: [] },
      { id: "missing", title: "Missing", mode: "linkedCard", componentId: "not-resolved", sections: [] },
    ],
  };
  const html = renderToStaticMarkup(createElement(CardsGridWidget, { props, reusableComponents: map }));
  check("23. public linked-card renderer is RGL-free", !RGL_RE.test(html));
  check("24. public linked Card button/link is interactive", /<a |<button/.test(html));
  check("public renderer marks linked slots", html.includes('data-card-mode="linkedCard"'));
  check("missing linked source renders safe empty slot (no throw)", (html.match(/<article/g) ?? []).length === 2);
  check("25. editor preview seal: no editor chrome / pointer blocker in output", !html.includes("data-editor") && !html.includes("pointer-events:none") && !html.includes("__next"));

  // Sealed-ness: CardsGridWidget renders the linked source through the resolved
  // map (not as editable local widgets).
  const src = readFileSync("src/lib/grid-cms/renderer/widgets/CardsGridWidget.tsx", "utf8");
  check("CardsGridWidget resolves linked cards from reusableComponents map", src.includes("reusableComponents") && src.includes("layoutJson"));
  check("CardsGridWidget does not import RGL", !RGL_RE.test(src));
}

// --- 26/27: Card hidden from page panel + nested palettes ------------------
{
  check("26. Card category not in page linked-components panel", !isPageLinkedComponentCategory("card"));
  check("26b. general/hero/cta remain page-linked", ["general", "hero", "cta"].every((c) => isPageLinkedComponentCategory(c)));
  for (const container of ["tabs", "accordion", "cardsGrid"]) {
    const allowed = getAllowedNestedWidgetTypes(container) as WidgetType[];
    check(`27. ${container} nested palette excludes componentInstance`, !allowed.includes("componentInstance"));
    check(`27. ${container} nested palette excludes cardsGrid`, !allowed.includes("cardsGrid"));
  }
}

// --- 30 + source boundaries: RGL-free new modules --------------------------
{
  const files = [
    "src/lib/grid-cms/cardsgrid-widgets.ts",
    "src/lib/grid-cms/containment-policy.ts",
    "src/lib/cms/cardsgrid-linked-card-validation.ts",
    "src/app/admin/components/insertable-cards/route.ts",
    "src/components/admin/pages/inspector/widget-editors/CardsGridContentEditor.tsx",
  ];
  for (const file of files) {
    check(`30. ${file} does not import RGL`, !RGL_RE.test(readFileSync(file, "utf8")));
  }

  // 4/5/6/7/8: route + validation source enforce category/status/archived/cycle.
  const route = readFileSync("src/lib/cms/reusable-components.ts", "utf8");
  check("5/6. insertable-cards helper filters published + non-archived", route.includes('status === "published"') && route.includes("!component.isArchived") && route.includes("includeArchived: false"));
  check("7/8. insertable-cards helper restricts to category card", route.includes('=== "card"'));
  check("insertable-cards helper runs graph cycle/depth filter", route.includes("validateComponentGraphForInsertion"));
  check("insertable-cards helper returns no layout_json", !route.includes("layoutJson: component.layoutJson"));

  const validation = readFileSync("src/lib/cms/cardsgrid-linked-card-validation.ts", "utf8");
  check("4. save validation rejects non-card category", validation.includes("linked_card_invalid_category"));
  check("save validation rejects draft/archived references", validation.includes("linked_card_not_published") && validation.includes("linked_card_archived"));
  check("save validation rejects cycle/depth", validation.includes("linked_card_cycle") && validation.includes("linked_card_depth"));

  const pageActions = readFileSync("src/lib/cms/admin-page-actions.ts", "utf8");
  check("page layout save calls reference validation", pageActions.includes("validateCardsGridReferences"));
}

if (failures > 0) {
  console.error(`\n${failures} cardsgrid-linked-card assertion(s) failed.`);
  process.exit(1);
}

console.log("\ncardsgrid-linked-card (X7N-E) assertions passed.");
