/**
 * widget-presets.assertions — Phase W3
 *
 * Pure assertions for the preset registry + merge/normalize + render integration.
 * Run: npx tsx src/lib/grid-cms/widget-presets.assertions.ts
 */

import { readFileSync } from "node:fs";
import {
  WIDGET_PRESETS,
  getPresetSkinClass,
  getWidgetPresets,
  mergePresetStyle,
  normalizeWidgetPresetId,
  resolveWidgetPreset,
  widgetTypeHasPresets,
} from "./widget-presets";
import { normalizeDesignStyle, type DesignStyle } from "./design-style";
import { getWidgetInlineStyle, getWidgetStyleClassName } from "./widget-style";
import { he } from "@/lib/i18n/he";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("widget-presets assertions");

const css = readFileSync("src/app/globals.css", "utf8");
const presetLabels = he.admin.pages.detail.structuredEditor.widgetPresetLabels;

// --- registry integrity --------------------------------------------------
for (const [type, presets] of Object.entries(WIDGET_PRESETS)) {
  const list = presets ?? [];
  const ids = list.map((p) => p.id);
  check(`${type}: preset ids are unique`, new Set(ids).size === ids.length);
  for (const preset of list) {
    // Every preset must carry style and/or a skin class — never empty.
    check(`${type}/${preset.id}: has style or skinClass`, !!preset.style || !!preset.skinClass);
    // Token styles must be renderable + stable under the load normalizer
    // (normalize is idempotent — what we declare survives a DB round-trip).
    if (preset.style) {
      const once = normalizeDesignStyle(preset.style);
      const twice = normalizeDesignStyle(once);
      check(`${type}/${preset.id}: style normalizes to something renderable`, once !== undefined);
      check(
        `${type}/${preset.id}: style is normalize-idempotent`,
        JSON.stringify(once) === JSON.stringify(twice),
      );
    }
    // Skin classes must exist in the platform stylesheet.
    if (preset.skinClass) {
      check(`${type}/${preset.id}: skin class present in globals.css`, css.includes(`.${preset.skinClass}`));
    }
    // Label must exist in he.ts.
    check(
      `${type}/${preset.id}: label exists for "${preset.labelKey}"`,
      typeof presetLabels[preset.labelKey as keyof typeof presetLabels] === "string",
    );
  }
}

// --- lookups / normalize -------------------------------------------------
check("widgetTypeHasPresets true for heading", widgetTypeHasPresets("heading"));
check("widgetTypeHasPresets false for divider", !widgetTypeHasPresets("divider"));
check("getWidgetPresets empty for a preset-less type", getWidgetPresets("badge").length === 0);
check("resolveWidgetPreset finds a known preset", resolveWidgetPreset("heading", "boxed")?.id === "boxed");
check("resolveWidgetPreset returns undefined for unknown", resolveWidgetPreset("heading", "nope") === undefined);
check("resolveWidgetPreset returns undefined for absent id", resolveWidgetPreset("heading", undefined) === undefined);
check("normalizeWidgetPresetId keeps a known preset", normalizeWidgetPresetId("image", "circle") === "circle");
check("normalizeWidgetPresetId drops an unknown preset", normalizeWidgetPresetId("image", "circle-xl") === undefined);
check("normalizeWidgetPresetId drops a preset from the wrong type", normalizeWidgetPresetId("heading", "circle") === undefined);
check("normalizeWidgetPresetId drops non-strings", normalizeWidgetPresetId("heading", 7 as unknown) === undefined);

// --- merge ---------------------------------------------------------------
{
  const presetStyle: DesignStyle = { background: { colorToken: "surface" }, border: { radius: "lg" } };
  const userStyle: DesignStyle = { border: { radius: "full" } };
  const merged = mergePresetStyle(presetStyle, userStyle);
  check("merge: preset fills a group the user did not set", merged?.background?.colorToken === "surface");
  check("merge: user wins on a shared group", merged?.border?.radius === "full");
  check("merge: preset alone passes through", mergePresetStyle(presetStyle, undefined) === presetStyle);
  check("merge: user alone passes through", mergePresetStyle(undefined, userStyle) === userStyle);
  check("merge: both absent → undefined", mergePresetStyle(undefined, undefined) === undefined);
}

