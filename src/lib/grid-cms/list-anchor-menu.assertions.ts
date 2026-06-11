/**
 * list-anchor-menu.assertions - Phase X7O-F
 *
 * Guards the simple structured leaf widgets: `list` and `anchorMenu`.
 *
 * Run: npx tsx src/lib/grid-cms/list-anchor-menu.assertions.ts
 */

import { readFileSync } from "fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { cloneSectionsForPatternInsert } from "@/lib/content-engine/section-pattern-helpers";
import { he } from "@/lib/i18n/he";
import { getAllowedNestedWidgetTypes } from "./container-widgets";
import { createDefaultWidget } from "./defaults";
import {
  getDesignUnitProfile,
} from "./design-unit-profiles";
import { duplicateWidgetInLayout } from "./editor-utils";
import { collectMediaAssetIds } from "./media-asset-ids";
import type {
  AnchorMenuWidgetProps,
  GridPageLayout,
  ListWidgetProps,
  WidgetType,
} from "./schema";
import { widgetRegistry } from "./widgets";
import { AnchorMenuWidget } from "./renderer/widgets/AnchorMenuWidget";
import { ListWidget } from "./renderer/widgets/ListWidget";
import {
  MAX_ANCHOR_MENU_ITEMS,
  deepCloneAnchorMenuProps,
  normalizeAnchorMenuProps,
} from "./anchor-menu-utils";
import {
  MAX_LIST_ITEMS,
  deepCloneListProps,
  normalizeListProps,
} from "./list-utils";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) {
    console.log(`  OK ${label}`);
  } else {
    console.error(`  FAIL ${label}`);
    failures++;
  }
}

const RGL_RE = new RegExp(
  [
    ["react-grid", "layout"].join("-"),
    "data-rgl",
    "react-resizable",
    "draggableHandle",
    "\\.react-grid-item",
    "x:\\s",
    "y:\\s",
    "w:\\s",
    "h:\\s",
  ].join("|"),
);

function idsOfList(props: ListWidgetProps): string[] {
  return normalizeListProps(props).items.map((item) => item.id);
}

function idsOfAnchorMenu(props: AnchorMenuWidgetProps): string[] {
  return normalizeAnchorMenuProps(props).items.map((item) => item.id);
}

console.log("list + anchorMenu assertions (X7O-F)");

// --- Registry + defaults ---------------------------------------------------
{
  check("list exists in widgetRegistry", "list" in widgetRegistry);
  check("anchorMenu exists in widgetRegistry", "anchorMenu" in widgetRegistry);
  const listPlacement = widgetRegistry.list.defaultPlacement;
  const anchorPlacement = widgetRegistry.anchorMenu.defaultPlacement;
  check(
    "list default placement canonical 6x3",
    !["x", "y", "w", "h"].some((k) => k in listPlacement) &&
      listPlacement.colSpan === 6 &&
      listPlacement.rowSpan === 3,
  );
  check(
    "anchorMenu default placement canonical 8x2",
    !["x", "y", "w", "h"].some((k) => k in anchorPlacement) &&
      anchorPlacement.colSpan === 8 &&
      anchorPlacement.rowSpan === 2,
  );

  const list = createDefaultWidget("list").props as ListWidgetProps;
  const anchor = createDefaultWidget("anchorMenu").props as AnchorMenuWidgetProps;
  check("list default has starter item ids", list.items.length === 4 && new Set(idsOfList(list)).size === 4);
  check("anchorMenu default has starter item ids", anchor.items.length === 3 && new Set(idsOfAnchorMenu(anchor)).size === 3);
}

