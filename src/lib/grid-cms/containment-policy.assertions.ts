/**
 * X7N-A containment-policy assertions.
 *
 * Run:
 *   npx tsx src/lib/grid-cms/containment-policy.assertions.ts
 */

import { readFileSync } from "node:fs";
import { widgetRegistry } from "./widgets";
import { getAllowedNestedWidgetTypes } from "./container-widgets";
import { getDesignUnitProfile } from "./design-unit-profiles";
import {
  CONTAINER_WIDGET_TYPES_POLICY,
  DEFAULT_MAX_LINKED_DEPTH,
  NESTED_PANEL_ALLOWED_WIDGET_TYPES,
  canInsertComponentInstance,
  canInsertWidgetInContext,
  collectComponentInstanceIdsFromSections,
  collectContainmentEdgesFromLayout,
  collectContainmentEdgesFromSections,
  computeContainmentDepth,
  detectCycle,
  detectCycleFrom,
  detectSelfReference,
  findDisallowedContainmentEdges,
  getDefaultContainmentPolicy,
  isContainerWidgetType,
  isLinkedWidgetType,
  isPotentiallyRecursiveWidgetType,
  isValidComponentReferenceGraph,
  validateContainmentGraph,
  type ComponentReferenceGraph,
  type ContainmentContext,
} from "./containment-policy";
import type { GridPageLayout, WidgetType } from "./schema";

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

const top = (hostKind: ContainmentContext["hostKind"]): ContainmentContext => ({
  hostKind,
  scope: "top-level",
});
const nested = (containerType: WidgetType): ContainmentContext => ({
  hostKind: "page",
  scope: "nested-panel",
  containerType,
});

console.log("containment-policy assertions (X7N-A)");

// --- Classification matches the registry + container-widgets ---------------
{
  check("isContainerWidgetType(tabs)", isContainerWidgetType("tabs"));
  check("isContainerWidgetType(accordion)", isContainerWidgetType("accordion"));
  check("isContainerWidgetType(heading) false", !isContainerWidgetType("heading"));
  check("isLinkedWidgetType(componentInstance)", isLinkedWidgetType("componentInstance"));
  check("isLinkedWidgetType(image) false", !isLinkedWidgetType("image"));
  check(
    "isPotentiallyRecursiveWidgetType covers tabs/accordion/componentInstance",
    ["tabs", "accordion", "componentInstance"].every((t) =>
      isPotentiallyRecursiveWidgetType(t),
    ) && !isPotentiallyRecursiveWidgetType("heading"),
  );
  // All policy widget types must be real registry types.
  check(
    "policy container types are registry-valid",
    CONTAINER_WIDGET_TYPES_POLICY.every((t) => t in widgetRegistry),
  );
  check(
    "policy nested-allowed types are registry-valid",
    NESTED_PANEL_ALLOWED_WIDGET_TYPES.every((t) => t in widgetRegistry),
  );
  // The nested allowlist must MATCH container-widgets' exposed nested set
  // (single source of truth — they must never drift).
  const fromContainer = getAllowedNestedWidgetTypes("tabs").slice().sort();
  const fromPolicy = [...NESTED_PANEL_ALLOWED_WIDGET_TYPES].slice().sort();
  check(
    "nested allowlist matches container-widgets getAllowedNestedWidgetTypes",
    JSON.stringify(fromContainer) === JSON.stringify(fromPolicy),
  );
}

// --- Insertion decisions: top-level componentInstance ----------------------
{
  check(
    "page top-level allows componentInstance",
    canInsertWidgetInContext("componentInstance", top("page")).allowed,
  );
  for (const kind of ["component", "header", "footer", "hero", "cta"] as const) {
    check(
      `${kind} top-level rejects componentInstance`,
      !canInsertWidgetInContext("componentInstance", top(kind)).allowed,
    );
  }
  // Container + leaf widgets are allowed by the recursion guard at top level.
  check(
    "page top-level allows tabs (container)",
    canInsertWidgetInContext("tabs", top("page")).allowed,
  );
  check(
    "page top-level allows heading (leaf)",
    canInsertWidgetInContext("heading", top("page")).allowed,
  );
}

