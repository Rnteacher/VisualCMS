/**
 * X7O-B Logo Strip widget assertions.
 *
 * Run:
 *   npx tsx src/lib/grid-cms/logo-strip.assertions.ts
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
  LOGO_STRIP_ALIGNS,
  LOGO_STRIP_COLUMNS,
  LOGO_STRIP_LAYOUTS,
  LOGO_STRIP_SIZES,
  MAX_LOGO_STRIP_ITEMS,
  deepCloneLogoStripProps,
  getLogoStripColumnsClass,
  normalizeLogoStripProps,
  safeLogoUrl,
} from "./logo-strip-utils";
import { LogoStripWidget } from "./renderer/widgets/LogoStripWidget";
import type { ResolvedLogoItem } from "./renderer/widgets/LogoStripWidget";
import { he } from "@/lib/i18n/he";
import type { GridPageLayout, LogoStripWidgetProps, WidgetType } from "./schema";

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

function resolved(items: Partial<ResolvedLogoItem>[]): ResolvedLogoItem[] {
  return items.map((i, idx) => ({
    id: i.id ?? `r-${idx}`,
    name: i.name ?? "",
    url: i.url ?? null,
    ...(i.href ? { href: i.href } : {}),
  }));
}

console.log("logo-strip assertions (X7O-B)");

// --- Schema / registry ---
{
  check("logoStrip exists in widgetRegistry", "logoStrip" in widgetRegistry);
  const placement = widgetRegistry.logoStrip.defaultPlacement;
  check(
    "logoStrip default placement is canonical (no x/y/w/h)",
    !["x", "y", "w", "h"].some((k) => k in placement) && placement.col === 1 && placement.colSpan === 12,
  );
  const props = createDefaultWidget("logoStrip").props as LogoStripWidgetProps;
  check("default seeds items with unique ids", Array.isArray(props.items) && props.items.length >= 1 && new Set(props.items.map((i) => i.id)).size === props.items.length);
  check("default layout=row, columns=4, logoSize=md, align=center", props.layout === "row" && props.columns === 4 && props.logoSize === "md" && props.align === "center");
  check("default grayscale=false, showNames=false", props.grayscale === false && props.showNames === false);
  check("two default widgets have disjoint item ids", (() => {
    const a = (createDefaultWidget("logoStrip").props as LogoStripWidgetProps).items.map((i) => i.id);
    const b = (createDefaultWidget("logoStrip").props as LogoStripWidgetProps).items.map((i) => i.id);
    const setA = new Set(a);
    return b.every((id) => !setA.has(id));
  })());
  check("option constants", LOGO_STRIP_LAYOUTS.join(",") === "row,grid" && LOGO_STRIP_COLUMNS.join(",") === "3,4,5,6" && LOGO_STRIP_SIZES.join(",") === "sm,md,lg" && LOGO_STRIP_ALIGNS.join(",") === "start,center,end");
  check("columns classes are grid classes", LOGO_STRIP_COLUMNS.every((c) => getLogoStripColumnsClass(c).includes("grid-cols-")));
}

// --- URL sanitizer (security) ---
{
  for (const bad of ["javascript:alert(1)", " javascript:alert(1)", "JAVASCRIPT:x", "java\nscript:x", "data:text/html,x", "vbscript:x", "file:///x", "blob:https://x"]) {
    check(`safeLogoUrl rejects unsafe ${JSON.stringify(bad)}`, safeLogoUrl(bad) === undefined);
  }
  check("safeLogoUrl accepts https", safeLogoUrl("https://cdn.example.com/logo.png") === "https://cdn.example.com/logo.png");
  check("safeLogoUrl accepts http", safeLogoUrl("http://example.com/l.png") === "http://example.com/l.png");
  check("safeLogoUrl rejects ftp", safeLogoUrl("ftp://x/y.png") === undefined);
  check("safeLogoUrl rejects relative", safeLogoUrl("/local.png") === undefined);
  check("safeLogoUrl empty → undefined", safeLogoUrl("   ") === undefined);
}

// --- Normalization ---
{
  const empty = normalizeLogoStripProps(undefined);
  check("normalize undefined → empty items", empty.items.length === 0);
  check("normalize falls back layout=row", empty.layout === "row");

  const messy = normalizeLogoStripProps({
    items: [
      { id: "a", name: "Partner", mediaAssetId: "asset-1", imageUrl: "https://x.com/a.png", href: "https://x.com" },
      { id: "a", name: 5 as unknown as string, mediaAssetId: 9 as unknown as string, imageUrl: "javascript:alert(1)", href: "data:text/html,x" }, // dup id, bad fields
      { name: "  Trimmed  ", mediaAssetId: "  asset-3  " },
      "nope" as unknown,
    ],
    layout: "spiral",
    columns: 9,
    logoSize: "huge",
    align: "middle",
    grayscale: "yes",
    showNames: "yes",
  } as unknown);
  check("messy items normalized to 4", messy.items.length === 4);
  check("item ids unique after repair", new Set(messy.items.map((i) => i.id)).size === messy.items.length);
  check("non-string name coerced to empty", messy.items[1].name === "");
  check("invalid mediaAssetId dropped to null", messy.items[1].mediaAssetId === null);
  check("unsafe imageUrl dropped", messy.items[1].imageUrl === undefined);
  check("unsafe href dropped", messy.items[1].href === undefined);
  check("name trimmed", messy.items[2].name === "Trimmed");
  check("mediaAssetId trimmed", messy.items[2].mediaAssetId === "asset-3");
  check("invalid layout → row", messy.layout === "row");
  check("invalid columns → 4", messy.columns === 4);
  check("invalid logoSize → md", messy.logoSize === "md");
  check("invalid align → center", messy.align === "center");
  check("non-boolean grayscale → false", messy.grayscale === false);

  const many = normalizeLogoStripProps({ items: Array.from({ length: MAX_LOGO_STRIP_ITEMS + 9 }, (_, i) => ({ id: `i-${i}`, name: `${i}`, mediaAssetId: `a-${i}` })) });
  check("item count capped at MAX_LOGO_STRIP_ITEMS", many.items.length === MAX_LOGO_STRIP_ITEMS);

  const input: LogoStripWidgetProps = { items: [{ id: "z", name: "Z", mediaAssetId: "a" }] };
  const snapshot = JSON.stringify(input);
  normalizeLogoStripProps(input);
  check("normalize does not mutate input", JSON.stringify(input) === snapshot);
}

// --- Public renderer ---
{
  const items = resolved([
    { id: "l1", name: "Alpha", url: "/media/asset-1", href: "https://alpha.example" },
    { id: "l2", name: "Beta", url: null }, // missing image → placeholder
  ]);
  const html = renderToStaticMarkup(createElement(LogoStripWidget, { items, layout: "row", columns: 4, logoSize: "md", grayscale: true, showNames: true, align: "center" }));
  check("wrapper marker present", html.includes('data-widget="logoStrip"'));
  check("resolved logo rendered from url", html.includes('src="/media/asset-1"'));
  check("logo carries alt name", html.includes('alt="Alpha"'));
  check("safe href rendered with rel protection", html.includes('href="https://alpha.example"') && html.includes('rel="noopener noreferrer nofollow"'));
  check("missing image renders name placeholder", html.includes("Beta"));
  check("grayscale class applied", html.includes("grayscale"));
  check("renderer RGL-free", !RGL_RE.test(html));
  check("renderer emits no <script>", !html.includes("<script"));
  check("empty logoStrip renders nothing", renderToStaticMarkup(createElement(LogoStripWidget, { items: [], layout: "row", columns: 4, logoSize: "md", grayscale: false, showNames: false, align: "center" })) === "");

  const grid = renderToStaticMarkup(createElement(LogoStripWidget, { items, layout: "grid", columns: 5, logoSize: "lg", grayscale: false, showNames: false, align: "center" }));
  check("grid layout uses responsive columns class", grid.includes("grid-cols-"));
}

// --- Source-level (no client JS / no raw HTML / no carousel) ---
{
  const widgetRenderer = readFileSync("src/lib/grid-cms/renderer/WidgetRenderer.tsx", "utf8");
  const widgetSrc = readFileSync("src/lib/grid-cms/renderer/widgets/LogoStripWidget.tsx", "utf8");
  const utilsSrc = readFileSync("src/lib/grid-cms/logo-strip-utils.ts", "utf8");
  check("WidgetRenderer has logoStrip branch", widgetRenderer.includes('case "logoStrip"'));
  check("LogoStripWidget does not import RGL", !RGL_RE.test(widgetSrc));
  check("logo-strip-utils does not import RGL", !RGL_RE.test(utilsSrc));
  check("LogoStripWidget has no dangerouslySetInnerHTML", !widgetSrc.includes("dangerouslySetInnerHTML"));
  check("LogoStripWidget is not a client component", !widgetSrc.includes('"use client"'));
  check("LogoStripWidget has no event handlers / hooks", !/onClick|addEventListener|useState|useEffect|setInterval/.test(widgetSrc));
  // No auto-motion: no Tailwind animate-* class and no JSX marquee element.
  check("LogoStripWidget has no animate-* class or <marquee>", !/className=["'`][^"'`]*animate-/.test(widgetSrc) && !/<marquee/i.test(widgetSrc));
}

// --- Duplication / pattern insert regenerate ids ---
{
  const props: LogoStripWidgetProps = {
    items: [
      { id: "a", name: "A", mediaAssetId: "asset-a", href: "https://a.com" },
      { id: "b", name: "B", imageUrl: "https://b.com/b.png" },
    ],
    layout: "grid",
    columns: 6,
    logoSize: "lg",
    grayscale: true,
    showNames: true,
    align: "end",
  };
  const clone = deepCloneLogoStripProps(props);
  const origIds = new Set(props.items.map((i) => i.id));
  check("deep clone regenerates item ids", clone.items.every((i) => !origIds.has(i.id)));
  check("deep clone preserves name/media/href/options", clone.items[0].name === "A" && clone.items[0].mediaAssetId === "asset-a" && clone.items[0].href === "https://a.com" && clone.columns === 6 && clone.grayscale === true);

  const widget = { id: "ls", type: "logoStrip" as const, props };
  const layout: GridPageLayout = {
    version: 1,
    sections: [
      {
        id: "host",
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "md" },
        widgets: [widget as never],
        layouts: { desktop: [{ widgetId: "ls", col: 1, row: 1, colSpan: 12, rowSpan: 3 }], tablet: [], mobile: [] },
      },
    ],
  };
  const dup = duplicateWidgetInLayout(layout, "ls");
  check("duplicateWidgetInLayout duplicates a logoStrip", dup !== null);
  if (dup) {
    const dupWidget = dup.layout.sections[0].widgets.find((w) => w.id === dup.widgetId);
    const dupItems = (dupWidget?.props as LogoStripWidgetProps).items;
    check("duplicated logoStrip has independent item ids", dupItems.every((i) => !origIds.has(i.id)));
  }

  const insertA = cloneSectionsForPatternInsert(layout.sections.map((s) => ({ ...s })));
  const insertB = cloneSectionsForPatternInsert(layout.sections.map((s) => ({ ...s })));
  const aIds = (insertA[0].widgets[0].props as LogoStripWidgetProps).items.map((i) => i.id);
  const bIds = (insertB[0].widgets[0].props as LogoStripWidgetProps).items.map((i) => i.id);
  const aSet = new Set(aIds);
  check("pattern insert regenerates item ids", aIds.every((id) => !origIds.has(id)));
  check("two pattern inserts share no item ids", bIds.every((id) => !aSet.has(id)));
}

// --- Media traversal ---
{
  const layout: GridPageLayout = {
    version: 1,
    sections: [
      {
        id: "sec",
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "md" },
        widgets: [
          { id: "ls", type: "logoStrip", props: { items: [{ id: "a", name: "A", mediaAssetId: "asset-a" }, { id: "b", name: "B", mediaAssetId: null }, { id: "c", name: "C", imageUrl: "https://x.com/c.png" }] } } as never,
          { id: "img", type: "image", props: { src: "", alt: "", caption: null, aspectRatio: "16/9", objectFit: "cover", mediaAssetId: "asset-img" } } as never,
        ],
        layouts: { desktop: [], tablet: [], mobile: [] },
      },
    ],
  };
  const collected = collectMediaAssetIds(layout);
  check("media traversal collects logoStrip item ids", collected.includes("asset-a"));
  check("null logoStrip mediaAssetId not collected", !collected.includes("null"));
  check("media traversal still collects image id", collected.includes("asset-img"));
  check("collected ids unique", new Set(collected).size === collected.length);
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
  check("page palette includes logoStrip", page.allowedWidgetTypes.includes("logoStrip"));
  check("component palette includes logoStrip", component.allowedWidgetTypes.includes("logoStrip"));
  check("footer palette excludes logoStrip", !footer.allowedWidgetTypes.includes("logoStrip"));
  check("header palette excludes logoStrip", !header.allowedWidgetTypes.includes("logoStrip"));
  check("hero palette excludes logoStrip", !hero.allowedWidgetTypes.includes("logoStrip"));
  check("cta palette excludes logoStrip", !cta.allowedWidgetTypes.includes("logoStrip"));
  check("card palette excludes logoStrip", !card.allowedWidgetTypes.includes("logoStrip"));
  check("tabs nested palette excludes logoStrip", !getAllowedNestedWidgetTypes("tabs").includes("logoStrip"));
  check("accordion nested palette excludes logoStrip", !getAllowedNestedWidgetTypes("accordion").includes("logoStrip"));
  check("cardsGrid nested palette excludes logoStrip", !getAllowedNestedWidgetTypes("cardsGrid").includes("logoStrip"));
}

// --- i18n present ---
{
  const t = he.admin.pages.detail.structuredEditor.widgetEditor.logoStrip;
  check("logoStrip label present", typeof he.admin.pages.detail.structuredEditor.widgetLabels.logoStrip === "string");
  check("logoStrip inspector strings present", typeof t.addLogo === "string" && typeof t.layoutOptions.grid === "string" && typeof t.invalidUrlHint === "string");
}

// --- Regression ---
{
  for (const t of ["socialLinks", "stats", "gallery", "video", "embed", "tabs", "accordion", "cards", "cardsGrid", "hero", "cta"] as WidgetType[]) {
    check(`${t} still registered`, t in widgetRegistry);
  }
}

if (failures > 0) {
  console.error(`\n${failures} logo-strip assertion(s) failed.`);
  process.exit(1);
}
console.log("\nlogo-strip assertions passed.");
