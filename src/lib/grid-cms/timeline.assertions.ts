/**
 * X7O-D Timeline widget assertions.
 *
 * Run:
 *   npx tsx src/lib/grid-cms/timeline.assertions.ts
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
  MAX_TIMELINE_ITEMS,
  TIMELINE_ALIGNS,
  TIMELINE_LAYOUTS,
  TIMELINE_MARKER_STYLES,
  deepCloneTimelineProps,
  normalizeTimelineProps,
} from "./timeline-utils";
import { TimelineWidget } from "./renderer/widgets/TimelineWidget";
import { he } from "@/lib/i18n/he";
import type { GridPageLayout, TimelineWidgetProps, WidgetType } from "./schema";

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

console.log("timeline assertions (X7O-D)");

// --- Schema / registry ---
{
  check("timeline exists in widgetRegistry", "timeline" in widgetRegistry);
  const placement = widgetRegistry.timeline.defaultPlacement;
  check(
    "timeline default placement canonical (no x/y/w/h)",
    !["x", "y", "w", "h"].some((k) => k in placement) && placement.col === 1 && placement.colSpan === 12 && placement.rowSpan === 5,
  );
  const props = createDefaultWidget("timeline").props as TimelineWidgetProps;
  check("default seeds items with unique ids", Array.isArray(props.items) && props.items.length >= 1 && new Set(props.items.map((i) => i.id)).size === props.items.length);
  check("default layout=vertical, markerStyle=number, align=start", props.layout === "vertical" && props.markerStyle === "number" && props.align === "start");
  check("two default widgets have disjoint item ids", (() => {
    const a = (createDefaultWidget("timeline").props as TimelineWidgetProps).items.map((i) => i.id);
    const b = (createDefaultWidget("timeline").props as TimelineWidgetProps).items.map((i) => i.id);
    const setA = new Set(a);
    return b.every((id) => !setA.has(id));
  })());
  check("option constants", TIMELINE_LAYOUTS.join(",") === "vertical,horizontal" && TIMELINE_MARKER_STYLES.join(",") === "number,dot,icon" && TIMELINE_ALIGNS.join(",") === "start,center");
}

// --- Normalization (icons allowlist, caps, malformed safe) ---
{
  const empty = normalizeTimelineProps(undefined);
  check("normalize undefined → empty items", empty.items.length === 0);
  check("normalize falls back layout=vertical", empty.layout === "vertical");

  const messy = normalizeTimelineProps({
    items: [
      { id: "a", title: "Step 1", text: "t", meta: "2020", icon: "star" },
      { id: "a", title: 5 as unknown as string, icon: "not-real-icon" }, // dup id, bad title, unknown icon
      { title: "  keep  ", meta: "  m  " },
      "nope" as unknown,
    ],
    layout: "diagonal",
    markerStyle: "emoji",
    align: "justify",
  } as unknown);
  check("messy items normalized to 4", messy.items.length === 4);
  check("ids unique after repair", new Set(messy.items.map((i) => i.id)).size === messy.items.length);
  check("approved icon kept", messy.items[0].icon === "star");
  check("unknown icon dropped", messy.items[1].icon === undefined);
  check("non-string title coerced to empty", messy.items[1].title === "");
  check("meta preserved as string (not dropped)", messy.items[2].meta === "  m  ");
  check("invalid layout → vertical", messy.layout === "vertical");
  check("invalid markerStyle → number", messy.markerStyle === "number");
  check("invalid align → start", messy.align === "start");

  const many = normalizeTimelineProps({ items: Array.from({ length: MAX_TIMELINE_ITEMS + 7 }, (_, i) => ({ id: `i-${i}`, title: `${i}` })) });
  check("item count capped at MAX_TIMELINE_ITEMS", many.items.length === MAX_TIMELINE_ITEMS);

  const input: TimelineWidgetProps = { items: [{ id: "z", title: "Z", icon: "star" }] };
  const snapshot = JSON.stringify(input);
  normalizeTimelineProps(input);
  check("normalize does not mutate input", JSON.stringify(input) === snapshot);
}

// --- Public renderer ---
{
  const props = normalizeTimelineProps({
    items: [
      { id: "t1", title: "Apply", text: "Send the form", meta: "Step 1", icon: "star" },
      { id: "t2", title: "Interview", text: "Meet the team", meta: "Step 2" },
    ],
    layout: "vertical",
    markerStyle: "icon",
    align: "start",
  });
  const html = renderToStaticMarkup(createElement(TimelineWidget, { props }));
  check("wrapper marker present", html.includes('data-widget="timeline"'));
  check("renders semantic <ol>/<li>", html.includes("<ol") && html.includes("<li"));
  check("renders titles/text/meta", html.includes("Apply") && html.includes("Send the form") && html.includes("Step 1"));
  check("icon marker renders an svg", html.includes("<svg"));
  check("renderer RGL-free", !RGL_RE.test(html));
  check("renderer emits no <script>", !html.includes("<script"));
  check("empty timeline renders nothing", renderToStaticMarkup(createElement(TimelineWidget, { props: normalizeTimelineProps({ items: [] }) })) === "");

  const numbered = renderToStaticMarkup(createElement(TimelineWidget, { props: normalizeTimelineProps({ items: [{ id: "n1", title: "One" }], markerStyle: "number" }) }));
  check("number markerStyle renders the index", numbered.includes(">1<"));
  const horizontal = renderToStaticMarkup(createElement(TimelineWidget, { props: normalizeTimelineProps({ items: [{ id: "h1", title: "H" }], layout: "horizontal" }) }));
  check("horizontal layout uses flex-row", horizontal.includes("flex-row"));
}

// --- Source-level ---
{
  const widgetRenderer = readFileSync("src/lib/grid-cms/renderer/WidgetRenderer.tsx", "utf8");
  const widgetSrc = readFileSync("src/lib/grid-cms/renderer/widgets/TimelineWidget.tsx", "utf8");
  const utilsSrc = readFileSync("src/lib/grid-cms/timeline-utils.ts", "utf8");
  check("WidgetRenderer has timeline branch", widgetRenderer.includes('case "timeline"'));
  check("TimelineWidget does not import RGL", !RGL_RE.test(widgetSrc));
  check("timeline-utils does not import RGL", !RGL_RE.test(utilsSrc));
  check("TimelineWidget no dangerouslySetInnerHTML", !widgetSrc.includes("dangerouslySetInnerHTML"));
  check("TimelineWidget is not a client component", !widgetSrc.includes('"use client"'));
  check("TimelineWidget has no event handlers / hooks", !/onClick|addEventListener|useState|useEffect/.test(widgetSrc));
}

// --- Duplication / pattern insert regenerate ids ---
{
  const props: TimelineWidgetProps = {
    items: [
      { id: "a", title: "A", icon: "star", meta: "m1" },
      { id: "b", title: "B", text: "bb" },
    ],
    layout: "horizontal",
    markerStyle: "icon",
    align: "center",
  };
  const clone = deepCloneTimelineProps(props);
  const origIds = new Set(props.items.map((i) => i.id));
  check("deep clone regenerates item ids", clone.items.every((i) => !origIds.has(i.id)));
  check("deep clone preserves title/icon/meta/options", clone.items[0].title === "A" && clone.items[0].icon === "star" && clone.items[0].meta === "m1" && clone.layout === "horizontal" && clone.align === "center");

  const widget = { id: "tl", type: "timeline" as const, props };
  const layout: GridPageLayout = {
    version: 1,
    sections: [
      {
        id: "host",
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "md" },
        widgets: [widget as never],
        layouts: { desktop: [{ widgetId: "tl", col: 1, row: 1, colSpan: 12, rowSpan: 5 }], tablet: [], mobile: [] },
      },
    ],
  };
  const dup = duplicateWidgetInLayout(layout, "tl");
  check("duplicateWidgetInLayout duplicates a timeline", dup !== null);
  if (dup) {
    const dupWidget = dup.layout.sections[0].widgets.find((w) => w.id === dup.widgetId);
    const dupItems = (dupWidget?.props as TimelineWidgetProps).items;
    check("duplicated timeline has independent ids", dupItems.every((i) => !origIds.has(i.id)));
  }
  const insertA = cloneSectionsForPatternInsert(layout.sections.map((s) => ({ ...s })));
  const insertB = cloneSectionsForPatternInsert(layout.sections.map((s) => ({ ...s })));
  const aIds = (insertA[0].widgets[0].props as TimelineWidgetProps).items.map((i) => i.id);
  const bIds = (insertB[0].widgets[0].props as TimelineWidgetProps).items.map((i) => i.id);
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
          { id: "tl", type: "timeline", props: { items: [{ id: "a", title: "A", icon: "star" }] } } as never,
          { id: "img", type: "image", props: { src: "", alt: "", caption: null, aspectRatio: "16/9", objectFit: "cover", mediaAssetId: "asset-img" } } as never,
        ],
        layouts: { desktop: [], tablet: [], mobile: [] },
      },
    ],
  };
  const collected = collectMediaAssetIds(layout);
  check("timeline contributes no media ids", collected.length === 1 && collected[0] === "asset-img");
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
  check("page palette includes timeline", page.allowedWidgetTypes.includes("timeline"));
  check("component palette includes timeline", component.allowedWidgetTypes.includes("timeline"));
  check("footer excludes timeline", !footer.allowedWidgetTypes.includes("timeline"));
  check("header excludes timeline", !header.allowedWidgetTypes.includes("timeline"));
  check("hero excludes timeline", !hero.allowedWidgetTypes.includes("timeline"));
  check("cta excludes timeline", !cta.allowedWidgetTypes.includes("timeline"));
  check("card excludes timeline", !card.allowedWidgetTypes.includes("timeline"));
  check("tabs nested palette excludes timeline", !getAllowedNestedWidgetTypes("tabs").includes("timeline"));
  check("accordion nested palette excludes timeline", !getAllowedNestedWidgetTypes("accordion").includes("timeline"));
  check("cardsGrid nested palette excludes timeline", !getAllowedNestedWidgetTypes("cardsGrid").includes("timeline"));
}

// --- i18n present ---
{
  const t = he.admin.pages.detail.structuredEditor.widgetEditor.timeline;
  check("timeline label present", typeof he.admin.pages.detail.structuredEditor.widgetLabels.timeline === "string");
  check("timeline inspector strings present", typeof t.addItem === "string" && typeof t.markerStyleOptions.dot === "string" && typeof t.layoutOptions.vertical === "string");
}

// --- Regression ---
{
  for (const t of ["map", "featureList", "faq", "socialLinks", "stats", "logoStrip", "testimonial", "gallery", "tabs", "accordion", "cards", "cardsGrid", "hero", "cta"] as WidgetType[]) {
    check(`${t} still registered`, t in widgetRegistry);
  }
}

if (failures > 0) {
  console.error(`\n${failures} timeline assertion(s) failed.`);
  process.exit(1);
}
console.log("\ntimeline assertions passed.");
