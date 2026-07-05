/**
 * tooltip.assertions — Milestone 1 (pure-CSS widget tooltip)
 *
 * Run: npx tsx src/lib/grid-cms/tooltip.assertions.ts
 */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import {
  TOOLTIP_PLACEMENTS,
  getTooltipAttributes,
  getTooltipClassName,
  normalizeTooltip,
} from "./tooltip";
import { normalizeDesignAdvanced, validateDesignAdvanced } from "./design-style";
import { WidgetRenderer } from "./renderer/WidgetRenderer";
import type { WidgetInstance } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("tooltip (M1) assertions");

// --- normalizeTooltip ------------------------------------------------------
check("non-object → undefined", normalizeTooltip(null) === undefined && normalizeTooltip(undefined) === undefined);
check("empty/blank text → undefined (dropped)", normalizeTooltip({ text: "   " }) === undefined && normalizeTooltip({ text: "" }) === undefined);
check("text trimmed; placement defaults to top", (() => {
  const t = normalizeTooltip({ text: "  Hi  " })!;
  return t.text === "Hi" && t.placement === "top";
})());
check("valid placement kept", normalizeTooltip({ text: "x", placement: "bottom" })!.placement === "bottom");
check("invalid placement → top", normalizeTooltip({ text: "x", placement: "corner" })!.placement === "top");
check("text capped at 200 chars", normalizeTooltip({ text: "a".repeat(500) })!.text.length === 200);
check("TOOLTIP_PLACEMENTS has 4", TOOLTIP_PLACEMENTS.length === 4);

// --- emitters --------------------------------------------------------------
check("getTooltipAttributes returns data-tooltip", getTooltipAttributes({ text: "Hello", placement: "top" })?.["data-tooltip"] === "Hello");
check("no tooltip → no attrs", getTooltipAttributes(undefined) === undefined);
check("getTooltipClassName composes placement", getTooltipClassName({ text: "x", placement: "left" }) === "vc-tooltip vc-tooltip-left");
check("no tooltip → no class", getTooltipClassName(undefined) === undefined);

// --- advanced normalize / validate -----------------------------------------
check("normalizeDesignAdvanced keeps a valid tooltip", (() => {
  const a = normalizeDesignAdvanced({ tooltip: { text: "Tip", placement: "right" } });
  return a?.tooltip?.text === "Tip" && a?.tooltip?.placement === "right";
})());
check("normalizeDesignAdvanced drops an empty-text tooltip", normalizeDesignAdvanced({ tooltip: { text: "  " } }) === undefined);
check("validate accepts a valid tooltip", validateDesignAdvanced({ tooltip: { text: "Tip", placement: "top" } }).ok);
check("validate rejects empty text", !validateDesignAdvanced({ tooltip: { text: "" } }).ok);
check("validate rejects an unknown placement", !validateDesignAdvanced({ tooltip: { text: "x", placement: "corner" } }).ok);
check("validate rejects an unknown tooltip key", !validateDesignAdvanced({ tooltip: { text: "x", delay: 100 } }).ok);

// --- render ----------------------------------------------------------------
function render(advanced: object): string {
  const widget: WidgetInstance = { id: "w", type: "text", props: { text: "Body" }, advanced } as never;
  return renderToStaticMarkup(createElement(WidgetRenderer, { widget }));
}
{
  const html = render({ tooltip: { text: "Helpful", placement: "bottom" } });
  check("renders data-tooltip + vc-tooltip class (zero-JS, no script)", html.includes('data-tooltip="Helpful"') && html.includes("vc-tooltip") && html.includes("vc-tooltip-bottom") && !html.includes("<script"));
  const plain = render({});
  check("no tooltip → no data-tooltip / vc-tooltip", !plain.includes("data-tooltip") && !plain.includes("vc-tooltip"));
  // The text is exposed only as an attribute (CSS attr()), never as raw markup — no injection.
  const evil = render({ tooltip: { text: "<img src=x onerror=alert(1)>", placement: "top" } });
  check("tooltip text is escaped in the attribute (no live markup)", !evil.includes("<img src=x") && evil.includes("data-tooltip="));
}

// --- CSS contract ----------------------------------------------------------
{
  const css = readFileSync("src/app/globals.css", "utf8");
  check("globals.css .vc-tooltip renders attr(data-tooltip) via ::after", /\.vc-tooltip::after\s*{[\s\S]*content:\s*attr\(data-tooltip\)/.test(css));
  check("globals.css shows tooltip on hover + focus-within", css.includes(".vc-tooltip:hover::after") && css.includes(".vc-tooltip:focus-within::after"));
  check("globals.css disables the tooltip fade under reduced-motion", /prefers-reduced-motion[\s\S]*vc-tooltip::after[\s\S]*transition:\s*none/.test(css));
}

if (failures > 0) {
  console.error(`\n✗ ${failures} tooltip assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ tooltip (M1) assertions passed.");
