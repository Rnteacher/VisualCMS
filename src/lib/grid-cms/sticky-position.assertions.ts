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
  getStickyUntilDataAttributes,
  getStickyPageDataAttributes,
  hasUntilSticky,
  hasPageSticky,
  hasRuntimeSticky,
  isStickyWidget,
  resolveStickyStyle,
  sectionsNeedStickyRuntime,
  STICKY_BASE_Z_INDEX,
  STICKY_OFFSET_REM,
} from "./sticky-position";
import { readFileSync } from "node:fs";
import type { GridSection } from "./schema";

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
    const n = normalizeDesignAdvanced({ sticky: { mode: "floating" } });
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
  !validateDesignAdvanced({ sticky: { mode: "floating" } }).ok,
);
check(
  "validator rejects an invalid offset",
  !validateDesignAdvanced({ sticky: { mode: "section", offset: "xxl" } }).ok,
);

// --- M1 `until` sticky -----------------------------------------------------
{
  // until emits NO inline sticky CSS (JS-off ⇒ plain flow) — runtime-driven.
  check("until mode → no inline sticky style (runtime-driven)", resolveStickyStyle({ sticky: { mode: "until", untilId: "footer" } }) === undefined);
  check("isStickyWidget true for until (z-index decision)", isStickyWidget({ sticky: { mode: "until", untilId: "footer" } }));
  check("hasUntilSticky true only for until + untilId", hasUntilSticky({ sticky: { mode: "until", untilId: "footer" } }) && !hasUntilSticky({ sticky: { mode: "section" } }) && !hasUntilSticky(undefined));

  // data attributes for the runtime.
  const data = getStickyUntilDataAttributes({ sticky: { mode: "until", untilId: "footer", offset: "md" } });
  check("until emits data-sticky-until + data-sticky-offset(rem)", data?.["data-sticky-until"] === "footer" && data?.["data-sticky-offset"] === "1");
  check("section emits no until data", getStickyUntilDataAttributes({ sticky: { mode: "section" } }) === undefined);

  // normalize: until requires a sentinel id; sanitizes it; drops without one.
  check("normalize keeps until + sanitised untilId", (() => {
    const n = normalizeDesignAdvanced({ sticky: { mode: "until", untilId: "My Footer!" } });
    return n?.sticky?.mode === "until" && n?.sticky?.untilId === "my-footer";
  })());
  check("normalize drops until without an untilId", (() => {
    const n = normalizeDesignAdvanced({ sticky: { mode: "until" } });
    return n === undefined || n.sticky === undefined;
  })());

  // validate: until requires untilId; other modes reject untilId.
  check("validate accepts until + untilId", validateDesignAdvanced({ sticky: { mode: "until", untilId: "footer" } }).ok);
  check("validate rejects until without untilId", !validateDesignAdvanced({ sticky: { mode: "until" } }).ok);
  check("validate rejects untilId on a section sticky", !validateDesignAdvanced({ sticky: { mode: "section", untilId: "footer" } }).ok);

  // runtime gate (top-level + nested) + zero-JS otherwise.
  function sec(widgets: GridSection["widgets"]): GridSection {
    return { id: "s", type: "gridSection", settings: { maxWidth: "wide", background: "default", paddingY: "md" }, widgets, layouts: {} };
  }
  check("sectionsNeedStickyRuntime true for an until widget", sectionsNeedStickyRuntime([sec([{ id: "w", type: "text", props: { text: "x" }, advanced: { sticky: { mode: "until", untilId: "footer" } } }])]));
  check("sectionsNeedStickyRuntime false for section-sticky / none", !sectionsNeedStickyRuntime([sec([{ id: "w", type: "text", props: { text: "x" }, advanced: { sticky: { mode: "section" } } }])]) && !sectionsNeedStickyRuntime([sec([{ id: "w", type: "text", props: { text: "x" } }])]));
  check("sectionsNeedStickyRuntime scans nested container panels", sectionsNeedStickyRuntime([
    sec([{ id: "t", type: "tabs", props: { panels: [{ id: "p", title: "P", sections: [sec([{ id: "nw", type: "text", props: { text: "y" }, advanced: { sticky: { mode: "until", untilId: "footer" } } }])] }] } }]),
  ]));

  // runtime contract.
  const runtime = readFileSync("public/runtime/sticky.js", "utf8");
  check("sticky.js import-free + reduced-motion guard", !/\bimport\b|\brequire\(/.test(runtime) && runtime.includes("prefers-reduced-motion"));
  check("sticky.js reads data-sticky-until + getElementById + placeholder + position fixed", runtime.includes("data-sticky-until") && runtime.includes("getElementById") && runtime.includes("placeholder") && runtime.includes('"fixed"'));
}

// --- M4 `page` sticky ------------------------------------------------------
{
  const pageAdv: DesignAdvanced = { sticky: { mode: "page", offset: "md" } };

  // page emits NO inline sticky CSS (JS-off ⇒ plain flow), like until.
  check("page mode → no inline sticky style (runtime-driven)", resolveStickyStyle(pageAdv) === undefined);
  check("isStickyWidget true for page (z-index decision)", isStickyWidget(pageAdv));
  check("hasPageSticky true only for page", hasPageSticky(pageAdv) && !hasPageSticky({ sticky: { mode: "section" } }) && !hasPageSticky({ sticky: { mode: "until", untilId: "f" } }));
  check("hasRuntimeSticky true for until AND page", hasRuntimeSticky({ sticky: { mode: "until", untilId: "f" } }) && hasRuntimeSticky(pageAdv) && !hasRuntimeSticky({ sticky: { mode: "section" } }));

  // data attributes: page emits data-sticky-page (no sentinel) + offset.
  const data = getStickyPageDataAttributes(pageAdv);
  check("page emits data-sticky-page + data-sticky-offset(rem)", data?.["data-sticky-page"] === "1" && data?.["data-sticky-offset"] === "1");
  check("page emits no until data; until emits no page data",
    getStickyUntilDataAttributes(pageAdv) === undefined &&
    getStickyPageDataAttributes({ sticky: { mode: "until", untilId: "f" } }) === undefined);

  // normalize: page keeps mode + offset, needs no untilId.
  check("normalize keeps page + offset (no untilId needed)", (() => {
    const n = normalizeDesignAdvanced({ sticky: { mode: "page", offset: "lg" } });
    return n?.sticky?.mode === "page" && n?.sticky?.offset === "lg" && n?.sticky?.untilId === undefined;
  })());

  // validate: page accepted; rejects an untilId (page has no sentinel).
  check("validate accepts page (+ offset)", validateDesignAdvanced(pageAdv).ok);
  check("validate rejects untilId on a page sticky", !validateDesignAdvanced({ sticky: { mode: "page", untilId: "f" } }).ok);

  // runtime gate: a page widget needs the runtime.
  function sec2(widgets: GridSection["widgets"]): GridSection {
    return { id: "s", type: "gridSection", settings: { maxWidth: "wide", background: "default", paddingY: "md" }, widgets, layouts: {} };
  }
  check("sectionsNeedStickyRuntime true for a page widget", sectionsNeedStickyRuntime([sec2([{ id: "w", type: "text", props: { text: "x" }, advanced: pageAdv }])]));

  // runtime contract for page.
  const runtime = readFileSync("public/runtime/sticky.js", "utf8");
  check("sticky.js reads data-sticky-page", runtime.includes("data-sticky-page"));
}

if (failures > 0) {
  console.error(`\n✗ ${failures} sticky-position assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ sticky-position assertions passed.");
