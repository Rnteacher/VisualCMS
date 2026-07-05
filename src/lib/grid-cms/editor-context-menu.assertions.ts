/**
 * editor-context-menu.assertions — E5 canvas context-menu action model.
 * Run: npx tsx src/lib/grid-cms/editor-context-menu.assertions.ts
 */

import { getWidgetContextMenu, type ContextMenuAction } from "./editor-context-menu";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("editor-context-menu (E5) assertions");

function actions(type: string, isOverlay: boolean): ContextMenuAction[] {
  return getWidgetContextMenu(type, isOverlay).map((i) => i.action);
}

// --- flow text widget -------------------------------------------------------
{
  const a = actions("text", false);
  check("text(flow): editText present", a.includes("editText"));
  check("text(flow): has duplicate + delete", a.includes("duplicate") && a.includes("delete"));
  check("text(flow): offers makeOverlay, not detach", a.includes("makeOverlay") && !a.includes("detachOverlay"));
  check("text(flow): no z-order actions", !a.includes("bringForward") && !a.includes("sendBackward"));
}

// --- flow non-text widget ---------------------------------------------------
{
  const a = actions("image", false);
  check("image(flow): no editText", !a.includes("editText"));
  check("image(flow): duplicate + makeOverlay + delete", a.includes("duplicate") && a.includes("makeOverlay") && a.includes("delete"));
}

// --- overlay widget ---------------------------------------------------------
{
  const a = actions("image", true);
  check("overlay: detach + z-order actions", a.includes("detachOverlay") && a.includes("bringForward") && a.includes("sendBackward"));
  check("overlay: no makeOverlay", !a.includes("makeOverlay"));
  check("overlay: still deletable", a.includes("delete"));
}

// --- grouping + danger ------------------------------------------------------
{
  const items = getWidgetContextMenu("text", false);
  check("delete is in the last group", items.find((i) => i.action === "delete")?.group === 2);
  check("delete is danger-styled", items.find((i) => i.action === "delete")?.danger === true);
  check("editText/duplicate in group 0", items.filter((i) => i.group === 0).map((i) => i.action).join(",") === "editText,duplicate");
}

if (failures > 0) {
  console.error(`\n✗ ${failures} editor-context-menu assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ editor-context-menu (E5) assertions passed.");
