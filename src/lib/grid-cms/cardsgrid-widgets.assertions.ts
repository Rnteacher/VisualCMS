/**
 * X7N-C CardsGrid local Container Widget assertions.
 *
 * Run:
 *   npx tsx src/lib/grid-cms/cardsgrid-widgets.assertions.ts
 */

import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { cloneSectionsForPatternInsert } from "@/lib/content-engine/section-pattern-helpers";
import { createDefaultWidget } from "./defaults";
import { duplicateWidgetInLayout } from "./editor-utils";
import { getDesignUnitProfile } from "./design-unit-profiles";
import { collectMediaAssetIds } from "./media-asset-ids";
import { widgetRegistry } from "./widgets";
import {
  addCardsGridCard,
  createDefaultCardsGridProps,
  deepCloneCardsGridProps,
  normalizeCardsGridProps,
} from "./cardsgrid-widgets";
import { getAllowedNestedWidgetTypes, isContainerWidgetType } from "./container-widgets";
import {
  collectContainmentEdgesFromLayout,
  findDisallowedContainmentEdges,
  isContainerWidgetType as isPolicyContainerWidgetType,
} from "./containment-policy";
import { CardsGridWidget } from "./renderer/widgets/CardsGridWidget";
import type {
  CardsGridWidgetProps,
  GridPageLayout,
  GridSection,
  WidgetPlacement,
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

const CANONICAL_KEYS = ["widgetId", "col", "row", "colSpan", "rowSpan"];
function hasOnlyCanonicalKeys(p: WidgetPlacement): boolean {
  const keys = Object.keys(p);
  return (
    keys.every((k) => CANONICAL_KEYS.includes(k)) &&
    !["x", "y", "w", "h"].some((k) => k in p)
  );
}

function everyPlacementCanonical(sections: GridSection[]): boolean {
  return sections.every((s) =>
    (["desktop", "tablet", "mobile"] as const).every((bp) =>
      (s.layouts[bp] ?? []).every(hasOnlyCanonicalKeys),
    ),
  );
}

function collectCardsGridIds(props: CardsGridWidgetProps): string[] {
  return [
    ...props.cards.map((card) => card.id),
    ...props.cards.flatMap((card) => card.sections.map((section) => section.id)),
    ...props.cards.flatMap((card) =>
      card.sections.flatMap((section) => section.widgets.map((widget) => widget.id)),
    ),
  ];
}

function collectCardsGridPlacementIds(props: CardsGridWidgetProps): string[] {
  return [
    ...props.cards.flatMap((card) =>
      card.sections.flatMap((section) =>
        (["desktop", "tablet", "mobile"] as const).flatMap((bp) =>
          (section.layouts[bp] ?? []).map((p) => p.widgetId),
        ),
      ),
    ),
  ];
}

function unique(values: string[]): boolean {
  return new Set(values).size === values.length;
}

function placementsReferenceWidgets(props: CardsGridWidgetProps): boolean {
  const widgetIds = new Set(
    props.cards.flatMap((card) =>
      card.sections.flatMap((section) => section.widgets.map((widget) => widget.id)),
    ),
  );
  return collectCardsGridPlacementIds(props).every((id) => widgetIds.has(id));
}

console.log("cardsgrid-widgets assertions");

// --- Schema / registry / defaults -----------------------------------------
{
  check("cardsGrid exists in widgetRegistry", "cardsGrid" in widgetRegistry);
  check("legacy cards still exists in widgetRegistry", "cards" in widgetRegistry);
  check("container helper recognizes cardsGrid", isContainerWidgetType("cardsGrid"));
  check("policy recognizes cardsGrid as a container", isPolicyContainerWidgetType("cardsGrid"));

  const widget = createDefaultWidget("cardsGrid");
  const props = widget.props as CardsGridWidgetProps;
  check("default CardsGrid creates 3 cards", props.cards.length === 3);
  check(
    "each default card has exactly one section",
    props.cards.every((card) => card.sections.length === 1),
  );
  check(
    "default card sections have complete desktop/tablet/mobile layouts",
    props.cards.every((card) =>
      card.sections.every(
        (section) =>
          Array.isArray(section.layouts.desktop) &&
          Array.isArray(section.layouts.tablet) &&
          Array.isArray(section.layouts.mobile),
      ),
    ),
  );
  check("all default nested ids are unique", unique(collectCardsGridIds(props)));
  check("default placements reference nested widgets", placementsReferenceWidgets(props));
  check(
    "default placements are canonical",
    props.cards.every((card) => everyPlacementCanonical(card.sections)),
  );
}

// --- Normalization / restrictions -----------------------------------------
{
  let malformedThrew = false;
  let normalized: CardsGridWidgetProps | null = null;
  try {
    normalized = normalizeCardsGridProps({
      columns: 99,
      gap: "huge",
      cardAspect: "square",
      cards: [
        {
          id: "c1",
          title: "  Valid title  ",
          sections: [
            {
              id: "s1",
              type: "gridSection",
              settings: { maxWidth: "normal", background: "default", paddingY: "md" },
              widgets: [
                { id: "h", type: "heading", props: { text: "Hi", level: "h2" } },
                { id: "ci", type: "componentInstance", props: { componentId: "x" } },
                { id: "cg", type: "cardsGrid", props: { cards: [] } },
                { id: "tb", type: "tabs", props: { panels: [] } },
                { id: "ac", type: "accordion", props: { panels: [] } },
                { id: "legacy", type: "cards", props: { items: [] } },
                { id: "nav", type: "nav", props: { links: [] } },
                { id: "df", type: "dynamicField", props: {} },
                { id: "gal", type: "gallery", props: { items: [] } },
                { id: "vid", type: "video", props: {} },
                { id: "emb", type: "embed", props: {} },
                { id: "hero", type: "hero", props: {} },
                { id: "cta", type: "cta", props: {} },
              ],
              layouts: {
                desktop: [
                  { widgetId: "h", col: 1, row: 1, colSpan: 12, rowSpan: 2, x: 0, y: 0, w: 12, h: 2 },
                ],
              },
            },
          ],
        },
      ],
    } as unknown);
  } catch {
    malformedThrew = true;
  }
  check("normalize repairs malformed props without throwing", !malformedThrew && !!normalized);
  check("normalize falls back invalid columns", normalized?.columns === 3);
  check("normalize falls back invalid gap", normalized?.gap === "md");
  check("normalize falls back invalid cardAspect", normalized?.cardAspect === "auto");
  check("normalize preserves valid card title", normalized?.cards[0].title === "Valid title");
  check(
    "disallowed nested widget types are dropped",
    normalized?.cards[0].sections[0].widgets.every((widget) => widget.type === "heading") === true,
  );
  check(
    "raw RGL keys are stripped",
    normalized ? everyPlacementCanonical(normalized.cards[0].sections) : false,
  );

  let capped = createDefaultCardsGridProps();
  for (let i = 0; i < 30; i++) capped = addCardsGridCard(capped);
  check("normalize/add enforces max card cap", capped.cards.length === 12);

  const allowed = getAllowedNestedWidgetTypes("cardsGrid");
  for (const ok of ["heading", "text", "richText", "image", "button", "divider", "spacer", "icon"] as WidgetType[]) {
    check(`nested CardsGrid palette includes ${ok}`, allowed.includes(ok));
  }
  for (const forbidden of [
    "componentInstance",
    "cardsGrid",
    "tabs",
    "accordion",
    "cards",
    "nav",
    "dynamicField",
    "gallery",
    "video",
    "embed",
    "hero",
    "cta",
  ] as WidgetType[]) {
    check(`nested CardsGrid palette excludes ${forbidden}`, !allowed.includes(forbidden));
  }
}

// --- Deep clone / duplicate / pattern insert ------------------------------
{
  const props = createDefaultCardsGridProps();
  const cloned = deepCloneCardsGridProps(props);
  const origIds = new Set(collectCardsGridIds(props));
  const cloneIds = collectCardsGridIds(cloned);
  check("deep clone regenerates card/section/widget/placement ids", cloneIds.every((id) => !origIds.has(id)));
  check("deep clone keeps placements canonical", cloned.cards.every((card) => everyPlacementCanonical(card.sections)));

  const widget = createDefaultWidget("cardsGrid");
  const layout: GridPageLayout = {
    version: 1,
    sections: [
      {
        id: "host",
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "md" },
        widgets: [widget],
        layouts: {
          desktop: [{ widgetId: widget.id, col: 1, row: 1, colSpan: 12, rowSpan: 8 }],
          tablet: [{ widgetId: widget.id, col: 1, row: 1, colSpan: 8, rowSpan: 8 }],
          mobile: [{ widgetId: widget.id, col: 1, row: 1, colSpan: 4, rowSpan: 8 }],
        },
      },
    ],
  };
  const dup = duplicateWidgetInLayout(layout, widget.id);
  check("duplicateWidgetInLayout duplicates CardsGrid", dup !== null);
  if (dup) {
    const dupWidget = dup.layout.sections[0].widgets.find((w) => w.id === dup.widgetId);
    const dupProps = dupWidget?.props as CardsGridWidgetProps | undefined;
    check(
      "duplicated CardsGrid has independent nested ids",
      !!dupProps &&
        collectCardsGridIds(dupProps).every(
          (id) => !new Set(collectCardsGridIds(widget.props as CardsGridWidgetProps)).has(id),
        ),
    );
  }

  const first = cloneSectionsForPatternInsert(layout.sections);
  const second = cloneSectionsForPatternInsert(layout.sections);
  const firstProps = first[0].widgets[0].props as CardsGridWidgetProps;
  const secondProps = second[0].widgets[0].props as CardsGridWidgetProps;
  const firstIds = new Set(collectCardsGridIds(firstProps));
  check(
    "pattern insertion regenerates nested CardsGrid ids",
    collectCardsGridIds(secondProps).every((id) => !firstIds.has(id)),
  );
}

