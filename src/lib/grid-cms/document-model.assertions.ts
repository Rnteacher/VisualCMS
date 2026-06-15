/**
 * document-model.assertions — Phase M1 (multi-canvas document model v2)
 *
 * Run: npx tsx src/lib/grid-cms/document-model.assertions.ts
 */

import {
  FLOW_MODES,
  MAX_CANVASES,
  addCanvas,
  createDefaultCanvas,
  documentNeedsScrollModesRuntime,
  documentToSections,
  duplicateCanvas,
  canvasEntranceNeedsRuntime,
  documentHasViewportCanvasEntrance,
  documentNeedsBgCrossfadeRuntime,
  getCanvasBackgroundData,
  getCanvasEntranceClassName,
  getCanvasEntranceDataAttributes,
  getDocumentBackgroundTransition,
  getDocumentFlowMode,
  getSplitColumnsValue,
  getSplitRatio,
  isMultiCanvas,
  normalizeSplitRatio,
  SPLIT_RATIO_DEFAULT,
  SPLIT_RATIO_MAX,
  SPLIT_RATIO_MIN,
  setDocumentBackgroundTransition,
  setDocumentSplitRatio,
  moveCanvas,
  normalizeFlowMode,
  normalizeGridDocument,
  redistributeSectionsToDocument,
  removeCanvas,
  resolveCanvasSegmentStyle,
  setDocumentFlowMode,
  updateCanvasSettings,
} from "./document-model";
import type { GridSection } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("document-model (v2) assertions");

function section(id: string, widgetId = "w1"): GridSection {
  return {
    id,
    type: "gridSection",
    settings: { maxWidth: "wide", background: "default", paddingY: "md" },
    widgets: [{ id: widgetId, type: "text", props: { text: "hi" } }],
    layouts: { desktop: [{ widgetId, col: 1, row: 1, colSpan: 4, rowSpan: 1 }] },
  };
}

const v1Layout = { version: 1 as const, sections: [section("s1"), section("s2", "w2")] };

// --- v1 → v2 lossless wrap ------------------------------------------------
{
  const doc = normalizeGridDocument(v1Layout);
  check("v1 → single canvas", doc.version === 2 && doc.canvases.length === 1);
  check("canvas gets an id", typeof doc.canvases[0].id === "string" && doc.canvases[0].id.length > 0);
  check("v1 sections preserved losslessly (count + ids + order)", (() => {
    const s = doc.canvases[0].sections;
    return s.length === 2 && s[0].id === "s1" && s[1].id === "s2";
  })());
  check("documentToSections flattens back to the original sections", (() => {
    const flat = documentToSections(doc);
    return flat.length === 2 && flat[0].id === "s1" && flat[1].id === "s2";
  })());
  check("single canvas is NOT multi-canvas", !isMultiCanvas(doc));
}

// --- bare / array / garbage inputs ----------------------------------------
check("bare { sections } → single canvas", normalizeGridDocument({ sections: [section("a")] }).canvases[0].sections[0].id === "a");
check("raw section array → single canvas", normalizeGridDocument([section("a")]).canvases[0].sections.length === 1);
check("garbage → one empty canvas", (() => {
  const doc = normalizeGridDocument(null);
  return doc.canvases.length === 1 && doc.canvases[0].sections.length === 0;
})());

// --- idempotence ----------------------------------------------------------
{
  const once = normalizeGridDocument(v1Layout);
  const twice = normalizeGridDocument(once);
  check("normalize is idempotent (canvas ids stable)", twice.canvases.length === 1 && twice.canvases[0].id === once.canvases[0].id);
  check("idempotent sections identical", JSON.stringify(documentToSections(twice)) === JSON.stringify(documentToSections(once)));
}

// --- v2 round-trip + id repair --------------------------------------------
{
  const v2 = { version: 2 as const, canvases: [{ id: "c1", sections: [section("s1")] }, { id: "c1", sections: [section("s2", "w2")] }] };
  const doc = normalizeGridDocument(v2);
  check("v2 with duplicate canvas ids → ids repaired (unique)", doc.canvases[0].id !== doc.canvases[1].id);
  check("v2 preserves canvas order + sections", doc.canvases.length === 2 && doc.canvases[0].sections[0].id === "s1" && doc.canvases[1].sections[0].id === "s2");
  check("two canvases IS multi-canvas", isMultiCanvas(doc));
}

