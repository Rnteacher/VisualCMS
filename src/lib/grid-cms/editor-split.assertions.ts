/**
 * editor-split.assertions — M6 split-mode divider pure math.
 * Run: npx tsx src/lib/grid-cms/editor-split.assertions.ts
 */

import {
  clampSplitRatio,
  splitRatioFromPointerX,
  snapSplitRatio,
  stepSplitRatio,
} from "./editor-split";
import { SPLIT_RATIO_MIN, SPLIT_RATIO_MAX } from "./document-model";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("editor-split (M6) assertions");

// --- clampSplitRatio --------------------------------------------------------
check("clamps below min", clampSplitRatio(10) === SPLIT_RATIO_MIN);
check("clamps above max", clampSplitRatio(95) === SPLIT_RATIO_MAX);
check("rounds to integer", clampSplitRatio(50.6) === 51);
check("NaN → 50", clampSplitRatio(NaN) === 50);

// --- splitRatioFromPointerX -------------------------------------------------
check("pointer at track start → min (clamped)", splitRatioFromPointerX(0, 0, 200) === SPLIT_RATIO_MIN);
check("pointer at mid → 50", splitRatioFromPointerX(100, 0, 200) === 50);
check("pointer at track end → max (clamped)", splitRatioFromPointerX(200, 0, 200) === SPLIT_RATIO_MAX);
check("honours a non-zero track offset", splitRatioFromPointerX(150, 50, 200) === 50);
check("a 60% position yields 60", splitRatioFromPointerX(120, 0, 200) === 60);
check("degenerate track width → 50", splitRatioFromPointerX(10, 0, 0) === 50);

// --- snapSplitRatio ---------------------------------------------------------
check("snaps to 50 when within threshold", snapSplitRatio(51) === 50 && snapSplitRatio(49) === 50);
check("keeps a continuous value when far from a tidy ratio", snapSplitRatio(55) === 55);
check("snaps to 40 near 40", snapSplitRatio(41, 2) === 40);
check("respects a custom threshold (0 → never snaps off-target)", snapSplitRatio(51, 0) === 51);
check("snapped result stays clamped", snapSplitRatio(31) === 30);

// --- stepSplitRatio ---------------------------------------------------------
check("steps up + clamps at max", stepSplitRatio(69, 1) === 70 && stepSplitRatio(SPLIT_RATIO_MAX, 5) === SPLIT_RATIO_MAX);
check("steps down + clamps at min", stepSplitRatio(31, -1) === 30 && stepSplitRatio(SPLIT_RATIO_MIN, -5) === SPLIT_RATIO_MIN);

if (failures > 0) {
  console.error(`\n✗ ${failures} editor-split assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ editor-split (M6) assertions passed.");
