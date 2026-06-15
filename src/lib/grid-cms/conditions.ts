/**
 * conditions — pure visibility-condition model + evaluator (Phase B3a).
 *
 * A widget may carry `advanced.conditions`: an AND-list of typed conditions. B3a
 * ships the **server-evaluable** `dateRange` condition: the public renderer
 * evaluates it at render time and, when a widget is hidden, omits it ENTIRELY —
 * the element leaves NO trace in the HTML (the §11 checklist requirement). No
 * client JS.
 *
 * Client-only conditions (time-of-day, auth state) + `runtime/conditions.js` are
 * Phase B3b; unknown/not-yet-supported condition types evaluate as VISIBLE at SSR
 * (fail-open — never hide content because of a condition we cannot evaluate).
 *
 * Pure: no React, no Supabase, no `server-only`, no Hebrew.
 */

export type VisibilityConditionDateRange = {
  type: "dateRange";
  /** ISO date (YYYY-MM-DD) or datetime; inclusive lower bound. */
  start?: string;
  /** ISO date/datetime; inclusive upper bound (date-only ⇒ end of that day). */
  end?: string;
};

/**
 * Client-only (B3b): visible when the VISITOR's local clock time is within
 * [from, to] (inclusive, 24h "HH:MM"). `from > to` is an overnight window
 * (e.g. 22:00–06:00). The server cannot know the visitor's timezone, so this
 * fails open at SSR (rendered visible) and `runtime/conditions.js` hides it
 * client-side when out of window.
 */
export type VisibilityConditionTimeOfDay = {
  type: "timeOfDay";
  /** Inclusive lower bound, "HH:MM" (24h). */
  from?: string;
  /** Inclusive upper bound, "HH:MM" (24h). */
  to?: string;
};

/** Discriminated union of all supported condition types. */
export type VisibilityCondition =
  | VisibilityConditionDateRange
  | VisibilityConditionTimeOfDay;

export const VISIBILITY_CONDITION_TYPES = ["dateRange", "timeOfDay"] as const;

/** Types evaluated entirely on the server (filtered out of the HTML). */
export const SERVER_VISIBILITY_CONDITION_TYPES = ["dateRange"] as const;

/** Types that can only be evaluated by the client runtime. */
export const CLIENT_VISIBILITY_CONDITION_TYPES = ["timeOfDay"] as const;

export type VisibilityConditionContext = {
  /** Current time (ms epoch) used to evaluate date conditions. */
  nowMs: number;
};

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const ONE_DAY_MS = 86_400_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A string Date.parse can read. Date-only or full ISO datetime. */
function isDateString(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "" && !Number.isNaN(Date.parse(value));
}

function parseBound(value: string | undefined, isEnd: boolean): number | undefined {
  if (typeof value !== "string" || value.trim() === "") return undefined;
  const ms = Date.parse(value);
  if (Number.isNaN(ms)) return undefined;
  // A date-only END bound means "through the end of that day".
  if (isEnd && DATE_ONLY.test(value.trim())) return ms + ONE_DAY_MS - 1;
  return ms;
}

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Parse "HH:MM" → minutes since midnight (0–1439), or undefined. */
export function parseHHMM(value: unknown): number | undefined {
  if (typeof value !== "string") return undefined;
  const m = HHMM.exec(value.trim());
  if (!m) return undefined;
  return Number(m[1]) * 60 + Number(m[2]);
}

/**
 * True when `nowMinutes` is within the [from, to] inclusive window. An open
 * bound is unbounded on that side; `from > to` is an overnight window that
 * wraps past midnight. Both bounds open ⇒ always visible. Pure; the runtime
 * mirrors this exact logic.
 */
