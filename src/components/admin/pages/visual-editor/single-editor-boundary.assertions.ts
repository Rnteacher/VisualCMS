/**
 * single-editor-boundary.assertions — Phase X5.11
 *
 * Source-level regression guard for the "one editor" invariant. Both the page
 * route adapter (VisualPageEditorShell) and the component route adapter
 * (ComponentEditorShell) must render through the SINGLE editor component
 * (DesignUnitVisualEditor) and must NOT assemble their own editor chrome by
 * importing the shell sub-components or the editor state hook directly.
 *
 * This is a text/import check (not a runtime render check) so it is cheap and
 * deterministic. Run: npx tsx src/components/admin/pages/visual-editor/single-editor-boundary.assertions.ts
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

const PAGE_ADAPTER =
  "src/components/admin/pages/visual-editor/VisualPageEditorShell.tsx";
const COMPONENT_ADAPTER =
  "src/components/admin/components/ComponentEditorShell.tsx";
const SINGLE_EDITOR =
  "src/components/admin/pages/visual-editor/shell/DesignUnitVisualEditor.tsx";
const CANVAS_SECTION_EDITOR =
  "src/components/admin/pages/visual-editor/GridVisualSectionEditor.tsx";

// Editor sub-components that only the single editor (DesignUnitVisualEditor) may
// own. An adapter importing any of these means it is assembling its own editor.
const FORBIDDEN_IN_ADAPTERS = [
  "EditorTopBar",
  "EditorLeftSidebar",
  "EditorRightInspector",
  "EditorSectionsDock",
  "DesignUnitEditorShell",
  "GridVisualEditor",
  "usePageEditorState",
];

function assertAdapterIsThin(label: string, relPath: string) {
  const src = read(relPath);
  // Must render through the single editor.
  check(
    `${label} imports the single DesignUnitVisualEditor`,
    /import\s*\{[^}]*\bDesignUnitVisualEditor\b[^}]*\}\s*from/.test(src),
  );
  // Must NOT import any editor sub-component / state hook (allow type-only
  // imports of config types, which come from design-unit-editor-context).
  for (const symbol of FORBIDDEN_IN_ADAPTERS) {
    const importsSymbol = new RegExp(
      `import\\s+(?!type\\b)[^;]*\\b${symbol}\\b[^;]*from`,
    ).test(src);
    check(`${label} does NOT import ${symbol}`, !importsSymbol);
  }
}

console.log("single-editor-boundary assertions");

assertAdapterIsThin("VisualPageEditorShell", PAGE_ADAPTER);
assertAdapterIsThin("ComponentEditorShell", COMPONENT_ADAPTER);

// The single editor must actually own the full assembly.
const editorSrc = read(SINGLE_EDITOR);
for (const symbol of [
  "EditorTopBar",
  "EditorLeftSidebar",
  "EditorRightInspector",
  "EditorSectionsDock",
  "DesignUnitEditorShell",
  "GridVisualEditor",
  "usePageEditorState",
]) {
  check(
    `DesignUnitVisualEditor owns ${symbol}`,
    new RegExp(`\\b${symbol}\\b`).test(editorSrc),
  );
}

// There must be exactly ONE componentInstance editor frame definition, and it
// lives in the shared canvas section editor.
const canvasSrc = read(CANVAS_SECTION_EDITOR);
check(
  "EditorComponentInstanceFrame is defined in the shared canvas section editor",
  /function\s+EditorComponentInstanceFrame\b/.test(canvasSrc),
);
const frameDefinitions = [
  PAGE_ADAPTER,
  COMPONENT_ADAPTER,
  SINGLE_EDITOR,
].filter((p) => /function\s+EditorComponentInstanceFrame\b/.test(read(p)));
check(
  "no duplicate componentInstance editor frame in adapters or single editor",
  frameDefinitions.length === 0,
);

if (failures > 0) {
  console.error(`\n✗ ${failures} single-editor-boundary assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ single-editor-boundary assertions passed.");
