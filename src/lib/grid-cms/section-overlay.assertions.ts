/**
 * section-overlay.assertions — #14 page-level overlay sections (modal / off-canvas).
 * Run: npx tsx src/lib/grid-cms/section-overlay.assertions.ts
 */

import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  SECTION_OVERLAY_MODES,
  normalizeSectionOverlay,
  getActiveSectionOverlay,
  overlayModeClass,
  sectionsNeedModalRuntime,
} from "./section-overlay";
import { OverlaySection } from "./renderer/OverlaySection";
import { GridPageRenderer } from "./renderer/GridPageRenderer";
import type { GridSection } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("section-overlay (#14) assertions");

function section(overlay: unknown, anchorId?: string): GridSection {
  return {
    id: "s1",
    type: "gridSection",
    settings: { maxWidth: "wide", background: "default", paddingY: "md", overlay: overlay as never, anchorId },
    layouts: { desktop: [{ widgetId: "w1", col: 1, row: 1, colSpan: 4, rowSpan: 2 }] },
    widgets: [{ id: "w1", type: "text", props: { text: "Overlay body" } }] as unknown as GridSection["widgets"],
  } as GridSection;
}

// --- pure model -------------------------------------------------------------
check("modes are modal + offCanvas", JSON.stringify(SECTION_OVERLAY_MODES) === JSON.stringify(["modal", "offCanvas"]));
check("normalize keeps a known mode", normalizeSectionOverlay("modal") === "modal" && normalizeSectionOverlay("offCanvas") === "offCanvas");
check("normalize drops unknown / non-string", normalizeSectionOverlay("drawer") === undefined && normalizeSectionOverlay(3) === undefined && normalizeSectionOverlay(undefined) === undefined);
check("overlayModeClass maps each mode", overlayModeClass("modal") === "vc-overlay-modal" && overlayModeClass("offCanvas") === "vc-overlay-offcanvas");

check("active overlay needs mode + anchorId", (() => {
  const a = getActiveSectionOverlay({ overlay: "modal", anchorId: "promo" });
  return a?.mode === "modal" && a?.anchorId === "promo";
})());
check("overlay without an anchorId is inactive", getActiveSectionOverlay({ overlay: "modal" }) === undefined);
check("anchorId without overlay is inactive", getActiveSectionOverlay({ overlay: undefined, anchorId: "promo" }) === undefined);
check("anchorId is sanitised in the active result", getActiveSectionOverlay({ overlay: "offCanvas", anchorId: "My Promo!" })?.anchorId === "my-promo");

// --- runtime gate -----------------------------------------------------------
check("sectionsNeedModalRuntime true for an active overlay", sectionsNeedModalRuntime([section("modal", "promo")]));
check("false for overlay without an anchor", !sectionsNeedModalRuntime([section("modal")]));
check("false for a normal section / empty", !sectionsNeedModalRuntime([section(undefined, "promo")]) && !sectionsNeedModalRuntime([]));

// --- OverlaySection markup --------------------------------------------------
{
  const html = renderToStaticMarkup(
    createElement(OverlaySection, { section: section("modal", "promo"), mode: "modal", anchorId: "promo" }),
  );
  check("wrapper carries the anchor id (the :target hook)", html.includes('id="promo"'));
  check("wrapper is role=dialog + aria-modal", html.includes('role="dialog"') && html.includes('aria-modal="true"'));
  check("wrapper has vc-overlay + mode class", html.includes("vc-overlay") && html.includes("vc-overlay-modal"));
  check("backdrop + close are links to # (zero-JS close)", (html.match(/href="#"/g) ?? []).length >= 2);
  check("inner section content renders", html.includes("Overlay body"));
  check("anchor id appears exactly once (no duplicate id)", (html.match(/id="promo"/g) ?? []).length === 1);
  check("no <script> in the overlay markup (baseline is CSS-only)", !html.includes("<script"));

  const offc = renderToStaticMarkup(
    createElement(OverlaySection, { section: section("offCanvas", "menu"), mode: "offCanvas", anchorId: "menu" }),
  );
  check("off-canvas uses the offcanvas modifier class", offc.includes("vc-overlay-offcanvas"));
}

// --- GridPageRenderer integration ------------------------------------------
{
  const overlayPage = renderToStaticMarkup(
    createElement(GridPageRenderer, { layout: { version: 1, sections: [section("modal", "promo")] }, suppressRuntimeScripts: true }),
  );
  check("page render wraps an overlay section as .vc-overlay", overlayPage.includes("vc-overlay"));

  const plainPage = renderToStaticMarkup(
    createElement(GridPageRenderer, { layout: { version: 1, sections: [section(undefined)] }, suppressRuntimeScripts: true }),
  );
  check("a normal section renders inline (no overlay wrapper)", !plainPage.includes("vc-overlay"));
}

// --- CSS contract -----------------------------------------------------------
{
  const css = readFileSync("src/app/globals.css", "utf8");
  check("globals.css: :target reveals the overlay", css.includes(".vc-overlay:target"));
  check("globals.css: overlay hidden by default", /\.vc-overlay\s*\{[^}]*display:\s*none/.test(css));
  check("globals.css: modal + offcanvas panels", css.includes(".vc-overlay-modal .vc-overlay-panel") && css.includes(".vc-overlay-offcanvas .vc-overlay-panel"));
  check("globals.css: scroll-lock class", css.includes(".vc-overlay-scroll-lock"));
  check("globals.css: overlay animations are reduced-motion-gated", /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[^}]*vc-overlay[^}]*animation:\s*none/.test(css));
}

// --- runtime contract -------------------------------------------------------
{
  const runtime = readFileSync("public/runtime/modal.js", "utf8");
  check("modal.js is import-free (zero deps)", !/\bimport\b|\brequire\(/.test(runtime));
  check("modal.js reads vc-overlay + scroll-lock + Escape + getElementById", runtime.includes("vc-overlay") && runtime.includes("vc-overlay-scroll-lock") && runtime.includes("Escape") && runtime.includes("getElementById"));
}

if (failures > 0) {
  console.error(`\n✗ ${failures} section-overlay assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ section-overlay (#14) assertions passed.");