// --- canvas settings ------------------------------------------------------
{
  const doc = normalizeGridDocument({ version: 2, canvases: [{ id: "c1", sections: [], settings: { name: " Intro ", heightMode: "fixed", fixedPx: 50 } }] });
  const s = doc.canvases[0].settings!;
  check("settings: name trimmed", s.name === "Intro");
  check("settings: fixedPx clamped to min", s.fixedPx === 200);
  check("settings: auto heightMode drops fixedPx", (() => {
    const d = normalizeGridDocument({ version: 2, canvases: [{ id: "c", sections: [], settings: { heightMode: "auto", fixedPx: 999 } }] });
    return d.canvases[0].settings?.heightMode === "auto" && d.canvases[0].settings?.fixedPx === undefined;
  })());
  check("empty settings → undefined", normalizeGridDocument({ version: 2, canvases: [{ id: "c", sections: [], settings: {} }] }).canvases[0].settings === undefined);
  check("settings: valid hex background kept, invalid dropped", (() => {
    const ok = normalizeGridDocument({ version: 2, canvases: [{ id: "c", sections: [], settings: { background: "#1a2b3c" } }] });
    const bad = normalizeGridDocument({ version: 2, canvases: [{ id: "c", sections: [], settings: { background: "red; evil" } }] });
    return ok.canvases[0].settings?.background === "#1a2b3c" && bad.canvases[0].settings === undefined;
  })());
  check("settings: safe backgroundImage kept, unsafe dropped", (() => {
    const ok = normalizeGridDocument({ version: 2, canvases: [{ id: "c", sections: [], settings: { backgroundImage: "/media/x.jpg" } }] });
    const bad = normalizeGridDocument({ version: 2, canvases: [{ id: "c", sections: [], settings: { backgroundImage: "javascript:alert(1)" } }] });
    return ok.canvases[0].settings?.backgroundImage === "/media/x.jpg" && bad.canvases[0].settings === undefined;
  })());
  check("settings: valid entrance kept, invalid dropped", (() => {
    const ok = normalizeGridDocument({ version: 2, canvases: [{ id: "c", sections: [], settings: { entrance: "zoom" } }] });
    const bad = normalizeGridDocument({ version: 2, canvases: [{ id: "c", sections: [], settings: { entrance: "spin" } }] });
    return ok.canvases[0].settings?.entrance === "zoom" && bad.canvases[0].settings === undefined;
  })());
  check("getCanvasEntranceClassName composes class", getCanvasEntranceClassName({ id: "c", sections: [], settings: { entrance: "fade" } }) === "vc-canvas-enter vc-canvas-enter-fade" && getCanvasEntranceClassName(createDefaultCanvas()) === undefined);

  // --- M2 viewport-triggered canvas entrance ------------------------------
  check("entranceTrigger viewport persisted (with an entrance)", (() => {
    const d = normalizeGridDocument({ version: 2, canvases: [{ id: "c", sections: [], settings: { entrance: "slideUp", entranceTrigger: "viewport" } }] });
    return d.canvases[0].settings?.entranceTrigger === "viewport";
  })());
  check("entranceTrigger dropped without an entrance", (() => {
    const d = normalizeGridDocument({ version: 2, canvases: [{ id: "c", sections: [], settings: { entranceTrigger: "viewport" } }] });
    return d.canvases[0].settings === undefined;
  })());
  check("redundant load trigger not persisted", (() => {
    const d = normalizeGridDocument({ version: 2, canvases: [{ id: "c", sections: [], settings: { entrance: "fade", entranceTrigger: "load" } }] });
    return d.canvases[0].settings?.entrance === "fade" && d.canvases[0].settings?.entranceTrigger === undefined;
  })());
  check("viewport entrance → NO class at rest (visible), data attr instead", (() => {
    const c = { id: "c", sections: [], settings: { entrance: "zoom" as const, entranceTrigger: "viewport" as const } };
    return getCanvasEntranceClassName(c) === undefined && getCanvasEntranceDataAttributes(c)?.["data-canvas-anim"] === "zoom";
  })());
  check("load entrance → class, no data attr", (() => {
    const c = { id: "c", sections: [], settings: { entrance: "fade" as const } };
    return getCanvasEntranceClassName(c) === "vc-canvas-enter vc-canvas-enter-fade" && getCanvasEntranceDataAttributes(c) === undefined;
  })());
  check("canvasEntranceNeedsRuntime: viewport true / load false / none false", (() => {
    return (
      canvasEntranceNeedsRuntime({ id: "c", sections: [], settings: { entrance: "fade", entranceTrigger: "viewport" } }) &&
      !canvasEntranceNeedsRuntime({ id: "c", sections: [], settings: { entrance: "fade" } }) &&
      !canvasEntranceNeedsRuntime(createDefaultCanvas())
    );
  })());
  check("documentHasViewportCanvasEntrance scans all canvases", (() => {
    const yes = normalizeGridDocument({ version: 2, canvases: [{ id: "a", sections: [] }, { id: "b", sections: [], settings: { entrance: "slideDown", entranceTrigger: "viewport" } }] });
    const no = normalizeGridDocument({ version: 2, canvases: [{ id: "a", sections: [], settings: { entrance: "fade" } }] });
    return documentHasViewportCanvasEntrance(yes) && !documentHasViewportCanvasEntrance(no);
  })());
}

