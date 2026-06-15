/**
 * button-utils.assertions — Phase W1 (Button v2)
 *
 * Run: npx tsx src/lib/grid-cms/button-utils.assertions.ts
 */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  BUTTON_SIZES,
  BUTTON_STYLES,
  getButtonAppearanceStyle,
  getButtonIconSize,
  getButtonLayoutClassName,
  normalizeButtonProps,
  setButtonOptions,
} from "./button-utils";
import { ButtonWidget } from "./renderer/widgets/ButtonWidget";
import type { ButtonWidgetProps } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("button-utils assertions");

const RGL_RE = new RegExp(
  [["react", "grid", "layout"].join("-"), "ReactGrid" + "Layout", "Width" + "Provider"].join("|"),
);

// --- normalize -----------------------------------------------------------
check("defaults: filled/md/start, no icon, not fullWidth", (() => {
  const n = normalizeButtonProps({ label: "Go", href: "/x" });
  return n.buttonStyle === "filled" && n.size === "md" && n.iconPosition === "start" && n.icon === undefined && n.fullWidth === false;
})());
check("label trimmed, variant fallback to primary", (() => {
  const n = normalizeButtonProps({ label: "  Go  ", variant: "rainbow" });
  return n.label === "Go" && n.variant === "primary";
})());
check("variant kept when valid", normalizeButtonProps({ label: "x", variant: "accent" }).variant === "accent");
check("buttonStyle/size fallback on unknown", (() => {
  const n = normalizeButtonProps({ label: "x", buttonStyle: "neon", size: "huge" });
  return n.buttonStyle === "filled" && n.size === "md";
})());
check("fullWidth coerced to boolean", normalizeButtonProps({ label: "x", fullWidth: "yes" as never }).fullWidth === false);
check("icon kept when a known id", normalizeButtonProps({ label: "x", icon: "arrowRight" }).icon === "arrowRight");
check("icon dropped when unknown", normalizeButtonProps({ label: "x", icon: "banana" }).icon === undefined);
check("iconPosition end kept", normalizeButtonProps({ label: "x", iconPosition: "end" }).iconPosition === "end");

// --- layout class --------------------------------------------------------
{
  const n = normalizeButtonProps({ label: "x", size: "lg", fullWidth: true, icon: "arrowRight" });
  const cls = getButtonLayoutClassName(n);
  check("layout: lg size class", cls.includes("px-6") && cls.includes("text-base"));
  check("layout: fullWidth → w-full justify-center", cls.includes("w-full") && cls.includes("justify-center"));
  check("layout: icon → gap-2", cls.includes("gap-2"));
  const noIcon = getButtonLayoutClassName(normalizeButtonProps({ label: "x" }));
  check("layout: no icon → no gap, w-fit", !noIcon.includes("gap-2") && noIcon.includes("w-fit"));
  check("icon size scales with button size", getButtonIconSize(n) === 20 && getButtonIconSize(normalizeButtonProps({ label: "x", size: "sm" })) === 15);
}

// --- appearance style ----------------------------------------------------
{
  const variantVar = "var(--cms-color-accent, #f97316)";
  const filled = getButtonAppearanceStyle(normalizeButtonProps({ label: "x", variant: "accent", buttonStyle: "filled" })) as Record<string, string>;
  check("filled: only sets --cms-color-primary, no overrides", filled["--cms-color-primary"] === variantVar && filled.backgroundColor === undefined);
  const outline = getButtonAppearanceStyle(normalizeButtonProps({ label: "x", variant: "accent", buttonStyle: "outline" })) as Record<string, string>;
  check("outline: transparent bg + variant border/text", outline.backgroundColor === "transparent" && outline.borderColor === variantVar && outline.color === variantVar);
  const ghost = getButtonAppearanceStyle(normalizeButtonProps({ label: "x", buttonStyle: "ghost" })) as Record<string, string>;
  check("ghost: transparent bg + transparent border", ghost.backgroundColor === "transparent" && ghost.borderColor === "transparent");
  const soft = getButtonAppearanceStyle(normalizeButtonProps({ label: "x", variant: "primary", buttonStyle: "soft" })) as Record<string, string>;
  check("soft: color-mix tint background", soft.backgroundColor === "color-mix(in srgb, var(--cms-color-primary, #2563eb) 14%, transparent)");
}

// --- setButtonOptions ----------------------------------------------------
{
  const base: ButtonWidgetProps = { label: "Buy", href: "/x", variant: "accent" };
  check("setButtonOptions sets a style", setButtonOptions(base, { buttonStyle: "outline" }).buttonStyle === "outline");
  check("setButtonOptions preserves label/href/variant", (() => {
    const r = setButtonOptions(base, { size: "lg" });
    return r.label === "Buy" && r.href === "/x" && r.variant === "accent";
  })());
  check("setButtonOptions sets a known icon", setButtonOptions(base, { icon: "heart" }).icon === "heart");
  check("setButtonOptions ignores an unknown icon", setButtonOptions(base, { icon: "banana" }).icon === undefined);
  check("setButtonOptions clears icon when explicitly undefined", setButtonOptions({ ...base, icon: "heart" }, { icon: undefined }).icon === undefined);
  check("setButtonOptions rejects an unknown size", setButtonOptions(base, { size: "huge" as never }).size === "md");
}

check("BUTTON_STYLES has 4 styles", BUTTON_STYLES.length === 4);
check("BUTTON_SIZES has 3 sizes", BUTTON_SIZES.length === 3);

// --- render --------------------------------------------------------------
function render(props: ButtonWidgetProps): string {
  return renderToStaticMarkup(createElement(ButtonWidget, { props }));
}
check("empty label renders nothing", render({ label: "  ", href: "/x" }) === "");
check("renders an anchor with the themed class", (() => {
  const html = render({ label: "Go", href: "/x" });
  return html.includes("<a") && html.includes("cms-themed-button") && html.includes("Go");
})());
check("icon renders an svg", render({ label: "Go", href: "/x", icon: "arrowRight" }).includes("<svg"));
check("no icon → no svg", !render({ label: "Go", href: "/x" }).includes("<svg"));
check("icon at end comes after the label", (() => {
  const html = render({ label: "Next", href: "/x", icon: "arrowRight", iconPosition: "end" });
  return html.indexOf("Next") < html.indexOf("<svg");
})());
check("icon at start comes before the label", (() => {
  const html = render({ label: "Back", href: "/x", icon: "arrowLeft", iconPosition: "start" });
  return html.indexOf("<svg") < html.indexOf("Back");
})());
check("outline button overrides background to transparent", render({ label: "Go", href: "/x", buttonStyle: "outline" }).includes("background-color:transparent") || render({ label: "Go", href: "/x", buttonStyle: "outline" }).includes("background-color: transparent"));
check("label is escaped", render({ label: "<b>x</b>", href: "/x" }).includes("&lt;b&gt;"));
check("button renders no raw RGL", !RGL_RE.test(render({ label: "Go", href: "/x", icon: "star" })));

if (failures > 0) {
  console.error(`\n✗ ${failures} button-utils assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ button-utils assertions passed.");
