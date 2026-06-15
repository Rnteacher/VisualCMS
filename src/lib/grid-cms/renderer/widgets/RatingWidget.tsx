/**
 * RatingWidget — public renderer for the `rating` leaf widget (W2).
 *
 * A star rating with fractional fill. Each star is an inline SVG; the filled
 * portion is an overlaid gold star clipped to the star's fill percentage, so any
 * fraction (incl. half-stars) renders with pure CSS. RGL-free, SSR-safe, ZERO
 * client JS. No external scripts.
 */

import type { RatingWidgetProps } from "@/lib/grid-cms/schema";
import { normalizeRatingProps, starFillPercent } from "@/lib/grid-cms/rating-utils";

const STAR_COLOR = "var(--cms-color-primary, #f59e0b)";
const EMPTY_COLOR = "var(--cms-color-border, #d1d5db)";
const labelStyle = { color: "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))" };

function Star({ color }: { color: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill={color} aria-hidden style={{ display: "block" }}>
      <path d="M12 2l2.9 6.26L21.6 9.27l-4.8 4.68 1.13 6.6L12 17.5 6.07 20.55l1.13-6.6-4.8-4.68 6.7-1.01L12 2z" />
    </svg>
  );
}

export function RatingWidget({ props }: { props: RatingWidgetProps }) {
  const { value, max, label, showValue } = normalizeRatingProps(props);
  const stars = Array.from({ length: max }, (_, i) => i + 1);

  return (
    <div
      dir="rtl"
      data-widget="rating"
      data-widget-type="rating"
      className="flex items-center gap-2"
      role="img"
      aria-label={`${label ? label + " " : ""}${value} / ${max}`}
    >
      {label ? <span className="text-sm font-medium" style={labelStyle}>{label}</span> : null}
      {/* Stars render left-to-right (a universal symbol order). */}
      <span dir="ltr" className="inline-flex items-center gap-0.5">
        {stars.map((index) => {
          const pct = starFillPercent(index, value);
          return (
            <span key={index} className="relative inline-block" style={{ width: 20, height: 20 }}>
              <Star color={EMPTY_COLOR} />
              {pct > 0 ? (
                <span
                  className="absolute inset-y-0 start-0 overflow-hidden"
                  style={{ width: `${pct}%` }}
                  aria-hidden
                >
                  <Star color={STAR_COLOR} />
                </span>
              ) : null}
            </span>
          );
        })}
      </span>
      {showValue ? (
        <span className="text-xs tabular-nums opacity-80" style={labelStyle}>
          {value} / {max}
        </span>
      ) : null}
    </div>
  );
}
