/**
 * nested-editing-unification.assertions — Phase X7L-E
 *
 * Source-level regression guard ensuring nested Tabs/Accordion panel editing
 * uses the SAME shell panels as host editing:
 *   - the single widget palette  (`EditorLeftSidebar`)
 *   - the single properties inspector (`EditorRightInspector`)
 *
 * Nested mode must be expressed as context/capabilities passed into those two
 * components — NOT as a separate nested-only palette or inspector. The focused
 * nested CANVAS (`TabsNestedCanvas`) is allowed (it is the editing surface, not
 * a palette/inspector), but it must not render its own sidebar/inspector shell.
 *
 * Text/import check (cheap + deterministic). Run:
 *   npx tsx src/components/admin/pages/visual-editor/nested-editing-unification.assertions.ts
 */

import { readFileSync } from "fs";
import { resolve } from "path";

// Fragmented RGL marker so this file stays out of the RGL full-presence scan.
const RGL_RE = new RegExp(
  [["react", "grid", "layout"].join("-"), "ReactGrid" + "Layout", "Width" + "Provider"].join("|"),
);

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

function read(relPath: string): string {
  return readFileSync(resolve(process.cwd(), relPath), "utf-8");
}

const SINGLE_EDITOR =
  "src/components/admin/pages/visual-editor/shell/DesignUnitVisualEditor.tsx";
const NESTED_CANVAS =
  "src/components/admin/pages/visual-editor/TabsNestedEditing.tsx";
const LEFT_SIDEBAR =
  "src/components/admin/pages/visual-editor/shell/EditorLeftSidebar.tsx";
const RIGHT_INSPECTOR =
  "src/components/admin/pages/visual-editor/shell/EditorRightInspector.tsx";
const TABS_CONTENT =
  "src/components/admin/pages/inspector/widget-editors/TabsContentEditor.tsx";
const ACCORDION_CONTENT =
  "src/components/admin/pages/inspector/widget-editors/AccordionContentEditor.tsx";

const editorSrc = read(SINGLE_EDITOR);
const nestedSrc = read(NESTED_CANVAS);
const inspectorSrc = read(RIGHT_INSPECTOR);
const leftSrc = read(LEFT_SIDEBAR);

console.log("nested-editing-unification assertions (X7L-E)");

// 1/2 — single editor uses the single palette + inspector.
check(
  "DesignUnitVisualEditor imports EditorLeftSidebar (single palette)",
  /import\s*\{[^}]*\bEditorLeftSidebar\b[^}]*\}\s*from/.test(editorSrc),
);
check(
  "DesignUnitVisualEditor imports EditorRightInspector (single inspector)",
  /import\s*\{[^}]*\bEditorRightInspector\b[^}]*\}\s*from/.test(editorSrc),
);

// 3/4 — no separate nested-only palette / inspector components exist or are used.
check(
  "DesignUnitVisualEditor does NOT reference a TabsNestedPalette",
  !/TabsNestedPalette/.test(editorSrc),
);
check(
  "DesignUnitVisualEditor does NOT reference a TabsNestedInspector",
  !/TabsNestedInspector/.test(editorSrc),
);
check(
  "TabsNestedEditing does NOT define a TabsNestedPalette",
  !/function\s+TabsNestedPalette\b/.test(nestedSrc) &&
    !/TabsNestedPalette/.test(nestedSrc),
);
check(
  "TabsNestedEditing does NOT define a TabsNestedInspector",
  !/function\s+TabsNestedInspector\b/.test(nestedSrc) &&
    !/TabsNestedInspector/.test(nestedSrc),
);

// 5/6 — the nested canvas file does not render its own sidebar/inspector shell.
check(
  "TabsNestedEditing renders no <aside> sidebar/inspector shell",
  !/<aside/.test(nestedSrc),
);
check(
  "TabsNestedEditing does not import WidgetPropsEditor (no bespoke inspector)",
  !/WidgetPropsEditor/.test(nestedSrc),
);
check(
  "TabsNestedEditing does not import EditorLeftSidebar/EditorRightInspector",
  !/^import\b.*(EditorLeftSidebar|EditorRightInspector)/m.test(nestedSrc),
);
check(
  "DesignUnitVisualEditor still uses the focused TabsNestedCanvas",
  /\bTabsNestedCanvas\b/.test(editorSrc),
);

// 7 — nested mode passes restricted capabilities into the SAME palette.
check(
  "nested palette uses EditorLeftSidebar with showHostTools={false}",
  /showHostTools=\{false\}/.test(editorSrc),
);
check(
  "nested palette receives a context label",
  /paletteContextLabel=/.test(editorSrc),
);
check(
  "EditorLeftSidebar supports showHostTools + paletteContextLabel props",
  /showHostTools/.test(leftSrc) && /paletteContextLabel/.test(leftSrc),
);

// 8 — nested widget content editing flows through WidgetPropsEditor via the
// single inspector.
check(
  "EditorRightInspector renders WidgetPropsEditor (single inspector content path)",
  /\bWidgetPropsEditor\b/.test(inspectorSrc),
);
check(
  "nested inspector builds a selectedWidgetMatch for the nested widget",
  /widget:\s*selectedNestedWidget/.test(editorSrc),
);

// Nested Design/Advanced are wired through the same inspector contract.
check(
  "nested inspector wires nested style updates (Design tab)",
  /updateNestedWidgetStyle/.test(editorSrc),
);
check(
  "nested inspector wires nested advanced updates (Advanced tab)",
  /updateNestedWidgetAdvanced/.test(editorSrc),
);

// 9/10 — panel-management controls live ONLY in the content editors, not in the
// nested canvas (no duplicate add/delete/reorder panel controls).
{
  const tabsContent = read(TABS_CONTENT);
  const accordionContent = read(ACCORDION_CONTENT);
  check(
    "TabsContentEditor owns tabs panel controls (addTabsPanel)",
    /addTabsPanel/.test(tabsContent),
  );
  check(
    "AccordionContentEditor owns accordion panel controls (addAccordionPanel)",
    /addAccordionPanel/.test(accordionContent),
  );
  check(
    "nested canvas does NOT duplicate panel-management ops",
    !/addTabsPanel|removeTabsPanel|reorderTabsPanels|addAccordionPanel|removeAccordionPanel|reorderAccordionPanels/.test(
      nestedSrc,
    ),
  );
}

// 12 — RGL must not leak into any of the panel/shell files touched here.
check("DesignUnitVisualEditor has no RGL import", !RGL_RE.test(editorSrc));
check("TabsNestedEditing has no RGL import", !RGL_RE.test(nestedSrc));
check("EditorLeftSidebar has no RGL import", !RGL_RE.test(leftSrc));
check("EditorRightInspector has no RGL import", !RGL_RE.test(inspectorSrc));

if (failures > 0) {
  console.error(`\n✗ ${failures} nested-editing-unification assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ nested-editing-unification assertions passed.");