// --- Media traversal -------------------------------------------------------
{
  const props = createDefaultCardsGridProps();
  const firstSection = props.cards[0].sections[0];
  firstSection.widgets.push({
    id: "img-nested",
    type: "image",
    props: {
      src: "",
      alt: "",
      caption: null,
      aspectRatio: "16/9",
      objectFit: "cover",
      mediaAssetId: "asset-cardsgrid",
    },
  } as never);
  firstSection.layouts.desktop?.push({ widgetId: "img-nested", col: 1, row: 7, colSpan: 12, rowSpan: 3 });
  firstSection.layouts.tablet?.push({ widgetId: "img-nested", col: 1, row: 7, colSpan: 8, rowSpan: 3 });
  firstSection.layouts.mobile?.push({ widgetId: "img-nested", col: 1, row: 7, colSpan: 4, rowSpan: 3 });
  const layout: GridPageLayout = {
    version: 1,
    sections: [
      {
        id: "sec",
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "md" },
        widgets: [{ id: "cg1", type: "cardsGrid", props } as never],
        layouts: { desktop: [], tablet: [], mobile: [] },
      },
    ],
  };
  check("media traversal collects nested image assets inside CardsGrid", collectMediaAssetIds(layout).includes("asset-cardsgrid"));
}

// --- Renderer --------------------------------------------------------------
{
  const props = createDefaultCardsGridProps();
  const html = renderToStaticMarkup(createElement(CardsGridWidget, { props }));
  check("public renderer emits data-widget marker", html.includes('data-widget="cardsGrid"'));
  check("public renderer emits CSS grid classes", html.includes("grid-cols-1") && html.includes("lg:grid-cols-3"));
  check("public renderer emits card articles", (html.match(/<article/g) ?? []).length === 3);
  check("nested button/link renders publicly", /<a |<button/.test(html));
  check("public renderer has no RGL markers", !RGL_RE.test(html));
  check("public renderer has no client directive/runtime marker", !html.includes("__next") && !html.includes("data-editor"));

  const rendererSrc = readFileSync("src/lib/grid-cms/renderer/WidgetRenderer.tsx", "utf8");
  check("WidgetRenderer has cardsGrid branch", rendererSrc.includes('case "cardsGrid"'));
  check("WidgetRenderer has depth fail-safe for CardsGrid", /case "cardsGrid"[\s\S]*depth\s*>=\s*1/.test(rendererSrc));
  const cardsGridSrc = readFileSync("src/lib/grid-cms/renderer/widgets/CardsGridWidget.tsx", "utf8");
  check("CardsGridWidget is not a client component", !cardsGridSrc.includes('"use client"') && !cardsGridSrc.includes("'use client'"));
  check("CardsGridWidget does not import RGL", !RGL_RE.test(cardsGridSrc));
}

