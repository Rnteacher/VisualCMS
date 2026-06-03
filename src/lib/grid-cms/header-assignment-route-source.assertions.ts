/**
 * Source-level assertions for Header assignment routes.
 *
 * These routes import server-only helpers, so this assertion checks the route
 * source text instead of importing the handlers into a pure tsx process.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";

let failures = 0;

function check(label: string, condition: boolean) {
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("header-assignment route-source assertions");

const root = process.cwd();
const routeSource = readFileSync(
  join(root, "src/app/admin/components/[componentId]/assignments/route.ts"),
  "utf8",
);
const deactivateSource = readFileSync(
  join(
    root,
    "src/app/admin/components/[componentId]/assignments/[assignmentId]/deactivate/route.ts",
  ),
  "utf8",
);
const publishSource = readFileSync(
  join(root, "src/app/admin/components/[componentId]/publish/route.ts"),
  "utf8",
);
const layoutSource = readFileSync(
  join(root, "src/app/admin/components/[componentId]/layout/route.ts"),
  "utf8",
);

check(
  "create route delegates request shape to pure Header rules",
  routeSource.includes("buildHeaderAssignmentInput"),
);
check(
  "create route validates category=header",
  routeSource.includes('result.component.category !== "header"'),
);
check(
  "create route rejects archived headers",
  routeSource.includes("result.component.isArchived"),
);
check(
  "create route requires published header before assignment",
  routeSource.includes('header.component.status !== "published"'),
);
check(
  "create route does not accept generic route_base scope directly",
  !routeSource.includes("routeBase"),
);
check(
  "create route does not accept generic content_type scope directly",
  !routeSource.includes("contentTypeId"),
);
check(
  "deactivate route scopes lookup to header slot",
  deactivateSource.includes('slot: "header"') &&
    deactivateSource.includes('item.slot === "header"'),
);
check(
  "deactivate route requires assignment to belong to the current Header",
  deactivateSource.includes("item.componentId === trimmedComponentId"),
);
check(
  "layout save route updates layout only and does not publish",
  layoutSource.includes("updateReusableComponentLayout") &&
    !layoutSource.includes("publishReusableComponent") &&
    !layoutSource.includes('status: "published"'),
);
check(
  "publish route uses existing reusable-component publish helper",
  publishSource.includes("publishReusableComponent"),
);
check(
  "publish route validates Header category through lifecycle rules",
  publishSource.includes("canPublishHeader") &&
    publishSource.includes("current.component.category"),
);
check(
  "publish route rejects archived Header workflow",
  publishSource.includes("current.component.isArchived") &&
    publishSource.includes("header_archived"),
);
check(
  "publish route returns preserved component category",
  publishSource.includes("category: result.component.category"),
);
check(
  "publish route does not mutate pages",
  !publishSource.includes(".from(\"pages\")") &&
    !publishSource.includes(".from('pages')"),
);
check(
  "publish route does not create site layout assignments",
  !publishSource.includes("createSiteLayoutAssignment") &&
    !publishSource.includes(".from(\"site_layout_assignments\").insert") &&
    !publishSource.includes(".from('site_layout_assignments').insert"),
);

if (failures > 0) {
  console.error(`\n✗ ${failures} header-assignment route assertion(s) failed.`);
  process.exit(1);
}

console.log("\n✓ header-assignment route-source assertions passed.");
