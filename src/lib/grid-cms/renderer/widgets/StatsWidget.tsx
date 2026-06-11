/**
 * StatsWidget — public renderer for the `stats` leaf widget (X7O-A).
 *
 * RGL-free, SSR-safe, ZERO client JS. Every value renders as final text — there
 * is no count-up animation in the MVP (the `animate` flag is persisted for
 * forward-compat but intentionally ignored here, so content is always fully
 * visible without JavaScript). No raw HTML, no SVG, no external scripts.
 */

import type { StatsWidgetProps } from "@/lib/grid-cms/schema";
import {
  getStatsAlignClass,
  getStatsColumnsClass,
  normalizeStatsProps,
} from "@/lib/grid-cms/stats-utils";

const valueStyle = {
  color: "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))",
  fontFamily: "var(--cms-font-heading, 'Heebo', sans-serif)",
};
const labelStyle = {
  color: "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))",
};
const descStyle = {
  color: "var(--cms-widget-text-color, var(--cms-color-muted-text, #64748b))",
};

export function StatsWidget({ props }: { props: StatsWidgetProps }) {
  const normalized = normalizeStatsProps(props);
  if (normalized.items.length === 0) return null;

  const alignClass = getStatsAlignClass(normalized.align);
  const isStrip = normalized.style === "strip";
  const isCards = normalized.style === "cards";

  const containerClass = isStrip
    ? "flex flex-wrap gap-6"
    : `grid gap-6 ${getStatsColumnsClass(normalized.columns)}`;

  const itemClass = [
    "flex flex-col gap-1",
    alignClass,
    isStrip ? "flex-1 min-w-[8rem]" : "",
    isCards
      ? "rounded-lg border border-[var(--cms-color-border,#e5e7eb)] bg-[var(--cms-color-surface,#ffffff)] p-5"
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div data-widget="stats" data-widget-type="stats" className={containerClass}>
      {normalized.items.map((item) => (
        <div key={item.id} className={itemClass}>
          <div
            className="text-3xl font-bold leading-tight sm:text-4xl"
            style={valueStyle}
          >
            {item.prefix ? <span>{item.prefix}</span> : null}
            <span>{item.value}</span>
            {item.suffix ? <span>{item.suffix}</span> : null}
          </div>
          {item.label ? (
            <div className="text-sm font-medium" style={labelStyle}>
              {item.label}
            </div>
          ) : null}
          {item.description ? (
            <p className="text-xs leading-5" style={descStyle}>
              {item.description}
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
}
