/**
 * chart-utils.ts — pure helpers for the `chart` data-viz widget (W2).
 *
 * In-house, dependency-free. The geometry is a pure function (data → coordinates)
 * so it is fully assertable; the renderer just draws the result as SSR SVG. No
 * client JS, no external chart library, no data binding.
 */

import type {
  ChartPoint,
  ChartTone,
  ChartType,
  ChartWidgetProps,
} from "./schema";

export const CHART_TYPES: readonly ChartType[] = [
  "bar",
  "line",
  "area",
  "pie",
  "donut",
];
export const CHART_TONES: readonly ChartTone[] = ["primary", "accent", "muted"];

/** True for the polar chart types (pie / donut) which use slices, not an axis. */
export function isPolarChart(type: ChartType): boolean {
  return type === "pie" || type === "donut";
}

/**
 * Curated theme-token palette cycled across pie/donut slices (bar/line/area use
 * the single `tone`). Only CSS variables with literal fallbacks — no raw input.
 */
export const CHART_PALETTE: readonly string[] = [
  "var(--cms-color-primary, #4f46e5)",
  "var(--cms-color-accent, #0ea5e9)",
  "var(--cms-color-muted-text, #64748b)",
  "var(--cms-color-text, #0f172a)",
  "var(--cms-color-primary, #6366f1)",
  "var(--cms-color-accent, #22d3ee)",
];
export const MAX_CHART_POINTS = 16;
const MAX_LABEL_LENGTH = 24;

const DEFAULT_TYPE: ChartType = "bar";
const DEFAULT_TONE: ChartTone = "primary";

/** Theme CSS variable a tone resolves to (with a safe literal fallback). */
export const CHART_TONE_VAR: Record<ChartTone, string> = {
  primary: "var(--cms-color-primary, #4f46e5)",
  accent: "var(--cms-color-accent, #0ea5e9)",
  muted: "var(--cms-color-muted-text, #64748b)",
};

export type NormalizedChartProps = {
  type: ChartType;
  tone: ChartTone;
  points: ChartPoint[];
  showValues: boolean;
};

function coerceLabel(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  return trimmed.length > MAX_LABEL_LENGTH
    ? trimmed.slice(0, MAX_LABEL_LENGTH)
    : trimmed;
}

function coerceValue(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  // Negative values are clamped to 0 (the MVP renders a non-negative axis).
  return Math.max(0, value);
}

export function normalizeChartPoints(value: unknown): ChartPoint[] {
  if (!Array.isArray(value)) return [];
  const out: ChartPoint[] = [];
  for (const raw of value) {
    if (typeof raw !== "object" || raw === null) continue;
    const v = coerceValue((raw as { value?: unknown }).value);
    if (v === null) continue;
    out.push({ label: coerceLabel((raw as { label?: unknown }).label), value: v });
    if (out.length >= MAX_CHART_POINTS) break;
  }
  return out;
}

export function normalizeChartProps(props: unknown): NormalizedChartProps {
  const raw =
    typeof props === "object" && props !== null
      ? (props as Partial<ChartWidgetProps>)
      : {};
  return {
    type: CHART_TYPES.includes(raw.type as ChartType)
      ? (raw.type as ChartType)
      : DEFAULT_TYPE,
    tone: CHART_TONES.includes(raw.tone as ChartTone)
      ? (raw.tone as ChartTone)
      : DEFAULT_TONE,
    points: normalizeChartPoints(raw.points),
    showValues: raw.showValues === true,
  };
}

export function setChartOptions(
  props: ChartWidgetProps,
  patch: Partial<ChartWidgetProps>,
): ChartWidgetProps {
  const normalized = normalizeChartProps(props);
  return {
    type:
      patch.type !== undefined && CHART_TYPES.includes(patch.type)
        ? patch.type
        : normalized.type,
    tone:
      patch.tone !== undefined && CHART_TONES.includes(patch.tone)
        ? patch.tone
        : normalized.tone,
    points:
      patch.points !== undefined
        ? normalizeChartPoints(patch.points)
        : normalized.points,
    showValues:
      patch.showValues !== undefined ? patch.showValues === true : normalized.showValues,
  };
}

// ---------------------------------------------------------------------------
// Geometry (pure)
// ---------------------------------------------------------------------------

export type ChartDims = {
  width: number;
  height: number;
  padding: { top: number; right: number; bottom: number; left: number };
};

export const DEFAULT_CHART_DIMS: ChartDims = {
  width: 320,
  height: 180,
  padding: { top: 14, right: 12, bottom: 26, left: 30 },
};

export type ChartBar = {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  value: number;
};

export type ChartLinePoint = {
  x: number;
  y: number;
  label: string;
  value: number;
};

export type ChartGeometry = {
  /** The value the top of the plot maps to (always ≥ 1). */
  max: number;
  baselineY: number;
  plotLeft: number;
  plotTop: number;
  plotWidth: number;
  plotHeight: number;
  bars: ChartBar[];
  linePoints: ChartLinePoint[];
  /** SVG path for the line (`""` when there are no points). */
  linePath: string;
};

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Computes bar + line coordinates for a series on a fixed viewBox. Bar heights
 * and line y-positions are proportional to each value over the series max
 * (floored at 1 so an all-zero series is flat on the baseline, not NaN).
 */
