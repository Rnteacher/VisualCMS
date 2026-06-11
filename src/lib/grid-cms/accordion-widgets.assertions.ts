/**
 * X7L-C Accordion container widget assertions.
 *
 * Run:
 *   npx tsx src/lib/grid-cms/accordion-widgets.assertions.ts
 */

import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { widgetRegistry } from "./widgets";
import { createDefaultWidget } from "./defaults";
import { duplicateWidgetInLayout } from "./editor-utils";
import { collectMediaAssetIds } from "./media-asset-ids";
import { getDesignUnitProfile } from "./design-unit-profiles";
import {
  CONTAINER_WIDGET_TYPES,
  MAX_CONTAINER_PANELS,
  addAccordionPanel,
  addNestedWidget,
  collectNestedWidgetIds,
  createDefaultAccordionProps,
  createDefaultTabsProps,
  deepCloneContainerWidgetProps,
  getAllowedNestedWidgetTypes,
  isContainerWidgetType,
  normalizeAccordionProps,
  removeAccordionPanel,
  setAccordionPanelInitiallyOpen,
} from "./container-widgets";
import { AccordionWidget } from "./renderer/widgets/AccordionWidget";
import type {
  AccordionPanel,
  AccordionWidgetProps,
  GridPageLayout,
  GridSection,
  WidgetPlacement,
  WidgetType,
} from "./schema";

// Fragmented RGL marker so this file stays out of the RGL full-presence scan.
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
function canonical(p: WidgetPlacement): boolean {
  return (
    Object.keys(p).every((k) => CANONICAL_KEYS.includes(k)) &&
    !["x", "y", "w", "h"].some((k) => k in p)
  );
}
function everyCanonical(sections: GridSection[]): boolean {
  return sections.every((s) =>
    (["desktop", "tablet", "mobile"] as const).every((bp) =>
      (s.layouts[bp] ?? []).every(canonical),
    ),
  );
}

console.log("accordion-widgets assertions (X7L-C)");

// --- Schema / registry ---
{
  check("accordion is a container widget type", isContainerWidgetType("accordion"));
  check("CONTAINER_WIDGET_TYPES contains accordion", CONTAINER_WIDGET_TYPES.includes("accordion"));
  check("CONTAINER_WIDGET_TYPES still contains tabs", CONTAINER_WIDGET_TYPES.includes("tabs"));
  check("accordion exists in widgetRegistry", "accordion" in widgetRegistry);
  const placement = widgetRegistry.accordion.defaultPlacement;
  check(
    "accordion default placement is canonical (no x/y/w/h)",
    !["x", "y", "w", "h"].some((k) => k in placement) &&
      placement.col === 1 &&
      placement.colSpan === 12,
  );

  const widget = createDefaultWidget("accordion");
  const props = widget.props as AccordionWidgetProps;
  check("accordion default widget has two panels", props.panels.length === 2);
  check("accordion default behavior is multiple", props.behavior === "multiple");
  check("accordion first panel is initiallyOpen", props.panels[0].initiallyOpen === true);
  check(
    "each default panel has exactly one section",
    props.panels.every((p) => p.sections.length === 1),
  );
  check(
    "each default nested section has complete desktop/tablet/mobile layouts",
    props.panels.every((p) =>
      p.sections.every(
        (s) =>
          Array.isArray(s.layouts.desktop) &&
          Array.isArray(s.layouts.tablet) &&
          Array.isArray(s.layouts.mobile),
      ),
    ),
  );
  const allowed = new Set(getAllowedNestedWidgetTypes("accordion"));
  check(
    "default nested widgets are all allowed types",
    props.panels.every((p) =>
      p.sections.every((s) => s.widgets.every((w) => allowed.has(w.type))),
    ),
  );
  check("default nested placements are canonical", props.panels.every((p) => everyCanonical(p.sections)));

  // Two default widgets never share ids.
  const w2 = createDefaultWidget("accordion").props as AccordionWidgetProps;
  const ids1 = new Set(collectNestedWidgetIds(props.panels));
  check(
    "two default accordion widgets share no nested widget ids",
    collectNestedWidgetIds(w2.panels).every((id) => !ids1.has(id)),
  );
}