// --- Normalization / caps / id repair -------------------------------------
{
  const source: ListWidgetProps = {
    kind: "ordered",
    density: "spacious",
    markerTone: "success",
    items: Array.from({ length: MAX_LIST_ITEMS + 4 }, (_, index) => ({
      id: "dup",
      text: index === 0 ? "<script>alert(1)</script>" : `Item ${index}`,
    })),
  };
  const normalized = normalizeListProps(source);
  check("list caps item count", normalized.items.length === MAX_LIST_ITEMS);
  check("list repairs duplicate ids", new Set(normalized.items.map((item) => item.id)).size === normalized.items.length);
  check("list preserves plain text", normalized.items[0]?.text === "<script>alert(1)</script>");
  check("list normalize does not mutate input", source.items.every((item) => item.id === "dup"));

  const anchor = normalizeAnchorMenuProps({
    layout: "sideways",
    style: "fancy",
    title: "Manual",
    items: Array.from({ length: MAX_ANCHOR_MENU_ITEMS + 4 }, (_, index) => ({
      id: "dup",
      label: index === 0 ? "<b>Overview</b>" : `Anchor ${index}`,
      anchorId: index === 0 ? "#Overview Section" : "https://evil.example/#x",
    })),
  });
  check("anchorMenu caps item count", anchor.items.length === MAX_ANCHOR_MENU_ITEMS);
  check("anchorMenu repairs duplicate ids", new Set(anchor.items.map((item) => item.id)).size === anchor.items.length);
  check("anchorMenu strips leading hash and normalizes section anchor", anchor.items[0]?.anchorId === "overview-section");
  check("anchorMenu invalid options fall back", anchor.layout === "vertical" && anchor.style === "plain");
  check("anchorMenu stores no external URL scheme", anchor.items.every((item) => !item.anchorId.includes("://")));
}

// --- Public renderers ------------------------------------------------------
{
  const unorderedHtml = renderToStaticMarkup(
    createElement(ListWidget, {
      props: {
        kind: "unordered",
        density: "normal",
        markerTone: "brand",
        items: [{ id: "i1", text: "<b>Plain</b>" }],
      },
    }),
  );
  const orderedHtml = renderToStaticMarkup(
    createElement(ListWidget, {
      props: {
        kind: "ordered",
        density: "compact",
        markerTone: "default",
        items: [{ id: "i1", text: "One" }],
      },
    }),
  );
  const checkHtml = renderToStaticMarkup(
    createElement(ListWidget, {
      props: {
        kind: "check",
        density: "spacious",
        markerTone: "success",
        items: [{ id: "i1", text: "Done" }],
      },
    }),
  );
  check("list wrapper marker present", unorderedHtml.includes('data-widget="list"'));
  check("unordered list renders semantic ul", unorderedHtml.includes("<ul") && !unorderedHtml.includes("<ol"));
  check("ordered list renders semantic ol", orderedHtml.includes("<ol"));
  check("check list renders no inputs", checkHtml.includes("<ul") && !checkHtml.includes("<input"));
  check("list text is escaped", unorderedHtml.includes("&lt;b&gt;Plain&lt;/b&gt;"));
  check("empty list renders nothing", renderToStaticMarkup(createElement(ListWidget, { props: { items: [] } })) === "");

  const anchorHtml = renderToStaticMarkup(
    createElement(AnchorMenuWidget, {
      props: {
        title: "<Menu>",
        layout: "horizontal",
        style: "pills",
        items: [
          { id: "a1", label: "Overview", anchorId: "#overview" },
          { id: "a2", label: "Bad", anchorId: "https://evil.example/#bad" },
          { id: "a3", label: "", anchorId: "skip" },
        ],
      },
    }),
  );
  check("anchorMenu wrapper marker present", anchorHtml.includes('data-widget="anchorMenu"'));
  check("anchorMenu renders semantic nav", anchorHtml.includes("<nav"));
  check("anchorMenu emits internal hash hrefs only", anchorHtml.includes('href="#overview"') && !anchorHtml.includes('href="https://'));
  check("anchorMenu skips empty label", !anchorHtml.includes('href="#skip"'));
  check("anchorMenu text is escaped", anchorHtml.includes("&lt;Menu&gt;"));
  check("empty anchorMenu renders nothing", renderToStaticMarkup(createElement(AnchorMenuWidget, { props: { items: [] } })) === "");

  const listSrc = readFileSync("src/lib/grid-cms/renderer/widgets/ListWidget.tsx", "utf8");
  const anchorSrc = readFileSync("src/lib/grid-cms/renderer/widgets/AnchorMenuWidget.tsx", "utf8");
  const widgetRenderer = readFileSync("src/lib/grid-cms/renderer/WidgetRenderer.tsx", "utf8");
  check("WidgetRenderer has list branch", widgetRenderer.includes('case "list"'));
  check("WidgetRenderer has anchorMenu branch", widgetRenderer.includes('case "anchorMenu"'));
  check("public renderers do not import RGL", !RGL_RE.test(listSrc) && !RGL_RE.test(anchorSrc));
  check("public renderers are not client components", !listSrc.includes('"use client"') && !anchorSrc.includes('"use client"'));
  check("public renderers have no event handlers/hooks", !/onClick|addEventListener|useState|useEffect/.test(listSrc + anchorSrc));
  check("public renderers have no dangerouslySetInnerHTML", !listSrc.includes("dangerouslySetInnerHTML") && !anchorSrc.includes("dangerouslySetInnerHTML"));
}

