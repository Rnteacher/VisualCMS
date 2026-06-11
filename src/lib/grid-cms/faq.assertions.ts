/**
 * X7O-C FAQ widget assertions.
 *
 * Run:
 *   npx tsx src/lib/grid-cms/faq.assertions.ts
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
  FAQ_BEHAVIORS,
  FAQ_STYLES,
  MAX_FAQ_ITEMS,
  deepCloneFaqProps,
  normalizeFaqProps,
} from "./faq-utils";
import { FaqWidget } from "./renderer/widgets/FaqWidget";
import { he } from "@/lib/i18n/he";
import type { FaqWidgetProps, GridPageLayout, WidgetType } from "./schema";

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

console.log("faq assertions (X7O-C)");

// --- Schema / registry ---
{
  check("faq exists in widgetRegistry", "faq" in widgetRegistry);
  const placement = widgetRegistry.faq.defaultPlacement;
  check(
    "faq default placement canonical (no x/y/w/h)",
    !["x", "y", "w", "h"].some((k) => k in placement) && placement.col === 1 && placement.colSpan === 12,
  );
  const props = createDefaultWidget("faq").props as FaqWidgetProps;
  check("default seeds items with unique ids", Array.isArray(props.items) && props.items.length >= 1 && new Set(props.items.map((i) => i.id)).size === props.items.length);
  check("default behavior=multiple, style=cards", props.behavior === "multiple" && props.style === "cards");
  check("two default widgets have disjoint item ids", (() => {
    const a = (createDefaultWidget("faq").props as FaqWidgetProps).items.map((i) => i.id);
    const b = (createDefaultWidget("faq").props as FaqWidgetProps).items.map((i) => i.id);
    const setA = new Set(a);
    return b.every((id) => !setA.has(id));
  })());
  check("option constants", FAQ_BEHAVIORS.join(",") === "multiple,single" && FAQ_STYLES.join(",") === "plain,cards");
}

// --- Normalization (malformed safe, caps) ---
{
  const empty = normalizeFaqProps(undefined);
  check("normalize undefined → empty items", empty.items.length === 0);
  check("normalize falls back behavior=multiple, style=cards", empty.behavior === "multiple" && empty.style === "cards");

  const messy = normalizeFaqProps({
    items: [
      { id: "a", question: "Q1", answer: "A1", initiallyOpen: true },
      { id: "a", question: 5 as unknown as string, answer: 6 as unknown as string }, // dup id, non-string
      { question: "Q3", answer: "A3" }, // missing id
      "nope" as unknown,
    ],
    behavior: "exclusive",
    style: "fancy",
  } as unknown);
  check("messy items normalized to 4", messy.items.length === 4);
  check("ids unique after repair", new Set(messy.items.map((i) => i.id)).size === messy.items.length);
  check("non-string question/answer coerced to empty", messy.items[1].question === "" && messy.items[1].answer === "");
  check("initiallyOpen preserved when true", messy.items[0].initiallyOpen === true);
  check("initiallyOpen omitted when absent", messy.items[2].initiallyOpen === undefined);
  check("invalid behavior → multiple", messy.behavior === "multiple");
  check("invalid style → cards", messy.style === "cards");

  const many = normalizeFaqProps({ items: Array.from({ length: MAX_FAQ_ITEMS + 6 }, (_, i) => ({ id: `i-${i}`, question: `Q${i}`, answer: `A${i}` })) });
  check("item count capped at MAX_FAQ_ITEMS", many.items.length === MAX_FAQ_ITEMS);

  const input: FaqWidgetProps = { items: [{ id: "z", question: "Q", answer: "A" }] };
  const snapshot = JSON.stringify(input);
  normalizeFaqProps(input);
  check("normalize does not mutate input", JSON.stringify(input) === snapshot);
}

// --- Public renderer (native details/summary, SSR-visible) ---
{
  const props: FaqWidgetProps = {
    items: [
      { id: "q1", question: "What is it?", answer: "A learning space.", initiallyOpen: true },
      { id: "q2", question: "Cost?", answer: "Line one\nLine two" },
    ],
    behavior: "single",
    style: "cards",
  };
  const html = renderToStaticMarkup(createElement(FaqWidget, { props }));
  check("wrapper marker present", html.includes('data-widget="faq"'));
  check("uses native <details>", html.includes("<details"));
  check("uses native <summary>", html.includes("<summary"));
  check("questions SSR-visible", html.includes("What is it?") && html.includes("Cost?"));
  check("answers SSR-visible", html.includes("A learning space.") && html.includes("Line one"));
  check("initiallyOpen renders open attribute", /<details[^>]*\sopen/.test(html));
  check("single behavior groups via name attribute", html.includes("name="));
  check("answer preserves line breaks (whitespace-pre-line)", html.includes("whitespace-pre-line"));
  check("renderer RGL-free", !RGL_RE.test(html));
  check("renderer emits no <script>", !html.includes("<script"));
  check("empty faq renders nothing", renderToStaticMarkup(createElement(FaqWidget, { props: { items: [] } })) === "");
  check("all-empty items render nothing", renderToStaticMarkup(createElement(FaqWidget, { props: { items: [{ id: "e", question: "  ", answer: "  " }] } })) === "");

  // multiple behavior → no shared name grouping
  const multi = renderToStaticMarkup(createElement(FaqWidget, { props: { ...props, behavior: "multiple" } }));
  check("multiple behavior does not add name grouping", !multi.includes("name="));
}

// --- Source-level ---
{
  const widgetRenderer = readFileSync("src/lib/grid-cms/renderer/WidgetRenderer.tsx", "utf8");
  const widgetSrc = readFileSync("src/lib/grid-cms/renderer/widgets/FaqWidget.tsx", "utf8");
  const utilsSrc = readFileSync("src/lib/grid-cms/faq-utils.ts", "utf8");
  check("WidgetRenderer has faq branch", widgetRenderer.includes('case "faq"'));
  check("FaqWidget does not import RGL", !RGL_RE.test(widgetSrc));
  check("faq-utils does not import RGL", !RGL_RE.test(utilsSrc));
  check("FaqWidget no dangerouslySetInnerHTML", !widgetSrc.includes("dangerouslySetInnerHTML"));
  check("FaqWidget is not a client component", !widgetSrc.includes('"use client"'));
  check("FaqWidget has no event handlers / hooks", !/onClick|addEventListener|useState|useEffect/.test(widgetSrc));
  check("FaqWidget does not import SectionRenderer (not a container)", !widgetSrc.includes("SectionRenderer"));
}

// --- Duplication / pattern insert regenerate ids ---
{
  const props: FaqWidgetProps = {
    items: [
      { id: "a", question: "Qa", answer: "Aa", initiallyOpen: true },
      { id: "b", question: "Qb", answer: "Ab" },
    ],
    behavior: "multiple",
    style: "plain",
  };
  const clone = deepCloneFaqProps(props);
  const origIds = new Set(props.items.map((i) => i.id));
  check("deep clone regenerates item ids", clone.items.every((i) => !origIds.has(i.id)));
  check("deep clone preserves q/a/initiallyOpen/options", clone.items[0].question === "Qa" && clone.items[0].initiallyOpen === true && clone.style === "plain");

  const widget = { id: "fq", type: "faq" as const, props };
  const layout: GridPageLayout = {
    version: 1,
    sections: [
      {
        id: "host",
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "md" },
        widgets: [widget as never],
        layouts: { desktop: [{ widgetId: "fq", col: 1, row: 1, colSpan: 12, rowSpan: 5 }], tablet: [], mobile: [] },
      },
    ],
  };
  const dup = duplicateWidgetInLayout(layout, "fq");
  check("duplicateWidgetInLayout duplicates a faq", dup !== null);
  if (dup) {
    const dupWidget = dup.layout.sections[0].widgets.find((w) => w.id === dup.widgetId);
    const dupItems = (dupWidget?.props as FaqWidgetProps).items;
    check("duplicated faq has independent ids", dupItems.every((i) => !origIds.has(i.id)));
  }
  const insertA = cloneSectionsForPatternInsert(layout.sections.map((s) => ({ ...s })));
  const insertB = cloneSectionsForPatternInsert(layout.sections.map((s) => ({ ...s })));
  const aIds = (insertA[0].widgets[0].props as FaqWidgetProps).items.map((i) => i.id);
  const bIds = (insertB[0].widgets[0].props as FaqWidgetProps).items.map((i) => i.id);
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
          { id: "fq", type: "faq", props: { items: [{ id: "a", question: "Q", answer: "A" }] } } as never,
          { id: "img", type: "image", props: { src: "", alt: "", caption: null, aspectRatio: "16/9", objectFit: "cover", mediaAssetId: "asset-img" } } as never,
        ],
        layouts: { desktop: [], tablet: [], mobile: [] },
      },
    ],
  };
  const collected = collectMediaAssetIds(layout);
  check("faq contributes no media ids", collected.length === 1 && collected[0] === "asset-img");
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
  check("page palette includes faq", page.allowedWidgetTypes.includes("faq"));
  check("component palette includes faq", component.allowedWidgetTypes.includes("faq"));
  check("footer excludes faq", !footer.allowedWidgetTypes.includes("faq"));
  check("header excludes faq", !header.allowedWidgetTypes.includes("faq"));
  check("hero excludes faq", !hero.allowedWidgetTypes.includes("faq"));
  check("cta excludes faq", !cta.allowedWidgetTypes.includes("faq"));
  check("card excludes faq", !card.allowedWidgetTypes.includes("faq"));
  check("tabs nested palette excludes faq", !getAllowedNestedWidgetTypes("tabs").includes("faq"));
  check("accordion nested palette excludes faq", !getAllowedNestedWidgetTypes("accordion").includes("faq"));
  check("cardsGrid nested palette excludes faq", !getAllowedNestedWidgetTypes("cardsGrid").includes("faq"));
}

// --- i18n present ---
{
  const t = he.admin.pages.detail.structuredEditor.widgetEditor.faq;
  check("faq label present", typeof he.admin.pages.detail.structuredEditor.widgetLabels.faq === "string");
  check("faq inspector strings present", typeof t.addItem === "string" && typeof t.behaviorOptions.single === "string" && typeof t.styleOptions.cards === "string");
}

// --- Regression ---
{
  for (const t of ["featureList", "socialLinks", "stats", "logoStrip", "testimonial", "gallery", "tabs", "accordion", "cards", "cardsGrid"] as WidgetType[]) {
    check(`${t} still registered`, t in widgetRegistry);
  }
}

if (failures > 0) {
  console.error(`\n${failures} faq assertion(s) failed.`);
  process.exit(1);
}
console.log("\nfaq assertions passed.");
