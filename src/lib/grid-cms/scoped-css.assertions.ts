/**
 * scoped-css.assertions — D6 scoped custom CSS allowlist parser (M5 #17).
 * Run: npx tsx src/lib/grid-cms/scoped-css.assertions.ts
 */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  MAX_SCOPED_CSS_DECLARATIONS,
  parseScopedCss,
  serializeScopedCss,
  normalizeScopedCss,
  scopedCssToStyle,
} from "./scoped-css";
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

console.log("scoped-css (M5 #17) assertions");

// --- accepts allowlisted declarations --------------------------------------
{
  const r = parseScopedCss("color: red; border-radius: 8px; padding: 4px 8px");
  check("accepts allowlisted props", r.declarations.length === 3 && r.rejected === 0);
  check("keeps prop + value", r.declarations[0].prop === "color" && r.declarations[0].value === "red");
}

// --- rejects unknown properties --------------------------------------------
{
  const r = parseScopedCss("position: fixed; color: blue");
  check("drops a non-allowlisted property", r.declarations.length === 1 && r.declarations[0].prop === "color" && r.rejected === 1);
}

// --- rejects unsafe values --------------------------------------------------
check("rejects url() (resource fetch)", parseScopedCss("background-color: url(http://x)").declarations.length === 0);
check("rejects expression()", parseScopedCss("width: expression(alert(1))").declarations.length === 0);
check("rejects javascript:", parseScopedCss("color: javascript:x").declarations.length === 0);
check("rejects angle brackets / braces / @", (() => {
  return (
    parseScopedCss("color: <b>").declarations.length === 0 &&
    parseScopedCss("color: }a{").declarations.length === 0 &&
    parseScopedCss("color: @import").declarations.length === 0
  );
})());
check("rejects comment sequences", parseScopedCss("color: red /* x */").declarations.length === 0);
check("non-string → empty", parseScopedCss(null).declarations.length === 0 && parseScopedCss(7).declarations.length === 0);

// --- malformed input --------------------------------------------------------
check("ignores empty + colon-less chunks", (() => {
  const r = parseScopedCss(";;; color: red ;; nonsense ;");
  return r.declarations.length === 1 && r.rejected === 1;
})());
check("drops duplicate properties (first wins)", (() => {
  const r = parseScopedCss("color: red; color: blue");
  return r.declarations.length === 1 && r.declarations[0].value === "red" && r.rejected === 1;
})());
check("caps the declaration count", (() => {
  const css = Array.from({ length: MAX_SCOPED_CSS_DECLARATIONS + 5 }, (_, i) => `padding-left: ${i}px`).join(";");
  // all same prop → dedupe makes 1; use distinct props instead:
  const props = ["color", "opacity", "border", "box-shadow", "padding", "margin", "font-size", "font-weight", "line-height", "letter-spacing", "text-align", "width", "height", "display", "gap", "filter", "border-radius", "background-color", "min-width", "max-width", "min-height", "max-height", "font-style", "text-transform", "flex-direction", "align-items"];
  void css;
  const many = props.map((p, i) => `${p}: ${i}px`).join(";");
  return parseScopedCss(many).declarations.length === MAX_SCOPED_CSS_DECLARATIONS;
})());

// --- serialize / normalize (idempotent) ------------------------------------
{
  const canon = normalizeScopedCss("color:red;  bogus: 1; border-radius: 8px");
  check("normalize keeps only allowlisted decls", canon === "color: red; border-radius: 8px");
  check("normalize is idempotent", normalizeScopedCss(canon) === canon);
  check("normalize → undefined when nothing survives", normalizeScopedCss("position: fixed; @import x") === undefined);
  check("serialize round-trips", serializeScopedCss(parseScopedCss("color: red").declarations) === "color: red");
}

// --- scopedCssToStyle (camelCase) ------------------------------------------
{
  const style = scopedCssToStyle("background-color: #fff; border-radius: 8px; color: red");
  check("converts kebab props to camelCase", !!style && style.backgroundColor === "#fff" && style.borderRadius === "8px");
  check("keeps simple props", !!style && style.color === "red");
  check("empty/unsafe → undefined", scopedCssToStyle("position: fixed") === undefined && scopedCssToStyle("") === undefined);
}

// --- DesignAdvanced round-trip ---------------------------------------------
{
  const n = normalizeDesignAdvanced({ customCss: "color:red; position: fixed; border-radius: 8px" });
  check("advanced normalize canonicalises customCss (drops unsafe)", n?.customCss === "color: red; border-radius: 8px");
  check("validate accepts the canonical form", validateDesignAdvanced({ customCss: "color: red; border-radius: 8px" }).ok);
  check("validate rejects a non-canonical / unsafe customCss", !validateDesignAdvanced({ customCss: "color:red; background-color: url(x)" }).ok);
  check("advanced with only unsafe customCss normalises away", normalizeDesignAdvanced({ customCss: "position: fixed" })?.customCss === undefined);
}

// --- WidgetRenderer wiring (applied as inline style) -----------------------
{
  const widget = {
    id: "w-css",
    type: "text",
    props: { text: "Styled" },
    advanced: { customCss: "color: red; border-radius: 8px" },
  } as unknown as WidgetInstance;
  const html = renderToStaticMarkup(createElement(WidgetRenderer, { widget }));
  check("renderer applies scoped css as inline style", html.includes("color:red") && html.includes("border-radius:8px"));
  check("renderer keeps the widget content", html.includes("Styled"));
  check("no <style> tag (inline-only, no injection surface)", !html.includes("<style"));
}

if (failures > 0) {
  console.error(`\n✗ ${failures} scoped-css assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ scoped-css (M5 #17) assertions passed.");
