/**
 * static-export.assertions — Phase P2 (static HTML document + strict CSP)
 *
 * Run: npx tsx src/lib/site/static-export.assertions.ts
 *
 * Verifies the PURE document builder + the strict CSP, and — using the existing
 * SYNC renderers via renderToStaticMarkup — proves the assembled document is
 * FRAMEWORK-FREE (no Next/React hydration bytes) while still carrying content
 * and the gated vanilla runtime scripts.
 */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { buildStaticHtmlDocument, htmlEscape, STATIC_PUBLIC_CSP } from "./static-export";
import { GridDocumentRenderer } from "@/lib/grid-cms/renderer/GridDocumentRenderer";
import type { GridSection } from "@/lib/grid-cms/schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("static export (P2) assertions");

// --- htmlEscape -------------------------------------------------------------
check("escapes angle brackets + quotes + amp", htmlEscape(`<a href="x">&`) === "&lt;a href=&quot;x&quot;&gt;&amp;");

// --- buildStaticHtmlDocument ------------------------------------------------
{
  const doc = buildStaticHtmlDocument({
    title: 'Home <b>',
    description: "  desc  ",
    bodyHtml: "<main>hi</main>",
    cssHref: "/styles.css",
    canonical: "https://acme.com",
  });
  check("starts with DOCTYPE", doc.startsWith("<!DOCTYPE html>"));
  check("defaults to he/rtl", doc.includes('<html lang="he" dir="rtl">'));
  check("escapes the title", doc.includes("<title>Home &lt;b&gt;</title>"));
  check("trims + includes description meta", doc.includes('<meta name="description" content="desc">'));
  check("includes css link when given", doc.includes('<link rel="stylesheet" href="/styles.css">'));
  check("includes canonical when given", doc.includes('<link rel="canonical" href="https://acme.com">'));
  check("embeds the body", doc.includes("<main>hi</main>"));

  const bare = buildStaticHtmlDocument({ title: "T", bodyHtml: "<p>x</p>" });
  check("no css link when omitted", !bare.includes("stylesheet"));
  check("no description meta when omitted", !bare.includes('name="description"'));
}

// --- FRAMEWORK-FREE guarantee (the D1 point) --------------------------------
{
  function section(id: string, widgetId: string, type: string, props: object): GridSection {
    return {
      id,
      type: "gridSection",
      settings: { maxWidth: "wide", background: "default", paddingY: "md" },
      widgets: [{ id: widgetId, type: type as never, props: props as never }],
      layouts: { desktop: [{ widgetId, col: 1, row: 1, colSpan: 4, rowSpan: 1 }] },
    };
  }

  // A plain text page → no runtime needed.
  const plainBody = renderToStaticMarkup(
    createElement(GridDocumentRenderer, {
      document: { version: 1, sections: [section("s1", "w1", "text", { text: "Hello world" })] },
    }),
  );
  const plainDoc = buildStaticHtmlDocument({ title: "Plain", bodyHtml: plainBody });
  check("framework-free: no Next hydration payload (__next_f)", !plainDoc.includes("__next_f"));
  check("framework-free: no _next bundle scripts", !plainDoc.includes("/_next/"));
  check("framework-free: no React root marker", !plainDoc.includes("data-reactroot"));
  check("carries the page content", plainDoc.includes("Hello world"));
  check("plain page → no runtime scripts", !plainDoc.includes("/runtime/"));

  // A countdown page → exactly one gated vanilla runtime, still framework-free.
  const countdownBody = renderToStaticMarkup(
    createElement(GridDocumentRenderer, {
      document: {
        version: 1,
        sections: [section("s2", "w2", "countdown", { target: "2030-01-01T00:00", title: "" })],
      },
    }),
  );
  const countdownDoc = buildStaticHtmlDocument({ title: "CD", bodyHtml: countdownBody });
  check("interactive page loads a vanilla runtime", countdownDoc.includes("/runtime/countdown.js"));
  check("interactive page is STILL framework-free", !countdownDoc.includes("__next_f") && !countdownDoc.includes("/_next/"));
}

// --- strict CSP -------------------------------------------------------------
check("CSP default-src self", STATIC_PUBLIC_CSP.includes("default-src 'self'"));
check("CSP script-src is self-only (no unsafe-inline)", STATIC_PUBLIC_CSP.includes("script-src 'self'") && !/script-src[^;]*unsafe-inline/.test(STATIC_PUBLIC_CSP));
check("CSP forbids framing (frame-ancestors none)", STATIC_PUBLIC_CSP.includes("frame-ancestors 'none'"));
check("CSP object-src none + base-uri self", STATIC_PUBLIC_CSP.includes("object-src 'none'") && STATIC_PUBLIC_CSP.includes("base-uri 'self'"));
check("CSP allows inline styles (widgets/theme vars)", /style-src[^;]*'unsafe-inline'/.test(STATIC_PUBLIC_CSP));

if (failures > 0) {
  console.error(`\n✗ ${failures} static export assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ static export (P2) assertions passed.");