export function computeChartGeometry(
  points: ChartPoint[],
  dims: ChartDims = DEFAULT_CHART_DIMS,
): ChartGeometry {
  const plotLeft = dims.padding.left;
  const plotTop = dims.padding.top;
  const plotWidth = dims.width - dims.padding.left - dims.padding.right;
  const plotHeight = dims.height - dims.padding.top - dims.padding.bottom;
  const baselineY = plotTop + plotHeight;

  const max = Math.max(1, ...points.map((p) => Math.max(0, p.value)));
  const n = points.length;
  const step = n > 0 ? plotWidth / n : plotWidth;

  const bars: ChartBar[] = [];
  const linePoints: ChartLinePoint[] = [];

  points.forEach((p, i) => {
    const v = Math.max(0, p.value);
    const h = (v / max) * plotHeight;
    const cx = plotLeft + step * i + step / 2;
    const y = baselineY - h;
    const barWidth = step * 0.6;
    bars.push({
      x: round(cx - barWidth / 2),
      y: round(y),
      width: round(barWidth),
      height: round(h),
      label: p.label,
      value: p.value,
    });
    linePoints.push({ x: round(cx), y: round(y), label: p.label, value: p.value });
  });

  const linePath = linePoints
    .map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x} ${pt.y}`)
    .join(" ");

  return {
    max,
    baselineY,
    plotLeft,
    plotTop,
    plotWidth,
    plotHeight,
    bars,
    linePoints,
    linePath,
  };
}

/**
 * SVG fill path for an area chart: the line, closed down to the baseline at both
 * ends. `""` when there are no points.
 */
export function computeAreaPath(geo: ChartGeometry): string {
  const pts = geo.linePoints;
  if (pts.length === 0) return "";
  const first = pts[0]!;
  const last = pts[pts.length - 1]!;
  const line = pts.map((p) => `L${p.x} ${p.y}`).join(" ");
  return `M${first.x} ${round(geo.baselineY)} ${line} L${last.x} ${round(geo.baselineY)} Z`;
}

// ---------------------------------------------------------------------------
// Pie / donut geometry (polar)
// ---------------------------------------------------------------------------

export type PieSlice = {
  path: string;
  label: string;
  value: number;
  /** Share of the total, 0–1. */
  percent: number;
  color: string;
};

export type PieGeometry = {
  cx: number;
  cy: number;
  radius: number;
  /** Inner radius (0 for pie, > 0 for donut). */
  innerRadius: number;
  total: number;
  slices: PieSlice[];
};

/** Point on a circle for an angle measured clockwise from 12 o'clock. */
function polar(cx: number, cy: number, r: number, angleDeg: number): [number, number] {
  const a = ((angleDeg - 90) * Math.PI) / 180;
  return [round(cx + r * Math.cos(a)), round(cy + r * Math.sin(a))];
}

/**
 * Slice geometry for a pie (`donut: false`) or donut (`donut: true`) on a square
 * box. Slice angle ∝ value/total, starting at 12 o'clock and sweeping clockwise.
 * Zero/negative values produce no slice; an all-zero series yields no slices.
 * Pure + assertable.
 */
export function computePieGeometry(
  points: ChartPoint[],
  opts: { size: number; donut: boolean },
): PieGeometry {
  const cx = opts.size / 2;
  const cy = opts.size / 2;
  const radius = opts.size / 2 - 2;
  const innerRadius = opts.donut ? radius * 0.58 : 0;

  const values = points.map((p) => Math.max(0, p.value));
  const total = values.reduce((sum, v) => sum + v, 0);

  const slices: PieSlice[] = [];
  if (total <= 0) {
    return { cx, cy, radius, innerRadius, total: 0, slices };
  }

  let angle = 0;
  points.forEach((p, i) => {
    const v = Math.max(0, p.value);
    if (v <= 0) return;
    const sweep = (v / total) * 360;
    const a0 = angle;
    const a1 = angle + sweep;
    angle = a1;
    const large = sweep > 180 ? 1 : 0;
    const [ox0, oy0] = polar(cx, cy, radius, a0);
    const [ox1, oy1] = polar(cx, cy, radius, a1);

    let path: string;
    if (innerRadius > 0) {
      const [ix1, iy1] = polar(cx, cy, innerRadius, a1);
      const [ix0, iy0] = polar(cx, cy, innerRadius, a0);
      path =
        `M${ox0} ${oy0} A${radius} ${radius} 0 ${large} 1 ${ox1} ${oy1} ` +
        `L${ix1} ${iy1} A${innerRadius} ${innerRadius} 0 ${large} 0 ${ix0} ${iy0} Z`;
    } else {
      path = `M${cx} ${cy} L${ox0} ${oy0} A${radius} ${radius} 0 ${large} 1 ${ox1} ${oy1} Z`;
    }

    slices.push({
      path,
      label: p.label,
      value: p.value,
      percent: v / total,
      color: CHART_PALETTE[i % CHART_PALETTE.length]!,
    });
  });

  return { cx, cy, radius, innerRadius, total, slices };
}

/**
 * Parses `label,value` lines (one per row, via the shared CSV matrix) into chart
 * points. Rows without a finite numeric second cell are skipped. Pure; the editor
 * passes the already-parsed matrix so this module stays free of CSV concerns.
 */
export function rowsToChartPoints(rows: string[][]): ChartPoint[] {
  const points: ChartPoint[] = [];
  for (const row of rows) {
    if (!Array.isArray(row) || row.length === 0) continue;
    const num = Number.parseFloat((row[1] ?? "").trim());
    if (!Number.isFinite(num)) continue;
    points.push({ label: coerceLabel(row[0]), value: Math.max(0, num) });
    if (points.length >= MAX_CHART_POINTS) break;
  }
  return points;
}

/** Serializes points back to `label,value` lines for the editor textarea. */
export function chartPointsToText(points: ChartPoint[]): string {
  return points.map((p) => `${p.label},${p.value}`).join("\n");
}
