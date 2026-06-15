/**
 * countdown-utils.ts — pure helpers for the `countdown` leaf widget (W2).
 *
 * The time-remaining breakdown is a pure function so it can be asserted and is
 * shared in spirit by `runtime/countdown.js` (which reproduces the same math in
 * plain JS to tick the SSR snapshot). No client JS here.
 */

import type { CountdownWidgetProps } from "./schema";

export type CountdownParts = {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  /** True once the target time has passed. */
  ended: boolean;
};

const MAX_TITLE = 80;
const MAX_ENDED_TEXT = 80;

const MS_DAY = 86_400_000;
const MS_HOUR = 3_600_000;
const MS_MINUTE = 60_000;
const MS_SECOND = 1_000;

/**
 * Breaks the remaining time (target − now) into days/hours/minutes/seconds,
 * floored at zero. `ended` is true when `targetMs <= nowMs`.
 */
export function computeCountdown(targetMs: number, nowMs: number): CountdownParts {
  const ended = !Number.isFinite(targetMs) || targetMs <= nowMs;
  let diff = ended ? 0 : targetMs - nowMs;

  const days = Math.floor(diff / MS_DAY);
  diff -= days * MS_DAY;
  const hours = Math.floor(diff / MS_HOUR);
  diff -= hours * MS_HOUR;
  const minutes = Math.floor(diff / MS_MINUTE);
  diff -= minutes * MS_MINUTE;
  const seconds = Math.floor(diff / MS_SECOND);

  return { days, hours, minutes, seconds, ended };
}

/** Pads a unit to two digits for display ("3" → "03"). */
export function padCountdownUnit(value: number): string {
  const safe = Math.max(0, Math.floor(value));
  return safe < 10 ? `0${safe}` : String(safe);
}

export type NormalizedCountdownProps = {
  /** Valid ISO target, or null when unset/invalid. */
  target: string | null;
  /** Target as ms epoch, or null. */
  targetMs: number | null;
  title: string;
  endedText: string;
};

function coerce(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed;
}

export function normalizeCountdownProps(props: unknown): NormalizedCountdownProps {
  const raw =
    typeof props === "object" && props !== null
      ? (props as Partial<CountdownWidgetProps>)
      : {};

  let target: string | null = null;
  let targetMs: number | null = null;
  if (typeof raw.target === "string" && raw.target.trim() !== "") {
    const ms = Date.parse(raw.target);
    if (!Number.isNaN(ms)) {
      target = raw.target;
      targetMs = ms;
    }
  }

  return {
    target,
    targetMs,
    title: coerce(raw.title, MAX_TITLE),
    endedText: coerce(raw.endedText, MAX_ENDED_TEXT),
  };
}

export function setCountdownOptions(
  props: CountdownWidgetProps,
  patch: Partial<CountdownWidgetProps>,
): CountdownWidgetProps {
  return {
    target: patch.target !== undefined ? patch.target : props.target,
    title: patch.title !== undefined ? patch.title : props.title,
    endedText: patch.endedText !== undefined ? patch.endedText : props.endedText,
  };
}