// --- Duplication / pattern insert regenerate item ids ----------------------
{
  const listProps = normalizeListProps({
    items: [
      { id: "li-1", text: "A" },
      { id: "li-2", text: "B" },
    ],
  }) as ListWidgetProps;
  const anchorProps = normalizeAnchorMenuProps({
    items: [
      { id: "am-1", label: "A", anchorId: "a" },
      { id: "am-2", label: "B", anchorId: "b" },
    ],
  }) as AnchorMenuWidgetProps;
  const listOrigIds = new Set(idsOfList(listProps));
  const anchorOrigIds = new Set(idsOfAnchorMenu(anchorProps));

  check("deepCloneListProps regenerates ids", idsOfList(deepCloneListProps(listProps)).every((id) => !listOrigIds.has(id)));
  check("deepCloneAnchorMenuProps regenerates ids", idsOfAnchorMenu(deepCloneAnchorMenuProps(anchorProps)).every((id) => !anchorOrigIds.has(id)));

  const layout: GridPageLayout = {
    version: 1,
    sections: [
      {
        id: "s1",
        type: "gridSection",
        settings: { maxWidth: "normal", background: "default", paddingY: "md" },
        widgets: [
          { id: "lst", type: "list", props: listProps } as never,
          { id: "anc", type: "anchorMenu", props: anchorProps } as never,
        ],
        layouts: { desktop: [
          { widgetId: "lst", col: 1, row: 1, colSpan: 6, rowSpan: 3 },
          { widgetId: "anc", col: 1, row: 5, colSpan: 8, rowSpan: 2 },
        ] },
      },
    ],
  };
  const dupList = duplicateWidgetInLayout(layout, "lst");
  const dupAnchor = duplicateWidgetInLayout(layout, "anc");
  check("duplicateWidgetInLayout duplicates list", dupList !== null);
  check("duplicateWidgetInLayout duplicates anchorMenu", dupAnchor !== null);
  if (dupList) {
    const duplicated = dupList.layout.sections[0]?.widgets.find((widget) => widget.id === dupList.widgetId);
    check("duplicated list has independent ids", idsOfList(duplicated?.props as ListWidgetProps).every((id) => !listOrigIds.has(id)));
  }
  if (dupAnchor) {
    const duplicated = dupAnchor.layout.sections[0]?.widgets.find((widget) => widget.id === dupAnchor.widgetId);
    check("duplicated anchorMenu has independent ids", idsOfAnchorMenu(duplicated?.props as AnchorMenuWidgetProps).every((id) => !anchorOrigIds.has(id)));
  }

  const inserted = cloneSectionsForPatternInsert(layout.sections.map((section) => ({ ...section })));
  const insertedList = inserted[0]?.widgets.find((widget) => widget.type === "list");
  const insertedAnchor = inserted[0]?.widgets.find((widget) => widget.type === "anchorMenu");
  check("pattern insert regenerates list ids", idsOfList(insertedList?.props as ListWidgetProps).every((id) => !listOrigIds.has(id)));
  check("pattern insert regenerates anchorMenu ids", idsOfAnchorMenu(insertedAnchor?.props as AnchorMenuWidgetProps).every((id) => !anchorOrigIds.has(id)));
}

