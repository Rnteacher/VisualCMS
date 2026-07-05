/**
 * editor-inline-text.assertions â€” E5 inline text editing pure core.
 *
 * Run: npx tsx src/lib/grid-cms/editor-inline-text.assertions.ts
 */

import {
  getInlineTextField,
  isInlineTextEditable,
  getInlineTextValue,
  getInlineTextPresentation,
  sanitizeInlineText,
  applyInlineText,
  applyInlineTextToSection,
} from "./editor-inline-text";
import type { GridSection, WidgetInstance } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  âœ“ ${label}`);
  else {
    console.error(`  âœ— ${label}`);
    failures++;
  }
}

console.log("editor-inline-text (E5) assertions");

// --- registry ---------------------------------------------------------------
check("text is editable on `text` (multiline)", getInlineTextField("text")?.prop === "text" && getInlineTextField("text")?.multiline === true);
check("heading is editable on `text` (single-line)", getInlineTextField("heading")?.prop === "text" && getInlineTextField("heading")?.multiline === false);
check("button is editable on `label`", getInlineTextField("button")?.prop === "label");
check("badge is editable on `text` (Phase B)", getInlineTextField("badge")?.prop === "text" && getInlineTextField("badge")?.multiline === false);
check("image is NOT inline editable", !isInlineTextEditable("image") && getInlineTextField("image") === null);
check("isInlineTextEditable matches registry", isInlineTextEditable("text") && isInlineTextEditable("heading") && isInlineTextEditable("button") && isInlineTextEditable("badge"));

// --- getInlineTextValue -----------------------------------------------------
const textWidget = { id: "w1", type: "text", props: { text: "Hello" } } as unknown as WidgetInstance;
const buttonWidget = { id: "w2", type: "button", props: { label: "Click", href: "#" } } as unknown as WidgetInstance;
const imageWidget = { id: "w3", type: "image", props: { src: "/a.png", alt: "" } } as unknown as WidgetInstance;
check("reads text prop", getInlineTextValue(textWidget) === "Hello");
check("reads label prop for button", getInlineTextValue(buttonWidget) === "Click");
check("non-editable widget reads ''", getInlineTextValue(imageWidget) === "");

// --- sanitizeInlineText (multiline) ----------------------------------------
const ml = getInlineTextField("text")!;
check("multiline normalises CRLF to LF", sanitizeInlineText("a\r\nb", ml) === "a\nb");
check("multiline keeps internal newlines", sanitizeInlineText("a\nb\nc", ml) === "a\nb\nc");
check("multiline caps blank-line runs at one", sanitizeInlineText("a\n\n\n\nb", ml) === "a\n\nb");
check("multiline drops trailing spaces per line", sanitizeInlineText("a   \nb", ml) === "a\nb");
check("multiline trims leading/trailing whitespace", sanitizeInlineText("\n  hi \n\n", ml) === "hi");
check("strips control chars (NUL) but keeps tab", sanitizeInlineText("a" + String.fromCharCode(0) + "b\tc", ml) === "ab\tc");

// --- sanitizeInlineText (single-line) --------------------------------------
const sl = getInlineTextField("heading")!;
check("single-line collapses newlines to spaces", sanitizeInlineText("a\nb", sl) === "a b");
check("single-line collapses whitespace runs", sanitizeInlineText("a   b\t\tc", sl) === "a b c");
check("single-line trims ends", sanitizeInlineText("  hi  ", sl) === "hi");
check("respects maxLen cap", sanitizeInlineText("x".repeat(300), sl).length === 200);
check("non-string raw â†’ ''", sanitizeInlineText(undefined as unknown as string, sl) === "");

// --- applyInlineText --------------------------------------------------------
{
  const next = applyInlineText(textWidget, "  New value \n\n");
  check("apply updates the prop (sanitised)", (next.props as { text: string }).text === "New value");
  check("apply returns a NEW object", next !== textWidget);
  check("apply does not mutate the input", (textWidget.props as { text: string }).text === "Hello");
}
check("no-op edit returns same reference", applyInlineText(textWidget, "Hello") === textWidget);
check("non-editable widget returns same reference", applyInlineText(imageWidget, "anything") === imageWidget);
{
  const next = applyInlineText(buttonWidget, "Press");
  check("button label updates, href preserved", (next.props as { label: string; href: string }).label === "Press" && (next.props as { href: string }).href === "#");
}

// --- applyInlineTextToSection ----------------------------------------------
const section = {
  id: "s1",
  type: "gridSection",
  settings: { maxWidth: "wide", background: "default", paddingY: "md" },
  layouts: { desktop: [] },
  widgets: [textWidget, buttonWidget],
} as unknown as GridSection;
{
  const next = applyInlineTextToSection(section, "w1", "Updated");
  check("section edit updates the target widget", (next.widgets[0].props as { text: string }).text === "Updated");
  check("section edit returns a new section", next !== section);
  check("section edit leaves other widgets by reference", next.widgets[1] === buttonWidget);
}
check("unknown widget id â†’ same section reference", applyInlineTextToSection(section, "nope", "x") === section);
check("no-op section edit â†’ same reference", applyInlineTextToSection(section, "w1", "Hello") === section);

// --- getInlineTextPresentation (P2: preserve style while editing) -----------
{
  const h1 = getInlineTextPresentation({ type: "heading", props: { level: "h1", text: "T" } } as unknown as WidgetInstance);
  check("heading h1 uses the large heading class", h1.className.includes("text-4xl") && h1.className.includes("font-bold"));
  const h3 = getInlineTextPresentation({ type: "heading", props: { level: "h3", text: "T" } } as unknown as WidgetInstance);
  check("heading h3 uses the h3 class", h3.className.includes("text-2xl"));
  const hBad = getInlineTextPresentation({ type: "heading", props: {} } as unknown as WidgetInstance);
  check("heading with no level falls back to h2", hBad.className.includes("text-3xl"));
  check("heading carries a color + font style (not plain black box)",
    typeof h1.style.color === "string" && h1.style.color.includes("--cms") && typeof h1.style.fontFamily === "string");

  const txt = getInlineTextPresentation(textWidget);
  check("text uses the base body class", txt.className.includes("text-base") && txt.className.includes("leading-7"));
  const btn = getInlineTextPresentation(buttonWidget);
  check("button presentation looks like a button (bg + rounded)",
    btn.className.includes("rounded-md") && typeof btn.style.backgroundColor === "string");
  check("presentation NEVER hardcodes a white background (transparent shows the wrapper)",
    h1.style.backgroundColor === undefined && txt.style.backgroundColor === undefined);

  const badge = getInlineTextPresentation({ type: "badge", props: { text: "New" } } as unknown as WidgetInstance);
  check("badge presentation looks like a pill (rounded-full)", badge.className.includes("rounded-full"));
  check("badge presentation carries a text color", typeof badge.style.color === "string" && badge.style.color.includes("--cms"));
}

if (failures > 0) {
  console.error(`\nâœ— ${failures} editor-inline-text assertion(s) failed.`);
  process.exit(1);
}
console.log("\nâœ“ editor-inline-text (E5) assertions passed.");