// --- ops: add / move / remove ---------------------------------------------
{
  const base = normalizeGridDocument(v1Layout);
  const added = addCanvas(base);
  check("addCanvas appends an empty canvas", added.canvases.length === 2 && added.canvases[1].sections.length === 0);
  check("addCanvas is immutable", base.canvases.length === 1);

  const moved = moveCanvas(added, 0, 1);
  check("moveCanvas reorders", moved.canvases[1].id === base.canvases[0].id);

  const removed = removeCanvas(added, added.canvases[1].id);
  check("removeCanvas drops by id", removed.canvases.length === 1);
  check("removeCanvas never drops below 1 canvas", removeCanvas(base, base.canvases[0].id).canvases.length === 1);

  // add cap
  let capped = base;
  for (let i = 0; i < MAX_CANVASES + 5; i++) capped = addCanvas(capped);
  check("addCanvas respects MAX_CANVASES", capped.canvases.length === MAX_CANVASES);
}

// --- ops: duplicate regenerates top-level ids -----------------------------
{
  const base = normalizeGridDocument(v1Layout);
  const dup = duplicateCanvas(base, base.canvases[0].id);
  check("duplicateCanvas inserts a copy after the source", dup.canvases.length === 2);
  check("duplicate canvas has a fresh id", dup.canvases[1].id !== dup.canvases[0].id);
  check("duplicate regenerates section ids (no top-level collision)", (() => {
    const srcIds = new Set(dup.canvases[0].sections.map((s) => s.id));
    return dup.canvases[1].sections.every((s) => !srcIds.has(s.id));
  })());
  check("duplicate regenerates widget ids + remaps placements", (() => {
    const copySection = dup.canvases[1].sections[0];
    const srcWidgetIds = new Set(dup.canvases[0].sections[0].widgets.map((w) => w.id));
    const newWidgetId = copySection.widgets[0].id;
    return !srcWidgetIds.has(newWidgetId) && copySection.layouts.desktop?.[0].widgetId === newWidgetId;
  })());
  check("duplicate sections render the same content (count preserved)", dup.canvases[1].sections.length === dup.canvases[0].sections.length);
}

// --- duplicate regenerates INTERNAL widget ids (M1 correctness fix) --------
{
  const statsSection: GridSection = {
    id: "ss",
    type: "gridSection",
    settings: { maxWidth: "wide", background: "default", paddingY: "md" },
    widgets: [
      {
        id: "sw",
        type: "stats",
        props: { items: [{ id: "it1", value: "10", label: "A" }, { id: "it2", value: "20", label: "B" }] },
      },
    ],
    layouts: { desktop: [{ widgetId: "sw", col: 1, row: 1, colSpan: 4, rowSpan: 1 }] },
  };
  const base = normalizeGridDocument({ version: 1, sections: [statsSection] });
  const dup = duplicateCanvas(base, base.canvases[0].id);
  check("duplicate regenerates a widget's INTERNAL item ids", (() => {
    const srcItemIds = new Set(
      ((dup.canvases[0].sections[0].widgets[0].props as { items: { id: string }[] }).items).map((i) => i.id),
    );
    const copyItems = (dup.canvases[1].sections[0].widgets[0].props as { items: { id: string }[] }).items;
    return copyItems.length === 2 && copyItems.every((i) => !srcItemIds.has(i.id));
  })());
}

