/**
 * editor-unit-drop.assertions — Phase L1
 *
 * Pure assertions for the unified insert resolution core: capabilities matrix,
 * local clone (id remap + isolation), and global recursion gating. Run:
 *   npx tsx src/lib/grid-cms/editor-unit-drop.assertions.ts
 */

import type { GridSection } from "./schema";
import type { ComponentReferenceGraph } from "./containment-policy";
import {
  getUnitDropCapabilities,
  resolveUnitDrop,
  type UnitDropHostContext,
} from "./editor-unit-drop";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("editor-unit-drop assertions");

// Deterministic id factory for clone tests.
function makeIdFactory() {
  let n = 0;
  return () => `id${++n}`;
}

function sampleSections(): GridSection[] {
  return [
    {
      id: "src-sec",
      type: "gridSection",
      settings: { maxWidth: "normal", background: "default", paddingY: "md" },
      widgets: [
        { id: "w1", type: "heading", props: { text: "Hi", level: "h2" } },
        { id: "w2", type: "text", props: { text: "Body" } },
      ],
      layouts: {
        desktop: [
          { widgetId: "w1", col: 1, row: 1, colSpan: 12, rowSpan: 2 },
          { widgetId: "w2", col: 1, row: 3, colSpan: 12, rowSpan: 2 },
        ],
      },
    },
  ];
}

const pageHost = (graph: ComponentReferenceGraph): UnitDropHostContext => ({
  hostKind: "page",
  scope: "top-level",
  graph,
});

// --- Capabilities --------------------------------------------------------
check(
  "pattern → local only",
  (() => {
    const c = getUnitDropCapabilities({ source: "pattern" });
    return c.local === true && c.global === false;
  })(),
);
check(
  "component (general) → local + global",
  (() => {
    const c = getUnitDropCapabilities({ source: "component", category: "general" });
    return c.local === true && c.global === true;
  })(),
);
check(
  "component (hero) → local + global",
  getUnitDropCapabilities({ source: "component", category: "hero" }).global === true,
);
check(
  "component (header) → local only (not page-linkable)",
  (() => {
    const c = getUnitDropCapabilities({ source: "component", category: "header" });
    return c.local === true && c.global === false;
  })(),
);
check(
  "page → neither",
  (() => {
    const c = getUnitDropCapabilities({ source: "page" });
    return c.local === false && c.global === false;
  })(),
);

// --- Local clone ---------------------------------------------------------
check(
  "local clone remaps section + widget + placement ids",
  (() => {
    const r = resolveUnitDrop(
      { mode: "local", source: "pattern", documentSections: sampleSections() },
      pageHost({}),
      makeIdFactory(),
    );
    if (!r.ok || r.mode !== "local") return false;
    const sec = r.sections[0]!;
    const w0 = sec.widgets[0]!;
    const placement = sec.layouts.desktop![0]!;
    return (
      sec.id !== "src-sec" &&
      w0.id !== "w1" &&
      placement.widgetId === w0.id // remapped to the new widget id
    );
  })(),
);
check(
  "local clone does not mutate the input sections",
  (() => {
    const input = sampleSections();
    resolveUnitDrop(
      { mode: "local", source: "component", category: "general", documentSections: input },
      pageHost({}),
      makeIdFactory(),
    );
    return input[0]!.id === "src-sec" && input[0]!.widgets[0]!.id === "w1";
  })(),
);
check(
  "local with empty document is blocked (missing_document)",
  (() => {
    const r = resolveUnitDrop(
      { mode: "local", source: "pattern", documentSections: [] },
      pageHost({}),
    );
    return !r.ok && r.code === "missing_document";
  })(),
);
check(
  "local on a page unit is blocked (local_unavailable)",
  (() => {
    const r = resolveUnitDrop(
      { mode: "local", source: "page", documentSections: sampleSections() },
      pageHost({}),
    );
    return !r.ok && r.code === "local_unavailable";
  })(),
);

// --- Global link ---------------------------------------------------------
check(
  "global link allowed for a clean component",
  (() => {
    const r = resolveUnitDrop(
      { mode: "global", source: "component", category: "general", componentId: "C", name: "Card" },
      pageHost({ C: [] }),
    );
    return r.ok && r.mode === "global" && r.componentId === "C" && r.name === "Card";
  })(),
);
check(
  "global falls back to the id when no name is given",
  (() => {
    const r = resolveUnitDrop(
      { mode: "global", source: "component", category: "cta", componentId: "C2" },
      pageHost({ C2: [] }),
    );
    return r.ok && r.mode === "global" && r.name === "C2";
  })(),
);
check(
  "global blocked when the link would create a cycle",
  (() => {
    // C → D → C : inserting a link to C from a page validates C's subgraph.
    const r = resolveUnitDrop(
      { mode: "global", source: "component", category: "general", componentId: "C" },
      pageHost({ C: ["D"], D: ["C"] }),
    );
    return !r.ok && r.code === "cycle_detected";
  })(),
);
check(
  "global blocked when the linked chain exceeds the depth cap",
  (() => {
    // C → D → E → F = depth 4 > cap 3.
    const r = resolveUnitDrop(
      { mode: "global", source: "component", category: "general", componentId: "C" },
      pageHost({ C: ["D"], D: ["E"], E: ["F"], F: [] }),
    );
    return !r.ok && r.code === "depth_exceeded";
  })(),
);
check(
  "global blocked on self-reference",
  (() => {
    const r = resolveUnitDrop(
      { mode: "global", source: "component", category: "general", componentId: "C" },
      pageHost({ C: ["C"] }),
    );
    return !r.ok && r.code === "self_reference";
  })(),
);
check(
  "global blocked with no component id (missing_source)",
  (() => {
    const r = resolveUnitDrop(
      { mode: "global", source: "component", category: "general", componentId: "  " },
      pageHost({}),
    );
    return !r.ok && r.code === "missing_source";
  })(),
);
check(
  "global on a pattern is blocked (global_unavailable)",
  (() => {
    const r = resolveUnitDrop(
      { mode: "global", source: "pattern", componentId: "C" },
      pageHost({ C: [] }),
    );
    return !r.ok && r.code === "global_unavailable";
  })(),
);
check(
  "global on a non-page-linkable category is blocked (global_unavailable)",
  (() => {
    const r = resolveUnitDrop(
      { mode: "global", source: "component", category: "header", componentId: "C" },
      pageHost({ C: [] }),
    );
    return !r.ok && r.code === "global_unavailable";
  })(),
);

// --- Determinism ---------------------------------------------------------
check(
  "local clone is deterministic under a fixed id factory",
  (() => {
    const a = resolveUnitDrop(
      { mode: "local", source: "pattern", documentSections: sampleSections() },
      pageHost({}),
      makeIdFactory(),
    );
    const b = resolveUnitDrop(
      { mode: "local", source: "pattern", documentSections: sampleSections() },
      pageHost({}),
      makeIdFactory(),
    );
    return JSON.stringify(a) === JSON.stringify(b);
  })(),
);

if (failures > 0) {
  console.error(`\n✗ ${failures} editor-unit-drop assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ editor-unit-drop assertions passed.");
