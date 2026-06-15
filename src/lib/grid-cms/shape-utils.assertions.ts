/**
 * shape-utils.assertions — Phase W1 (shape leaf widget)
 *
 * Pure assertions for the shape normalizer + option setter. Run:
 *   npx tsx src/lib/grid-cms/shape-utils.assertions.ts
 */

import {
  normalizeShapeProps,
  setShapeOptions,
  SHAPE_KINDS,
  SHAPE_TONES,
  SHAPE_TONE_VAR,
} from "./shape-utils";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("shape-utils assertions");

// --- normalize -----------------------------------------------------------
check(
  "empty props → defaults (blob / primary / 100)",
  (() => {
    const n = normalizeShapeProps(undefined);
    return n.kind === "blob" && n.tone === "primary" && n.opacity === 100;
  })(),
);
check(
  "valid props pass through",
  (() => {
    const n = normalizeShapeProps({ kind: "star", tone: "accent", opacity: 60 });
    return n.kind === "star" && n.tone === "accent" && n.opacity === 60;
  })(),
);
check(
  "unknown kind falls back to blob",
  normalizeShapeProps({ kind: "hexagon" }).kind === "blob",
);
check(
  "unknown tone falls back to primary",
  normalizeShapeProps({ tone: "neon" }).tone === "primary",
);
check(
  "opacity clamps above 100",
  normalizeShapeProps({ opacity: 999 }).opacity === 100,
);
check(
  "opacity clamps below 0",
  normalizeShapeProps({ opacity: -50 }).opacity === 0,
);
check(
  "opacity rounds",
  normalizeShapeProps({ opacity: 42.7 }).opacity === 43,
);

// --- setShapeOptions -----------------------------------------------------
check(
  "patch updates only the given field",
  (() => {
    const next = setShapeOptions(
      { kind: "wave", tone: "muted", opacity: 80 },
      { tone: "text" },
    );
    return next.kind === "wave" && next.tone === "text" && next.opacity === 80;
  })(),
);
check(
  "patch sanitizes a bad value",
  setShapeOptions({ kind: "blob" }, { kind: "spiral" as never }).kind === "blob",
);

// --- registries / tone vars ----------------------------------------------
check("8 curated kinds", SHAPE_KINDS.length === 8);
check("4 tones", SHAPE_TONES.length === 4);
check(
  "every tone maps to a CSS variable",
  SHAPE_TONES.every((t) => SHAPE_TONE_VAR[t].startsWith("var(--cms-color-")),
);

if (failures > 0) {
  console.error(`\n✗ ${failures} shape-utils assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ shape-utils assertions passed.");