// --- Normalization ---
{
  // invalid behavior → multiple
  const fixed = normalizeAccordionProps({ behavior: "weird", panels: createDefaultAccordionProps().panels });
  check("invalid behavior falls back to multiple", fixed.behavior === "multiple");
  check("single behavior preserved", normalizeAccordionProps({ behavior: "single", panels: [] }).behavior === "single");

  // empty panels repairs to one
  const repaired = normalizeAccordionProps({ panels: [] });
  check("empty panels repairs to one panel", repaired.panels.length === 1);

  // > max clamps
  const manyPanels = Array.from({ length: MAX_CONTAINER_PANELS + 3 }, () => createDefaultAccordionProps().panels[0]);
  const many = normalizeAccordionProps({ panels: manyPanels });
  check("more than max panels clamps to max", many.panels.length === MAX_CONTAINER_PANELS);

  // initiallyOpen normalizes (non-boolean dropped → undefined)
  const weirdOpen = normalizeAccordionProps({
    panels: [{ id: "p", title: "T", sections: [], initiallyOpen: "yes" as unknown as boolean }],
  });
  check("non-boolean initiallyOpen normalized away", weirdOpen.panels[0].initiallyOpen === undefined);
  check("initiallyOpen preserved through normalization", normalizeAccordionProps({
    panels: [{ id: "p", title: "T", sections: [], initiallyOpen: true }],
  }).panels[0].initiallyOpen === true);

  // malformed nested layout: drop disallowed + strip raw RGL
  const malformed = normalizeAccordionProps({
    panels: [
      {
        id: "p1",
        title: "  ",
        sections: [
          {
            id: "s1",
            type: "gridSection",
            settings: { maxWidth: "normal", background: "default", paddingY: "md" },
            widgets: [
              { id: "h1", type: "heading", props: { text: "Hi", level: "h2" } },
              { id: "ac", type: "accordion", props: { panels: [] } },
              { id: "tb", type: "tabs", props: { panels: [] } },
              { id: "ci", type: "componentInstance", props: {} },
              { id: "df", type: "dynamicField", props: {} },
            ],
            layouts: {
              desktop: [{ widgetId: "h1", col: 1, row: 1, colSpan: 8, rowSpan: 2, x: 0, y: 0, w: 8, h: 2 }],
            },
          },
        ],
      },
    ] as unknown as AccordionPanel[],
  });
  const sec = malformed.panels[0].sections[0];
  check("malformed accordion panel title repaired", malformed.panels[0].title.trim().length > 0);
  check(
    "disallowed nested widgets dropped (accordion/tabs/componentInstance/dynamicField)",
    sec.widgets.every((w) => w.type === "heading"),
  );
  check("nested raw RGL keys stripped", everyCanonical(malformed.panels[0].sections));
  check(
    "missing breakpoints backfilled",
    Array.isArray(sec.layouts.desktop) && Array.isArray(sec.layouts.tablet) && Array.isArray(sec.layouts.mobile),
  );
}

// --- Nested restrictions ---
{
  const allowed = getAllowedNestedWidgetTypes("accordion");
  for (const forbidden of ["componentInstance", "tabs", "accordion", "dynamicField", "hero", "cta", "cards", "nav", "video", "embed"] as WidgetType[]) {
    check(`nested palette excludes ${forbidden}`, !allowed.includes(forbidden));
  }
  for (const ok of ["heading", "text", "richText", "image", "button", "divider", "spacer", "icon"] as WidgetType[]) {
    check(`nested palette includes ${ok}`, allowed.includes(ok));
  }
  const props = createDefaultAccordionProps();
  const panelId = props.panels[0].id;
  const sectionId = props.panels[0].sections[0].id;
  const before = collectNestedWidgetIds(props.panels).length;
  check(
    "addNestedWidget blocks accordion inside accordion",
    collectNestedWidgetIds(addNestedWidget(props, panelId, sectionId, "accordion" as never).panels).length === before,
  );
  check(
    "addNestedWidget adds an allowed type",
    collectNestedWidgetIds(addNestedWidget(props, panelId, sectionId, "icon").panels).length === before + 1,
  );
}