// --- skin class ----------------------------------------------------------
check("getPresetSkinClass returns the skin for a skin preset", getPresetSkinClass("heading", "underline") === "vc-preset-underline");
check("getPresetSkinClass undefined for a token-only preset", getPresetSkinClass("heading", "accent") === undefined);

// --- render composition (exactly what WidgetRenderer composes) -----------
{
  // boxed: token style → rounded-lg class + surface bg var
  const boxed = resolveWidgetPreset("heading", "boxed")!.style;
  const boxedEff = mergePresetStyle(boxed, undefined);
  check("boxed → rounded-lg class", getWidgetStyleClassName(boxedEff).includes("rounded-lg"));
  check(
    "boxed → surface background var",
    getWidgetInlineStyle(boxedEff)?.backgroundColor === "var(--cms-color-surface)",
  );
  // underline: skin class only, no token style
  check("underline → skin class", getPresetSkinClass("heading", "underline") === "vc-preset-underline");
  check("underline → no token style", resolveWidgetPreset("heading", "underline")!.style === undefined);
  // user style overrides the preset at the shared group
  const overridden = mergePresetStyle(boxed, { border: { radius: "full" } });
  check(
    "user radius overrides preset radius",
    getWidgetStyleClassName(overridden).includes("rounded-full") &&
      !getWidgetStyleClassName(overridden).includes("rounded-lg"),
  );
  // preset still fills the bg the user did not override
  check("preset bg survives when user only overrides radius", getWidgetInlineStyle(overridden)?.backgroundColor === "var(--cms-color-surface)");
  // accent (color token) → text color var
  const accent = mergePresetStyle(resolveWidgetPreset("heading", "accent")!.style, undefined);
  check("accent → accent text color var", getWidgetInlineStyle(accent)?.color === "var(--cms-color-accent)");
}

// --- W3 expansion: richText / icon / stats now have presets ---------------
check("richText/icon/stats have presets (W3 expansion)", widgetTypeHasPresets("richText") && widgetTypeHasPresets("icon") && widgetTypeHasPresets("stats"));
check("expanded presets reuse known labelKeys (no missing he.ts labels)", (() => {
  const labels = he.admin.pages.detail.structuredEditor.widgetPresetLabels as Record<string, string>;
  return (["richText", "icon", "stats"] as const).every((tp) =>
    getWidgetPresets(tp).every((p) => typeof labels[p.labelKey] === "string"),
  );
})());
check("richText 'card' preset carries a surface background", resolveWidgetPreset("richText", "card")?.style?.background?.colorToken === "surface");

// --- W3 rollout: token-only wrapper presets on the remaining widgets -------
const W3_ROLLOUT = [
  "video", "embed", "gallery", "table", "list", "testimonial",
  "pricing", "map", "socialLinks", "logoStrip", "featureList", "faq",
  "countdown", "timeline",
] as const;
check("every W3-rollout widget now has presets", W3_ROLLOUT.every((t) => widgetTypeHasPresets(t)));
check("rollout presets are token-only (no skinClass → no new CSS needed)",
  W3_ROLLOUT.every((t) => getWidgetPresets(t).every((p) => !p.skinClass && !!p.style)));
check("rollout presets reuse known he labelKeys", (() => {
  const labels = he.admin.pages.detail.structuredEditor.widgetPresetLabels as Record<string, string>;
  return W3_ROLLOUT.every((t) => getWidgetPresets(t).every((p) => typeof labels[p.labelKey] === "string"));
})());
check("rollout 'card' presets carry a surface background",
  resolveWidgetPreset("logoStrip", "card")?.style?.background?.colorToken === "surface" &&
  resolveWidgetPreset("table", "card")?.style?.background?.colorToken === "surface");
check("a still-preset-less widget stays empty (divider)", !widgetTypeHasPresets("divider"));

if (failures > 0) {
  console.error(`\n✗ ${failures} widget-presets assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ widget-presets assertions passed.");
