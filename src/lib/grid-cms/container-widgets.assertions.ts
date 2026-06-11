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
  addNestedWidget,
  collectNestedWidgetIds,
  createDefaultTabsProps,
  deepCloneContainerWidgetProps,
  duplicateNestedWidget,
  getAllowedNestedWidgetTypes,
  isContainerWidgetType,
  normalizeContainerPanels,
  normalizeTabsProps,
  removeTabsPanel,
} from "./container-widgets";
import { TabsWidget } from "./renderer/widgets/TabsWidget";
import type {
  ContainerPanel,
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
}

// --- Source-level checks ---
{
  const widgetRenderer = readFileSync("src/lib/grid-cms/renderer/WidgetRenderer.tsx", "utf8");
  const tabsWidgetSrc = readFileSync("src/lib/grid-cms/renderer/widgets/TabsWidget.tsx", "utf8");
  const tabsClientSrc = readFileSync("src/lib/grid-cms/renderer/widgets/TabsClient.tsx", "utf8");
  const containerSrc = readFileSync("src/lib/grid-cms/container-widgets.ts", "utf8");

  check("WidgetRenderer has tabs branch", widgetRenderer.includes('case "tabs"'));
  check("public TabsWidget does not import RGL", !RGL_RE.test(tabsWidgetSrc));
  check("TabsClient is a client component", tabsClientSrc.includes('"use client"'));
  check("TabsClient does not import RGL", !RGL_RE.test(tabsClientSrc));
  check("TabsClient handles keyboard navigation", tabsClientSrc.includes("ArrowRight") && tabsClientSrc.includes("Home") && tabsClientSrc.includes("End"));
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
  check("legacy hero widget remains registered", "hero" in widgetRegistry);
  check("legacy cta widget remains registered", "cta" in widgetRegistry);
}

if (failures > 0) {
  console.error(`\n${failures} container-widget assertion(s) failed.`);
  process.exit(1);
}
console.log("\ncontainer-widgets (Tabs) assertions passed.");
