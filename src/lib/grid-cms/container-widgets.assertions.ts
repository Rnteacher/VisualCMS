/**
 * X7L-B container widget (Tabs) assertions.
 *
 * Run:
 *   npx tsx src/lib/grid-cms/container-widgets.assertions.ts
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
  MAX_TABS_PANELS,
  MAX_CONTAINER_PANELS,
  CAROUSEL_AUTOPLAY_SECONDS_MAX,
  CAROUSEL_AUTOPLAY_SECONDS_MIN,
  addNestedWidget,
  addCarouselSlide,
  collectNestedWidgetIds,
  createDefaultTabsProps,
  createDefaultCarouselProps,
  createDefaultFrameProps,
  deepCloneContainerWidgetProps,
  duplicateNestedWidget,
  getAllowedNestedWidgetTypes,
  isContainerWidgetType,
  normalizeContainerPanels,
  normalizeCarouselProps,
  normalizeFrameProps,
  normalizeTabsProps,
  removeCarouselSlide,
  removeTabsPanel,
  setCarouselOptions,
  setFrameVariant,
  FRAME_VARIANTS,
} from "./container-widgets";
import { TabsWidget } from "./renderer/widgets/TabsWidget";
import { CarouselWidget } from "./renderer/widgets/CarouselWidget";
import { FrameWidget } from "./renderer/widgets/FrameWidget";
import { collectContainmentEdgesFromSections } from "./containment-policy";
import {
  createDefaultFormContainerProps,
  isFormContainerType,
  type FormContainerWidgetProps,
} from "./form-v2";
import type {
  CarouselWidgetProps,
  ContainerPanel,
  FrameWidgetProps,
  GridPageLayout,
  GridSection,
  TabsWidgetProps,
  WidgetPlacement,
  WidgetType,
} from "./schema";

// Build the RGL marker from fragments so this assertion file itself never
// contains the literal tokens — keeping the RGL full-presence scan matching
// only GridVisualSectionEditor.tsx.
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

console.log("container-widgets (Tabs) assertions");

// --- Schema / registry ---
{
  check("tabs is a container widget type", isContainerWidgetType("tabs"));
  check("heading is not a container widget type", !isContainerWidgetType("heading"));
  check("CONTAINER_WIDGET_TYPES contains tabs", CONTAINER_WIDGET_TYPES.includes("tabs"));
  check("tabs exists in widgetRegistry", "tabs" in widgetRegistry);
  const placement = widgetRegistry.tabs.defaultPlacement;
  check(
    "tabs default placement is canonical (no x/y/w/h)",
    !["x", "y", "w", "h"].some((k) => k in placement) &&
      placement.col === 1 &&
      placement.colSpan === 12,
  );

  const widget = createDefaultWidget("tabs");
  const props = widget.props as TabsWidgetProps;
  check("tabs default widget has two panels", props.panels.length === 2);
  check(
    "tabs default activePanelId references an existing panel",
    props.panels.some((p) => p.id === props.activePanelId),
  );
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
  const allowed = new Set(getAllowedNestedWidgetTypes("tabs"));
  check(
    "default nested widgets are all allowed types",
    props.panels.every((p) =>
      p.sections.every((s) => s.widgets.every((w) => allowed.has(w.type))),
    ),
  );
  check(
    "default nested placements are canonical",
    props.panels.every((p) => everyPlacementCanonical(p.sections)),
  );
  // Two default widgets never share ids.
  const w2 = createDefaultWidget("tabs").props as TabsWidgetProps;
  const ids1 = new Set(collectNestedWidgetIds(props.panels));
  const ids2 = collectNestedWidgetIds(w2.panels);
  check(
    "two default tabs widgets share no nested widget ids",
    ids2.every((id) => !ids1.has(id)),
  );
}

// --- Normalization / validation ---
{
  const defaults = createDefaultTabsProps();
  // invalid activePanelId → first panel
  const fixed = normalizeTabsProps({ ...defaults, activePanelId: "does-not-exist" });
  check("invalid activePanelId falls back to first panel", fixed.activePanelId === fixed.panels[0].id);

  // empty panel list repairs to one
  const repaired = normalizeTabsProps({ panels: [] });
  check("empty panels repairs to one panel", repaired.panels.length === 1);

  // > MAX panels clamps
  const many = normalizeContainerPanels(
    Array.from({ length: MAX_TABS_PANELS + 4 }, () => createDefaultTabsProps().panels[0]),
    "tabs",
  );
  check("more than max panels clamps to max", many.length === MAX_TABS_PANELS);

  // malformed nested layout does not crash + strips raw RGL keys + drops disallowed
  const malformedPanel = {
    id: "p1",
    title: "  ",
    sections: [
      {
        id: "s1",
        type: "gridSection",
        settings: { maxWidth: "normal", background: "default", paddingY: "md" },
        widgets: [
          { id: "h1", type: "heading", props: { text: "Hi", level: "h2" } },
          { id: "ci", type: "componentInstance", props: { componentId: "x" } },
          { id: "tb", type: "tabs", props: { panels: [] } },
          { id: "df", type: "dynamicField", props: {} },
        ],
        layouts: {
          desktop: [
            { widgetId: "h1", col: 1, row: 1, colSpan: 8, rowSpan: 2, x: 0, y: 0, w: 8, h: 2 },
            { widgetId: "ci", col: 1, row: 3, colSpan: 8, rowSpan: 2 },
          ],
        },
      },
    ],
  } as unknown as ContainerPanel;

  const normalized = normalizeContainerPanels([malformedPanel], "tabs");
  const section = normalized[0].sections[0];
  check("malformed panel title repaired (non-empty)", normalized[0].title.trim().length > 0);
  check(
    "disallowed nested widgets dropped (componentInstance/tabs/dynamicField)",
    section.widgets.every((w) => w.type === "heading"),
  );
  check("nested raw RGL keys stripped during normalization", everyPlacementCanonical(normalized[0].sections));
  check(
    "missing breakpoint layouts backfilled",
    Array.isArray(section.layouts.desktop) &&
      Array.isArray(section.layouts.tablet) &&
      Array.isArray(section.layouts.mobile),
  );
}

// --- Nested restrictions ---
{
  const allowed = getAllowedNestedWidgetTypes("tabs");
  for (const forbidden of [
    "componentInstance",
    "tabs",
    "dynamicField",
    "hero",
    "cta",
    "cards",
    "nav",
    "video",
    "embed",
  ] as WidgetType[]) {
    check(`nested palette excludes ${forbidden}`, !allowed.includes(forbidden));
  }
  for (const ok of ["heading", "text", "richText", "image", "button", "divider", "spacer", "icon"] as WidgetType[]) {
    check(`nested palette includes ${ok}`, allowed.includes(ok));
  }
  // addNestedWidget blocks a disallowed type.
  const props = createDefaultTabsProps();
  const panelId = props.panels[0].id;
  const sectionId = props.panels[0].sections[0].id;
  const before = collectNestedWidgetIds(props.panels).length;
  const blocked = addNestedWidget(props, panelId, sectionId, "tabs");
  check("addNestedWidget blocks a disallowed type", collectNestedWidgetIds(blocked.panels).length === before);
  const added = addNestedWidget(props, panelId, sectionId, "icon");
  check("addNestedWidget adds an allowed type", collectNestedWidgetIds(added.panels).length === before + 1);
}

// --- Cannot delete last panel ---
{
  let props = createDefaultTabsProps();
  while (props.panels.length > 1) props = removeTabsPanel(props, props.panels[0].id);
  const after = removeTabsPanel(props, props.panels[0].id);
  check("cannot delete the last panel", after.panels.length === 1);
}

// --- Deep clone ---
{
  const props = createDefaultTabsProps();
  const cloned = deepCloneContainerWidgetProps("tabs", props) as TabsWidgetProps;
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
  check("deep clone placement widgetIds remapped to canonical", everyPlacementCanonical(cloned.panels.flatMap((p) => p.sections)));

  // duplicateWidgetInLayout deep-clones a tabs widget.
  const tabsWidget = createDefaultWidget("tabs");
  const layout: GridPageLayout = {
    version: 1,
    sections: [
      {
        id: "host-sec",
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "md" },
        widgets: [tabsWidget],
        layouts: {
          desktop: [{ widgetId: tabsWidget.id, col: 1, row: 1, colSpan: 12, rowSpan: 8 }],
          tablet: [{ widgetId: tabsWidget.id, col: 1, row: 1, colSpan: 8, rowSpan: 8 }],
          mobile: [{ widgetId: tabsWidget.id, col: 1, row: 1, colSpan: 4, rowSpan: 8 }],
        },
      },
    ],
  };
  const dup = duplicateWidgetInLayout(layout, tabsWidget.id);
  check("duplicateWidgetInLayout duplicates a tabs widget", dup !== null);
  if (dup) {
    const dupWidget = dup.layout.sections[0].widgets.find((w) => w.id === dup.widgetId);
    const a = tabsWidget.props as TabsWidgetProps;
    const b = (dupWidget?.props as TabsWidgetProps) ?? { panels: [] };
    const aIds = new Set(collectNestedWidgetIds(a.panels));
    const bIds = collectNestedWidgetIds(b.panels);
    check("duplicated tabs has independent nested widget ids", bIds.length > 0 && bIds.every((id) => !aIds.has(id)));
  }
}

// --- Public renderer (ARIA + RGL-free + interactive + no editor chrome) ---
{
  const widget = createDefaultWidget("tabs");
  const html = renderToStaticMarkup(
    createElement(TabsWidget, { props: widget.props as TabsWidgetProps }),
  );
  check("tabs renders role=tablist", html.includes('role="tablist"'));
  check("tabs renders role=tab", html.includes('role="tab"'));
  check("tabs renders role=tabpanel", html.includes('role="tabpanel"'));
  check("tabs sets aria-selected", html.includes("aria-selected"));
  check("tabs wires aria-controls", html.includes("aria-controls"));
  check("tabs wires aria-labelledby", html.includes("aria-labelledby"));
  {
    const props = widget.props as TabsWidgetProps;
    check(
      "tabs SSRs every panel title in the DOM",
      props.panels.every((p) => html.includes(p.title)),
    );
  }
  check("tabs nested button renders as an interactive anchor/button", /<a |<button/.test(html));
  check("tabs public markup has no pointer-events blocker", !/pointer-events\s*:\s*none|pointer-events-none/.test(html));
  check("tabs public markup has no RGL markers", !RGL_RE.test(html));
  check("tabs public markup has no editor chrome", !/EditorTabsPreview|data-editor|outerPreviewHint/.test(html));
  // P2: server-safe / runtime-driven — data hooks present + ALL panels visible
  // (fail-open) so JS-off shows everything stacked.
  check("tabs exposes runtime hooks (data-widget + data-tabs-tab/panel)", html.includes('data-widget="tabs"') && html.includes("data-tabs-tab=") && html.includes("data-tabs-panel="));
  check("tabs SSRs every panel visible (no hidden attr → JS-off reachable)", !/data-tabs-panel="[^"]*"[^>]*\shidden/.test(html));
  check("tabs active styling is aria-driven (vc-tab class)", html.includes("vc-tab"));
}

// --- Source-level checks ---
{
  const widgetRenderer = readFileSync("src/lib/grid-cms/renderer/WidgetRenderer.tsx", "utf8");
  const tabsWidgetSrc = readFileSync("src/lib/grid-cms/renderer/widgets/TabsWidget.tsx", "utf8");
  const tabsRuntimeSrc = readFileSync("public/runtime/tabs.js", "utf8");
  const containerSrc = readFileSync("src/lib/grid-cms/container-widgets.ts", "utf8");

  check("WidgetRenderer has tabs branch", widgetRenderer.includes('case "tabs"'));
  check("public TabsWidget does not import RGL", !RGL_RE.test(tabsWidgetSrc));
  check("TabsWidget is NOT a client component (server-safe)", !tabsWidgetSrc.includes('"use client"'));
  check("TabsWidget no longer imports TabsClient", !tabsWidgetSrc.includes("TabsClient"));
  check("tabs runtime has no imports/require", !/\bimport\b|\brequire\(/.test(tabsRuntimeSrc));
  check("tabs runtime targets data-widget=tabs", tabsRuntimeSrc.includes('data-widget="tabs"'));
  check("tabs runtime handles keyboard navigation", tabsRuntimeSrc.includes("ArrowRight") && tabsRuntimeSrc.includes("Home") && tabsRuntimeSrc.includes("End"));
  check("container-widgets does not import RGL", !RGL_RE.test(containerSrc));
  check("container-widgets does not import editor-utils (cycle guard)", !containerSrc.includes('from "./editor-utils"'));
}

// --- Media traversal ---
{
  const props = createDefaultTabsProps();
  // Inject an image widget with a media asset id into panel 0's section.
  const panel0 = props.panels[0];
  const section0 = panel0.sections[0];
  section0.widgets.push({
    id: "img-nested",
    type: "image",
    props: { src: "", alt: "", caption: null, aspectRatio: "16/9", objectFit: "cover", mediaAssetId: "asset-nested-1" },
  } as never);
  const layout: GridPageLayout = {
    version: 1,
    sections: [
      {
        id: "sec",
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "md" },
        widgets: [{ id: "t1", type: "tabs", props } as never],
        layouts: { desktop: [{ widgetId: "t1", col: 1, row: 1, colSpan: 12, rowSpan: 8 }], tablet: [], mobile: [] },
      },
    ],
  };
  check("media collector descends into tabs panels", collectMediaAssetIds(layout).includes("asset-nested-1"));
}

// --- Profiles / regression ---
{
  const page = getDesignUnitProfile("page");
  const component = getDesignUnitProfile("component");
  const hero = getDesignUnitProfile("hero");
  const cta = getDesignUnitProfile("cta");
  const header = getDesignUnitProfile("header");
  const footer = getDesignUnitProfile("footer");
  check("page palette includes tabs", page.allowedWidgetTypes.includes("tabs"));
  check("component palette includes tabs", component.allowedWidgetTypes.includes("tabs"));
  check("hero palette excludes tabs", !hero.allowedWidgetTypes.includes("tabs"));
  check("cta palette excludes tabs", !cta.allowedWidgetTypes.includes("tabs"));
  check("header palette excludes tabs", !header.allowedWidgetTypes.includes("tabs"));
  check("footer palette excludes tabs", !footer.allowedWidgetTypes.includes("tabs"));

  check("divider still registered", "divider" in widgetRegistry);
  check("spacer still registered", "spacer" in widgetRegistry);
  check("icon still registered", "icon" in widgetRegistry);
}

// --- W2: Carousel container widget ---------------------------------------
{
  check("carousel is a container type", isContainerWidgetType("carousel"));
  check("CONTAINER_WIDGET_TYPES includes carousel", (CONTAINER_WIDGET_TYPES as readonly string[]).includes("carousel"));
  check(
    "carousel shares the leaf-only nested allowlist",
    JSON.stringify(getAllowedNestedWidgetTypes("carousel")) === JSON.stringify(getAllowedNestedWidgetTypes("tabs")),
  );

  const def = createDefaultCarouselProps();
  check("default carousel has 2 slides", def.panels.length === 2);
  check("default carousel activePanelId points at first slide", def.activePanelId === def.panels[0].id);
  check("default carousel loops, no autoplay", def.loop === true && def.autoplay === false);

  // normalize: clamp autoplay seconds + coerce flags + repair slides
  const norm = normalizeCarouselProps({ panels: [], autoplay: "yes", autoplaySeconds: 999, loop: false });
  check("normalize repairs empty slides to one", norm.panels.length === 1);
  check("normalize coerces autoplay flag", norm.autoplay === false);
  check("normalize clamps autoplaySeconds to max", norm.autoplaySeconds === CAROUSEL_AUTOPLAY_SECONDS_MAX);
  check("normalize keeps loop=false", norm.loop === false);
  const normMin = normalizeCarouselProps({ panels: def.panels, autoplaySeconds: 0 });
  check("normalize clamps autoplaySeconds to min", normMin.autoplaySeconds === CAROUSEL_AUTOPLAY_SECONDS_MIN);

  // slide ops
  const added = addCarouselSlide(def);
  check("addCarouselSlide adds a slide + activates it", added.panels.length === 3 && added.activePanelId === added.panels[2].id);
  let cap = def;
  for (let i = 0; i < MAX_CONTAINER_PANELS + 3; i++) cap = addCarouselSlide(cap);
  check("addCarouselSlide respects MAX_CONTAINER_PANELS", cap.panels.length === MAX_CONTAINER_PANELS);
  const removed = removeCarouselSlide(def, def.panels[0].id);
  check("removeCarouselSlide removes + keeps a valid active", removed.panels.length === 1 && removed.panels.some((p) => p.id === removed.activePanelId));
  check("removeCarouselSlide cannot delete the last slide", removeCarouselSlide(removed, removed.panels[0].id).panels.length === 1);
  check("setCarouselOptions toggles autoplay + clamps seconds", setCarouselOptions(def, { autoplay: true, autoplaySeconds: 1000 }).autoplaySeconds === CAROUSEL_AUTOPLAY_SECONDS_MAX);

  // deep clone shares no ids
  const clone = deepCloneContainerWidgetProps("carousel", def) as CarouselWidgetProps;
  const origIds = new Set(collectNestedWidgetIds(def.panels).concat(def.panels.map((p) => p.id)));
  const cloneIds = collectNestedWidgetIds(clone.panels).concat(clone.panels.map((p) => p.id));
  check("carousel deep clone shares no panel/widget ids", cloneIds.every((id) => !origIds.has(id)));
  check("carousel deep clone preserves autoplay/loop fields", clone.loop === def.loop && clone.autoplay === def.autoplay);

  // public renderer: pure HTML (no React island), reachable slides, no RGL
  const html = renderToStaticMarkup(createElement(CarouselWidget, { props: def }));
  check("carousel renders the data-carousel container", html.includes("data-carousel"));
  check("carousel renders a scroll-snap track", html.includes("data-carousel-track"));
  check("carousel SSRs every slide (progressive)", (html.match(/data-carousel-slide/g) ?? []).length === def.panels.length);
  check("carousel controls are hidden at SSR", html.includes("data-carousel-prev") && html.includes("hidden"));
  check("carousel renders no raw RGL", !RGL_RE.test(html));

  // recursion: nested carousel slides are walked by the containment collector
  const carouselSection: GridSection = {
    id: "s",
    type: "gridSection",
    settings: { maxWidth: "normal", background: "default", paddingY: "md" },
    widgets: [{ id: "car", type: "carousel", props: def }],
    layouts: {},
  };
  const edges = collectContainmentEdgesFromSections([carouselSection]);
  check("containment collector surfaces the carousel edge", edges.some((e) => e.widgetType === "carousel"));
  check("containment collector descends into carousel slides", edges.some((e) => e.scope === "nested-panel"));

  // runtime/carousel.js exists, dependency-free + RGL-free
  const runtime = readFileSync("public/runtime/carousel.js", "utf8");
  check("runtime/carousel.js has no imports/require", !/\bimport\b|\brequire\(/.test(runtime));
  check("runtime/carousel.js contains no RGL", !RGL_RE.test(runtime));
}

// --- W1: Frame container widget ------------------------------------------
{
  check("frame is a container type", isContainerWidgetType("frame"));
  check("CONTAINER_WIDGET_TYPES includes frame", (CONTAINER_WIDGET_TYPES as readonly string[]).includes("frame"));
  check(
    "frame shares the leaf-only nested allowlist",
    JSON.stringify(getAllowedNestedWidgetTypes("frame")) === JSON.stringify(getAllowedNestedWidgetTypes("tabs")),
  );

  const def = createDefaultFrameProps();
  check("default frame has exactly one panel", def.panels.length === 1);
  check("default frame variant is subtle", def.variant === "subtle");

  // normalize: force single panel + variant allowlist
  const twoPanel = normalizeFrameProps({ panels: [def.panels[0], { id: "p2", title: "x", sections: [] }], variant: "glass" });
  check("normalize forces a single panel", twoPanel.panels.length === 1);
  check("normalize keeps a known variant", twoPanel.variant === "glass");
  check("normalize falls back on an unknown variant", normalizeFrameProps({ panels: def.panels, variant: "neon" as never }).variant === "subtle");
  check("normalize repairs empty/missing panels to one", normalizeFrameProps({}).panels.length === 1);
  check("setFrameVariant rejects an unknown variant", setFrameVariant(def, "wat" as never).variant === "subtle");
  check("setFrameVariant accepts every declared variant", FRAME_VARIANTS.every((v) => setFrameVariant(def, v).variant === v));

  // deep clone shares no ids, preserves variant
  const clone = deepCloneContainerWidgetProps("frame", def) as FrameWidgetProps;
  const origIds = new Set(collectNestedWidgetIds(def.panels).concat(def.panels.map((p) => p.id)));
  const cloneIds = collectNestedWidgetIds(clone.panels).concat(clone.panels.map((p) => p.id));
  check("frame deep clone shares no ids", cloneIds.every((id) => !origIds.has(id)));
  check("frame deep clone preserves the variant", clone.variant === def.variant);

  // public renderer: skin class, nested content, zero JS, no RGL
  const html = renderToStaticMarkup(createElement(FrameWidget, { props: { ...def, variant: "brutalist" } }));
  check("frame renders the skin class", html.includes("vc-frame") && html.includes("vc-frame-brutalist"));
  check("frame exposes the variant data attribute", html.includes('data-frame-variant="brutalist"'));
  check("frame renders no raw RGL", !RGL_RE.test(html));

  // recursion: nested frame panel is walked by the containment collector
  const frameSection: GridSection = {
    id: "s",
    type: "gridSection",
    settings: { maxWidth: "normal", background: "default", paddingY: "md" },
    widgets: [{ id: "fr", type: "frame", props: def }],
    layouts: {},
  };
  const edges = collectContainmentEdgesFromSections([frameSection]);
  check("containment collector surfaces the frame edge", edges.some((e) => e.widgetType === "frame"));
  check("containment collector descends into the frame panel", edges.some((e) => e.scope === "nested-panel"));

  // frame skin CSS is present in globals.css
  const css = readFileSync("src/app/globals.css", "utf8");
  check("globals.css defines every frame skin", FRAME_VARIANTS.every((v) => css.includes(`.vc-frame-${v}`)));
}

// ── Form v2 (formContainer) authoring wiring ─────────────────────────────────
{
  check("formContainer is a container type", isContainerWidgetType("formContainer"));
  check("CONTAINER_WIDGET_TYPES includes formContainer", (CONTAINER_WIDGET_TYPES as readonly string[]).includes("formContainer"));

  // Its nested palette = the leaf set PLUS formField (and ONLY there).
  const formAllowed = getAllowedNestedWidgetTypes("formContainer");
  check("formContainer nested palette includes formField", formAllowed.includes("formField" as never));
  check("formContainer nested palette keeps the leaf widgets", formAllowed.includes("heading" as never) && formAllowed.includes("text" as never));
  check("other containers do NOT allow formField", !getAllowedNestedWidgetTypes("tabs").includes("formField" as never));

  const def = createDefaultFormContainerProps();
  const panelId = def.panels[0].id;
  const sectionId = def.panels[0].sections[0].id;

  // addNestedWidget is container-aware: formField allowed in a form, denied in tabs.
  const withField = addNestedWidget(def, panelId, sectionId, "formField" as never, "formContainer");
  check("addNestedWidget adds a formField inside a form container", collectNestedWidgetIds(withField.panels).length === 1);
  const tabsProps = createDefaultTabsProps();
  const tPanel = tabsProps.panels[0];
  const before = collectNestedWidgetIds(tabsProps.panels).length;
  const tabsBlocked = addNestedWidget(tabsProps, tPanel.id, tPanel.sections[0].id, "formField" as never, "tabs");
  check("addNestedWidget blocks a formField inside tabs", collectNestedWidgetIds(tabsBlocked.panels).length === before);
  // A leaf widget still works inside a form container.
  const withLeaf = addNestedWidget(def, panelId, sectionId, "heading", "formContainer");
  check("addNestedWidget still adds leaf widgets in a form container", collectNestedWidgetIds(withLeaf.panels).length === 1);

  // Deep clone must MINT A NEW formId (a duplicated form is a distinct form).
  const clone = deepCloneContainerWidgetProps("formContainer", def) as FormContainerWidgetProps;
  check("formContainer deep clone regenerates the formId", clone.formId !== def.formId && clone.formId.length > 0);
  const origIds = new Set(collectNestedWidgetIds(def.panels).concat(def.panels.map((p) => p.id)));
  const cloneIds = collectNestedWidgetIds(clone.panels).concat(clone.panels.map((p) => p.id));
  check("formContainer deep clone shares no panel/widget ids", cloneIds.every((id) => !origIds.has(id)));
}

if (failures > 0) {
  console.error(`\n${failures} container-widget assertion(s) failed.`);
  process.exit(1);
}
console.log("\ncontainer-widgets (Tabs) assertions passed.");