// --- Media traversal / profiles / i18n / registry regression ---------------
{
  const collected = collectMediaAssetIds({
    version: 1,
    sections: [
      {
        id: "s",
        type: "gridSection",
        settings: { maxWidth: "normal", background: "default", paddingY: "md" },
        widgets: [
          { id: "img", type: "image", props: { src: "", alt: "", caption: null, aspectRatio: "auto", objectFit: "cover", mediaAssetId: "asset-img" } } as never,
          { id: "lst", type: "list", props: { items: [{ id: "li", text: "A" }] } } as never,
          { id: "anc", type: "anchorMenu", props: { items: [{ id: "am", label: "A", anchorId: "a" }] } } as never,
        ],
        layouts: { desktop: [] },
      },
    ],
  });
  check("list/anchorMenu contribute no media ids", collected.length === 1 && collected[0] === "asset-img");

  const page = getDesignUnitProfile("page");
  const component = getDesignUnitProfile("component");
  const footer = getDesignUnitProfile("footer");
  const header = getDesignUnitProfile("header");
  const hero = getDesignUnitProfile("hero");
  const cta = getDesignUnitProfile("cta");
  const card = getDesignUnitProfile("card");
  check("page/component palettes include both", page.allowedWidgetTypes.includes("list") && page.allowedWidgetTypes.includes("anchorMenu") && component.allowedWidgetTypes.includes("list") && component.allowedWidgetTypes.includes("anchorMenu"));
  check("footer allows list and excludes anchorMenu", footer.allowedWidgetTypes.includes("list") && !footer.allowedWidgetTypes.includes("anchorMenu"));
  check("card allows list and excludes anchorMenu", card.allowedWidgetTypes.includes("list") && !card.allowedWidgetTypes.includes("anchorMenu"));
  check("header/hero/cta exclude both", [header, hero, cta].every((profile) => !profile.allowedWidgetTypes.includes("list") && !profile.allowedWidgetTypes.includes("anchorMenu")));
  check("nested palettes exclude list and anchorMenu", ["tabs", "accordion", "cardsGrid"].every((kind) => {
    const allowed = getAllowedNestedWidgetTypes(kind);
    return !allowed.includes("list") && !allowed.includes("anchorMenu");
  }));

  const labels = he.admin.pages.detail.structuredEditor.widgetLabels;
  const descriptions = he.admin.pages.detail.structuredEditor.widgetDescriptions;
  const editor = he.admin.pages.detail.structuredEditor.widgetEditor;
  check("list/anchorMenu labels present", typeof labels.list === "string" && typeof labels.anchorMenu === "string");
  check("list/anchorMenu descriptions present", typeof descriptions.list === "string" && typeof descriptions.anchorMenu === "string");
  check("list/anchorMenu inspector strings present", typeof editor.list.addItem === "string" && typeof editor.anchorMenu.anchorIdPlaceholder === "string");
  check("card remains a design unit, not a widget", !("card" in widgetRegistry));
  for (const type of ["video", "embed", "gallery", "cardsGrid", "table", "badge", "map", "timeline", "faq", "featureList"] as WidgetType[]) {
    check(`${type} still registered`, type in widgetRegistry);
  }
}

if (failures > 0) {
  console.error(`\n${failures} list/anchorMenu assertion(s) failed.`);
  process.exit(1);
}
console.log("\nlist + anchorMenu assertions passed.");
