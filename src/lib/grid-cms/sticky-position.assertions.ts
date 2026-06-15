/**
 * sticky-position.assertions — Phase C3
 *
 * Pure assertions for sticky CSS resolution + the advanced normalizer/validator
 * round-trip for `advanced.sticky`. Run:
 *   npx tsx src/lib/grid-cms/sticky-position.assertions.ts
 */

import type { DesignAdvanced } from "./design-style";
import {
  normalizeDesignAdvanced,
  validateDesignAdvanced,
} from "./design-style";
import {
  isStickyWidget,
  resolveStickyStyle,
  STICKY_BASE_Z_INDEX,
  STICKY_OFFSET_REM,
} from "./sticky-position";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("sticky-position assertions");

// --- resolveStickyStyle --------------------------------------------------
check("no advanced → not sticky", resolveStickyStyle(undefined) === undefined);
check("advanced without sticky → not sticky", resolveStickyStyle({}) === undefined);
check(
  "section mode, default offset → sticky top 0rem",
  (() => {
    const s = resolveStickyStyle({ sticky: { mode: "section" } });
    return s?.position === "sticky" && s?.top === "0rem";
  })(),
);
check(
  "section mode, md offset → sticky top 1rem",
  (() => {
    const s = resolveStickyStyle({ sticky: { mode: "section", offset: "md" } });
    return s?.position === "sticky" && s?.top === "1rem";
  })(),
);
check("lg offset maps to 2rem", STICKY_OFFSET_REM.lg === 2);
check("none offset maps to 0rem", STICKY_OFFSET_REM.none === 0);

check("isStickyWidget true for section mode", isStickyWidget({ sticky: { mode: "section" } }));
check("isStickyWidget false for undefined", !isStickyWidget(undefined));

check("sticky base z sits below overlay base (10) and above flow", STICKY_BASE_Z_INDEX > 0 && STICKY_BASE_Z_INDEX < 10);

// --- normalizeDesignAdvanced round-trip ----------------------------------
check(
  "normalizes a valid section/md sticky",
  (() => {
    const n = normalizeDesignAdvanced({ sticky: { mode: "section", offset: "md" } });
    return n?.sticky?.mode === "section" && n?.sticky?.offset === "md";
  })(),
);
check(
  "drops sticky with an unknown mode (mode required)",
  (() => {
    const n = normalizeDesignAdvanced({ sticky: { mode: "page" } });
    return n === undefined || n.sticky === undefined;
  })(),
);
check(
  "drops an unknown offset but keeps the valid mode",
  (() => {
    const n = normalizeDesignAdvanced({ sticky: { mode: "section", offset: "huge" } });
    return n?.sticky?.mode === "section" && n?.sticky?.offset === undefined;
  })(),
);
check(
  "sticky coexists with stacking + visibility",
  (() => {
    const input: unknown = {
      sticky: { mode: "section", offset: "sm" },
      stacking: { zIndex: 3 },
      visibility: { hideMobile: true },
    };
    const n = normalizeDesignAdvanced(input);
    return (
      n?.sticky?.offset === "sm" &&
      n?.stacking?.zIndex === 3 &&
      n?.visibility?.hideMobile === true
    );
  })(),
);

// --- validateDesignAdvanced ----------------------------------------------
const valid: DesignAdvanced = { sticky: { mode: "section", offset: "lg" } };
check("validator accepts a valid sticky", validateDesignAdvanced(valid).ok);
check(
  "validator rejects an unknown sticky key",
  !validateDesignAdvanced({ sticky: { mode: "section", bogus: 1 } }).ok,
);
check(
  "validator rejects an invalid mode",
  !validateDesignAdvanced({ sticky: { mode: "page" } }).ok,
);
check(
  "validator rejects an invalid offset",
  !validateDesignAdvanced({ sticky: { mode: "section", offset: "xxl" } }).ok,
);

if (failures > 0) {
  console.error(`\n✗ ${failures} sticky-position assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ sticky-position assertions passed.");
