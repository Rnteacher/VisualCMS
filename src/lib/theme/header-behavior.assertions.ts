/**
 * header-behavior.assertions — Phase H1 (site header scroll behavior)
 *
 * Run: npx tsx src/lib/theme/header-behavior.assertions.ts
 */

import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  HEADER_BEHAVIORS,
  HEADER_SLOT_Z_INDEX,
  getHeaderSlotClassName,
  getHeaderSlotDataAttributes,
  headerBehaviorNeedsRuntime,
  normalizeHeaderBehavior,
  resolveHeaderSlotStyle,
} from "./header-behavior";
import { normalizeSiteTheme } from "./normalize-theme";
import { SiteLayoutComposition } from "@/lib/grid-cms/renderer/SiteLayoutComposition";
import type { GridSection } from "@/lib/grid-cms/schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("header-behavior assertions");

// --- model ---------------------------------------------------------------
check("HEADER_BEHAVIORS has 3 values", HEADER_BEHAVIORS.length === 3);
check("normalize default is static", normalizeHeaderBehavior(undefined) === "static" && normalizeHeaderBehavior("weird") === "static");
check("normalize keeps valid values", normalizeHeaderBehavior("sticky") === "sticky" && normalizeHeaderBehavior("autoHide") === "autoHide");

check("static → no slot style", resolveHeaderSlotStyle("static") === undefined);
check("sticky → position sticky top 0 + z-index", (() => {
  const s = resolveHeaderSlotStyle("sticky");
  return s?.position === "sticky" && s.top === 0 && s.zIndex === HEADER_SLOT_Z_INDEX;
})());
check("autoHide → also sticky positioned", resolveHeaderSlotStyle("autoHide")?.position === "sticky");

check("autoHide → vc-header-autohide class", getHeaderSlotClassName("autoHide") === "vc-header-autohide");
check("sticky/static → no class", getHeaderSlotClassName("sticky") === undefined && getHeaderSlotClassName("static") === undefined);

check("static → no data attr", getHeaderSlotDataAttributes("static") === undefined);
check("sticky/autoHide → data-header-behavior", getHeaderSlotDataAttributes("sticky")?.["data-header-behavior"] === "sticky" && getHeaderSlotDataAttributes("autoHide")?.["data-header-behavior"] === "autoHide");

check("only autoHide needs the runtime", headerBehaviorNeedsRuntime("autoHide") && !headerBehaviorNeedsRuntime("sticky") && !headerBehaviorNeedsRuntime("static"));

// --- theme normalize integration -----------------------------------------
check("default theme chrome.headerBehavior is static", normalizeSiteTheme(null).chrome.headerBehavior === "static");
check("theme accepts a valid headerBehavior", normalizeSiteTheme({ chrome: { headerBehavior: "autoHide" } }).chrome.headerBehavior === "autoHide");
check("theme coerces an invalid headerBehavior to static", normalizeSiteTheme({ chrome: { headerBehavior: "spin" } }).chrome.headerBehavior === "static");

// --- SiteLayoutComposition render ----------------------------------------
const headerSections: GridSection[] = [
  {
    id: "hs",
    type: "gridSection",
    settings: { maxWidth: "wide", background: "default", paddingY: "sm" },
    widgets: [{ id: "t", type: "text", props: { text: "Brand" } }],
    layouts: { desktop: [{ widgetId: "t", col: 1, row: 1, colSpan: 4, rowSpan: 1 }] },
  },
];

function renderComp(behavior: "static" | "sticky" | "autoHide" | undefined): string {
  return renderToStaticMarkup(
    createElement(SiteLayoutComposition, {
      layout: { version: 1, sections: [] },
      headerSections,
      headerBehavior: behavior,
    }),
  );
}

{
  const sticky = renderComp("sticky");
  check("sticky: header slot is position:sticky", sticky.includes('data-site-layout-slot="header"') && sticky.includes("position:sticky"));
  check("sticky: emits data-header-behavior", sticky.includes('data-header-behavior="sticky"'));
  check("sticky: does NOT load the runtime (pure CSS)", !sticky.includes("/runtime/header.js"));

  const auto = renderComp("autoHide");
  check("autoHide: header slot has vc-header-autohide class", auto.includes("vc-header-autohide"));
  check("autoHide: loads runtime/header.js", auto.includes("/runtime/header.js"));

  const stat = renderComp("static");
  check("static: no sticky / class / runtime", !stat.includes("position:sticky") && !stat.includes("vc-header-autohide") && !stat.includes("/runtime/header.js"));
  check("static: header slot still renders the header content", stat.includes('data-site-layout-slot="header"') && stat.includes("Brand"));

  const noHeader = renderToStaticMarkup(
    createElement(SiteLayoutComposition, { layout: { version: 1, sections: [] }, headerBehavior: "autoHide" }),
  );
  check("no header sections → no header slot + no runtime", !noHeader.includes('data-site-layout-slot="header"') && !noHeader.includes("/runtime/header.js"));
  check("undefined behavior defaults to static (no sticky)", !renderComp(undefined).includes("position:sticky"));
}

// --- runtime file --------------------------------------------------------
const runtime = readFileSync("public/runtime/header.js", "utf8");
check("runtime/header.js has no imports/require", !/\bimport\b|\brequire\(/.test(runtime));
check("globals.css defines vc-header-autohide + hidden", (() => {
  const css = readFileSync("src/app/globals.css", "utf8");
  return css.includes(".vc-header-autohide") && css.includes(".vc-header-hidden");
})());

if (failures > 0) {
  console.error(`\n✗ ${failures} header-behavior assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ header-behavior assertions passed.");
