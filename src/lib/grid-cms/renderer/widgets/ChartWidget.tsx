/**
 * ChartWidget — public renderer for the `chart` data-viz widget (W2).
 *
 * RGL-free, SSR-safe, ZERO client JS. A single-series bar or line chart drawn as
 * in-house SVG from pure geometry (`computeChartGeometry`), filled/stroked with a
 * theme color token. Accessible: `role="img"` + a text summary; no external libs.
 */

import type { ChartWidgetProps } from "@/lib/grid-cms/schema";
import {
  CHART_TONE_VAR,
  DEFAULT_CHART_DIMS,
  computeAreaPath,
  computeChartGeometry,
  computePieGeometry,
  isPolarChart,
  normalizeChartProps,
} from "@/lib/grid-cms/chart-utils";

const PIE_SIZE = 180;

export function ChartWidget({ props }: { props: ChartWidgetProps }) {
  const { type, tone, points, showValues } = normalizeChartProps(props);

  if (points.length === 0) {
    return (
      <div className="flex h-full min-h-[120px] w-full items-center justify-center rounded-md border border-dashed border-[var(--cms-color-border,#e5e7eb)] text-[12px] text-[var(--cms-color-muted-text,#64748b)]">
        ⊘
      </div>
    );
  }

  // --- Pie / donut (polar) ---
  if (isPolarChart(type)) {
    const pie = computePieGeometry(points, { size: PIE_SIZE, donut: type === "donut" });
    const summary = `${type} chart: ${points
      .map((p) => `${p.label || "?"} ${p.value}`)
      .join(", ")}`;
    return (
      <svg
        data-widget="chart"
        data-widget-type="chart"
        viewBox={`0 0 ${PIE_SIZE} ${PIE_SIZE}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={summary}
        className="block h-full w-full"
      >
        {pie.slices.map((slice, i) => (
          <path key={i} d={slice.path} fill={slice.color}>
            <title>{`${slice.label}: ${slice.value} (${Math.round(slice.percent * 100)}%)`}</title>
          </path>
        ))}
      </svg>
    );
  }

  const dims = DEFAULT_CHART_DIMS;
  const geo = computeChartGeometry(points, dims);
  const color = CHART_TONE_VAR[tone];
  const summary = `${type} chart: ${points
    .map((p) => `${p.label || "?"} ${p.value}`)
    .join(", ")}`;

  return (
    <svg
      data-widget="chart"
      data-widget-type="chart"
      viewBox={`0 0 ${dims.width} ${dims.height}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={summary}
      className="block h-full w-full"
    >
      {/* Baseline + left axis */}
      <line
        x1={geo.plotLeft}
        y1={geo.baselineY}
        x2={geo.plotLeft + geo.plotWidth}
        y2={geo.baselineY}
        stroke="var(--cms-color-border, #e5e7eb)"
        strokeWidth={1}
      />
      <line
        x1={geo.plotLeft}
        y1={geo.plotTop}
        x2={geo.plotLeft}
        y2={geo.baselineY}
        stroke="var(--cms-color-border, #e5e7eb)"
        strokeWidth={1}
      />

      {type === "bar"
        ? geo.bars.map((bar, i) => (
            <rect
              key={i}
              x={bar.x}
              y={bar.y}
              width={bar.width}
              height={bar.height}
              rx={2}
              fill={color}
            />
          ))
        : (
            <>
              {type === "area" ? (
                <path d={computeAreaPath(geo)} fill={color} fillOpacity={0.18} stroke="none" />
              ) : null}
              <path
                d={geo.linePath}
                fill="none"
                stroke={color}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {geo.linePoints.map((pt, i) => (
                <circle key={i} cx={pt.x} cy={pt.y} r={2.5} fill={color} />
              ))}
            </>
          )}

      {/* Value labels */}
      {showValues
        ? geo.linePoints.map((pt, i) => (
            <text
              key={`v${i}`}
              x={pt.x}
              y={pt.y - 4}
              textAnchor="middle"
              fontSize={8}
              fill="var(--cms-color-text, #0f172a)"
            >
              {pt.value}
            </text>
          ))
        : null}

      {/* X-axis labels */}
      {geo.linePoints.map((pt, i) => (
        <text
          key={`x${i}`}
          x={pt.x}
          y={geo.baselineY + 12}
          textAnchor="middle"
          fontSize={8}
          fill="var(--cms-color-muted-text, #64748b)"
        >
          {points[i]!.label}
        </text>
      ))}
    </svg>
  );
}
