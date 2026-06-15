/**
 * chart-utils.assertions — Phase W2 (chart widget)
 *
 * Pure assertions for chart normalize + geometry. Run:
 *   npx tsx src/lib/grid-cms/chart-utils.assertions.ts
 */

import {
  CHART_PALETTE,
  CHART_TONE_VAR,
  CHART_TONES,
  CHART_TYPES,
  DEFAULT_CHART_DIMS,
  MAX_CHART_POINTS,
  chartPointsToText,
  computeAreaPath,
  computeChartGeometry,
  computePieGeometry,
  isPolarChart,
  normalizeChartProps,
  rowsToChartPoints,
  setChartOptions,
} from "./chart-utils";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("chart-utils assertions");

// --- normalize -----------------------------------------------------------
check(
  "empty → bar / primary / no points",
  (() => {
    const n = normalizeChartProps(undefined);
    return n.type === "bar" && n.tone === "primary" && n.points.length === 0 && !n.showValues;
  })(),
);
check(
  "valid props pass through",
  (() => {
    const n = normalizeChartProps({
      type: "line",
      tone: "accent",
      points: [{ label: "A", value: 5 }],
      showValues: true,
    });
    return n.type === "line" && n.tone === "accent" && n.points.length === 1 && n.showValues;
  })(),
);
check("unknown type → bar", normalizeChartProps({ type: "scatter" }).type === "bar");
check(
  "non-finite / non-number values are dropped",
  normalizeChartProps({
    points: [
      { label: "A", value: 3 },
      { label: "B", value: Number.NaN },
      { label: "C", value: "7" },
    ],
  }).points.length === 1,
);
check(
  "negative values clamp to 0",
  normalizeChartProps({ points: [{ label: "A", value: -10 }] }).points[0]!.value === 0,
);
check(
  "points clamp to MAX_CHART_POINTS",
  normalizeChartProps({
    points: Array.from({ length: 40 }, (_, i) => ({ label: "L" + i, value: i })),
  }).points.length === MAX_CHART_POINTS,
);
check(
  "setChartOptions patches one field",
  (() => {
    const next = setChartOptions(
      { type: "bar", tone: "primary", points: [{ label: "A", value: 1 }] },
      { type: "line" },
    );
    return next.type === "line" && next.points?.length === 1;
  })(),
);

// --- geometry ------------------------------------------------------------
const pts = [
  { label: "A", value: 10 },
  { label: "B", value: 5 },
  { label: "C", value: 0 },
];
const g = computeChartGeometry(pts);

check("max is the series max (10)", g.max === 10);
check(
  "baseline = height − bottom padding",
  g.baselineY === DEFAULT_CHART_DIMS.height - DEFAULT_CHART_DIMS.padding.bottom,
);
check("one bar per point", g.bars.length === 3 && g.linePoints.length === 3);
check(
  "the max-value bar fills the full plot height",
  Math.abs(g.bars[0]!.height - g.plotHeight) < 0.5,
);
check(
  "a half-value bar is ~half height",
  Math.abs(g.bars[1]!.height - g.plotHeight / 2) < 0.5,
);
check("a zero-value bar has zero height and sits on the baseline", g.bars[2]!.height === 0 && Math.abs(g.bars[2]!.y - g.baselineY) < 0.01);
check(
  "max-value point sits at the plot top",
  Math.abs(g.linePoints[0]!.y - g.plotTop) < 0.5,
);
check("bars stay within the plot width", g.bars.every((b) => b.x >= g.plotLeft - 0.01 && b.x + b.width <= g.plotLeft + g.plotWidth + 0.01));
check("linePath starts with M and has 3 commands", g.linePath.startsWith("M") && (g.linePath.match(/[ML]/g) || []).length === 3);

check(
  "all-zero series is flat on the baseline (max floored at 1, no NaN)",
  (() => {
    const z = computeChartGeometry([{ label: "A", value: 0 }, { label: "B", value: 0 }]);
    return z.max === 1 && z.bars.every((b) => b.height === 0) && z.linePoints.every((p) => Math.abs(p.y - z.baselineY) < 0.01);
  })(),
);
check("empty series → empty geometry + empty path", (() => {
  const e = computeChartGeometry([]);
  return e.bars.length === 0 && e.linePath === "";
})());

