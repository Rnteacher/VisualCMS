/**
 * componentInstance-interactivity.assertions — Phase X7I-Fix
 *
 * Guards the fix that makes resolved componentInstance content interactive on
 * the public site while keeping it sealed in the visual editor.
 *
 * Root cause fixed: the public `ComponentInstanceWidget` wrapped resolved
 * content in `pointer-events: none`, which made links/buttons inside an
 * inserted design unit (Hero, etc.) un-clickable on the live site. The sealing
 * belongs ONLY to the editor frame.
 *
 * Run: npx tsx src/lib/grid-cms/componentInstance-interactivity.assertions.ts
 */

import { readFileSync } from "fs";
import { resolve } from "path";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}
function read(relPath: string): string {
  return readFileSync(resolve(process.cwd(), relPath), "utf-8");
}

// RGL marker matcher built from fragments so this guard file stays out of the
// repo's RGL full-presence scan.
const RGL_MARKER = new RegExp(
  [["react", "grid", "layout"].join("-"), "ReactGrid" + "Layout", "Width" + "Provider"].join("|"),
);

const PUBLIC_COMPONENT_INSTANCE =
  "src/lib/grid-cms/renderer/widgets/ComponentInstanceWidget.tsx";
const PUBLIC_RENDERER_FILES = [
  PUBLIC_COMPONENT_INSTANCE,
  "src/lib/grid-cms/renderer/WidgetRenderer.tsx",
  "src/lib/grid-cms/renderer/SectionRenderer.tsx",
  "src/lib/grid-cms/renderer/GridPageRenderer.tsx",
];
const EDITOR_FRAME = "src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx";

console.log("componentInstance-interactivity assertions");

// --- (1) public componentInstance must not block interaction ---------------
const ci = read(PUBLIC_COMPONENT_INSTANCE);
check(
  "public ComponentInstanceWidget does NOT set pointerEvents:none",
  !/pointerEvents\s*:\s*["']none["']/.test(ci),
);
check(
  "public ComponentInstanceWidget does NOT use the pointer-events-none class",
  !/pointer-events-none/.test(ci),
);
check(
  "public ComponentInstanceWidget renders no absolute overlay layer",
  !/absolute[^"']*inset/.test(ci),
);
check(
  "public ComponentInstanceWidget does not disable interaction via disabled attr",
  !/\bdisabled\b/.test(ci),
);

// --- (2) public renderer must not import editor-only frame components -------
const FORBIDDEN_EDITOR_IMPORTS = [
  "EditorComponentInstanceFrame",
  "GridVisualSectionEditor",
  "GridVisualEditor",
  "LockedSlotPreview",
];
for (const file of PUBLIC_RENDERER_FILES) {
  const src = read(file);
  for (const sym of FORBIDDEN_EDITOR_IMPORTS) {
    check(
      `${file.split("/").pop()} does not import ${sym}`,
      !new RegExp(`import[^;]*\\b${sym}\\b[^;]*from`).test(src),
    );
  }
  check(`${file.split("/").pop()} is RGL-free`, !RGL_MARKER.test(src));
}

// --- (3) editor frame still seals the preview + offers edit-source ---------
const editor = read(EDITOR_FRAME);
check(
  "editor frame still seals its inner preview with pointer-events-none",
  /pointer-events-none/.test(editor),
);
check(
  "editor frame still exposes the edit-source link",
  /data-editor-component-source-link/.test(editor),
);
check(
  "editor frame component is defined in the editor (not the public renderer)",
  /function\s+EditorComponentInstanceFrame\b/.test(editor),
);

if (failures > 0) {
  console.error(`\n✗ ${failures} componentInstance-interactivity assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ componentInstance-interactivity assertions passed.");
