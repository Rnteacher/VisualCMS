/**
 * grid-density.assertions — C1b grid density rescale + marker (M5 #18).
 * Run: npx tsx src/lib/grid-cms/grid-density.assertions.ts
 */

import {
  BASE_BREAKPOINT_COLS,
  DENSE_DESKTOP_COLS,
  getGridDensity,
  colsForBreakpoint,
  rescaleDocumentDensity,
} from "./grid-density";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { normalizeGridDocument, type GridDocument } from "./document-model";
import { GridDocumentRenderer } from "./renderer/GridDocumentRenderer";
import { updateWidgetPlacement } from "./editor-utils";
import type { GridPageLayout, GridSection, WidgetPlacement } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("grid-density (M5 #18) assertions");

function placement(widgetId: string, col: number, colSpan: number): WidgetPlacement {
  return { widgetId, col, row: 1, colSpan, rowSpan: 2 };
}
function section(placements: WidgetPlacement[]): GridSection {
  return {
    id: "s1",
    type: "gridSection",
    settings: { maxWidth: "wide", background: "default", paddingY: "md" },
    layouts: { desktop: placements, tablet: placements, mobile: placements },
    widgets: placements.map((p) => ({ id: p.widgetId, type: "text", props: { text: "x" } })) as unknown as GridSection["widgets"],
  } as GridSection;
}
function doc(placements: WidgetPlacement[], gridDensity?: 24): GridDocument {
  return { version: 2, canvases: [{ id: "c1", sections: [section(placements)] }], ...(gridDensity ? { gridDensity } : {}) };
}

// --- density marker + cols --------------------------------------------------
check("default density is 12", getGridDensity(doc([])) === 12 && getGridDensity(undefined) === 12);
check("marker 24 → density 24", getGridDensity(doc([], 24)) === 24);
check("base cols are 12/8/4", BASE_BREAKPOINT_COLS.desktop === 12 && BASE_BREAKPOINT_COLS.tablet === 8 && BASE_BREAKPOINT_COLS.mobile === 4);
check("cols double at density 24", colsForBreakpoint("desktop", 24) === 24 && colsForBreakpoint("tablet", 24) === 16 && colsForBreakpoint("mobile", 24) === 8);
check("cols are base at density 12", colsForBreakpoint("desktop", 12) === 12 && colsForBreakpoint("mobile", 12) === 4);

// --- 12 → 24 rescale (cell-boundary preserving) ----------------------------
{
  const d = doc([placement("a", 1, 12), placement("b", 7, 6)]);
  const dense = rescaleDocumentDensity(d, 24);
  const desk = dense.canvases[0].sections[0].layouts.desktop!;
  check("marker set to 24", dense.gridDensity === DENSE_DESKTOP_COLS);
  check("full-width (1,12) → (1,24)", desk[0].col === 1 && desk[0].colSpan === 24);
  check("right-half (7,6) → (13,12)", desk[1].col === 13 && desk[1].colSpan === 12);
  check("rescale maps every breakpoint", dense.canvases[0].sections[0].layouts.tablet![0].colSpan === 24);
  check("does not mutate input", d.canvases[0].sections[0].layouts.desktop![0].colSpan === 12 && d.gridDensity === undefined);
}

// --- idempotence ------------------------------------------------------------
{
  const d = doc([placement("a", 1, 6)]);
  check("rescale to current density → SAME reference", rescaleDocumentDensity(d, 12) === d);
  const dense = rescaleDocumentDensity(d, 24);
  check("rescale 24 then 24 again → SAME reference (idempotent)", rescaleDocumentDensity(dense, 24) === dense);
}

// --- 24 → 12 rescale --------------------------------------------------------
{
  const dense = doc([placement("a", 1, 24), placement("b", 13, 12)], 24);
  const base = rescaleDocumentDensity(dense, 12);
  const desk = base.canvases[0].sections[0].layouts.desktop!;
  check("marker cleared back to 12", base.gridDensity === undefined && getGridDensity(base) === 12);
  check("(1,24) → (1,12)", desk[0].col === 1 && desk[0].colSpan === 12);
  check("(13,12) → (7,6)", desk[1].col === 7 && desk[1].colSpan === 6);
}

// --- marker round-trips through the document normaliser --------------------
{
  const dense = rescaleDocumentDensity(doc([placement("a", 1, 6)]), 24);
  check("normalizeGridDocument preserves the 24 marker", normalizeGridDocument(dense).gridDensity === 24);
  check("normalize defaults to no marker (base density)", normalizeGridDocument(doc([placement("a", 1, 6)])).gridDensity === undefined);
  check("an invalid gridDensity value is dropped", normalizeGridDocument({ version: 2, canvases: [{ id: "c", sections: [] }], gridDensity: 99 } as unknown).gridDensity === undefined);
}

// --- public renderer is density-aware (top-level grid) ---------------------
{
  const dense = renderToStaticMarkup(createElement(GridDocumentRenderer, { document: doc([placement("a", 1, 24)], 24) }));
  check("dense document renders the .vc-grid-dense grid", dense.includes("vc-grid-dense"));
  check("dense document does NOT use the base 12-col classes", !dense.includes("lg:grid-cols-12"));

  const base = renderToStaticMarkup(createElement(GridDocumentRenderer, { document: doc([placement("a", 1, 12)]) }));
  check("base document keeps the stock 12-col classes (byte-identical)", base.includes("lg:grid-cols-12") && !base.includes("vc-grid-dense"));
}

// --- editor clamp is density-aware (default-12 byte-identical) -------------
// Density lifts the COLUMN cap (col may reach 24); colSpan stays constraint-capped.
{
  const layout: GridPageLayout = {
    version: 1,
    sections: [section([placement("w", 1, 1)])],
  };
  function colAt(density?: 12 | 24): number {
    const out = updateWidgetPlacement({ layout, widgetId: "w", breakpoint: "desktop", nextPlacement: { col: 13, colSpan: 1 }, ...(density ? { density } : {}) });
    return (out.sections[0].layouts.desktop ?? []).find((p) => p.widgetId === "w")!.col;
  }
  check("base density keeps the column within the 12-wide grid", colAt(12) <= 12);
  check("dense density allows a higher column than base (24-wide grid)", colAt(24) === 13 && colAt(24) > colAt(12));
  check("omitting density behaves as base 12 (byte-identical)", colAt() === colAt(12));
}

if (failures > 0) {
  console.error(`\n✗ ${failures} grid-density assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ grid-density (M5 #18) assertions passed.");
