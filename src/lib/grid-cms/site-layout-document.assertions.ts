/**
 * site-layout-document.assertions — Phase M1b (page body via document renderer)
 *
 * Verifies SiteLayoutComposition renders its PAGE body through the multi-canvas
 * `GridDocumentRenderer`: a v1 layout renders as a single canvas (content
 * unchanged, no full-height chrome), and a v2 document renders its canvases as
 * full-height segments — all inside the existing header/footer composition.
 *
 * Run: npx tsx src/lib/grid-cms/site-layout-document.assertions.ts
 */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SiteLayoutComposition } from "./renderer/SiteLayoutComposition";
import type { GridSection } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("site-layout document-body assertions");

function section(id: string, widgetId: string, text: string): GridSection {
  return {
    id,
    type: "gridSection",
    settings: { maxWidth: "wide", background: "default", paddingY: "md" },
    widgets: [{ id: widgetId, type: "text", props: { text } }],
    layouts: { desktop: [{ widgetId, col: 1, row: 1, colSpan: 4, rowSpan: 1 }] },
  };
}

function render(layout: unknown): string {
  return renderToStaticMarkup(createElement(SiteLayoutComposition, { layout }));
}

// --- v1 layout: single canvas, content unchanged, no multi chrome ---------
{
  const html = render({ version: 1, sections: [section("s1", "w1", "PageBody")] });
  check("page slot present", html.includes('data-site-layout-slot="page"'));
  check("page body rendered via document wrapper", html.includes("grid-cms-document"));
  check("v1 → single canvas (no data-multi-canvas, no 100vh)", !html.includes('data-multi-canvas') && !html.includes("min-height:100vh"));
  check("v1 content still renders", html.includes("PageBody"));
  check("inner page structure preserved (grid-cms-page)", html.includes("grid-cms-page"));
}

// --- v2 document: multi-canvas full-height segments -----------------------
{
  const html = render({
    version: 2,
    canvases: [
      { id: "c1", sections: [section("s1", "w1", "First")] },
      { id: "c2", sections: [section("s2", "w2", "Second")] },
    ],
  });
  // Match only canvas SEGMENTS (className ends with a quote), not the
  // `grid-cms-canvas-indicators`/`-dot` page-navigation elements.
  check("v2 → multiple canvas segments", (html.match(/grid-cms-canvas"/g) ?? []).length === 2);
  check("v2 → full-height segments + data-multi-canvas", html.includes("min-height:100vh") && html.includes('data-multi-canvas="true"'));
  check("v2 canvases render in order", html.indexOf("First") < html.indexOf("Second"));
}

if (failures > 0) {
  console.error(`\n✗ ${failures} site-layout document-body assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ site-layout document-body assertions passed.");
