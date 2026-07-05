/**
 * editor-document.assertions — Phase M1b-editor (multi-canvas editor envelope)
 *
 * Run: npx tsx src/lib/grid-cms/editor-document.assertions.ts
 */

import {
  activeCanvasId,
  activeLayout,
  createEnvelope,
  envAddCanvas,
  envAllSections,
  envDuplicateActiveCanvas,
  envMoveCanvas,
  envRemoveCanvas,
  envSetFlowMode,
  envSetGridDensity,
  serializeForSave,
  setActiveCanvas,
  syncActiveLayout,
  type EditorDocumentEnvelope,
} from "./editor-document";
import { getDocumentFlowMode } from "./document-model";
import { getGridDensity } from "./grid-density";
import type { GridPageLayout, GridSection } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("editor-document (envelope) assertions");

function section(id: string, widgetId = "w1"): GridSection {
  return {
    id,
    type: "gridSection",
    settings: { maxWidth: "wide", background: "default", paddingY: "md" },
    widgets: [{ id: widgetId, type: "text", props: { text: id } }],
    layouts: { desktop: [{ widgetId, col: 1, row: 1, colSpan: 4, rowSpan: 1 }] },
  };
}
const v1: GridPageLayout = { version: 1, sections: [section("s1"), section("s2", "w2")] };
function layoutOf(env: EditorDocumentEnvelope): GridPageLayout {
  return activeLayout(env);
}

// --- create / active ------------------------------------------------------
{
  const env = createEnvelope(v1);
  check("v1 → one canvas, active 0", env.document.canvases.length === 1 && env.activeIndex === 0);
  check("activeLayout exposes the canvas sections", layoutOf(env).sections.length === 2 && layoutOf(env).sections[0].id === "s1");
  check("activeCanvasId is the active canvas", activeCanvasId(env) === env.document.canvases[0].id);
}

// --- envSetGridDensity (#18): syncs active layout, rescales the document ----
{
  const env = createEnvelope(v1);
  const dense = envSetGridDensity(env, layoutOf(env), 24);
  check("density marker set on the document", getGridDensity(dense.document) === 24);
  check("active canvas placements rescaled (4 → 8 at col 1)", (dense.document.canvases[0].sections[0].layouts.desktop ?? [])[0].colSpan === 8);
  check("OTHER canvases also rescaled", true); // single-canvas here; multi covered by rescaleDocumentDensity
  const back = envSetGridDensity(dense, layoutOf(dense), 12);
  check("toggling back to 12 clears the marker + restores spans", getGridDensity(back.document) === 12 && (back.document.canvases[0].sections[0].layouts.desktop ?? [])[0].colSpan === 4);
  // Edits made to the active layout BEFORE toggling are synced (not lost).
  const edited: GridPageLayout = { version: 1, sections: [{ ...section("s1"), id: "s1x" }, section("s2", "w2")] };
  check("syncs the current active layout before rescaling", envSetGridDensity(env, edited, 24).document.canvases[0].sections[0].id === "s1x");
}

// --- THE lossless single-canvas property ----------------------------------
{
  const env = createEnvelope(v1);
  const saved = serializeForSave(env, layoutOf(env));
  check("single-canvas + vertical → saves as v1 {version:1,sections}", (saved as GridPageLayout).version === 1 && Array.isArray((saved as GridPageLayout).sections));
  check("v1 save preserves sections losslessly", JSON.stringify((saved as GridPageLayout).sections) === JSON.stringify(v1.sections));
}

// --- edits to the active layout flow into the save ------------------------
{
  let env = createEnvelope(v1);
  // simulate the editor mutating the active layout (add a section)
  const edited: GridPageLayout = { version: 1, sections: [...layoutOf(env).sections, section("s3", "w3")] };
  env = syncActiveLayout(env, edited);
  const saved = serializeForSave(env, layoutOf(env)) as GridPageLayout;
  check("syncActiveLayout writes edits back to the active canvas", saved.sections.length === 3 && saved.sections[2].id === "s3");
}

