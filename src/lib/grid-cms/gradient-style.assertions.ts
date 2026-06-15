/**
 * gradient-style.assertions — Phase B1 (gradient backgrounds)
 *
 * Pure assertions for the gradient CSS emitter + the normalizer/validator
 * round-trip on `style.background.gradient`. Run:
 *   npx tsx src/lib/grid-cms/gradient-style.assertions.ts
 */

import { readFileSync } from "node:fs";
import type { DesignStyle } from "./design-style";
import { normalizeDesignStyle, validateDesignStyle } from "./design-style";
import { buildGradientCss, getWidgetInlineStyle, getWidgetStyleClassName } from "./widget-style";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("gradient-style assertions");

// --- buildGradientCss ----------------------------------------------------
check(
  "undefined gradient → no css",
  buildGradientCss(undefined) === undefined,
);
check(
  "two custom hex stops, no positions",
  buildGradientCss({
    type: "linear",
    angle: 90,
    stops: [
      { color: { kind: "custom", hex: "#ff0000" } },
      { color: { kind: "custom", hex: "#0000ff" } },
    ],
  }) === "linear-gradient(90deg, #ff0000, #0000ff)",
);
check(
  "stop positions are emitted as percentages",
  buildGradientCss({
    type: "linear",
    angle: 0,
    stops: [
      { color: { kind: "custom", hex: "#000000" }, position: 0 },
      { color: { kind: "custom", hex: "#ffffff" }, position: 80 },
    ],
  }) === "linear-gradient(0deg, #000000 0%, #ffffff 80%)",
);
check(
  "token stops resolve to theme CSS variables",
  buildGradientCss({
    type: "linear",
    angle: 45,
    stops: [
      { color: { kind: "token", token: "primary" } },
      { color: { kind: "token", token: "accent" } },
    ],
  }) === "linear-gradient(45deg, var(--cms-color-primary), var(--cms-color-accent))",
);
check(
  "three stops supported",
  buildGradientCss({
    type: "linear",
    angle: 135,
    stops: [
      { color: { kind: "custom", hex: "#111111" } },
      { color: { kind: "custom", hex: "#888888" } },
      { color: { kind: "custom", hex: "#eeeeee" } },
    ],
  })?.split(",").length === 3 + 1, // angle + 3 stops
);
check(
  "fewer than two stops → no css",
  buildGradientCss({
    type: "linear",
    angle: 90,
    stops: [{ color: { kind: "custom", hex: "#ff0000" } }],
  }) === undefined,
);

// --- getWidgetInlineStyle emits backgroundImage --------------------------
check(
  "inline style carries backgroundImage for a gradient",
  (() => {
    const style: DesignStyle = {
      background: {
        gradient: {
          type: "linear",
          angle: 90,
          stops: [
            { color: { kind: "custom", hex: "#ff0000" } },
            { color: { kind: "custom", hex: "#0000ff" } },
          ],
        },
      },
    };
    const inline = getWidgetInlineStyle(style);
    return inline?.backgroundImage === "linear-gradient(90deg, #ff0000, #0000ff)";
  })(),
);
check(
  "solid color + gradient coexist (color + image)",
  (() => {
    const style: DesignStyle = {
      background: {
        color: { kind: "custom", hex: "#222222" },
        gradient: {
          type: "linear",
          angle: 0,
          stops: [
            { color: { kind: "custom", hex: "#ff0000" } },
            { color: { kind: "custom", hex: "#0000ff" } },
          ],
        },
      },
    };
    const inline = getWidgetInlineStyle(style);
    return (
      inline?.backgroundColor === "#222222" &&
      typeof inline?.backgroundImage === "string"
    );
  })(),
);

