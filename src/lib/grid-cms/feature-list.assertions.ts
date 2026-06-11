/**
 * X7O-C Feature List widget assertions.
 *
 * Run:
 *   npx tsx src/lib/grid-cms/feature-list.assertions.ts
 */

import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { widgetRegistry } from "./widgets";
import { createDefaultWidget } from "./defaults";
import { duplicateWidgetInLayout } from "./editor-utils";
import { collectMediaAssetIds } from "./media-asset-ids";
import { getDesignUnitProfile } from "./design-unit-profiles";
import { getAllowedNestedWidgetTypes } from "./container-widgets";
import { cloneSectionsForPatternInsert } from "@/lib/content-engine/section-pattern-helpers";
import {
  FEATURE_LIST_ALIGNS,
  FEATURE_LIST_COLUMNS,
  FEATURE_LIST_ICON_STYLES,
  FEATURE_LIST_LAYOUTS,
  MAX_FEATURE_LIST_ITEMS,
  deepCloneFeatureListProps,
  getFeatureListColumnsClass,
  normalizeFeatureListProps,
} from "./feature-list-utils";
import { FeatureListWidget } from "./renderer/widgets/FeatureListWidget";
import { he } from "@/lib/i18n/he";
import type { FeatureListWidgetProps, GridPageLayout, WidgetType } from "./schema";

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

console.log("feature-list assertions (X7O-C)");

// --- Schema / registry ---
{
  check("featureList exists in widgetRegistry", "featureList" in widgetRegistry);
  const placement = widgetRegistry.featureList.defaultPlacement;
  check(
    "featureList default placement canonical (no x/y/w/h)",
    !["x", "y", "w", "h"].some((k) => k in placement) && placement.col === 1 && placement.colSpan === 12,
  );
  const props = createDefaultWidget("featureList").props as FeatureListWidgetProps;
  check("default seeds items with unique ids", Array.isArray(props.items) && props.items.length >= 1 && new Set(props.items.map((i) => i.id)).size === props.items.length);
  check("default layout=grid, columns=3, iconStyle=check, align=start", props.layout === "grid" && props.columns === 3 && props.iconStyle === "check" && props.align === "start");
  check("two default widgets have disjoint item ids", (() => {
    const a = (createDefaultWidget("featureList").props as FeatureListWidgetProps).items.map((i) => i.id);
    const b = (createDefaultWidget("featureList").props as FeatureListWidgetProps).items.map((i) => i.id);
    const setA = new Set(a);
    return b.every((id) => !setA.has(id));
  })());
  check("option constants", FEATURE_LIST_LAYOUTS.join(",") === "list,grid" && FEATURE_LIST_COLUMNS.join(",") === "1,2,3" && FEATURE_LIST_ICON_STYLES.join(",") === "none,icon,number,check" && FEATURE_LIST_ALIGNS.join(",") === "start,center");
  check("columns classes are grid classes", FEATURE_LIST_COLUMNS.every((c) => getFeatureListColumnsClass(c).includes("grid-cols-")));
}

// --- Normalization (icons allowlist, caps, malformed safe) ---
{
  const empty = normalizeFeatureListProps(undefined);
  check("normalize undefined → empty items", empty.items.length === 0);
  check("normalize falls back layout=grid", empty.layout === "grid");

  const messy = normalizeFeatureListProps({
    items: [
      { id: "a", title: "Good", text: "t", icon: "star" },
      { id: "a", title: 5 as unknown as string, icon: "not-a-real-icon" }, // dup id, bad title, unknown icon
      { title: "  keep  ", icon: "heart" },
      "nope" as unknown,
    ],
    layout: "carousel",
    columns: 9,
    iconStyle: "rainbow",
    align: "justify",
  } as unknown);
  check("messy items normalized to 4", messy.items.length === 4);
  check("ids unique after repair", new Set(messy.items.map((i) => i.id)).size === messy.items.length);
  check("approved icon kept", messy.items[0].icon === "star");
  check("unknown icon dropped to undefined", messy.items[1].icon === undefined);
  check("non-string title coerced to empty", messy.items[1].title === "");
  check("valid icon kept on item 3", messy.items[2].icon === "heart");
  check("invalid layout → grid", messy.layout === "grid");
  check("invalid columns → 3", messy.columns === 3);
  check("invalid iconStyle → check", messy.iconStyle === "check");
  check("invalid align → start", messy.align === "start");

  const many = normalizeFeatureListProps({ items: Array.from({ length: MAX_FEATURE_LIST_ITEMS + 7 }, (_, i) => ({ id: `i-${i}`, title: `${i}` })) });
  check("item count capped at MAX_FEATURE_LIST_ITEMS", many.items.length === MAX_FEATURE_LIST_ITEMS);

  const input: FeatureListWidgetProps = { items: [{ id: "z", title: "Z", icon: "star" }] };
  const snapshot = JSON.stringify(input);
  normalizeFeatureListProps(input);
  check("normalize does not mutate input", JSON.stringify(input) === snapshot);
}

