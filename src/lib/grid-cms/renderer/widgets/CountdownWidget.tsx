/**
 * CountdownWidget — public renderer for the `countdown` leaf widget (W2).
 *
 * SSR-renders the remaining time AT RENDER from a pure breakdown; the optional
 * `runtime/countdown.js` ticks it each second by reading the data attributes.
 * With JS off the static SSR snapshot shows. No external library.
 */

import type { CountdownWidgetProps } from "@/lib/grid-cms/schema";
import {
  computeCountdown,
  normalizeCountdownProps,
  padCountdownUnit,
} from "@/lib/grid-cms/countdown-utils";
import { he } from "@/lib/i18n/he";

const t = he.admin.pages.detail.structuredEditor.widgetDefaults;

const UNITS = [
  { key: "days", label: t.countdownUnitDays },
  { key: "hours", label: t.countdownUnitHours },
  { key: "minutes", label: t.countdownUnitMinutes },
  { key: "seconds", label: t.countdownUnitSeconds },
] as const;

export function CountdownWidget({ props }: { props: CountdownWidgetProps }) {
  const { target, targetMs, title, endedText } = normalizeCountdownProps(props);

  if (targetMs === null) {
    return (
      <div className="flex h-full min-h-[64px] w-full items-center justify-center rounded-md border border-dashed border-[var(--cms-color-border,#e5e7eb)] text-[12px] text-[var(--cms-color-muted-text,#64748b)]">
        {t.countdownNoTarget}
      </div>
    );
  }

  const parts = computeCountdown(targetMs, Date.now());
  const endedLabel = endedText || t.countdownEnded;

  return (
    <div
      data-widget="countdown"
      data-widget-type="countdown"
      data-countdown-target={target ?? ""}
      className="flex w-full flex-col items-center gap-2 text-center"
      dir="rtl"
    >
      {title ? (
        <p className="text-[15px] font-semibold text-[var(--cms-color-text,#0f172a)]">
          {title}
        </p>
      ) : null}

      <div data-countdown-units hidden={parts.ended} className="flex gap-3">
        {UNITS.map((unit) => (
          <div key={unit.key} className="flex min-w-[48px] flex-col items-center">
            <span
              data-countdown-unit={unit.key}
              className="rounded-md bg-[var(--cms-color-primary,#4f46e5)] px-2.5 py-1.5 text-[20px] font-bold tabular-nums text-white"
            >
              {padCountdownUnit(parts[unit.key])}
            </span>
            <span className="mt-1 text-[11px] text-[var(--cms-color-muted-text,#64748b)]">
              {unit.label}
            </span>
          </div>
        ))}
      </div>

      <p
        data-countdown-ended
        hidden={!parts.ended}
        className="text-[16px] font-semibold text-[var(--cms-color-muted-text,#64748b)]"
      >
        {endedLabel}
      </p>
    </div>
  );
}