// --- normalizeDesignStyle ------------------------------------------------
check(
  "normalizes a valid linear gradient",
  (() => {
    const n = normalizeDesignStyle({
      background: {
        gradient: {
          type: "linear",
          angle: 120,
          stops: [
            { color: { kind: "custom", hex: "#ff0000" }, position: 0 },
            { color: { kind: "custom", hex: "#00ff00" }, position: 100 },
          ],
        },
      },
    });
    const g = n?.background?.gradient;
    return g?.type === "linear" && g.angle === 120 && g.stops.length === 2;
  })(),
);
check(
  "drops a gradient with an unknown type",
  (() => {
    const n = normalizeDesignStyle({
      background: { gradient: { type: "conic", angle: 90, stops: [] } },
    });
    return n === undefined || n.background?.gradient === undefined;
  })(),
);
check(
  "drops a gradient with fewer than two valid stops",
  (() => {
    const n = normalizeDesignStyle({
      background: {
        gradient: {
          type: "linear",
          angle: 90,
          stops: [{ color: { kind: "custom", hex: "#ff0000" } }, { color: null }],
        },
      },
    });
    return n === undefined || n.background?.gradient === undefined;
  })(),
);
check(
  "clamps a 4th stop down to 3 and clamps angle",
  (() => {
    const n = normalizeDesignStyle({
      background: {
        gradient: {
          type: "linear",
          angle: 999,
          stops: [
            { color: { kind: "custom", hex: "#111111" } },
            { color: { kind: "custom", hex: "#222222" } },
            { color: { kind: "custom", hex: "#333333" } },
            { color: { kind: "custom", hex: "#444444" } },
          ],
        },
      },
    });
    const g = n?.background?.gradient;
    return g?.stops.length === 3 && g.angle === 360;
  })(),
);

// --- validateDesignStyle -------------------------------------------------
const validGradientStyle: unknown = {
  background: {
    gradient: {
      type: "linear",
      angle: 90,
      stops: [
        { color: { kind: "custom", hex: "#ff0000" } },
        { color: { kind: "token", token: "primary" }, position: 100 },
      ],
    },
  },
};
check("validator accepts a valid gradient", validateDesignStyle(validGradientStyle).ok);
check(
  "validator rejects an unknown gradient key",
  !validateDesignStyle({
    background: { gradient: { type: "linear", angle: 90, stops: [], bogus: 1 } },
  }).ok,
);
check(
  "validator rejects a bad angle",
  !validateDesignStyle({
    background: {
      gradient: {
        type: "linear",
        angle: 400,
        stops: [
          { color: { kind: "custom", hex: "#ff0000" } },
          { color: { kind: "custom", hex: "#0000ff" } },
        ],
      },
    },
  }).ok,
);
check(
  "validator rejects too few stops",
  !validateDesignStyle({
    background: {
      gradient: {
        type: "linear",
        angle: 90,
        stops: [{ color: { kind: "custom", hex: "#ff0000" } }],
      },
    },
  }).ok,
);
check(
  "validator rejects a stop missing color",
  !validateDesignStyle({
    background: {
      gradient: {
        type: "linear",
        angle: 90,
        stops: [{ position: 0 }, { color: { kind: "custom", hex: "#0000ff" } }],
      },
    },
  }).ok,
);

// --- 3-stop gradient (B1) -------------------------------------------------
{
  const css = buildGradientCss({
    type: "linear",
    angle: 90,
    stops: [
      { color: { kind: "custom", hex: "#ff0000" } },
      { color: { kind: "custom", hex: "#00ff00" } },
      { color: { kind: "custom", hex: "#0000ff" } },
    ],
  });
  check("3-stop gradient emits all three colors", !!css && css.includes("#ff0000") && css.includes("#00ff00") && css.includes("#0000ff"));

  const norm = normalizeDesignStyle({
    background: {
      gradient: {
        type: "linear",
        angle: 45,
        stops: [
          { color: { kind: "custom", hex: "#111111" } },
          { color: { kind: "custom", hex: "#222222" } },
          { color: { kind: "custom", hex: "#333333" } },
          { color: { kind: "custom", hex: "#444444" } },
        ],
      },
    },
  });
  check("normalize keeps 3 stops, drops the 4th", norm?.background?.gradient?.stops.length === 3);
}