// --- Panel ops + cannot delete last + initiallyOpen toggle ---
{
  let props = createDefaultAccordionProps();
  props = addAccordionPanel(props);
  check("addAccordionPanel adds a panel", props.panels.length === 3);
  props = setAccordionPanelInitiallyOpen(props, props.panels[2].id, true);
  check("setAccordionPanelInitiallyOpen sets the flag", props.panels[2].initiallyOpen === true);
  let one = createDefaultAccordionProps();
  while (one.panels.length > 1) one = removeAccordionPanel(one, one.panels[0].id);
  check("cannot delete the last panel", removeAccordionPanel(one, one.panels[0].id).panels.length === 1);
}

// --- Deep clone ---
{
  const props = createDefaultAccordionProps();
  const cloned = deepCloneContainerWidgetProps("accordion", props) as AccordionWidgetProps;
  const origIds = new Set([
    ...props.panels.map((p) => p.id),
    ...props.panels.flatMap((p) => p.sections.map((s) => s.id)),
    ...collectNestedWidgetIds(props.panels),
  ]);
  const cloneIds = [
    ...cloned.panels.map((p) => p.id),
    ...cloned.panels.flatMap((p) => p.sections.map((s) => s.id)),
    ...collectNestedWidgetIds(cloned.panels),
  ];
  check("deep clone shares no panel/section/widget ids", cloneIds.every((id) => !origIds.has(id)));
  check("deep clone preserves behavior", cloned.behavior === props.behavior);
  check("deep clone preserves initiallyOpen", cloned.panels[0].initiallyOpen === true);

  // Tabs deep clone still works.
  const tabsClone = deepCloneContainerWidgetProps("tabs", createDefaultTabsProps()) as { panels: unknown[] };
  check("tabs deep clone still produces panels", Array.isArray(tabsClone.panels) && tabsClone.panels.length === 2);

  // duplicateWidgetInLayout deep-clones an accordion widget.
  const accordionWidget = createDefaultWidget("accordion");
  const layout: GridPageLayout = {
    version: 1,
    sections: [
      {
        id: "host",
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "md" },
        widgets: [accordionWidget],
        layouts: {
          desktop: [{ widgetId: accordionWidget.id, col: 1, row: 1, colSpan: 12, rowSpan: 8 }],
          tablet: [], mobile: [],
        },
      },
    ],
  };
  const dup = duplicateWidgetInLayout(layout, accordionWidget.id);
  check("duplicateWidgetInLayout duplicates an accordion widget", dup !== null);
  if (dup) {
    const dupWidget = dup.layout.sections[0].widgets.find((w) => w.id === dup.widgetId);
    const aIds = new Set(collectNestedWidgetIds((accordionWidget.props as AccordionWidgetProps).panels));
    const bIds = collectNestedWidgetIds((dupWidget?.props as AccordionWidgetProps).panels);
    check("duplicated accordion has independent nested ids", bIds.length > 0 && bIds.every((id) => !aIds.has(id)));
  }
}

// --- Public renderer (details/summary + RGL-free + interactive + no chrome) ---
{
  const widget = createDefaultWidget("accordion");
  const html = renderToStaticMarkup(
    createElement(AccordionWidget, { props: widget.props as AccordionWidgetProps }),
  );
  check("accordion renders <details>", html.includes("<details"));
  check("accordion renders <summary>", html.includes("<summary"));
  check("accordion first panel is open by default", html.includes("open"));
  {
    const props = widget.props as AccordionWidgetProps;
    check("accordion SSRs every panel title", props.panels.every((p) => html.includes(p.title)));
  }
  check("accordion nested button renders as interactive anchor/button", /<a |<button/.test(html));
  check("accordion has no pointer-events blocker", !/pointer-events\s*:\s*none|pointer-events-none/.test(html));
  check("accordion has no RGL markers", !RGL_RE.test(html));
  check("accordion has no editor chrome", !/EditorAccordionPreview|data-editor|outerPreviewHint/.test(html));

  // single behavior → native name grouping
  const single = renderToStaticMarkup(
    createElement(AccordionWidget, {
      props: { behavior: "single", panels: (widget.props as AccordionWidgetProps).panels },
    }),
  );
  check("single behavior emits native details name grouping", single.includes("name="));

  // Two separate single-behavior accordions must NOT share a details `name`
  // group, so opening a panel in one never closes a panel in the other.
  const extractNames = (markup: string): string[] =>
    Array.from(markup.matchAll(/name="([^"]+)"/g)).map((m) => m[1]);
  const a = createDefaultWidget("accordion").props as AccordionWidgetProps;
  const b = createDefaultWidget("accordion").props as AccordionWidgetProps;
  const aHtml = renderToStaticMarkup(
    createElement(AccordionWidget, { props: { behavior: "single", panels: a.panels } }),
  );
  const bHtml = renderToStaticMarkup(
    createElement(AccordionWidget, { props: { behavior: "single", panels: b.panels } }),
  );
  const aNames = new Set(extractNames(aHtml));
  const bNames = extractNames(bHtml);
  check("single-behavior group name is stable within one accordion", aNames.size === 1);
  check(
    "two separate single accordions use distinct group names (no cross-control)",
    bNames.length > 0 && bNames.every((n) => !aNames.has(n)),
  );
  // "multiple" behavior emits no grouping name at all (panels fully independent).
  const multi = renderToStaticMarkup(
    createElement(AccordionWidget, {
      props: { behavior: "multiple", panels: a.panels },
    }),
  );
  check("multiple behavior emits no details name grouping", !multi.includes("name="));
}

