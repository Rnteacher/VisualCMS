/**
 * document-render.assertions — Phase M1b/M2 (multi-canvas + flow render)
 *
 * Run: npx tsx src/lib/grid-cms/document-render.assertions.ts
 */

import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GridDocumentRenderer } from "./renderer/GridDocumentRenderer";
import { setDocumentFlowMode, setDocumentSplitRatio, normalizeGridDocument } from "./document-model";
import type { GridSection } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("document render (multi-canvas + flow) assertions");

const RGL_RE = new RegExp(
  [["react", "grid", "layout"].join("-"), "ReactGrid" + "Layout", "Width" + "Provider"].join("|"),
);

function section(id: string, widgetId: string, text: string): GridSection {
  return {
    id,
    type: "gridSection",
    settings: { maxWidth: "wide", background: "default", paddingY: "md" },
    widgets: [{ id: widgetId, type: "text", props: { text } }],
    layouts: { desktop: [{ widgetId, col: 1, row: 1, colSpan: 4, rowSpan: 1 }] },
  };
}

function render(doc: unknown): string {
  return renderToStaticMarkup(createElement(GridDocumentRenderer, { document: doc }));
}

// A countdown widget needs a runtime — used to prove the SINGLE runtime pass.
function countdownSection(id: string): GridSection {
  return {
    id,
    type: "gridSection",
    settings: { maxWidth: "wide", background: "default", paddingY: "md" },
    widgets: [{ id: id + "-w", type: "countdown", props: { target: "2030-01-01T00:00", title: "" } }],
    layouts: { desktop: [{ widgetId: id + "-w", col: 1, row: 1, colSpan: 4, rowSpan: 2 }] },
  };
}