// --- Insertion decisions: nested panels ------------------------------------
{
  for (const ct of ["tabs", "accordion"] as WidgetType[]) {
    check(
      `${ct} panel rejects componentInstance`,
      !canInsertWidgetInContext("componentInstance", nested(ct)).allowed,
    );
    check(
      `${ct} panel rejects nested tabs`,
      !canInsertWidgetInContext("tabs", nested(ct)).allowed,
    );
    check(
      `${ct} panel rejects nested accordion`,
      !canInsertWidgetInContext("accordion", nested(ct)).allowed,
    );
    for (const forbidden of ["dynamicField", "cards", "nav", "gallery", "video", "embed", "hero", "cta"] as WidgetType[]) {
      check(
        `${ct} panel rejects ${forbidden}`,
        !canInsertWidgetInContext(forbidden, nested(ct)).allowed,
      );
    }
    for (const ok of NESTED_PANEL_ALLOWED_WIDGET_TYPES) {
      check(
        `${ct} panel allows ${ok}`,
        canInsertWidgetInContext(ok, nested(ct)).allowed,
      );
    }
  }
}

// --- Graph primitives ------------------------------------------------------
{
  check("default maxLinkedDepth is 3", getDefaultContainmentPolicy().maxLinkedDepth === DEFAULT_MAX_LINKED_DEPTH && DEFAULT_MAX_LINKED_DEPTH === 3);

  check("detectSelfReference A→A", detectSelfReference("A", { A: ["A"] }));
  check("detectSelfReference none", !detectSelfReference("A", { A: ["B"], B: [] }));

  check("detectCycle direct A→A", detectCycle({ A: ["A"] }));
  check("detectCycle indirect A→B→C→A", detectCycle({ A: ["B"], B: ["C"], C: ["A"] }));
  check("detectCycle acyclic false", !detectCycle({ A: ["B"], B: ["C"], C: [] }));
  check("detectCycleFrom start", detectCycleFrom("A", { A: ["B"], B: ["A"] }));

  check("computeContainmentDepth leaf = 1", computeContainmentDepth("A", { A: [] }) === 1);
  check("computeContainmentDepth A→B = 2", computeContainmentDepth("A", { A: ["B"], B: [] }) === 2);
  check("computeContainmentDepth A→B→C = 3", computeContainmentDepth("A", { A: ["B"], B: ["C"], C: [] }) === 3);
  check("computeContainmentDepth cycle = Infinity", computeContainmentDepth("A", { A: ["B"], B: ["A"] }) === Infinity);

  check("isValidComponentReferenceGraph good", isValidComponentReferenceGraph({ A: ["B"], B: [] }));
  check("isValidComponentReferenceGraph array → false", !isValidComponentReferenceGraph([] as unknown));
  check("isValidComponentReferenceGraph null → false", !isValidComponentReferenceGraph(null));
  check("isValidComponentReferenceGraph bad value → false", !isValidComponentReferenceGraph({ A: "B" } as unknown));
}

// --- validateContainmentGraph ----------------------------------------------
{
  check("valid acyclic in-cap graph allowed", validateContainmentGraph({ A: ["B"], B: ["C"], C: [] }).allowed);
  check("cyclic graph denied", !validateContainmentGraph({ A: ["B"], B: ["A"] }).allowed);
  check(
    "over-depth graph denied (A→B→C→D, cap 3)",
    !validateContainmentGraph({ A: ["B"], B: ["C"], C: ["D"], D: [] }).allowed,
  );
  check("malformed graph fails closed", !validateContainmentGraph({ A: 5 } as unknown as ComponentReferenceGraph).allowed);
}