// --- settings op ----------------------------------------------------------
{
  const base = normalizeGridDocument(v1Layout);
  const named = updateCanvasSettings(base, base.canvases[0].id, { name: "Home" });
  check("updateCanvasSettings sets name", named.canvases[0].settings?.name === "Home");
  const cleared = updateCanvasSettings(named, base.canvases[0].id, { name: "" });
  check("updateCanvasSettings clears empty name → settings undefined", cleared.canvases[0].settings === undefined);
}

// --- redistributeSectionsToDocument (per-canvas resolve plumbing) ---------
{
  const multi = normalizeGridDocument({
    version: 2,
    canvases: [
      { id: "c1", sections: [section("a1"), section("a2", "wa2")] },
      { id: "c2", sections: [section("b1", "wb1")] },
    ],
  });
  const flat = documentToSections(multi); // length 3, in order
  // simulate a resolver mapping sections 1:1 (mutate a prop, keep ids/order)
  const patched = flat.map((s) => ({ ...s, widgets: s.widgets.map((w) => ({ ...w, props: { ...w.props, touched: true } })) }));
  const rebuilt = redistributeSectionsToDocument(multi, patched);
  check("redistribute keeps the canvas shape (2 + 1)", rebuilt.canvases[0].sections.length === 2 && rebuilt.canvases[1].sections.length === 1);
  check("redistribute slices sections back by id/order", rebuilt.canvases[0].sections[0].id === "a1" && rebuilt.canvases[1].sections[0].id === "b1");
  check("redistribute carries the resolver patch into the right canvas", (rebuilt.canvases[1].sections[0].widgets[0].props as { touched?: boolean }).touched === true);
  check("redistribute is immutable", multi.canvases[0].sections.length === 2 && (multi.canvases[0].sections[0].widgets[0].props as { touched?: boolean }).touched === undefined);
  check("redistribute returns original on length mismatch (defensive)", redistributeSectionsToDocument(multi, patched.slice(0, 2)) === multi);
}

// --- segment style --------------------------------------------------------
check("segment style: auto → 100vh", resolveCanvasSegmentStyle(createDefaultCanvas()).minHeight === "100vh");
check("segment style: fixed → px", resolveCanvasSegmentStyle({ id: "c", sections: [], settings: { heightMode: "fixed", fixedPx: 600 } }).minHeight === "600px");

// --- flow (M2) ------------------------------------------------------------
check("FLOW_MODES has 3", FLOW_MODES.length === 3);
check("normalizeFlowMode: default vertical, keeps valid", normalizeFlowMode("nope") === "vertical" && normalizeFlowMode("horizontal") === "horizontal" && normalizeFlowMode("splitParallel") === "splitParallel");
check("v1 wrap defaults to vertical (no flow object)", (() => {
  const doc = normalizeGridDocument(v1Layout);
  return doc.flow === undefined && getDocumentFlowMode(doc) === "vertical";
})());
check("vertical flow is normalized away (kept clean)", normalizeGridDocument({ version: 2, canvases: [{ id: "c", sections: [] }], flow: { mode: "vertical" } }).flow === undefined);
check("horizontal flow preserved", normalizeGridDocument({ version: 2, canvases: [{ id: "c", sections: [] }], flow: { mode: "horizontal" } }).flow?.mode === "horizontal");
check("documentNeedsScrollModesRuntime: only non-vertical", (() => {
  const v = normalizeGridDocument(v1Layout);
  const h = setDocumentFlowMode(v, "horizontal");
  return !documentNeedsScrollModesRuntime(v) && documentNeedsScrollModesRuntime(h);
})());
check("setDocumentFlowMode: set horizontal then back to vertical drops flow", (() => {
  const base = normalizeGridDocument(v1Layout);
  const h = setDocumentFlowMode(base, "horizontal");
  const back = setDocumentFlowMode(h, "vertical");
  return h.flow?.mode === "horizontal" && back.flow === undefined;
})());
check("flow survives canvas ops (add preserves mode)", (() => {
  const h = setDocumentFlowMode(normalizeGridDocument(v1Layout), "horizontal");
  return addCanvas(h).flow?.mode === "horizontal";
})());