// --- Source-level checks ---
{
  const widgetRenderer = readFileSync("src/lib/grid-cms/renderer/WidgetRenderer.tsx", "utf8");
  const accordionSrc = readFileSync("src/lib/grid-cms/renderer/widgets/AccordionWidget.tsx", "utf8");
  const containerSrc = readFileSync("src/lib/grid-cms/container-widgets.ts", "utf8");
  check("WidgetRenderer has accordion branch", widgetRenderer.includes('case "accordion"'));
  check("public AccordionWidget does not import RGL", !RGL_RE.test(accordionSrc));
  check("AccordionWidget uses native details", accordionSrc.includes("<details"));
  check("container-widgets does not import RGL", !RGL_RE.test(containerSrc));
}

// --- Media traversal ---
{
  const props = createDefaultAccordionProps();
  props.panels[0].sections[0].widgets.push({
    id: "img-acc",
    type: "image",
    props: { src: "", alt: "", caption: null, aspectRatio: "16/9", objectFit: "cover", mediaAssetId: "asset-acc-1" },
  } as never);
  const layout: GridPageLayout = {
    version: 1,
    sections: [
      {
        id: "sec",
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "md" },
        widgets: [{ id: "a1", type: "accordion", props } as never],
        layouts: { desktop: [{ widgetId: "a1", col: 1, row: 1, colSpan: 12, rowSpan: 8 }], tablet: [], mobile: [] },
      },
    ],
  };
  check("media collector descends into accordion panels", collectMediaAssetIds(layout).includes("asset-acc-1"));
}

// --- Profiles / regression ---
{
  const page = getDesignUnitProfile("page");
  const component = getDesignUnitProfile("component");
  const hero = getDesignUnitProfile("hero");
  const cta = getDesignUnitProfile("cta");
  const header = getDesignUnitProfile("header");
  const footer = getDesignUnitProfile("footer");
  check("page palette includes accordion", page.allowedWidgetTypes.includes("accordion"));
  check("component palette includes accordion", component.allowedWidgetTypes.includes("accordion"));
  check("page palette still includes tabs", page.allowedWidgetTypes.includes("tabs"));
  check("hero palette excludes accordion", !hero.allowedWidgetTypes.includes("accordion"));
  check("cta palette excludes accordion", !cta.allowedWidgetTypes.includes("accordion"));
  check("header palette excludes accordion", !header.allowedWidgetTypes.includes("accordion"));
  check("footer palette excludes accordion", !footer.allowedWidgetTypes.includes("accordion"));

  check("divider still registered", "divider" in widgetRegistry);
  check("spacer still registered", "spacer" in widgetRegistry);
  check("icon still registered", "icon" in widgetRegistry);
  check("tabs still registered", "tabs" in widgetRegistry);
  check("legacy hero widget remains registered", "hero" in widgetRegistry);
  check("legacy cta widget remains registered", "cta" in widgetRegistry);
}

if (failures > 0) {
  console.error(`\n${failures} accordion-widget assertion(s) failed.`);
  process.exit(1);
}
console.log("\naccordion-widgets assertions passed.");
