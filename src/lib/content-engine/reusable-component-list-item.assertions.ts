/**
 * Package-free assertions for reusable component list projection.
 *
 * Run with:
 *   npx tsx src/lib/content-engine/reusable-component-list-item.assertions.ts
 */

import {
  getReusableComponentListMetadata,
  projectReusableComponentListItem,
} from "./reusable-component-list-item";
import type { ReusableComponent } from "./reusable-component-db-types";
import type { GridSection } from "@/lib/grid-cms/schema";

let passed = 0;
let failed = 0;

function assert(label: string, condition: boolean): void {
  if (condition) {
    console.log(`  ok  ${label}`);
    passed++;
  } else {
    console.error(`  fail  ${label}`);
    failed++;
  }
}

const section: GridSection = {
  id: "section-1",
  type: "gridSection",
  settings: { maxWidth: "normal", background: "default", paddingY: "lg" },
  layouts: {
    desktop: [{ widgetId: "heading-1", col: 1, row: 1, colSpan: 12, rowSpan: 2 }],
    tablet: [{ widgetId: "heading-1", col: 1, row: 1, colSpan: 8, rowSpan: 2 }],
    mobile: [{ widgetId: "heading-1", col: 1, row: 1, colSpan: 4, rowSpan: 2 }],
  },
  widgets: [
    { id: "heading-1", type: "heading", props: { text: "Heading", level: "h2" } },
    {
      id: "image-1",
      type: "image",
      props: {
        src: "/example.jpg",
        alt: "Example",
        caption: null,
        aspectRatio: "auto",
        objectFit: "cover",
      },
    },
  ],
};

const component: ReusableComponent = {
  id: "component-1",
  siteId: "site-1",
  name: "Reusable CTA",
  category: "cta",
  layoutJson: [section],
  status: "published",
  version: 3,
  isArchived: false,
  createdAt: "2026-06-02T00:00:00Z",
  updatedAt: "2026-06-02T00:00:00Z",
};

console.log("\nreusable component list projection");

{
  const item = projectReusableComponentListItem(component);
  const keys = Object.keys(item).sort();

  assert("safe projection includes id/name/category/status/version", item.id === component.id && item.version === 3);
  assert("safe projection includes section count", item.sectionCount === 1);
  assert("safe projection includes widget count", item.widgetCount === 2);
  assert("firstWidgetTypes is an array", Array.isArray(item.firstWidgetTypes));
  assert("firstWidgetTypes keeps widget type order", item.firstWidgetTypes.join(",") === "heading,image");
  assert("does not expose layoutJson", !keys.includes("layoutJson"));
  assert("does not expose layout_json", !keys.includes("layout_json"));
  assert("does not expose widget props/content", !JSON.stringify(item).includes("Example"));
}

{
  const metadata = getReusableComponentListMetadata(undefined);
  assert("missing layout metadata returns zero sections", metadata.sectionCount === 0);
  assert("missing layout metadata returns zero widgets", metadata.widgetCount === 0);
  assert("missing layout metadata still returns firstWidgetTypes array", Array.isArray(metadata.firstWidgetTypes));
}

{
  const metadata = getReusableComponentListMetadata([null, { widgets: "bad" }]);
  assert("malformed section entries do not throw", metadata.sectionCount === 2);
  assert("malformed section entries return zero widgets", metadata.widgetCount === 0);
}

console.log(`\n${passed + failed} assertions: ${passed} passed, ${failed} failed.\n`);
if (failed > 0) process.exit(1);
