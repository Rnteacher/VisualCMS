/**
 * editor-history.assertions — Phase E2
 *
 * Pure assertions for the editor undo/redo history. Run:
 *   npx tsx src/lib/grid-cms/editor-history.assertions.ts
 */

import {
  initHistory,
  commitHistory,
  undoHistory,
  redoHistory,
  canUndo,
  canRedo,
  COALESCE_WINDOW_MS,
} from "./editor-history";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("editor-history assertions");

// --- init ------------------------------------------------------------------
const h0 = initHistory("a");
check("init present is the seed", h0.present === "a");
check("init has no undo", !canUndo(h0));
check("init has no redo", !canRedo(h0));

// --- basic commit / undo / redo --------------------------------------------
let h = initHistory("a");
h = commitHistory(h, "b", { at: 1000 });
h = commitHistory(h, "c", { at: 2000 });
check("after two commits present is c", h.present === "c");
check("canUndo true", canUndo(h));
check("canRedo false", !canRedo(h));

h = undoHistory(h);
check("undo → b", h.present === "b");
check("undo → canRedo true", canRedo(h));
h = undoHistory(h);
check("undo → a", h.present === "a");
check("undo at bottom → canUndo false", !canUndo(h));
h = undoHistory(h);
check("undo past bottom is a no-op", h.present === "a");

h = redoHistory(h);
check("redo → b", h.present === "b");
h = redoHistory(h);
check("redo → c", h.present === "c");
h = redoHistory(h);
check("redo past top is a no-op", h.present === "c");

// --- commit clears the redo stack ------------------------------------------
let h2 = initHistory("a");
h2 = commitHistory(h2, "b", { at: 1000 });
h2 = commitHistory(h2, "c", { at: 2000 });
h2 = undoHistory(h2); // present b, future [c]
check("redo available before branching commit", canRedo(h2));
h2 = commitHistory(h2, "d", { at: 3000 });
check("commit after undo clears redo", !canRedo(h2));
check("present is d", h2.present === "d");
h2 = undoHistory(h2);
check("undo after branch returns to b (not c)", h2.present === "b");

// --- referential no-op -----------------------------------------------------
const obj = { v: 1 };
let h3 = initHistory(obj);
const before = h3;
h3 = commitHistory(h3, obj, { at: 100 });
check("committing the same reference is a no-op", h3 === before && !canUndo(h3));

// --- coalescing ------------------------------------------------------------
let hc = initHistory("");
hc = commitHistory(hc, "h", { at: 0, coalesceKey: "text:w1" });
hc = commitHistory(hc, "he", { at: 100, coalesceKey: "text:w1" });
hc = commitHistory(hc, "hel", { at: 200, coalesceKey: "text:w1" });
hc = commitHistory(hc, "hell", { at: 300, coalesceKey: "text:w1" });
hc = commitHistory(hc, "hello", { at: 400, coalesceKey: "text:w1" });
check("coalesced typing keeps present latest", hc.present === "hello");
check("coalesced typing is ONE undo step", hc.past.length === 1);
hc = undoHistory(hc);
check("undo of coalesced typing reverts to before typing", hc.present === "");

// --- coalescing breaks past the window -------------------------------------
let hw = initHistory("");
hw = commitHistory(hw, "a", { at: 0, coalesceKey: "k" });
hw = commitHistory(hw, "ab", { at: COALESCE_WINDOW_MS + 1, coalesceKey: "k" });
check("commit beyond window starts a new step", hw.past.length === 2);

// --- coalescing breaks on key change ---------------------------------------
let hk = initHistory("");
hk = commitHistory(hk, "a", { at: 0, coalesceKey: "k1" });
hk = commitHistory(hk, "b", { at: 50, coalesceKey: "k2" });
check("different coalesce key starts a new step", hk.past.length === 2);

// --- undo resets coalesce (next typing is its own step) --------------------
let hr = initHistory("");
hr = commitHistory(hr, "a", { at: 0, coalesceKey: "k" });
hr = commitHistory(hr, "ab", { at: 50, coalesceKey: "k" }); // coalesced
hr = undoHistory(hr);
hr = commitHistory(hr, "x", { at: 80, coalesceKey: "k" });
check("commit right after undo does not coalesce into the undone group", hr.past.length === 1 && hr.present === "x");

// --- depth limit -----------------------------------------------------------
let hl = initHistory(0);
for (let i = 1; i <= 10; i++) {
  hl = commitHistory(hl, i, { at: i * 10_000, limit: 5 });
}
check("past is capped at the limit", hl.past.length === 5);
check("present is the latest", hl.present === 10);
// Oldest retained undo target is value 5 (snapshots 0..4 dropped).
let walk = hl;
while (canUndo(walk)) walk = undoHistory(walk);
check("undo to the bottom reaches the oldest retained snapshot", walk.present === 5);

// --- purity ----------------------------------------------------------------
const snap = initHistory("a");
const snapCopyPast = snap.past;
commitHistory(snap, "b", { at: 1 });
check("commit does not mutate the input state", snap.present === "a" && snap.past === snapCopyPast);

if (failures > 0) {
  console.error(`\n✗ ${failures} editor-history assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ editor-history assertions passed.");
