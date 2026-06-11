/**
 * X7O-A Stats widget assertions.
 *
 * Run:
 *   npx tsx src/lib/grid-cms/stats-widgets.assertions.ts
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
  MAX_STATS,
  STATS_ALIGNS,
  STATS_COLUMNS,
  STATS_STYLES,
  deepCloneStatsProps,
  getStatsColumnsClass,
  normalizeStatsProps,
} from "./stats-utils";
import { StatsWidget } from "./renderer/widgets/StatsWidget";
import { he } from "@/lib/i18n/he";
import type { GridPageLayout, StatsWidgetProps, WidgetType } from "./schema";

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

console.log("stats-widgets assertions (X7O-A)");

// --- Schema / registry ---
{
  check("stats exists in widgetRegistry", "stats" in widgetRegistry);
  const placement = widgetRegistry.stats.defaultPlacement;
  check(
    "stats default placement is canonical (no x/y/w/h)",
    !["x", "y", "w", "h"].some((k) => k in placement) &&
      placement.col === 1 &&
      placement.colSpan === 12,
  );
  const widget = createDefaultWidget("stats");
  const props = widget.props as StatsWidgetProps;
  check("default props seeds stats with unique ids", Array.isArray(props.items) && props.items.length >= 1 && new Set(props.items.map((i) => i.id)).size === props.items.length);
  check("default columns=3, align=center, style=plain", props.columns === 3 && props.align === "center" && props.style === "plain");
  check("default animate=false", props.animate === false);
  check("two default widgets have disjoint stat ids", (() => {
    const a = (createDefaultWidget("stats").props as StatsWidgetProps).items.map((i) => i.id);
    const b = (createDefaultWidget("stats").props as StatsWidgetProps).items.map((i) => i.id);
    const setA = new Set(a);
    return b.every((id) => !setA.has(id));
  })());
}

// --- Normalization (malformed items safe) ---
{
  const empty = normalizeStatsProps(undefined);
  check("normalize handles undefined → empty items", empty.items.length === 0);
  check("normalize falls back columns=3", empty.columns === 3);

  const messy = normalizeStatsProps({
    items: [
      { id: "a", value: "10", label: "Ten", prefix: "~", suffix: "+", description: "d" },
      { value: 42 as unknown as string, label: 7 as unknown as string }, // non-string + missing id
      "nope" as unknown,
    ],
    columns: 9,
    align: "middle",
    style: "fancy",
    animate: "yes",
  } as unknown);
  check("messy items normalized to 3 items", messy.items.length === 3);
  check("ids unique after repair", new Set(messy.items.map((i) => i.id)).size === messy.items.length);
  check("non-string value coerced to empty string", messy.items[1].value === "");
  check("invalid columns → 3", messy.columns === 3);
  check("invalid align → center", messy.align === "center");
  check("invalid style → plain", messy.style === "plain");
  check("non-boolean animate → false", messy.animate === false);

  // duplicate ids repaired
  const dup = normalizeStatsProps({ items: [{ id: "x", value: "1", label: "a" }, { id: "x", value: "2", label: "b" }] });
  check("duplicate stat ids repaired", new Set(dup.items.map((i) => i.id)).size === 2);

  // cap
  const many = normalizeStatsProps({ items: Array.from({ length: MAX_STATS + 5 }, (_, i) => ({ id: `i-${i}`, value: `${i}`, label: "x" })) });
  check("stat count capped at MAX_STATS", many.items.length === MAX_STATS);

  // no mutation
  const input: StatsWidgetProps = { items: [{ id: "z", value: "1", label: "a" }] };
  const snapshot = JSON.stringify(input);
  normalizeStatsProps(input);
  check("normalize does not mutate input", JSON.stringify(input) === snapshot);

  check("columns = 2,3,4", STATS_COLUMNS.join(",") === "2,3,4");
  check("aligns = start,center,end", STATS_ALIGNS.join(",") === "start,center,end");
  check("styles = plain,cards,strip", STATS_STYLES.join(",") === "plain,cards,strip");
  check("columns classes are grid classes", STATS_COLUMNS.every((c) => getStatsColumnsClass(c).includes("grid-cols-")));
}

// --- Public renderer (SSR text, zero JS) ---
{
  const props: StatsWidgetProps = {
    items: [
      { id: "a", value: "120", suffix: "+", label: "Customers", description: "and counting" },
      { id: "b", prefix: "$", value: "2.5", suffix: "M", label: "Revenue" },
      { id: "c", value: "98", suffix: "%", label: "Satisfaction" },
    ],
    columns: 3,
    align: "center",
    style: "cards",
    animate: true, // must be IGNORED — values render as static text
  };
  const html = renderToStaticMarkup(createElement(StatsWidget, { props }));
  check("wrapper marker present", html.includes('data-widget="stats"'));
  check("renders value text", html.includes("120") && html.includes("2.5") && html.includes("98"));
  check("renders prefix/suffix", html.includes("$") && html.includes("%") && html.includes("+"));
  check("renders labels", html.includes("Customers") && html.includes("Revenue"));
  check("renders description", html.includes("and counting"));
  check("grid uses responsive columns class", html.includes("grid-cols-"));
  check("renderer RGL-free", !RGL_RE.test(html));
  check("renderer emits no <script> (zero JS, animate ignored)", !html.includes("<script"));
  check("renderer emits no <iframe>", !html.includes("<iframe"));
  check("empty stats renders nothing", renderToStaticMarkup(createElement(StatsWidget, { props: { items: [] } })) === "");

  // strip style renders a flex row
  const strip = renderToStaticMarkup(createElement(StatsWidget, { props: { ...props, style: "strip" } }));
  check("strip style uses flex row", strip.includes("flex flex-wrap"));
}

// --- Source-level (no client JS / no raw HTML) ---
{
  const widgetRenderer = readFileSync("src/lib/grid-cms/renderer/WidgetRenderer.tsx", "utf8");
  const widgetSrc = readFileSync("src/lib/grid-cms/renderer/widgets/StatsWidget.tsx", "utf8");
  const utilsSrc = readFileSync("src/lib/grid-cms/stats-utils.ts", "utf8");
  check("WidgetRenderer has stats branch", widgetRenderer.includes('case "stats"'));
  check("StatsWidget does not import RGL", !RGL_RE.test(widgetSrc));
  check("stats-utils does not import RGL", !RGL_RE.test(utilsSrc));
  check("StatsWidget has no dangerouslySetInnerHTML", !widgetSrc.includes("dangerouslySetInnerHTML"));
  check("StatsWidget is not a client component", !widgetSrc.includes('"use client"'));
  check("StatsWidget has no event handlers / hooks", !/onClick|addEventListener|useState|useEffect/.test(widgetSrc));
}

// --- Duplication / pattern insert regenerate ids ---
{
  const props: StatsWidgetProps = {
    items: [
      { id: "a", value: "1", label: "A" },
      { id: "b", value: "2", label: "B" },
    ],
    columns: 4,
    align: "start",
    style: "cards",
    animate: false,
  };
  const clone = deepCloneStatsProps(props);
  const origIds = new Set(props.items.map((i) => i.id));
  check("deep clone regenerates stat ids", clone.items.every((i) => !origIds.has(i.id)));
  check("deep clone preserves value/label", clone.items[0].value === "1" && clone.items[0].label === "A");
  check("deep clone preserves options", clone.columns === 4 && clone.align === "start" && clone.style === "cards");

  const widget = { id: "st", type: "stats" as const, props };
  const layout: GridPageLayout = {
    version: 1,
    sections: [
      {
        id: "host",
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "md" },
        widgets: [widget as never],
        layouts: { desktop: [{ widgetId: "st", col: 1, row: 1, colSpan: 12, rowSpan: 4 }], tablet: [], mobile: [] },
      },
    ],
  };
  const dup = duplicateWidgetInLayout(layout, "st");
  check("duplicateWidgetInLayout duplicates a stats widget", dup !== null);
  if (dup) {
    const dupWidget = dup.layout.sections[0].widgets.find((w) => w.id === dup.widgetId);
    const dupItems = (dupWidget?.props as StatsWidgetProps).items;
    check("duplicated widget has independent stat ids", dupItems.every((i) => !origIds.has(i.id)));
  }

  const insertA = cloneSectionsForPatternInsert(layout.sections.map((s) => ({ ...s })));
  const insertB = cloneSectionsForPatternInsert(layout.sections.map((s) => ({ ...s })));
  const aIds = (insertA[0].widgets[0].props as StatsWidgetProps).items.map((i) => i.id);
  const bIds = (insertB[0].widgets[0].props as StatsWidgetProps).items.map((i) => i.id);
  const aSet = new Set(aIds);
  check("pattern insert regenerates stat ids", aIds.every((id) => !origIds.has(id)));
  check("two pattern inserts share no stat ids", bIds.every((id) => !aSet.has(id)));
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
          { id: "st", type: "stats", props: { items: [{ id: "a", value: "1", label: "x" }] } } as never,
          { id: "img", type: "image", props: { src: "", alt: "", caption: null, aspectRatio: "16/9", objectFit: "cover", mediaAssetId: "asset-img" } } as never,
        ],
        layouts: { desktop: [], tablet: [], mobile: [] },
      },
    ],
  };
  const collected = collectMediaAssetIds(layout);
  check("stats contributes no media ids", collected.length === 1 && collected[0] === "asset-img");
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
  check("page palette includes stats", page.allowedWidgetTypes.includes("stats"));
  check("component palette includes stats", component.allowedWidgetTypes.includes("stats"));
  check("footer palette EXCLUDES stats (conservative)", !footer.allowedWidgetTypes.includes("stats"));
  check("header palette excludes stats", !header.allowedWidgetTypes.includes("stats"));
  check("hero palette excludes stats", !hero.allowedWidgetTypes.includes("stats"));
  check("cta palette excludes stats", !cta.allowedWidgetTypes.includes("stats"));
  check("card palette excludes stats", !card.allowedWidgetTypes.includes("stats"));
  check("tabs nested palette excludes stats", !getAllowedNestedWidgetTypes("tabs").includes("stats"));
  check("accordion nested palette excludes stats", !getAllowedNestedWidgetTypes("accordion").includes("stats"));
  check("cardsGrid nested palette excludes stats", !getAllowedNestedWidgetTypes("cardsGrid").includes("stats"));
}

// --- i18n present ---
{
  const t = he.admin.pages.detail.structuredEditor.widgetEditor.stats;
  check("stats label present", typeof he.admin.pages.detail.structuredEditor.widgetLabels.stats === "string");
  check("stats inspector strings present", typeof t.addStat === "string" && typeof t.valueLabel === "string" && typeof t.styleOptions.cards === "string");
}

// --- Regression ---
{
  for (const t of ["gallery", "socialLinks", "video", "embed", "tabs", "accordion", "cards", "cardsGrid"] as WidgetType[]) {
    check(`${t} still registered`, t in widgetRegistry);
  }
}

if (failures > 0) {
  console.error(`\n${failures} stats-widget assertion(s) failed.`);
  process.exit(1);
}
console.log("\nstats-widgets assertions passed.");