// --- M2 background crossfade -----------------------------------------------
{
  const two = normalizeGridDocument({
    version: 2,
    canvases: [
      { id: "a", sections: [], settings: { background: "#112233" } },
      { id: "b", sections: [], settings: { backgroundImage: "/media/x.jpg" } },
    ],
  });
  check("default background transition is none", getDocumentBackgroundTransition(two) === "none");
  check("normalize persists a crossfade transition", normalizeGridDocument({ version: 2, canvases: [{ id: "a", sections: [] }], backgroundTransition: "crossfade" }).backgroundTransition === "crossfade");
  check("normalize drops an unknown transition", normalizeGridDocument({ version: 2, canvases: [{ id: "a", sections: [] }], backgroundTransition: "wipe" }).backgroundTransition === undefined);
  check("setDocumentBackgroundTransition set/clear", (() => {
    const on = setDocumentBackgroundTransition(two, "crossfade");
    const off = setDocumentBackgroundTransition(on, "none");
    return on.backgroundTransition === "crossfade" && off.backgroundTransition === undefined;
  })());
  check("flow + background transition coexist (each setter preserves the other)", (() => {
    const both = setDocumentFlowMode(setDocumentBackgroundTransition(two, "crossfade"), "horizontal");
    return both.flow?.mode === "horizontal" && both.backgroundTransition === "crossfade";
  })());
  check("setDocumentFlowMode→vertical keeps the crossfade", (() => {
    const both = setDocumentBackgroundTransition(setDocumentFlowMode(two, "horizontal"), "crossfade");
    const back = setDocumentFlowMode(both, "vertical");
    return back.flow === undefined && back.backgroundTransition === "crossfade";
  })());
  check("documentNeedsBgCrossfadeRuntime: crossfade + multi true; single/none false", (() => {
    const multi = setDocumentBackgroundTransition(two, "crossfade");
    const single = setDocumentBackgroundTransition(normalizeGridDocument({ version: 2, canvases: [{ id: "a", sections: [] }] }), "crossfade");
    return documentNeedsBgCrossfadeRuntime(multi) && !documentNeedsBgCrossfadeRuntime(single) && !documentNeedsBgCrossfadeRuntime(two);
  })());
  check("getCanvasBackgroundData emits color/image attrs", (() => {
    const color = getCanvasBackgroundData(two.canvases[0]);
    const image = getCanvasBackgroundData(two.canvases[1]);
    const none = getCanvasBackgroundData({ id: "z", sections: [] });
    return color["data-canvas-bg-color"] === "#112233" && image["data-canvas-bg-image"] === "/media/x.jpg" && Object.keys(none).length === 0;
  })());
}

// --- M2 splitParallel ratio ------------------------------------------------
{
  const split = setDocumentFlowMode(normalizeGridDocument({ version: 2, canvases: [{ id: "a", sections: [] }, { id: "b", sections: [] }] }), "splitParallel");
  check("normalizeSplitRatio clamps + defaults", normalizeSplitRatio(999) === SPLIT_RATIO_MAX && normalizeSplitRatio(0) === SPLIT_RATIO_MIN && normalizeSplitRatio("x") === SPLIT_RATIO_DEFAULT);
  check("default split ratio is 50, no columns override", getSplitRatio(split) === SPLIT_RATIO_DEFAULT && getSplitColumnsValue(split) === undefined);
  check("setDocumentSplitRatio sets + clamps + emits columns", (() => {
    const r = setDocumentSplitRatio(split, 60);
    return getSplitRatio(r) === 60 && r.flow?.splitRatio === 60 && getSplitColumnsValue(r) === "60fr 40fr";
  })());
  check("a 50 ratio is not persisted (default)", setDocumentSplitRatio(setDocumentSplitRatio(split, 60), 50).flow?.splitRatio === undefined);
  check("normalize persists a valid stored ratio", normalizeGridDocument({ version: 2, canvases: [{ id: "a", sections: [] }], flow: { mode: "splitParallel", splitRatio: 70 } }).flow?.splitRatio === 70);
  check("ratio only applies to splitParallel (ignored otherwise)", (() => {
    const horiz = setDocumentFlowMode(split, "horizontal");
    return setDocumentSplitRatio(horiz, 60).flow?.splitRatio === undefined && getSplitColumnsValue(horiz) === undefined;
  })());
  check("normalize drops a ratio on a non-split flow", normalizeGridDocument({ version: 2, canvases: [{ id: "a", sections: [] }], flow: { mode: "horizontal", splitRatio: 70 } }).flow?.splitRatio === undefined);
  check("setDocumentSplitRatio preserves a sibling background transition", (() => {
    const both = setDocumentBackgroundTransition(split, "crossfade");
    return setDocumentSplitRatio(both, 40).backgroundTransition === "crossfade";
  })());
}

if (failures > 0) {
  console.error(`\n✗ ${failures} document-model assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ document-model (v2) assertions passed.");