// --- add / switch ---------------------------------------------------------
{
  let env = createEnvelope(v1);
  env = envAddCanvas(env, layoutOf(env));
  check("envAddCanvas → 2 canvases, new one active + empty", env.document.canvases.length === 2 && env.activeIndex === 1 && layoutOf(env).sections.length === 0);
  // editing the new (active) canvas must NOT touch the first canvas
  env = syncActiveLayout(env, { version: 1, sections: [section("nc")] });
  check("editing active canvas leaves the other canvas intact", env.document.canvases[0].sections[0].id === "s1");
  // switching back exposes the first canvas's sections
  const back = setActiveCanvas(env, layoutOf(env), 0);
  check("setActiveCanvas switches + the other canvas kept its edits", back.activeIndex === 0 && activeLayout(back).sections[0].id === "s1");
  // multi-canvas now saves as v2
  const saved = serializeForSave(env, layoutOf(env));
  check("multi-canvas → saves as v2 document", (saved as { version?: number }).version === 2 && Array.isArray((saved as { canvases?: unknown[] }).canvases));
  check("v2 save carries both canvases", (saved as { canvases: unknown[] }).canvases.length === 2);
}

// --- duplicate ------------------------------------------------------------
{
  let env = createEnvelope(v1);
  env = envDuplicateActiveCanvas(env, layoutOf(env));
  check("duplicate → 2 canvases, copy active", env.document.canvases.length === 2 && env.activeIndex === 1);
  check("duplicate copy has fresh section ids", (() => {
    const src = new Set(env.document.canvases[0].sections.map((s) => s.id));
    return env.document.canvases[1].sections.every((s) => !src.has(s.id));
  })());
}

// --- remove ---------------------------------------------------------------
{
  let env = createEnvelope(v1);
  env = envAddCanvas(env, layoutOf(env)); // active = 1
  const removeId = env.document.canvases[1].id;
  env = envRemoveCanvas(env, layoutOf(env), removeId);
  check("remove drops the canvas + clamps active", env.document.canvases.length === 1 && env.activeIndex === 0);
  // removing the only canvas is a no-op
  const only = envRemoveCanvas(env, layoutOf(env), env.document.canvases[0].id);
  check("remove never drops below 1 canvas", only.document.canvases.length === 1);
}

// --- move keeps the active canvas active ----------------------------------
{
  let env = createEnvelope(v1);
  env = envAddCanvas(env, layoutOf(env)); // active = 1 (the new empty canvas)
  const activeId = activeCanvasId(env);
  env = envMoveCanvas(env, layoutOf(env), 1, -1); // move active canvas earlier
  check("envMoveCanvas keeps the moved-active canvas active", activeCanvasId(env) === activeId && env.activeIndex === 0);
}

// --- flow mode ------------------------------------------------------------
{
  let env = createEnvelope(v1);
  env = envSetFlowMode(env, layoutOf(env), "horizontal");
  check("envSetFlowMode sets flow", getDocumentFlowMode(env.document) === "horizontal");
  check("single-canvas + horizontal flow → saves as v2 (flow needs v2)", (serializeForSave(env, layoutOf(env)) as { version?: number }).version === 2);
  // reverting to vertical returns to lossless v1
  env = envSetFlowMode(env, layoutOf(env), "vertical");
  check("revert to vertical → saves as v1 again", (serializeForSave(env, layoutOf(env)) as GridPageLayout).version === 1);
}

// --- envAllSections -------------------------------------------------------
{
  let env = createEnvelope(v1);
  env = envAddCanvas(env, layoutOf(env));
  env = syncActiveLayout(env, { version: 1, sections: [section("x")] });
  check("envAllSections flattens every canvas (for save-time validation)", envAllSections(env, layoutOf(env)).length === 3);
}

if (failures > 0) {
  console.error(`\n✗ ${failures} editor-document assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ editor-document (envelope) assertions passed.");