// --- v1 input wraps to a single canvas ------------------------------------
{
  const html = render({ version: 1, sections: [section("s1", "w1", "Hello")] });
  check("renders the document wrapper", html.includes("grid-cms-document"));
  check("single canvas → one grid-cms-canvas segment", (html.match(/grid-cms-canvas"/g) ?? []).length === 1);
  check("single canvas → NOT data-multi-canvas", !html.includes('data-multi-canvas'));
  check("default flow is vertical", html.includes('data-flow-mode="vertical"'));
  check("single canvas → no forced 100vh segment style", !html.includes("min-height:100vh"));
  check("renders the content", html.includes("Hello"));
  check("renders no raw RGL", !RGL_RE.test(html));
  check("vertical → no scroll-modes runtime", !html.includes("/runtime/scroll-modes.js"));
}

// --- multi-canvas ---------------------------------------------------------
{
  const doc = {
    version: 2 as const,
    canvases: [
      { id: "c1", sections: [section("s1", "w1", "One")] },
      { id: "c2", sections: [section("s2", "w2", "Two")] },
    ],
  };
  const html = render(doc);
  check("multi-canvas → two segments", (html.match(/grid-cms-canvas"/g) ?? []).length === 2);
  check("multi-canvas → data-multi-canvas=true", html.includes('data-multi-canvas="true"'));
  check("multi-canvas → full-height segment style", html.includes("min-height:100vh"));
  check("canvases render in document order", html.indexOf("One") < html.indexOf("Two"));
  check("canvases carry data-canvas-index 0 and 1", html.includes('data-canvas-index="0"') && html.includes('data-canvas-index="1"'));
  check("canvases get anchor ids", html.includes('id="canvas-c1"') && html.includes('id="canvas-c2"'));
  check("multi-canvas renders side page indicators linking to canvases", html.includes("grid-cms-canvas-indicators") && html.includes('href="#canvas-c1"') && html.includes('href="#canvas-c2"'));
}
{
  const single = render({ version: 1, sections: [section("s1", "w1", "Solo")] });
  check("single canvas → NO page indicators", !single.includes("grid-cms-canvas-indicators"));
}

// --- SINGLE runtime pass (no double injection) ----------------------------
{
  const doc = {
    version: 2 as const,
    canvases: [{ id: "c1", sections: [countdownSection("a")] }, { id: "c2", sections: [countdownSection("b")] }],
  };
  const html = render(doc);
  // Two countdown widgets across two canvases must yield exactly ONE runtime tag.
  check("two countdowns across canvases → exactly ONE countdown runtime script", (html.match(/\/runtime\/countdown\.js/g) ?? []).length === 1);
}

// --- flow modes -----------------------------------------------------------
{
  const base = normalizeGridDocument({
    version: 2,
    canvases: [{ id: "c1", sections: [section("s1", "w1", "A")] }, { id: "c2", sections: [section("s2", "w2", "B")] }],
  });
  const horizontal = render(setDocumentFlowMode(base, "horizontal"));
  check("horizontal → data-flow-mode + flow class", horizontal.includes('data-flow-mode="horizontal"') && horizontal.includes("grid-cms-flow-horizontal"));
  check("horizontal → loads scroll-modes runtime", horizontal.includes("/runtime/scroll-modes.js"));
  check("horizontal SSR is still a vertical stack (no data-flow-active in markup)", !horizontal.includes("data-flow-active"));

  const split = render(setDocumentFlowMode(base, "splitParallel"));
  check("splitParallel → data-flow-mode + flow class + runtime", split.includes('data-flow-mode="splitParallel"') && split.includes("grid-cms-flow-splitParallel") && split.includes("/runtime/scroll-modes.js"));
  check("splitParallel SSR is a vertical stack (no data-flow-active in markup)", !split.includes("data-flow-active"));
}

// --- per-canvas background (M2) -------------------------------------------
{
  const html = render({
    version: 2,
    canvases: [
      { id: "c1", sections: [section("s1", "w1", "One")], settings: { background: "#112233" } },
      { id: "c2", sections: [section("s2", "w2", "Two")] },
    ],
  });
  check("canvas background applied to its segment", html.includes("background-color:#112233"));
  check("canvas without a background has no background-color", (html.match(/background-color/g) ?? []).length === 1);

  const imgHtml = render({ version: 2, canvases: [{ id: "c1", sections: [section("s1", "w1", "X")], settings: { backgroundImage: "/media/bg.jpg" } }] });
  check("canvas background image applied (cover)", imgHtml.includes("/media/bg.jpg") && imgHtml.includes("background-size:cover"));

  const animHtml = render({ version: 2, canvases: [{ id: "c1", sections: [section("s1", "w1", "X")], settings: { entrance: "slideUp" } }, { id: "c2", sections: [section("s2", "w2", "Y")] }] });
  check("canvas entrance animation class applied", animHtml.includes("vc-canvas-enter vc-canvas-enter-slideUp"));
  check("load canvas entrance loads no animation runtime", !animHtml.includes("/runtime/animations.js"));

  // M2 — a viewport-triggered canvas entrance: visible at rest (no class), tagged
  // with data-canvas-anim, and force-loads the animations runtime.
  const vpHtml = render({ version: 2, canvases: [{ id: "c1", sections: [section("s1", "w1", "X")], settings: { entrance: "slideUp", entranceTrigger: "viewport" } }, { id: "c2", sections: [section("s2", "w2", "Y")] }] });
  check("viewport canvas entrance has NO keyframe class at rest", !vpHtml.includes("vc-canvas-enter"));
  check("viewport canvas entrance emits data-canvas-anim", vpHtml.includes('data-canvas-anim="slideUp"'));
  check("viewport canvas entrance force-loads animations.js", vpHtml.includes("/runtime/animations.js"));

  // The runtime honours the canvas observer.
  const animRuntime = readFileSync("public/runtime/animations.js", "utf8");
  check("animations.js handles canvas entrances (initCanvas + data-canvas-anim + vc-canvas-enter)", animRuntime.includes("initCanvas") && animRuntime.includes("data-canvas-anim") && animRuntime.includes("vc-canvas-enter"));
}

// --- M2 background crossfade ----------------------------------------------
{
  const cf = render({
    version: 2,
    backgroundTransition: "crossfade",
    canvases: [
      { id: "c1", sections: [section("s1", "w1", "X")], settings: { background: "#112233" } },
      { id: "c2", sections: [section("s2", "w2", "Y")], settings: { backgroundImage: "/media/bg.jpg" } },
    ],
  });
  check("crossfade document carries data-bg-crossfade", cf.includes("data-bg-crossfade"));
  check("crossfade renders the fixed two-layer stage", cf.includes("grid-cms-bg-stage") && (cf.match(/grid-cms-bg-layer/g) ?? []).length === 2);
  check("crossfade emits per-canvas bg data attrs", cf.includes('data-canvas-bg-color="#112233"') && cf.includes('data-canvas-bg-image="/media/bg.jpg"'));
  check("crossfade force-loads bg-crossfade.js", cf.includes("/runtime/bg-crossfade.js"));

  // No crossfade → none of the above (zero overhead).
  const plain = render({ version: 2, canvases: [{ id: "c1", sections: [section("s1", "w1", "X")], settings: { background: "#112233" } }, { id: "c2", sections: [section("s2", "w2", "Y")] }] });
  check("non-crossfade document has no stage / runtime / bg data", !plain.includes("grid-cms-bg-stage") && !plain.includes("bg-crossfade") && !plain.includes("data-canvas-bg-color"));

  // The runtime honours the degradation contract.
  const cfRuntime = readFileSync("public/runtime/bg-crossfade.js", "utf8");
  check("bg-crossfade.js import-free + reduced-motion guard + activation flag", !/\bimport\b|\brequire\(/.test(cfRuntime) && cfRuntime.includes("prefers-reduced-motion") && cfRuntime.includes("data-bg-crossfade-active"));
  const cfCss = readFileSync("src/app/globals.css", "utf8");
  check("globals.css transparents canvas bgs only when active (additive)", /\[data-bg-crossfade-active\][\s\S]*background-color:\s*transparent/.test(cfCss) && cfCss.includes(".grid-cms-bg-stage"));
}

// --- empty ----------------------------------------------------------------
check("empty document → renders nothing", render({ version: 2, canvases: [{ id: "c", sections: [] }] }) === "");

// --- runtime + css files --------------------------------------------------
{
  const runtime = readFileSync("public/runtime/scroll-modes.js", "utf8");
  check("scroll-modes.js has no imports/require", !/\bimport\b|\brequire\(/.test(runtime));
  check("scroll-modes.js honours reduced-motion (early return)", runtime.includes("prefers-reduced-motion"));
  check("scroll-modes.js sets data-flow-active for horizontal", runtime.includes("data-flow-active"));
  check("scroll-modes.js activates splitParallel (2-column)", runtime.includes('data-flow-mode="splitParallel"'));
  // splitParallel independent scroll rate: bounded (clamped), rAF-throttled,
  // right-column only, applied via transform.
  check("scroll-modes.js splitParallel parallax is bounded (clamp) + rAF + transform", runtime.includes("SPLIT_MAX") && runtime.includes("Math.min") && runtime.includes("requestAnimationFrame") && runtime.includes("translate3d"));
  check("scroll-modes.js splits by source-index parity (right column)", runtime.includes("% 2"));

  // splitParallel ratio → grid-columns CSS var on the document.
  const ratioDoc = setDocumentSplitRatio(setDocumentFlowMode(normalizeGridDocument({ version: 2, canvases: [{ id: "a", sections: [section("s1", "w1", "X")] }, { id: "b", sections: [section("s2", "w2", "Y")] }] }), "splitParallel"), 60);
  const ratioHtml = render(ratioDoc);
  check("non-default split ratio emits the --cms-split-cols var", ratioHtml.includes("--cms-split-cols") && ratioHtml.includes("60fr 40fr"));
  const evenHtml = render(setDocumentFlowMode(normalizeGridDocument({ version: 2, canvases: [{ id: "a", sections: [section("s1", "w1", "X")] }, { id: "b", sections: [section("s2", "w2", "Y")] }] }), "splitParallel"));
  check("default (50:50) split ratio emits no var (CSS falls back to 1fr 1fr)", !evenHtml.includes("--cms-split-cols"));
  const css = readFileSync("src/app/globals.css", "utf8");
  check("globals.css defines flow + canvas classes (incl. split 2-col)", css.includes(".grid-cms-flow-vertical") && css.includes(".grid-cms-flow-horizontal") && css.includes(".grid-cms-flow-splitParallel") && css.includes(".grid-cms-canvas"));
  check("globals.css splitParallel uses the columns var", css.includes("var(--cms-split-cols"));
}

if (failures > 0) {
  console.error(`\n✗ ${failures} document-render assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ document render (multi-canvas + flow) assertions passed.");
