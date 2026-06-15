/**
 * ProgressWidget — public renderer for the `progress` leaf widget (W2).
 *
 * A stack of labelled progress bars. RGL-free, SSR-safe, ZERO client JS — the
 * fill width is a static inline percentage (no count-up animation in the MVP).
 * RTL-aware. No external scripts.
 */

import type { ProgressWidgetProps } from "@/lib/grid-cms/schema";
import {
  getProgressToneColor,
  normalizeProgressProps,
} from "@/lib/grid-cms/progress-utils";

const labelStyle = {
  color: "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))",
};

export function ProgressWidget({ props }: { props: ProgressWidgetProps }) {
  const { items, showValue } = normalizeProgressProps(props);
  if (items.length === 0) return null;

  return (
    <div dir="rtl" data-widget="progress" data-widget-type="progress" className="flex flex-col gap-3">
      {items.map((item) => (
        <div key={item.id} className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-2 text-sm font-medium" style={labelStyle}>
            <span>{item.label}</span>
            {showValue ? <span className="text-xs tabular-nums opacity-80">{item.value}%</span> : null}
          </div>
          <div
            className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--cms-color-border,#e5e7eb)]"
            role="progressbar"
            aria-valuenow={item.value}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={item.label || undefined}
          >
            <div
              className="h-full rounded-full"
              style={{ width: `${item.value}%`, backgroundColor: getProgressToneColor(item.tone) }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