// --- Public renderer ---
{
  const props = normalizeFeatureListProps({
    items: [
      { id: "f1", title: "Fast", text: "Quick onboarding", icon: "star" },
      { id: "f2", title: "Safe", text: "Secure by default" },
    ],
    layout: "grid",
    columns: 3,
    iconStyle: "icon",
    align: "start",
  });
  const html = renderToStaticMarkup(createElement(FeatureListWidget, { props }));
  check("wrapper marker present", html.includes('data-widget="featureList"'));
  check("renders semantic <ul>/<li>", html.includes("<ul") && html.includes("<li"));
  check("renders titles + text", html.includes("Fast") && html.includes("Quick onboarding") && html.includes("Safe"));
  check("icon style renders an svg marker for item with icon", html.includes("<svg"));
  check("grid columns class present", html.includes("grid-cols-"));
  check("renderer RGL-free", !RGL_RE.test(html));
  check("renderer emits no <script>", !html.includes("<script"));
  check("empty featureList renders nothing", renderToStaticMarkup(createElement(FeatureListWidget, { props: normalizeFeatureListProps({ items: [] }) })) === "");

  // number style renders numeric markers; check style renders a check svg
  const numbered = renderToStaticMarkup(createElement(FeatureListWidget, { props: normalizeFeatureListProps({ items: [{ id: "n1", title: "One" }], iconStyle: "number" }) }));
  check("number style renders the index", numbered.includes(">1<"));
  const checks = renderToStaticMarkup(createElement(FeatureListWidget, { props: normalizeFeatureListProps({ items: [{ id: "c1", title: "C" }], iconStyle: "check" }) }));
  check("check style renders an svg", checks.includes("<svg"));
  const none = renderToStaticMarkup(createElement(FeatureListWidget, { props: normalizeFeatureListProps({ items: [{ id: "x1", title: "X" }], iconStyle: "none" }) }));
  check("none style renders no svg marker", !none.includes("<svg"));
}

// --- Source-level ---
{
  const widgetRenderer = readFileSync("src/lib/grid-cms/renderer/WidgetRenderer.tsx", "utf8");
  const widgetSrc = readFileSync("src/lib/grid-cms/renderer/widgets/FeatureListWidget.tsx", "utf8");
  const utilsSrc = readFileSync("src/lib/grid-cms/feature-list-utils.ts", "utf8");
  check("WidgetRenderer has featureList branch", widgetRenderer.includes('case "featureList"'));
  check("FeatureListWidget does not import RGL", !RGL_RE.test(widgetSrc));
  check("feature-list-utils does not import RGL", !RGL_RE.test(utilsSrc));
  check("FeatureListWidget no dangerouslySetInnerHTML", !widgetSrc.includes("dangerouslySetInnerHTML"));
  check("FeatureListWidget is not a client component", !widgetSrc.includes('"use client"'));
  check("FeatureListWidget has no event handlers / hooks", !/onClick|addEventListener|useState|useEffect/.test(widgetSrc));
}

