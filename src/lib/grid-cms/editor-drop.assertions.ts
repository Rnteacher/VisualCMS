/**
 * editor-drop.assertions — Phase C1a
 *
 * Pure assertions for pointer→grid-cell math. Run:
 *   npx tsx src/lib/grid-cms/editor-drop.assertions.ts
 */

import {
  calcGridColWidth,
  pointToGridCell,
  type GridPositionParams,
} from "./editor-drop";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("editor-drop assertions");

// Desktop-ish: 12 cols, 1200px wide, 12px margins, no padding.
const desktop: GridPositionParams = {
  containerWidth: 1200,
  cols: 12,
  rowHeight: 56,
  marginX: 12,
  marginY: 12,
  paddingX: 0,
  paddingY: 0,
};

// colWidth = (1200 - 12*11 - 0) / 12 = (1200-132)/12 = 89
check("colWidth matches RGL formula", calcGridColWidth(desktop) === 89);

// denomX = 89 + 12 = 101 ; denomY = 56 + 12 = 68
check("origin → col 1 row 1", (() => {
  const c = pointToGridCell(desktop, 0, 0, 4, 2);
  return c.col === 1 && c.row === 1;
})());
check("one column over → col 2", pointToGridCell(desktop, 101, 0, 4, 2).col === 2);
check("rounds to nearest column (just past half)", pointToGridCell(desktop, 55, 0, 4, 2).col === 2);
check("rounds down below half", pointToGridCell(desktop, 45, 0, 4, 2).col === 1);
check("one row down → row 2", pointToGridCell(desktop, 0, 68, 4, 2).row === 2);
check("two rows down → row 3", pointToGridCell(desktop, 0, 136, 4, 2).row === 3);

// Clamping: a 4-wide widget cannot start past col 9 (x max = 12-4 = 8 → col 9).
check("far-right drop clamps so widget fits (col 9 for span 4)", (() => {
  const c = pointToGridCell(desktop, 5000, 0, 4, 2);
  return c.col === 9;
})());
check("full-width widget always starts at col 1", (() => {
  const c = pointToGridCell(desktop, 5000, 0, 12, 2);
  return c.col === 1;
})());
check("negative offset clamps to col 1 / row 1", (() => {
  const c = pointToGridCell(desktop, -500, -500, 4, 2);
  return c.col === 1 && c.row === 1;
})());

// Mobile: 4 cols, 390px, 6px margins.
const mobile: GridPositionParams = {
  containerWidth: 390,
  cols: 4,
  rowHeight: 36,
  marginX: 6,
  marginY: 6,
  paddingX: 0,
  paddingY: 0,
};
// colWidth = (390 - 6*3)/4 = (390-18)/4 = 93 ; denomX = 99
check("mobile colWidth", calcGridColWidth(mobile) === 93);
check("mobile second column", pointToGridCell(mobile, 99, 0, 1, 1).col === 2);
check("mobile span-4 widget clamps to col 1", pointToGridCell(mobile, 9999, 0, 4, 1).col === 1);

// Padding is honored.
const padded: GridPositionParams = {
  containerWidth: 1212,
  cols: 12,
  rowHeight: 56,
  marginX: 12,
  marginY: 12,
  paddingX: 6,
  paddingY: 6,
};
// colWidth = (1212 - 132 - 12)/12 = 1068/12 = 89 ; same column metric, shifted origin
check("with padding, a drop at the padding edge is col 1", pointToGridCell(padded, 6, 6, 4, 2).col === 1 && pointToGridCell(padded, 6, 6, 4, 2).row === 1);

if (failures > 0) {
  console.error(`\n✗ ${failures} editor-drop assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ editor-drop assertions passed.");
