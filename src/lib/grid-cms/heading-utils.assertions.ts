/**
 * heading-utils.assertions — Phase W1 (Heading v2)
 *
 * Run: npx tsx src/lib/grid-cms/heading-utils.assertions.ts
 */

import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  MAX_ROTATE_WORDS,
  headingNeedsTextfx,
  normalizeHeadingProps,
  sectionsNeedTextfxRuntime,
  setHeadingOptions,
} from "./heading-utils";
import { HeadingWidget } from "./renderer/widgets/HeadingWidget";
import type { HeadingWidgetProps } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("heading-utils assertions");

const RGL_RE = new RegExp(
  [["react", "grid", "layout"].join("-"), "ReactGrid" + "Layout", "Width" + "Provider"].join("|"),
);

// --- normalize -----------------------------------------------------------
check("level falls back to h2", normalizeHeadingProps({ text: "x" }).level === "h2");
check("level kept when valid", normalizeHeadingProps({ text: "x", level: "h1" }).level === "h1");
check("text trimmed", normalizeHeadingProps({ text: "  hi  " }).text === "hi");
check("empty optionals dropped", (() => {
  const n = normalizeHeadingProps({ text: "x", eyebrow: "  ", highlight: "", subtitle: "  " });
  return n.eyebrow === undefined && n.highlight === undefined && n.subtitle === undefined;
})());
check("optionals kept when set", (() => {
  const n = normalizeHeadingProps({ text: "x", eyebrow: "New", highlight: "free", subtitle: "sub" });
  return n.eyebrow === "New" && n.highlight === "free" && n.subtitle === "sub";
})());

// --- rotate normalize ----------------------------------------------------
check("rotate drops empty word list", normalizeHeadingProps({ text: "x", rotate: { words: [] } }).rotate === undefined);
check("rotate filters blank words", (() => {
  const r = normalizeHeadingProps({ text: "x", rotate: { words: ["a", "  ", "b"] } }).rotate;
  return r?.words.length === 2 && r.words[0] === "a" && r.words[1] === "b";
})());
check("rotate caps at MAX_ROTATE_WORDS", (() => {
  const many = Array.from({ length: MAX_ROTATE_WORDS + 5 }, (_, i) => `w${i}`);
  return normalizeHeadingProps({ text: "x", rotate: { words: many } }).rotate?.words.length === MAX_ROTATE_WORDS;
})());
check("rotate mode defaults to fade", normalizeHeadingProps({ text: "x", rotate: { words: ["a", "b"] } }).rotate?.mode === "fade");
check("rotate mode keeps type", normalizeHeadingProps({ text: "x", rotate: { words: ["a", "b"], mode: "type" } }).rotate?.mode === "type");
check("rotate mode rejects unknown → fade", normalizeHeadingProps({ text: "x", rotate: { words: ["a"], mode: "spin" as never } }).rotate?.mode === "fade");

// --- needs-runtime gate --------------------------------------------------
check("headingNeedsTextfx false for <2 words", !headingNeedsTextfx({ text: "x", rotate: { words: ["a"] } }));
check("headingNeedsTextfx true for 2+ words", headingNeedsTextfx({ text: "x", rotate: { words: ["a", "b"] } }));
check("headingNeedsTextfx false for no rotate", !headingNeedsTextfx({ text: "x" }));

const sec = (props: HeadingWidgetProps) => ({ widgets: [{ id: "w", type: "heading", props }] });
check("sectionsNeedTextfxRuntime false for static heading", !sectionsNeedTextfxRuntime([sec({ text: "x", level: "h2" })]));
check("sectionsNeedTextfxRuntime true for rotating heading", sectionsNeedTextfxRuntime([sec({ text: "x", level: "h2", rotate: { words: ["a", "b"] } })]));
check(
  "sectionsNeedTextfxRuntime true for nested (tabs panel) rotating heading",
  sectionsNeedTextfxRuntime([
    { widgets: [{ id: "t", type: "tabs", props: { panels: [{ id: "p", sections: [sec({ text: "x", level: "h2", rotate: { words: ["a", "b"] } })] }] } }] },
  ]),
);

// --- setHeadingOptions ---------------------------------------------------
{
  const base: HeadingWidgetProps = { text: "Hello", level: "h1" };
  check("setHeadingOptions adds an eyebrow", setHeadingOptions(base, { eyebrow: "New" }).eyebrow === "New");
  check("setHeadingOptions clears an eyebrow with empty", setHeadingOptions({ ...base, eyebrow: "x" }, { eyebrow: "" }).eyebrow === undefined);
  check("setHeadingOptions preserves text/level", (() => {
    const r = setHeadingOptions(base, { highlight: "free" });
    return r.text === "Hello" && r.level === "h1" && r.highlight === "free";
  })());
  check("setHeadingOptions adds rotate", setHeadingOptions(base, { rotate: { words: ["a", "b"] } }).rotate?.words.length === 2);
  check("setHeadingOptions clears rotate when empty", setHeadingOptions({ ...base, rotate: { words: ["a"] } }, { rotate: { words: [] } }).rotate === undefined);
}

// --- render --------------------------------------------------------------
function render(props: HeadingWidgetProps): string {
  return renderToStaticMarkup(createElement(HeadingWidget, { props }));
}
check("empty heading renders nothing", render({ text: "", level: "h2" }) === "");
check("eyebrow + subtitle render", (() => {
  const html = render({ text: "Title", level: "h2", eyebrow: "Eyebrow", subtitle: "Sub" });
  return html.includes("Eyebrow") && html.includes("Title") && html.includes("Sub");
})());
check("highlight renders an accent span", render({ text: "Build", level: "h1", highlight: "fast" }).includes("--cms-color-accent"));
check("rotate SSRs the first word as the visible span text (visible JS-off)", (() => {
  const html = render({ text: "Build", level: "h1", rotate: { words: ["fast", "smart"] } });
  // First word is the rendered span text; the full list lives only in the data attr.
  return html.includes("data-textfx-rotate") && html.includes("fast</span>") && !html.includes("smart</span>");
})());
check("rotate embeds the word list for the runtime", render({ text: "Build", level: "h1", rotate: { words: ["fast", "smart"] } }).includes("data-textfx-words"));
check("heading text is escaped", render({ text: "<script>x</script>", level: "h2" }).includes("&lt;script&gt;"));
check("heading renders no raw RGL", !RGL_RE.test(render({ text: "x", level: "h2", rotate: { words: ["a", "b"] } })));

// --- runtime file --------------------------------------------------------
const runtime = readFileSync("public/runtime/textfx.js", "utf8");
check("runtime/textfx.js has no imports/require", !/\bimport\b|\brequire\(/.test(runtime));
check("runtime/textfx.js contains no RGL", !RGL_RE.test(runtime));
check("globals.css defines the typewriter caret", readFileSync("src/app/globals.css", "utf8").includes(".vc-textfx-caret"));

if (failures > 0) {
  console.error(`\n✗ ${failures} heading-utils assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ heading-utils assertions passed.");