// --- animated gradient (B1) ----------------------------------------------
{
  const baseGradient = {
    type: "linear" as const,
    angle: 90,
    stops: [
      { color: { kind: "custom" as const, hex: "#ff0000" } },
      { color: { kind: "custom" as const, hex: "#0000ff" } },
    ],
  };
  const animated = normalizeDesignStyle({ background: { gradient: { ...baseGradient, animated: true } } });
  check("normalize preserves animated:true", animated?.background?.gradient?.animated === true);
  const plain = normalizeDesignStyle({ background: { gradient: baseGradient } });
  check("normalize omits animated when absent", plain?.background?.gradient?.animated === undefined);
  const falseAnim = normalizeDesignStyle({ background: { gradient: { ...baseGradient, animated: false } } });
  check("normalize omits animated:false", falseAnim?.background?.gradient?.animated === undefined);

  check(
    "className includes vc-gradient-animated when animated",
    getWidgetStyleClassName({ background: { gradient: { ...baseGradient, animated: true } } }).includes("vc-gradient-animated"),
  );
  check(
    "className omits vc-gradient-animated when not animated",
    !getWidgetStyleClassName({ background: { gradient: baseGradient } }).includes("vc-gradient-animated"),
  );
  check(
    "animated gradient still emits the gradient as background-image",
    getWidgetInlineStyle({ background: { gradient: { ...baseGradient, animated: true } } })?.backgroundImage?.toString().startsWith("linear-gradient(") === true,
  );

  const css = readFileSync("src/app/globals.css", "utf8");
  check("globals.css defines the gradient pan keyframes", css.includes("@keyframes vc-gradient-pan"));
  check("globals.css disables animated gradient under reduced-motion", /prefers-reduced-motion[\s\S]*vc-gradient-animated[\s\S]*animation:\s*none/.test(css));
}

// --- per-stop positions (B1 follow-up) ------------------------------------
{
  const css = buildGradientCss({
    type: "linear",
    angle: 90,
    stops: [
      { color: { kind: "custom", hex: "#000000" }, position: 10 },
      { color: { kind: "custom", hex: "#ffffff" }, position: 90 },
    ],
  });
  check("positions emit `<color> <pos>%`", css === "linear-gradient(90deg, #000000 10%, #ffffff 90%)");

  // normalize clamps an out-of-range position; a missing one stays absent (auto).
  const norm = normalizeDesignStyle({
    background: { gradient: { type: "linear", angle: 0, stops: [{ color: { kind: "custom", hex: "#111111" }, position: 999 }, { color: { kind: "custom", hex: "#222222" } }] } },
  });
  check("normalize clamps a stop position to 100", norm?.background?.gradient?.stops[0].position === 100);
  check("normalize leaves an absent position absent (auto)", norm?.background?.gradient?.stops[1].position === undefined);
  check("validator accepts positioned stops", validateDesignStyle({ background: { gradient: { type: "linear", angle: 0, stops: [{ color: { kind: "custom", hex: "#111111" }, position: 25 }, { color: { kind: "custom", hex: "#222222" }, position: 75 }] } } }).ok);
}

// --- radial gradient (B1 follow-up) ---------------------------------------
{
  const css = buildGradientCss({
    type: "radial",
    angle: 90,
    stops: [
      { color: { kind: "custom", hex: "#ff0000" } },
      { color: { kind: "custom", hex: "#0000ff" } },
    ],
  });
  check("radial emits radial-gradient(circle, …) (angle ignored)", css === "radial-gradient(circle, #ff0000, #0000ff)");

  const css3 = buildGradientCss({
    type: "radial",
    angle: 0,
    stops: [
      { color: { kind: "custom", hex: "#111111" } },
      { color: { kind: "custom", hex: "#888888" } },
      { color: { kind: "custom", hex: "#ffffff" } },
    ],
  });
  check("radial supports 3 stops", css3 === "radial-gradient(circle, #111111, #888888, #ffffff)");

  const norm = normalizeDesignStyle({
    background: { gradient: { type: "radial", angle: 45, stops: [{ color: { kind: "custom", hex: "#000000" } }, { color: { kind: "custom", hex: "#ffffff" } }] } },
  });
  check("normalize keeps a radial type", norm?.background?.gradient?.type === "radial");
  const bogus = normalizeDesignStyle({
    background: { gradient: { type: "conic", angle: 45, stops: [{ color: { kind: "custom", hex: "#000000" } }, { color: { kind: "custom", hex: "#ffffff" } }] } },
  });
  check("normalize drops an unknown gradient type (fail-safe)", bogus?.background?.gradient === undefined);
  check("validator accepts a radial gradient", validateDesignStyle({ background: { gradient: { type: "radial", angle: 0, stops: [{ color: { kind: "custom", hex: "#000000" } }, { color: { kind: "custom", hex: "#ffffff" } }] } } }).ok);
  check("validator rejects an unknown gradient type", !validateDesignStyle({ background: { gradient: { type: "conic", angle: 0, stops: [{ color: { kind: "custom", hex: "#000000" } }, { color: { kind: "custom", hex: "#ffffff" } }] } } }).ok);
}

if (failures > 0) {
  console.error(`\n✗ ${failures} gradient-style assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ gradient-style assertions passed.");