// --- canInsertComponentInstance --------------------------------------------
{
  const acyclic: ComponentReferenceGraph = { B: ["C"], C: [] };
  check(
    "page may insert acyclic component within cap",
    canInsertComponentInstance("B", top("page"), acyclic).allowed,
  );
  check(
    "self-referential source rejected",
    !canInsertComponentInstance("A", top("page"), { A: ["A"] }).allowed,
  );
  check(
    "source whose subtree cycles is rejected",
    !canInsertComponentInstance("A", top("page"), { A: ["B"], B: ["A"] }).allowed,
  );
  check(
    "source exceeding depth cap rejected (A→B→C→D)",
    !canInsertComponentInstance("A", top("page"), { A: ["B"], B: ["C"], C: ["D"], D: [] }).allowed,
  );
  check(
    "source within depth cap accepted (A→B→C)",
    canInsertComponentInstance("A", top("page"), { A: ["B"], B: ["C"], C: [] }).allowed,
  );
  check(
    "missing source id rejected",
    !canInsertComponentInstance(undefined, top("page"), {}).allowed,
  );
  check(
    "malformed graph fails closed",
    !canInsertComponentInstance("A", top("page"), { A: 1 } as unknown as ComponentReferenceGraph).allowed,
  );
  // Context rules still apply: nested + non-page hosts reject regardless of graph.
  check(
    "nested panel rejects componentInstance regardless of graph",
    !canInsertComponentInstance("B", nested("tabs"), acyclic).allowed,
  );
  check(
    "component host rejects componentInstance (and self-ref guarded)",
    !canInsertComponentInstance("X", { hostKind: "component", hostComponentId: "X", scope: "top-level" }, {}).allowed,
  );
}

// --- Graph extraction from layouts -----------------------------------------
{
  const layout: GridPageLayout = {
    version: 1,
    sections: [
      {
        id: "s1",
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "md" },
        widgets: [
          { id: "w-ci", type: "componentInstance", props: { componentId: "comp-1" } },
          {
            id: "w-tabs",
            type: "tabs",
            props: {
              activePanelId: "p1",
              panels: [
                {
                  id: "p1",
                  title: "P1",
                  sections: [
                    {
                      id: "ns1",
                      type: "gridSection",
                      settings: { maxWidth: "normal", background: "default", paddingY: "md" },
                      widgets: [
                        { id: "nw-h", type: "heading", props: { text: "Hi", level: "h2" } },
                        // Illegal smuggled nested componentInstance (should be found).
                        { id: "nw-ci", type: "componentInstance", props: { componentId: "comp-2" } },
                      ],
                      layouts: { desktop: [], tablet: [], mobile: [] },
                    },
                  ],
                },
              ],
            },
          },
        ],
        layouts: {
          desktop: [
            { widgetId: "w-ci", col: 1, row: 1, colSpan: 6, rowSpan: 4 },
            { widgetId: "w-tabs", col: 1, row: 5, colSpan: 12, rowSpan: 8 },
          ],
          tablet: [],
          mobile: [],
        },
      },
    ],
  };

  const edges = collectContainmentEdgesFromLayout(layout);
  const topCi = edges.find((e) => e.widgetType === "componentInstance" && e.scope === "top-level");
  check("extraction finds top-level componentInstance ref", topCi?.componentId === "comp-1");
  check("extraction path is deterministic + stable", topCi?.path === "section:s1/widget:w-ci");

  const nestedCi = edges.find((e) => e.widgetType === "componentInstance" && e.scope === "nested-panel");
  check("extraction finds nested (illegal) componentInstance ref", nestedCi?.componentId === "comp-2");
  check(
    "nested path includes panel + nested section",
    nestedCi?.path === "section:s1/widget:w-tabs/panel:p1/section:ns1/widget:nw-ci",
  );

  const ids = collectComponentInstanceIdsFromSections(layout.sections).sort();
  check("collectComponentInstanceIds finds both refs", JSON.stringify(ids) === JSON.stringify(["comp-1", "comp-2"]));

  // Determinism: same input → identical output.
  check(
    "extraction is deterministic across runs",
    JSON.stringify(collectContainmentEdgesFromLayout(layout)) === JSON.stringify(edges),
  );

  // The smuggled nested componentInstance + nested-panel rules are flagged.
  const disallowed = findDisallowedContainmentEdges(layout, "page");
  check(
    "findDisallowedContainmentEdges flags the nested componentInstance",
    disallowed.some((e) => e.path === "section:s1/widget:w-tabs/panel:p1/section:ns1/widget:nw-ci"),
  );
  check(
    "top-level componentInstance on a page is NOT flagged",
    !disallowed.some((e) => e.path === "section:s1/widget:w-ci"),
  );
}