export function evaluateTimeOfDayWindow(
  fromMinutes: number | undefined,
  toMinutes: number | undefined,
  nowMinutes: number,
): boolean {
  if (fromMinutes === undefined && toMinutes === undefined) return true;
  if (fromMinutes === undefined) return nowMinutes <= (toMinutes as number);
  if (toMinutes === undefined) return nowMinutes >= fromMinutes;
  if (fromMinutes <= toMinutes) {
    return nowMinutes >= fromMinutes && nowMinutes <= toMinutes;
  }
  // Overnight window (e.g. 22:00–06:00): visible if after `from` OR before `to`.
  return nowMinutes >= fromMinutes || nowMinutes <= toMinutes;
}

function evaluateOne(
  condition: VisibilityCondition,
  ctx: VisibilityConditionContext,
): boolean {
  // Fail-open: client-only conditions (timeOfDay) and anything we cannot
  // evaluate here are treated as visible at SSR; the runtime hides them.
  if (!isRecord(condition) || condition.type !== "dateRange") return true;
  const startMs = parseBound(condition.start, false);
  const endMs = parseBound(condition.end, true);
  if (startMs !== undefined && ctx.nowMs < startMs) return false;
  if (endMs !== undefined && ctx.nowMs > endMs) return false;
  return true;
}

/**
 * True if ALL conditions pass (AND semantics). Empty/absent ⇒ visible.
 */
export function evaluateVisibilityConditions(
  conditions: VisibilityCondition[] | undefined,
  ctx: VisibilityConditionContext,
): boolean {
  if (!Array.isArray(conditions) || conditions.length === 0) return true;
  return conditions.every((c) => evaluateOne(c, ctx));
}

// ---------------------------------------------------------------------------
// Client-only conditions (B3b) — emitted as data attributes, hidden by the
// `runtime/conditions.js` runtime against the visitor's local time.
// ---------------------------------------------------------------------------

/** True when a list contains at least one client-only (timeOfDay) condition. */
export function hasClientVisibilityCondition(
  conditions: VisibilityCondition[] | undefined,
): boolean {
  if (!Array.isArray(conditions)) return false;
  return conditions.some(
    (c) => isRecord(c) && c.type === "timeOfDay" && (c.from !== undefined || c.to !== undefined),
  );
}

/**
 * `data-cond-*` attributes for the client-only conditions in a list (B3b). A
 * `timeOfDay` becomes `data-cond-time="<from>-<to>"` (open bound ⇒ empty side,
 * e.g. "09:00-" or "-17:00"). Returns `undefined` when there is nothing for the
 * runtime to do. AND-semantics: only one timeOfDay is meaningful, so the first
 * valid one wins.
 */
export function getConditionDataAttributes(
  conditions: VisibilityCondition[] | undefined,
): Record<string, string> | undefined {
  if (!Array.isArray(conditions)) return undefined;
  for (const c of conditions) {
    if (!isRecord(c) || c.type !== "timeOfDay") continue;
    const from = parseHHMM(c.from) !== undefined ? (c.from as string) : "";
    const to = parseHHMM(c.to) !== undefined ? (c.to as string) : "";
    if (from === "" && to === "") continue;
    return { "data-cond-time": `${from}-${to}` };
  }
  return undefined;
}

/**
 * Deep scan: does any widget in these sections (incl. nested container panels
 * and cardsGrid cards) carry a client-only condition? The page renderer loads
 * `runtime/conditions.js` ONLY when this is true. Pure; never throws.
 */
export function sectionsNeedConditionsRuntime(
  sections: readonly { widgets?: unknown }[] | undefined,
): boolean {
  if (!Array.isArray(sections)) return false;
  for (const section of sections) {
    const widgets = (section as { widgets?: unknown })?.widgets;
    if (!Array.isArray(widgets)) continue;
    for (const widget of widgets) {
      const conditions = (widget as { advanced?: { conditions?: unknown } })?.advanced
        ?.conditions;
      if (hasClientVisibilityCondition(conditions as VisibilityCondition[] | undefined)) {
        return true;
      }
      const props = (widget as { props?: { panels?: unknown; cards?: unknown } })?.props;
      const panels = props?.panels;
      if (Array.isArray(panels)) {
        for (const panel of panels) {
          const ps = (panel as { sections?: unknown })?.sections;
          if (Array.isArray(ps) && sectionsNeedConditionsRuntime(ps as { widgets?: unknown }[])) {
            return true;
          }
        }
      }
      const cards = props?.cards;
      if (Array.isArray(cards)) {
        for (const card of cards) {
          const cs = (card as { sections?: unknown })?.sections;
          if (Array.isArray(cs) && sectionsNeedConditionsRuntime(cs as { widgets?: unknown }[])) {
            return true;
          }
        }
      }
    }
  }
  return false;
}

