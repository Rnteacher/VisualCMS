/**
 * Assertion tests for component-instance-ids.ts pure helper.
 *
 * Run with:
 *   npx tsx src/lib/grid-cms/component-instance-ids.assertions.ts
 *
 * Exit code 0 = all passed. Exit code 1 = at least one failure.
 * No external test framework required.
 */

import { collectReusableComponentIds } from "./component-instance-ids";
import type { GridPageLayout } from "./schema";

// ---------------------------------------------------------------------------
// Assertion helpers
// ---------------------------------------------------------------------------

let passed = 0;
let failed = 0;

function assert(label: string, condition: boolean): void {
  if (condition) {
    console.log(`  ✓  ${label}`);
    passed++;
  } else {
    console.error(`  ✗  ${label}`);
    failed++;
  }
}

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const placement = (widgetId: string) => ({
  widgetId,
  col: 1, row: 1, colSpan: 12, rowSpan: 4,
});

const makeLayout = (widgets: Array<{ id: string; type: string; props: Record<string, unknown> }>): GridPageLayout => ({
  version: 1,
  sections: [
    {
      id: "sec-1",
      type: "gridSection",
      settings: { maxWidth: "normal", background: "default", paddingY: "lg" },
      layouts: {
        desktop: widgets.map((w) => placement(w.id)),
        tablet: widgets.map((w) => placement(w.id)),
        mobile: widgets.map((w) => placement(w.id)),
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      widgets: widgets as any,
    },
  ],
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

console.log("\ncollectReusableComponentIds");

// 1. Empty layout → empty array
{
  const layout: GridPageLayout = { version: 1, sections: [] };
  const ids = collectReusableComponentIds(layout);
  assert("empty layout → empty array", ids.length === 0);
}

// 2. Layout with no componentInstance widgets → empty
{
  const layout = makeLayout([
    { id: "w1", type: "heading", props: { text: "Hi", level: "h1" } },
    { id: "w2", type: "text", props: { text: "Body" } },
  ]);
  const ids = collectReusableComponentIds(layout);
  assert("no componentInstance → empty", ids.length === 0);
}

// 3. One componentInstance with a componentId → returned
{
  const layout = makeLayout([
    { id: "w1", type: "componentInstance", props: { componentId: "abc-123", label: "CTA" } },
  ]);
  const ids = collectReusableComponentIds(layout);
  assert("one componentInstance → [componentId]", ids.length === 1 && ids[0] === "abc-123");
}

// 4. componentInstance with empty componentId → excluded
{
  const layout = makeLayout([
    { id: "w1", type: "componentInstance", props: { componentId: "", label: "CTA" } },
  ]);
  const ids = collectReusableComponentIds(layout);
  assert("empty componentId → excluded", ids.length === 0);
}

// 5. componentInstance with whitespace-only componentId → excluded
{
  const layout = makeLayout([
    { id: "w1", type: "componentInstance", props: { componentId: "   ", label: "CTA" } },
  ]);
  const ids = collectReusableComponentIds(layout);
  assert("whitespace componentId → excluded", ids.length === 0);
}

// 6. componentInstance with no componentId → excluded
{
  const layout = makeLayout([
    { id: "w1", type: "componentInstance", props: { label: "CTA" } },
  ]);
  const ids = collectReusableComponentIds(layout);
  assert("missing componentId → excluded", ids.length === 0);
}

// 7. Two componentInstances with same componentId → deduplicated to 1
{
  const layout = makeLayout([
    { id: "w1", type: "componentInstance", props: { componentId: "shared-id" } },
    { id: "w2", type: "componentInstance", props: { componentId: "shared-id" } },
  ]);
  const ids = collectReusableComponentIds(layout);
  assert("duplicate componentIds → deduplicated to 1", ids.length === 1 && ids[0] === "shared-id");
}

// 8. Two componentInstances with different componentIds → both returned
{
  const layout = makeLayout([
    { id: "w1", type: "componentInstance", props: { componentId: "id-a" } },
    { id: "w2", type: "componentInstance", props: { componentId: "id-b" } },
  ]);
  const ids = collectReusableComponentIds(layout);
  assert("two different componentIds → 2 results", ids.length === 2);
  assert("id-a in results", ids.includes("id-a"));
  assert("id-b in results", ids.includes("id-b"));
}

// 9. Mixed widgets — only componentInstance IDs collected
{
  const layout = makeLayout([
    { id: "w1", type: "heading", props: { text: "Hi", level: "h2" } },
    { id: "w2", type: "componentInstance", props: { componentId: "cmp-1" } },
    { id: "w3", type: "text", props: { text: "Body" } },
    { id: "w4", type: "componentInstance", props: { componentId: "cmp-2" } },
  ]);
  const ids = collectReusableComponentIds(layout);
  assert("mixed widgets → only componentInstance IDs", ids.length === 2);
  assert("cmp-1 in results", ids.includes("cmp-1"));
  assert("cmp-2 in results", ids.includes("cmp-2"));
}

// 10. componentId with leading/trailing whitespace → trimmed ID returned
{
  const layout = makeLayout([
    { id: "w1", type: "componentInstance", props: { componentId: "  trimmed-id  " } },
  ]);
  const ids = collectReusableComponentIds(layout);
  assert("componentId trimmed before return", ids[0] === "trimmed-id");
}

// 11. Multiple sections — componentInstances across sections collected
{
  const fullLayout: GridPageLayout = {
    version: 1,
    sections: [
      {
        id: "s1",
        type: "gridSection",
        settings: { maxWidth: "normal", background: "default", paddingY: "lg" },
        layouts: {
          desktop: [placement("w1")],
          tablet: [placement("w1")],
          mobile: [placement("w1")],
        },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        widgets: [{ id: "w1", type: "componentInstance", props: { componentId: "sec1-cmp" } } as any],
      },
      {
        id: "s2",
        type: "gridSection",
        settings: { maxWidth: "normal", background: "muted", paddingY: "md" },
        layouts: {
          desktop: [placement("w2")],
          tablet: [placement("w2")],
          mobile: [placement("w2")],
        },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        widgets: [{ id: "w2", type: "componentInstance", props: { componentId: "sec2-cmp" } } as any],
      },
    ],
  };
  const ids = collectReusableComponentIds(fullLayout);
  assert("multi-section: 2 IDs collected", ids.length === 2);
  assert("sec1-cmp in results", ids.includes("sec1-cmp"));
  assert("sec2-cmp in results", ids.includes("sec2-cmp"));
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

console.log(`\n${passed + failed} assertions: ${passed} passed, ${failed} failed.\n`);
if (failed > 0) process.exit(1);
