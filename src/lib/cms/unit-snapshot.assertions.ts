/**
 * unit-snapshot.assertions — E4 live unit thumbnails pure core (#12).
 * Run: npx tsx src/lib/cms/unit-snapshot.assertions.ts
 */

import {
  computeLayoutHash,
  snapshotIsStale,
  buildThumbnailDocument,
  cssVarsToRootCss,
  THUMBNAIL_RESET,
} from "./unit-snapshot";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("unit-snapshot (E4) assertions");

// --- computeLayoutHash ------------------------------------------------------
const a = { version: 1, sections: [{ id: "s", widgets: [{ id: "w", type: "text", props: { text: "Hi" } }] }] };
check("hash is deterministic across runs", computeLayoutHash(a) === computeLayoutHash(a));
check("hash is stable to object key order", computeLayoutHash({ x: 1, y: 2 }) === computeLayoutHash({ y: 2, x: 1 }));
check("different content → different hash", computeLayoutHash(a) !== computeLayoutHash({ ...a, sections: [] }));
check("hash is an 8-char hex string", /^[0-9a-f]{8}$/.test(computeLayoutHash(a)));
check("array order matters", computeLayoutHash([1, 2, 3]) !== computeLayoutHash([3, 2, 1]));
check("handles null/undefined without throwing", typeof computeLayoutHash(null) === "string" && typeof computeLayoutHash(undefined) === "string");

// --- snapshotIsStale --------------------------------------------------------
const h = computeLayoutHash(a);
check("missing cached hash → stale", snapshotIsStale(null, h) && snapshotIsStale(undefined, h));
check("different cached hash → stale", snapshotIsStale("deadbeef", h));
check("same cached hash → fresh", !snapshotIsStale(h, h));

// --- buildThumbnailDocument -------------------------------------------------
{
  const doc = buildThumbnailDocument("<p>hello</p>", ":root{--cms-color-background:#fff}");
  check("is a full HTML document", doc.startsWith("<!DOCTYPE html>") && doc.includes("</html>"));
  check("embeds the reset + tokens in a <style>", doc.includes(THUMBNAIL_RESET) && doc.includes("--cms-color-background"));
  check("inserts the body html verbatim", doc.includes("<p>hello</p>"));
  check("sets a fixed-width viewport for consistent scaling", doc.includes('content="width=1200"'));
  check("disables pointer events (non-interactive preview)", doc.includes("pointer-events:none"));
}

// --- cssVarsToRootCss -------------------------------------------------------
{
  const css = cssVarsToRootCss({ "--cms-color-primary": "#2563eb", "--cms-font-body": "Heebo", junk: "x" });
  check("wraps vars in :root { }", css.startsWith(":root{") && css.endsWith("}"));
  check("emits each --cms var as a declaration", css.includes("--cms-color-primary:#2563eb") && css.includes("--cms-font-body:Heebo"));
  check("ignores non-custom-property keys", !css.includes("junk"));
}

if (failures > 0) {
  console.error(`\n✗ ${failures} unit-snapshot assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ unit-snapshot (E4) assertions passed.");
