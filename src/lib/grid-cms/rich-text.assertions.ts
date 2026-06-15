/**
 * rich-text.assertions — Rich Text v2 (structured model + safe emitter)
 *
 * Run: npx tsx src/lib/grid-cms/rich-text.assertions.ts
 */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  normalizeRichTextBlocks,
  renderRichTextHtml,
  escapeHtml,
  hasRichTextBlocks,
  deepCloneRichTextProps,
  setRichTextBlockText,
  MAX_RICH_TEXT_BLOCKS,
  type RichTextBlock,
} from "./rich-text-utils";
import { RichTextWidget } from "./renderer/widgets/RichTextWidget";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("rich text v2 assertions");

// --- escapeHtml -------------------------------------------------------------
check("escapes the dangerous characters", escapeHtml(`<script>&"'`) === "&lt;script&gt;&amp;&quot;&#39;");

// --- emitter: allowlisted tags ----------------------------------------------
check("paragraph → <p>", renderRichTextHtml([{ type: "paragraph", runs: [{ text: "Hi" }] }]) === "<p>Hi</p>");
check("h2/h3 → headings", renderRichTextHtml([{ type: "h2", runs: [{ text: "T" }] }, { type: "h3", runs: [{ text: "S" }] }]) === "<h2>T</h2><h3>S</h3>");
check("quote → <blockquote>", renderRichTextHtml([{ type: "quote", runs: [{ text: "q" }] }]) === "<blockquote>q</blockquote>");
check("bold/italic → strong/em", renderRichTextHtml([{ type: "paragraph", runs: [{ text: "x", bold: true, italic: true }] }]) === "<p><em><strong>x</strong></em></p>");
check("list → ul/li", renderRichTextHtml([{ type: "ul", items: [[{ text: "a" }], [{ text: "b" }]] }]) === "<ul><li>a</li><li>b</li></ul>");
check("ordered list → ol/li", renderRichTextHtml([{ type: "ol", items: [[{ text: "1" }]] }]) === "<ol><li>1</li></ol>");

// --- emitter: SAFE BY CONSTRUCTION (the whole point of v2) -------------------
{
  const evil = renderRichTextHtml([
    { type: "paragraph", runs: [{ text: `<script>alert(1)</script>` }] },
    { type: "paragraph", runs: [{ text: `<img src=x onerror=alert(1)>` }] },
  ]);
  check("text is HTML-escaped (no raw <script>)", !evil.includes("<script>") && evil.includes("&lt;script&gt;"));
  // The <img onerror> is escaped to harmless text (&lt;img…); no RAW tag emitted.
  check("no raw <img> tag passes through (escaped instead)", !evil.includes("<img") && evil.includes("&lt;img"));

  const jsLink = renderRichTextHtml([{ type: "paragraph", runs: [{ text: "x", href: "javascript:alert(1)" }] }]);
  check("javascript: href is dropped (no <a>)", !jsLink.includes("<a "));
  const safeLink = renderRichTextHtml([{ type: "paragraph", runs: [{ text: "x", href: "https://ok.test" }] }]);
  check("safe http href becomes an <a> with rel", safeLink.includes('<a href="https://ok.test" rel="noopener noreferrer">x</a>'));
  const relLink = renderRichTextHtml([{ type: "paragraph", runs: [{ text: "x", href: "/about" }] }]);
  check("relative href is allowed without external rel", relLink.includes('<a href="/about">x</a>') && !relLink.includes("noopener"));

  // The emitter must only ever contain allowlisted tags.
  const all = renderRichTextHtml([
    { type: "h2", runs: [{ text: "h", bold: true }] },
    { type: "paragraph", runs: [{ text: "p", italic: true, href: "https://x.test" }] },
    { type: "ul", items: [[{ text: "i" }]] },
  ]);
  const tags = (all.match(/<\/?([a-z0-9]+)/g) ?? []).map((m) => m.replace(/<\/?/, ""));
  const allowed = new Set(["p", "h2", "h3", "blockquote", "ul", "ol", "li", "strong", "em", "a"]);
  check("emitter only produces allowlisted tags", tags.every((tg) => allowed.has(tg)));
}

// --- normalize --------------------------------------------------------------
{
  const norm = normalizeRichTextBlocks([
    { type: "paragraph", runs: [{ text: "ok", bold: true, href: "javascript:bad" }] },
    { type: "bogus", runs: [{ text: "drop" }] },
    { type: "ul", items: [[{ text: "li" }]] },
    "not-an-object",
  ]);
  check("normalize drops unknown block types + non-objects", norm.length === 2);
  check("normalize sanitises the run href (drops javascript:)", (norm[0] as { runs: { href?: string }[] }).runs[0].href === undefined);
  check("normalize keeps bold", (norm[0] as { runs: { bold?: boolean }[] }).runs[0].bold === true);
  check("normalize caps block count", normalizeRichTextBlocks(Array.from({ length: 200 }, () => ({ type: "paragraph", runs: [{ text: "x" }] }))).length === MAX_RICH_TEXT_BLOCKS);
  check("hasRichTextBlocks true for content, false for empty", hasRichTextBlocks([{ type: "paragraph", runs: [{ text: "x" }] }]) && !hasRichTextBlocks([]) && !hasRichTextBlocks(undefined));
}

// --- renderer: v2 blocks win, v1 html is the fallback -----------------------
{
  const v2 = renderToStaticMarkup(createElement(RichTextWidget, { props: { blocks: [{ type: "paragraph", runs: [{ text: "Block" }] }] as RichTextBlock[] } }));
  check("renderer emits v2 block content", v2.includes("<p>Block</p>"));
  check("renderer v2 escapes evil text", !renderToStaticMarkup(createElement(RichTextWidget, { props: { blocks: [{ type: "paragraph", runs: [{ text: "<script>x</script>" }] }] as RichTextBlock[] } })).includes("<script>x"));

  const v1 = renderToStaticMarkup(createElement(RichTextWidget, { props: { html: "<p>Legacy</p>" } }));
  check("renderer falls back to legacy html when no blocks", v1.includes("<p>Legacy</p>"));
  const both = renderToStaticMarkup(createElement(RichTextWidget, { props: { html: "<p>Legacy</p>", blocks: [{ type: "paragraph", runs: [{ text: "New" }] }] as RichTextBlock[] } }));
  check("blocks take precedence over legacy html", both.includes("New") && !both.includes("Legacy"));
  check("empty rich text renders nothing", renderToStaticMarkup(createElement(RichTextWidget, { props: {} })) === "");
}

// --- editor ops + deep clone ------------------------------------------------
{
  const start: RichTextBlock[] = [{ type: "paragraph", runs: [{ text: "orig" }] }];
  const edited = setRichTextBlockText(start, 0, "changed");
  check("setRichTextBlockText is immutable (input unchanged)", (start[0] as { runs: { text: string }[] }).runs[0].text === "orig" && (edited[0] as { runs: { text: string }[] }).runs[0].text === "changed");

  const cloned = deepCloneRichTextProps({ blocks: start });
  const clonedBlocks = cloned.blocks!;
  const mutated = setRichTextBlockText(clonedBlocks, 0, "clone-edit");
  check("deep clone is independent (editing the clone doesn't touch the source)", (start[0] as { runs: { text: string }[] }).runs[0].text === "orig" && (mutated[0] as { runs: { text: string }[] }).runs[0].text === "clone-edit");
  check("deep clone preserves legacy html", deepCloneRichTextProps({ html: "<p>x</p>" }).html === "<p>x</p>");
}

if (failures > 0) {
  console.error(`\n✗ ${failures} rich text assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ rich text v2 assertions passed.");
