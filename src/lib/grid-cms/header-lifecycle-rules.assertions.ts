/**
 * Pure assertions for Header lifecycle rules. Run:
 *   npx tsx src/lib/grid-cms/header-lifecycle-rules.assertions.ts
 */

import {
  canAssignHeader,
  canPublishHeader,
  isHeaderCategory,
} from "./header-lifecycle-rules";

let failures = 0;

function check(label: string, condition: boolean) {
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("header-lifecycle-rules assertions");

check("category header is recognized", isHeaderCategory("header"));
check("category Header is normalized", isHeaderCategory("Header"));
check("normal component category is not header", !isHeaderCategory("general"));

check(
  "draft Header cannot be assigned",
  !canAssignHeader({ status: "draft", isArchived: false }),
);
check(
  "published Header can be assigned",
  canAssignHeader({ status: "published", isArchived: false }),
);
check(
  "archived Header cannot be assigned even if status says published",
  !canAssignHeader({ status: "published", isArchived: true }),
);
check(
  "saved-layout draft still cannot be assigned without publish",
  !canAssignHeader({ status: "draft", isArchived: false }),
);

check(
  "draft Header can be published",
  canPublishHeader({ category: "header", status: "draft", isArchived: false }),
);
check(
  "published Header publish is idempotently allowed",
  canPublishHeader({
    category: "header",
    status: "published",
    isArchived: false,
  }),
);
check(
  "archived Header cannot be published from Header workflow",
  !canPublishHeader({
    category: "header",
    status: "archived",
    isArchived: true,
  }),
);
check(
  "normal reusable component cannot use Header publish workflow",
  !canPublishHeader({
    category: "general",
    status: "draft",
    isArchived: false,
  }),
);

if (failures > 0) {
  console.error(`\n✗ ${failures} header-lifecycle assertion(s) failed.`);
  process.exit(1);
}

console.log("\n✓ header-lifecycle-rules assertions passed.");