// ---------------------------------------------------------------------------
// Normalizer / validator
// ---------------------------------------------------------------------------

/**
 * Normalizes a conditions array: keeps only well-formed, supported conditions;
 * a `dateRange` with neither bound is dropped (it would never hide anything).
 * Returns `undefined` when nothing remains.
 */
export function normalizeVisibilityConditions(
  value: unknown,
): VisibilityCondition[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out: VisibilityCondition[] = [];
  for (const raw of value) {
    if (!isRecord(raw)) continue;
    if (raw.type === "dateRange") {
      const start = isDateString(raw.start) ? raw.start : undefined;
      const end = isDateString(raw.end) ? raw.end : undefined;
      if (start === undefined && end === undefined) continue;
      out.push({
        type: "dateRange",
        ...(start ? { start } : {}),
        ...(end ? { end } : {}),
      });
    } else if (raw.type === "timeOfDay") {
      const from = parseHHMM(raw.from) !== undefined ? (raw.from as string) : undefined;
      const to = parseHHMM(raw.to) !== undefined ? (raw.to as string) : undefined;
      if (from === undefined && to === undefined) continue;
      out.push({
        type: "timeOfDay",
        ...(from ? { from } : {}),
        ...(to ? { to } : {}),
      });
    } else {
      continue;
    }
    if (out.length >= 8) break; // sane cap on an AND-list
  }
  return out.length > 0 ? out : undefined;
}

export type ConditionsValidationResult =
  | { ok: true }
  | { ok: false; errors: string[] };

export function validateVisibilityConditions(
  value: unknown,
): ConditionsValidationResult {
  if (value === undefined || value === null) return { ok: true };
  if (!Array.isArray(value)) {
    return { ok: false, errors: ["advanced.conditions must be an array"] };
  }
  const errors: string[] = [];
  value.forEach((raw, i) => {
    const path = `advanced.conditions[${i}]`;
    if (!isRecord(raw)) {
      errors.push(`${path} must be an object`);
      return;
    }
    if (raw.type === "dateRange") {
      for (const k of Object.keys(raw)) {
        if (!["type", "start", "end"].includes(k)) {
          errors.push(`${path} has unknown key "${k}"`);
        }
      }
      for (const key of ["start", "end"] as const) {
        if (raw[key] !== undefined && !isDateString(raw[key])) {
          errors.push(`${path}.${key} must be an ISO date/datetime string`);
        }
      }
      if (raw.start === undefined && raw.end === undefined) {
        errors.push(`${path} must set at least one of start/end`);
      }
    } else if (raw.type === "timeOfDay") {
      for (const k of Object.keys(raw)) {
        if (!["type", "from", "to"].includes(k)) {
          errors.push(`${path} has unknown key "${k}"`);
        }
      }
      for (const key of ["from", "to"] as const) {
        if (raw[key] !== undefined && parseHHMM(raw[key]) === undefined) {
          errors.push(`${path}.${key} must be an "HH:MM" 24h time`);
        }
      }
      if (raw.from === undefined && raw.to === undefined) {
        errors.push(`${path} must set at least one of from/to`);
      }
    } else {
      errors.push(`${path}.type must be one of: ${VISIBILITY_CONDITION_TYPES.join(", ")}`);
    }
  });
  return errors.length === 0 ? { ok: true } : { ok: false, errors };
}