// --- Profiles / legacy compatibility --------------------------------------
{
  const page = getDesignUnitProfile("page");
  const component = getDesignUnitProfile("component");
  const hero = getDesignUnitProfile("hero");
  const cta = getDesignUnitProfile("cta");
  const header = getDesignUnitProfile("header");
  const footer = getDesignUnitProfile("footer");
  check("page profile includes CardsGrid", page.allowedWidgetTypes.includes("cardsGrid"));
  check("component profile includes CardsGrid", component.allowedWidgetTypes.includes("cardsGrid"));
  check("hero profile excludes CardsGrid", !hero.allowedWidgetTypes.includes("cardsGrid"));
  check("cta profile excludes CardsGrid", !cta.allowedWidgetTypes.includes("cardsGrid"));
  check("header profile excludes CardsGrid", !header.allowedWidgetTypes.includes("cardsGrid"));
  check("footer profile excludes CardsGrid", !footer.allowedWidgetTypes.includes("cardsGrid"));
  check("legacy cards widget remains registered", "cards" in widgetRegistry);
  const legacyCardsSrc = readFileSync("src/lib/grid-cms/renderer/widgets/CardsWidget.tsx", "utf8");
  check("legacy CardsWidget source does not become CardsGrid renderer", !legacyCardsSrc.includes("cardsGrid"));
}