// --- Malformed layouts never throw -----------------------------------------
{
  let threw = false;
  try {
    collectContainmentEdgesFromLayout(undefined);
    collectContainmentEdgesFromLayout(null);
    collectContainmentEdgesFromLayout({ sections: "nope" } as unknown);
    collectContainmentEdgesFromLayout({ sections: [null, 5, { id: 1, widgets: "x" }] } as unknown);
    collectContainmentEdgesFromSections([{ widgets: [{ type: "tabs", props: { panels: "bad" } }] }] as unknown);
  } catch {
    threw = true;
  }
  check("malformed layouts do not throw", !threw);
  check("malformed layout returns empty edges", collectContainmentEdgesFromLayout(undefined).length === 0);
}

// --- Purity: no input mutation ---------------------------------------------
{
  const graph: ComponentReferenceGraph = { A: ["B"], B: [] };
  const snapshot = JSON.stringify(graph);
  canInsertComponentInstance("A", { hostKind: "component", hostComponentId: "Z", scope: "top-level" }, graph);
  validateContainmentGraph(graph);
  computeContainmentDepth("A", graph);
  check("graph is not mutated by policy calls", JSON.stringify(graph) === snapshot);

  const layout = { version: 1, sections: [{ id: "s", type: "gridSection", settings: { maxWidth: "wide", background: "default", paddingY: "md" }, widgets: [], layouts: { desktop: [], tablet: [], mobile: [] } }] };
  const lsnap = JSON.stringify(layout);
  collectContainmentEdgesFromLayout(layout);
  check("layout is not mutated by extraction", JSON.stringify(layout) === lsnap);
}

// --- Regression: profiles + nested palette unchanged -----------------------
{
  const page = getDesignUnitProfile("page");
  const component = getDesignUnitProfile("component");
  check("page profile still allows componentInstance insertion", page.allowLinkedComponentInsertion === true);
  check("component profile still disallows linked insertion", component.allowLinkedComponentInsertion === false);
  check("page palette still includes tabs/accordion", page.allowedWidgetTypes.includes("tabs") && page.allowedWidgetTypes.includes("accordion"));
  check(
    "nested palette still excludes componentInstance/tabs/accordion/dynamicField/cards/nav/gallery/video/embed",
    ["componentInstance", "tabs", "accordion", "dynamicField", "cards", "nav", "gallery", "video", "embed"].every(
      (t) => !getAllowedNestedWidgetTypes("tabs").includes(t as WidgetType),
    ),
  );
}

// --- Source-level guards ----------------------------------------------------
{
  const policySrc = readFileSync("src/lib/grid-cms/containment-policy.ts", "utf8");
  check("containment-policy has no RGL import", !RGL_RE.test(policySrc));
  check("containment-policy does not import React", !/from\s+["']react["']/.test(policySrc));
  check("containment-policy does not import a DB/supabase client", !/supabase|server-only/.test(policySrc));

  // Public renderer depth guard must still exist.
  const rendererSrc = readFileSync("src/lib/grid-cms/renderer/WidgetRenderer.tsx", "utf8");
  check("WidgetRenderer still has a depth>=1 guard", /depth\s*>=\s*1/.test(rendererSrc));
  const ciSrc = readFileSync("src/lib/grid-cms/renderer/widgets/ComponentInstanceWidget.tsx", "utf8");
  check("ComponentInstanceWidget still has a depth>=1 guard", /depth\s*>=\s*1/.test(ciSrc));
}

if (failures > 0) {
  console.error(`\n${failures} containment-policy assertion(s) failed.`);
  process.exit(1);
}
console.log("\ncontainment-policy assertions passed.");