// --- Duplication / pattern insert regenerate ids ---
{
  const props: FeatureListWidgetProps = {
    items: [
      { id: "a", title: "A", icon: "star" },
      { id: "b", title: "B", text: "bb" },
    ],
    layout: "list",
    columns: 2,
    iconStyle: "icon",
    align: "center",
  };
  const clone = deepCloneFeatureListProps(props);
  const origIds = new Set(props.items.map((i) => i.id));
  check("deep clone regenerates item ids", clone.items.every((i) => !origIds.has(i.id)));
  check("deep clone preserves title/icon/options", clone.items[0].title === "A" && clone.items[0].icon === "star" && clone.layout === "list" && clone.align === "center");

  const widget = { id: "fl", type: "featureList" as const, props };
  const layout: GridPageLayout = {
    version: 1,
    sections: [
      {
        id: "host",
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "md" },
        widgets: [widget as never],
        layouts: { desktop: [{ widgetId: "fl", col: 1, row: 1, colSpan: 12, rowSpan: 4 }], tablet: [], mobile: [] },
      },
    ],
  };
  const dup = duplicateWidgetInLayout(layout, "fl");
  check("duplicateWidgetInLayout duplicates a featureList", dup !== null);
  if (dup) {
    const dupWidget = dup.layout.sections[0].widgets.find((w) => w.id === dup.widgetId);
    const dupItems = (dupWidget?.props as FeatureListWidgetProps).items;
    check("duplicated featureList has independent ids", dupItems.every((i) => !origIds.has(i.id)));
  }
  const insertA = cloneSectionsForPatternInsert(layout.sections.map((s) => ({ ...s })));
  const insertB = cloneSectionsForPatternInsert(layout.sections.map((s) => ({ ...s })));
  const aIds = (insertA[0].widgets[0].props as FeatureListWidgetProps).items.map((i) => i.id);
  const bIds = (insertB[0].widgets[0].props as FeatureListWidgetProps).items.map((i) => i.id);
  const aSet = new Set(aIds);
  check("pattern insert regenerates ids", aIds.every((id) => !origIds.has(id)));
  check("two pattern inserts share no ids", bIds.every((id) => !aSet.has(id)));
}

// --- Media traversal unaffected ---
{
  const layout: GridPageLayout = {
    version: 1,
    sections: [
      {
        id: "sec",
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "md" },
        widgets: [
          { id: "fl", type: "featureList", props: { items: [{ id: "a", title: "A", icon: "star" }] } } as never,
          { id: "img", type: "image", props: { src: "", alt: "", caption: null, aspectRatio: "16/9", objectFit: "cover", mediaAssetId: "asset-img" } } as never,
        ],
        layouts: { desktop: [], tablet: [], mobile: [] },
      },
    ],
  };
  const collected = collectMediaAssetIds(layout);
  check("featureList contributes no media ids", collected.length === 1 && collected[0] === "asset-img");
}

// --- Profiles / palette ---
{
  const page = getDesignUnitProfile("page");
  const component = getDesignUnitProfile("component");
  const footer = getDesignUnitProfile("footer");
  const header = getDesignUnitProfile("header");
  const hero = getDesignUnitProfile("hero");
  const cta = getDesignUnitProfile("cta");
  const card = getDesignUnitProfile("card");
  check("page palette includes featureList", page.allowedWidgetTypes.includes("featureList"));
  check("component palette includes featureList", component.allowedWidgetTypes.includes("featureList"));
  check("footer excludes featureList", !footer.allowedWidgetTypes.includes("featureList"));
  check("header excludes featureList", !header.allowedWidgetTypes.includes("featureList"));
  check("hero excludes featureList", !hero.allowedWidgetTypes.includes("featureList"));
  check("cta excludes featureList", !cta.allowedWidgetTypes.includes("featureList"));
  check("card excludes featureList", !card.allowedWidgetTypes.includes("featureList"));
  check("tabs nested palette excludes featureList", !getAllowedNestedWidgetTypes("tabs").includes("featureList"));
  check("accordion nested palette excludes featureList", !getAllowedNestedWidgetTypes("accordion").includes("featureList"));
  check("cardsGrid nested palette excludes featureList", !getAllowedNestedWidgetTypes("cardsGrid").includes("featureList"));
}

// --- i18n present ---
{
  const t = he.admin.pages.detail.structuredEditor.widgetEditor.featureList;
  check("featureList label present", typeof he.admin.pages.detail.structuredEditor.widgetLabels.featureList === "string");
  check("featureList inspector strings present", typeof t.addItem === "string" && typeof t.iconStyleOptions.check === "string" && typeof t.layoutOptions.grid === "string");
}

// --- Regression ---
{
  for (const t of ["faq", "socialLinks", "stats", "logoStrip", "testimonial", "gallery", "tabs", "accordion", "cards", "cardsGrid", "hero", "cta"] as WidgetType[]) {
    check(`${t} still registered`, t in widgetRegistry);
  }
}

if (failures > 0) {
  console.error(`\n${failures} feature-list assertion(s) failed.`);
  process.exit(1);
}
console.log("\nfeature-list assertions passed.");
