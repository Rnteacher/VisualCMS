/**
 * editor-quick-style.assertions — pure builders for the Phase C design toolbar.
 * Run: npx tsx src/lib/grid-cms/editor-quick-style.assertions.ts
 */

import {
  setQuickTextColor,
  setQuickBackgroundColor,
  setQuickTextAlign,
  readTextColorToken,
  readBackgroundColorToken,
  readTextAlign,
  setQuickFontToken,
  setQuickFontSize,
  setQuickFontWeight,
  setQuickRadius,
  setQuickBorderWidth,
  setQuickBorderStyle,
  setQuickBorderColor,
  setQuickShadow,
  readFontToken,
  readFontSize,
  readFontWeight,
  readRadius,
  readBorderWidth,
  readBorderStyle,
  readShadow,
} from "./editor-quick-style";
import type { DesignStyle } from "./design-style";

let failures = 0;
function check(label: string, cond: boolean) {
  if (cond) console.log(`  ok ${label}`);
  else {
    console.error(`  FAIL ${label}`);
    failures++;
  }
}

console.log("editor-quick-style (Phase C) assertions");

// --- text color -------------------------------------------------------------
{
  const patch = setQuickTextColor(undefined, { kind: "token", token: "primary" });
  check("text color sets color.text token", patch.color?.text?.kind === "token" && (patch.color!.text as { token: string }).token === "primary");
  check("text color clears legacy textToken", (patch.color as Record<string, unknown>).textToken === undefined);

  // clearing collapses the sub-object to undefined
  const cleared = setQuickTextColor({ color: { text: { kind: "token", token: "accent" } } } as DesignStyle, undefined);
  check("clearing text color drops the color sub-object", cleared.color === undefined);

  // preserves a sibling border color living under color? (color only holds text/textToken)
  const custom = setQuickTextColor(undefined, { kind: "custom", hex: "#123456" });
  check("text color accepts custom hex", custom.color?.text?.kind === "custom");
}

// --- background color --------------------------------------------------------
{
  const patch = setQuickBackgroundColor(undefined, { kind: "token", token: "surface" });
  check("bg color sets background.color token", patch.background?.color?.kind === "token");
  // preserves an existing gradient on the background
  const withGrad = setQuickBackgroundColor(
    { background: { gradient: { type: "linear", angle: 90, stops: [] } } } as unknown as DesignStyle,
    { kind: "token", token: "primary" },
  );
  check("bg color preserves an existing gradient", !!withGrad.background?.gradient);
  const cleared = setQuickBackgroundColor({ background: { color: { kind: "token", token: "primary" } } } as DesignStyle, undefined);
  check("clearing bg color drops the background sub-object when empty", cleared.background === undefined);
}

// --- text align --------------------------------------------------------------
{
  const patch = setQuickTextAlign(undefined, "center");
  check("align sets typography.textAlign", patch.typography?.textAlign === "center");
  const cleared = setQuickTextAlign({ typography: { textAlign: "end" } } as DesignStyle, undefined);
  check("clearing align drops the typography sub-object when empty", cleared.typography === undefined);
  // preserves other typography fields
  const kept = setQuickTextAlign({ typography: { weight: 700 } } as unknown as DesignStyle, "start");
  check("align preserves sibling typography fields", (kept.typography as { weight?: number }).weight === 700 && kept.typography?.textAlign === "start");
}

// --- readers -----------------------------------------------------------------
{
  check("readTextColorToken → token", readTextColorToken({ color: { text: { kind: "token", token: "accent" } } } as DesignStyle) === "accent");
  check("readTextColorToken → __custom", readTextColorToken({ color: { text: { kind: "custom", hex: "#fff" } } } as DesignStyle) === "__custom");
  check("readTextColorToken → '' when unset", readTextColorToken(undefined) === "");
  check("readBackgroundColorToken → token", readBackgroundColorToken({ background: { color: { kind: "token", token: "surface" } } } as DesignStyle) === "surface");
  check("readTextAlign → value", readTextAlign({ typography: { textAlign: "center" } } as DesignStyle) === "center");
  check("readTextAlign → '' when unset", readTextAlign(undefined) === "");
}

// --- typography -------------------------------------------------------------
{
  const f = setQuickFontToken(undefined, "heading");
  check("font token sets typography.fontFamily + clears fontToken",
    f.typography?.fontFamily === "heading" && (f.typography as Record<string, unknown>).fontToken === undefined);
  const s = setQuickFontSize(undefined, "2xl");
  check("font size sets typography.fontSize token", s.typography?.fontSize === "2xl");
  const w = setQuickFontWeight(undefined, "bold");
  check("font weight sets a TOKEN (renders via class, not numeric)", w.typography?.weight === "bold");
  check("clearing font size collapses typography", setQuickFontSize({ typography: { fontSize: "lg" } } as DesignStyle, undefined).typography === undefined);
  check("readFontToken/readFontSize/readFontWeight round-trip",
    readFontToken(setQuickFontToken(undefined, "body") as DesignStyle) === "body" &&
    readFontSize(setQuickFontSize(undefined, "sm") as DesignStyle) === "sm" &&
    readFontWeight(setQuickFontWeight(undefined, "medium") as DesignStyle) === "medium");
  check("readFontWeight ignores a numeric weight (toolbar is token-only)",
    readFontWeight({ typography: { weight: 700 } } as DesignStyle) === "");
}

// --- border / radius --------------------------------------------------------
{
  const r = setQuickRadius(undefined, "lg");
  check("radius sets border.radius token", r.border?.radius === "lg");
  const bw = setQuickBorderWidth(undefined, 4);
  check("border width sets a numeric width", bw.border?.width === 4);
  check("border width undefined clears the border sub-object", setQuickBorderWidth({ border: { width: 2 } } as DesignStyle, undefined).border === undefined);
  const bs = setQuickBorderStyle(undefined, "dashed");
  check("border style sets border.style token", bs.border?.style === "dashed");
  const bc = setQuickBorderColor(undefined, { kind: "token", token: "border" });
  check("border color sets border.color + clears colorToken",
    bc.border?.color?.kind === "token" && (bc.border as Record<string, unknown>).colorToken === undefined);
  // combining preserves siblings: set radius on a style that already has width
  const combined = setQuickRadius({ border: { width: 2 } } as DesignStyle, "full");
  check("radius preserves an existing border width", (combined.border as { width?: number }).width === 2 && combined.border?.radius === "full");
  check("readRadius/readBorderWidth/readBorderStyle round-trip",
    readRadius(r as DesignStyle) === "lg" && readBorderWidth(bw as DesignStyle) === 4 && readBorderStyle(bs as DesignStyle) === "dashed");
  check("readBorderWidth is null when unset", readBorderWidth(undefined) === null);
}

// --- shadow -----------------------------------------------------------------
{
  const sh = setQuickShadow(undefined, "md");
  check("shadow sets a token", sh.shadow === "md");
  check("shadow undefined clears it", setQuickShadow({ shadow: "lg" } as DesignStyle, undefined).shadow === undefined);
  check("readShadow round-trips + ignores a custom box shadow object",
    readShadow(sh as DesignStyle) === "md" && readShadow({ shadow: { enabled: true } } as unknown as DesignStyle) === "");
}

if (failures > 0) {
  console.error(`\nFAILED: ${failures} editor-quick-style assertion(s).`);
  process.exit(1);
}
console.log("\nAll editor-quick-style (Phase C) assertions passed.");
