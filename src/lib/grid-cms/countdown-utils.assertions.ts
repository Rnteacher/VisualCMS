/**
 * countdown-utils.assertions — Phase W2 (countdown widget)
 *
 * Pure assertions for the time-remaining breakdown + normalizer. Run:
 *   npx tsx src/lib/grid-cms/countdown-utils.assertions.ts
 */

import {
  computeCountdown,
  normalizeCountdownProps,
  padCountdownUnit,
} from "./countdown-utils";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("countdown-utils assertions");

const DAY = 86_400_000;
const HOUR = 3_600_000;
const MIN = 60_000;
const SEC = 1_000;
const now = Date.parse("2026-06-12T00:00:00Z");

// --- computeCountdown ----------------------------------------------------
check(
  "exact composite remaining (2d 3h 4m 5s)",
  (() => {
    const c = computeCountdown(now + 2 * DAY + 3 * HOUR + 4 * MIN + 5 * SEC, now);
    return (
      c.days === 2 && c.hours === 3 && c.minutes === 4 && c.seconds === 5 && !c.ended
    );
  })(),
);
check(
  "less than a minute → only seconds",
  (() => {
    const c = computeCountdown(now + 45 * SEC, now);
    return c.days === 0 && c.hours === 0 && c.minutes === 0 && c.seconds === 45;
  })(),
);
check(
  "exactly the target → ended, all zero",
  (() => {
    const c = computeCountdown(now, now);
    return c.ended && c.days === 0 && c.seconds === 0;
  })(),
);
check(
  "past target → ended, clamped to zero",
  (() => {
    const c = computeCountdown(now - 5 * DAY, now);
    return c.ended && c.days === 0 && c.hours === 0;
  })(),
);
check(
  "non-finite target → ended",
  computeCountdown(Number.NaN, now).ended,
);
check(
  "seconds floor (not round) under a second of fuzz",
  computeCountdown(now + 1500, now).seconds === 1,
);

// --- padCountdownUnit ----------------------------------------------------
check("pads single digit", padCountdownUnit(3) === "03");
check("keeps two digits", padCountdownUnit(42) === "42");
check("clamps negative to 00", padCountdownUnit(-5) === "00");

// --- normalize -----------------------------------------------------------
check(
  "valid ISO target parses to ms",
  (() => {
    const n = normalizeCountdownProps({ target: "2026-12-31T23:59:00Z" });
    return n.target === "2026-12-31T23:59:00Z" && n.targetMs === Date.parse("2026-12-31T23:59:00Z");
  })(),
);
check(
  "invalid target → null",
  (() => {
    const n = normalizeCountdownProps({ target: "soon" });
    return n.target === null && n.targetMs === null;
  })(),
);
check("missing target → null", normalizeCountdownProps({}).targetMs === null);
check(
  "title/endedText coerced to strings",
  (() => {
    const n = normalizeCountdownProps({ title: "  Launch  ", endedText: 5 as unknown as string });
    return n.title === "Launch" && n.endedText === "";
  })(),
);

if (failures > 0) {
  console.error(`\n✗ ${failures} countdown-utils assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ countdown-utils assertions passed.");