// --- rows ↔ points -------------------------------------------------------
check(
  "rowsToChartPoints maps label,value",
  (() => {
    const p = rowsToChartPoints([["Jan", "12"], ["Feb", "8.5"]]);
    return p.length === 2 && p[0]!.label === "Jan" && p[0]!.value === 12 && p[1]!.value === 8.5;
  })(),
);
check(
  "rows with a non-numeric value are skipped",
  rowsToChartPoints([["A", "x"], ["B", "3"]]).length === 1,
);
check(
  "chartPointsToText round-trips with rowsToChartPoints",
  (() => {
    const original = [{ label: "A", value: 3 }, { label: "B", value: 7 }];
    const text = chartPointsToText(original);
    const rows = text.split("\n").map((l) => l.split(","));
    const back = rowsToChartPoints(rows);
    return JSON.stringify(back) === JSON.stringify(original);
  })(),
);

// --- area path -----------------------------------------------------------
check(
  "area path closes from baseline through the line back to baseline",
  (() => {
    const path = computeAreaPath(g);
    return (
      path.startsWith(`M${g.linePoints[0]!.x} ${g.baselineY}`) &&
      path.endsWith(`L${g.linePoints[2]!.x} ${g.baselineY} Z`) &&
      (path.match(/L/g) || []).length === 3 + 1 // 3 points + final baseline
    );
  })(),
);
check("empty area path is ''", computeAreaPath(computeChartGeometry([])) === "");

// --- pie / donut ---------------------------------------------------------
check("isPolarChart", isPolarChart("pie") && isPolarChart("donut") && !isPolarChart("bar"));

const pie = computePieGeometry(
  [
    { label: "A", value: 1 },
    { label: "B", value: 1 },
    { label: "C", value: 2 },
  ],
  { size: 180, donut: false },
);
check("pie: one slice per non-zero point", pie.slices.length === 3);
check("pie: total is the value sum", pie.total === 4);
check(
  "pie: percents are value/total and sum to 1",
  pie.slices[0]!.percent === 0.25 &&
    pie.slices[2]!.percent === 0.5 &&
    Math.abs(pie.slices.reduce((s, x) => s + x.percent, 0) - 1) < 1e-9,
);
check("pie: inner radius 0; slice path starts at the centre", pie.innerRadius === 0 && pie.slices[0]!.path.startsWith(`M${pie.cx} ${pie.cy}`));
check(
  "pie: a >50% slice sets the large-arc flag",
  computePieGeometry([{ label: "A", value: 9 }, { label: "B", value: 1 }], { size: 180, donut: false })
    .slices[0]!.path.includes(" 1 1 "),
);
check("pie: slices cycle the palette", pie.slices[0]!.color === CHART_PALETTE[0] && pie.slices[1]!.color === CHART_PALETTE[1]);

const donut = computePieGeometry([{ label: "A", value: 1 }, { label: "B", value: 1 }], { size: 180, donut: true });
check("donut: inner radius > 0 and path has two arcs", donut.innerRadius > 0 && (donut.slices[0]!.path.match(/A/g) || []).length === 2);

check(
  "pie: zero-value points produce no slice",
  computePieGeometry([{ label: "A", value: 0 }, { label: "B", value: 5 }], { size: 180, donut: false }).slices.length === 1,
);
check(
  "pie: all-zero series → no slices, total 0",
  (() => {
    const z = computePieGeometry([{ label: "A", value: 0 }], { size: 180, donut: false });
    return z.slices.length === 0 && z.total === 0;
  })(),
);

// --- tone vars / type set ------------------------------------------------
check("5 chart types, 3 tones", CHART_TYPES.length === 5 && CHART_TONES.length === 3);
check("palette entries are all CSS variables", CHART_PALETTE.every((c) => c.startsWith("var(--cms-color-")));
check("every tone maps to a CSS variable", CHART_TONES.every((t) => CHART_TONE_VAR[t].startsWith("var(--cms-color-")));

if (failures > 0) {
  console.error(`\n✗ ${failures} chart-utils assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ chart-utils assertions passed.");