// --- Containment extraction ------------------------------------------------
{
  const layout: GridPageLayout = {
    version: 1,
    sections: [
      {
        id: "s1",
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "md" },
        widgets: [
          {
            id: "cg",
            type: "cardsGrid",
            props: {
              cards: [
                {
                  id: "card-1",
                  title: "Card",
                  sections: [
                    {
                      id: "nested",
                      type: "gridSection",
                      settings: { maxWidth: "normal", background: "default", paddingY: "md" },
                      widgets: [
                        { id: "h", type: "heading", props: { text: "Hi", level: "h2" } },
                        { id: "ci", type: "componentInstance", props: { componentId: "comp-x" } },
                      ],
                      layouts: { desktop: [], tablet: [], mobile: [] },
                    },
                  ],
                },
              ],
            },
          } as never,
        ],
        layouts: { desktop: [], tablet: [], mobile: [] },
      },
    ],
  };
  const edges = collectContainmentEdgesFromLayout(layout);
  check("containment edge extraction descends into CardsGrid", edges.some((e) => e.path === "section:s1/widget:cg/card:card-1/section:nested/widget:h"));
  check("CardsGrid nested componentInstance edge is extracted", edges.some((e) => e.componentId === "comp-x"));
  const disallowed = findDisallowedContainmentEdges(layout, "page");
  check("disallowed edge detection catches smuggled CardsGrid componentInstance", disallowed.some((e) => e.path === "section:s1/widget:cg/card:card-1/section:nested/widget:ci"));
}

// --- Source boundaries -----------------------------------------------------
{
  const files = [
    "src/lib/grid-cms/cardsgrid-widgets.ts",
    "src/lib/grid-cms/renderer/widgets/CardsGridWidget.tsx",
    "src/components/admin/pages/inspector/widget-editors/CardsGridContentEditor.tsx",
  ];
  for (const file of files) {
    const src = readFileSync(file, "utf8");
    check(`${file} does not import RGL`, !RGL_RE.test(src));
  }
}

if (failures > 0) {
  console.error(`\n${failures} cardsgrid assertion(s) failed.`);
  process.exit(1);
}

console.log("\ncardsgrid-widgets assertions passed.");
