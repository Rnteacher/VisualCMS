/**
 * stats-utils.ts — pure helpers for the `stats` leaf widget (X7O-A).
 *
 * A Stats widget is a small responsive grid of static stat items (value +
 * label, with optional prefix/suffix/description). It is NOT a Design Unit and
 * NOT a Container Widget — it holds no nested layouts and never stores raw RGL.
 *
 * Rules (enforced here, asserted in stats-widgets.assertions.ts):
 *   - Pure functions only. No React, no DB, no I/O. Never mutate inputs.
 *   - Every item gets a stable, unique `id`; duplicates/missing ids are repaired.
 *   - All text fields are coerced to strings and length-capped.
 *   - At most MAX_STATS items.
 *   - Display options fall back to safe defaults.
 *   - `animate` is normalized to a boolean but the public renderer ALWAYS shows
 *     final values as text (zero-JS); the flag is forward-compat only.
 */

import type {
  StatItem,
  StatsAlign,
  StatsColumns,
  StatsStyle,
  StatsWidgetProps,
} from "./schema";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const STATS_COLUMNS = [2, 3, 4] as const;
export const STATS_ALIGNS = ["start", "center", "end"] as const;
export const STATS_STYLES = ["plain", "cards", "strip"] as const;

/** Hard cap on the number of stats in one widget. */
export const MAX_STATS = 8;

const MAX_VALUE_LENGTH = 40;
const MAX_LABEL_LENGTH = 120;
const MAX_AFFIX_LENGTH = 16;
const MAX_DESCRIPTION_LENGTH = 300;

const DEFAULT_COLUMNS: StatsColumns = 3;
const DEFAULT_ALIGN: StatsAlign = "center";
const DEFAULT_STYLE: StatsStyle = "plain";

export type NormalizedStatsProps = {
  items: StatItem[];
  columns: StatsColumns;
  align: StatsAlign;
  style: StatsStyle;
  animate: boolean;
};

// ---------------------------------------------------------------------------
// ID generation
// ---------------------------------------------------------------------------

let idCounter = 0;
export function genStatItemId(): string {
  idCounter = (idCounter + 1) % 1_000_000;
  const rand = Math.random().toString(36).slice(2, 8);
  return `st-${Date.now().toString(36)}${idCounter.toString(36)}${rand}`;
}

// ---------------------------------------------------------------------------
// Coercion / normalization
// ---------------------------------------------------------------------------

function coerceString(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  const s = value;
  return s.length > max ? s.slice(0, max) : s;
}

function normalizeColumns(value: unknown): StatsColumns {
  return STATS_COLUMNS.includes(value as StatsColumns)
    ? (value as StatsColumns)
    : DEFAULT_COLUMNS;
}

function normalizeAlign(value: unknown): StatsAlign {
  return STATS_ALIGNS.includes(value as StatsAlign)
    ? (value as StatsAlign)
    : DEFAULT_ALIGN;
}

function normalizeStyle(value: unknown): StatsStyle {
  return STATS_STYLES.includes(value as StatsStyle)
    ? (value as StatsStyle)
    : DEFAULT_STYLE;
}

function normalizeItem(entry: unknown, id: string): StatItem {
  const candidate =
    typeof entry === "object" && entry !== null
      ? (entry as Partial<StatItem>)
      : {};
  return {
    id,
    value: coerceString(candidate.value, MAX_VALUE_LENGTH),
    label: coerceString(candidate.label, MAX_LABEL_LENGTH),
    prefix: coerceString(candidate.prefix, MAX_AFFIX_LENGTH) || undefined,
    suffix: coerceString(candidate.suffix, MAX_AFFIX_LENGTH) || undefined,
    description:
      coerceString(candidate.description, MAX_DESCRIPTION_LENGTH) || undefined,
  };
}

export function normalizeStatsProps(props: unknown): NormalizedStatsProps {
  const raw =
    typeof props === "object" && props !== null
      ? (props as Partial<StatsWidgetProps>)
      : {};

  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const seenIds = new Set<string>();
  const items: StatItem[] = [];

  for (const entry of rawItems.slice(0, MAX_STATS)) {
    const candidate =
      typeof entry === "object" && entry !== null
        ? (entry as Partial<StatItem>)
        : {};
    const rawId = typeof candidate.id === "string" ? candidate.id : "";
    const id = rawId && !seenIds.has(rawId) ? rawId : genStatItemId();
    seenIds.add(id);
    items.push(normalizeItem(entry, id));
  }

  return {
    items,
    columns: normalizeColumns(raw.columns),
    align: normalizeAlign(raw.align),
    style: normalizeStyle(raw.style),
    animate: raw.animate === true,
  };
}

// ---------------------------------------------------------------------------
// Item operations (pure; never mutate input)
// ---------------------------------------------------------------------------

export function addStatItem(props: StatsWidgetProps): StatsWidgetProps {
  const normalized = normalizeStatsProps(props);
  if (normalized.items.length >= MAX_STATS) return normalized;
  return {
    ...normalized,
    items: [
      ...normalized.items,
      { id: genStatItemId(), value: "", label: "" },
    ],
  };
}

export function removeStatItem(
  props: StatsWidgetProps,
  itemId: string,
): StatsWidgetProps {
  const normalized = normalizeStatsProps(props);
  return { ...normalized, items: normalized.items.filter((i) => i.id !== itemId) };
}

export function updateStatItem(
  props: StatsWidgetProps,
  itemId: string,
  patch: Partial<Omit<StatItem, "id">>,
): StatsWidgetProps {
  const normalized = normalizeStatsProps(props);
  return {
    ...normalized,
    items: normalized.items.map((item) =>
      item.id === itemId
        ? {
            ...item,
            ...(patch.value !== undefined
              ? { value: coerceString(patch.value, MAX_VALUE_LENGTH) }
              : {}),
            ...(patch.label !== undefined
              ? { label: coerceString(patch.label, MAX_LABEL_LENGTH) }
              : {}),
            ...(patch.prefix !== undefined
              ? { prefix: coerceString(patch.prefix, MAX_AFFIX_LENGTH) || undefined }
              : {}),
            ...(patch.suffix !== undefined
              ? { suffix: coerceString(patch.suffix, MAX_AFFIX_LENGTH) || undefined }
              : {}),
            ...(patch.description !== undefined
              ? {
                  description:
                    coerceString(patch.description, MAX_DESCRIPTION_LENGTH) ||
                    undefined,
                }
              : {}),
          }
        : item,
    ),
  };
}

/** Moves an item by index delta (-1 = up/earlier, +1 = down/later). */
export function moveStatItem(
  props: StatsWidgetProps,
  index: number,
  delta: number,
): StatsWidgetProps {
  const normalized = normalizeStatsProps(props);
  const items = [...normalized.items];
  const target = index + delta;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) {
    return normalized;
  }
  const [moved] = items.splice(index, 1);
  items.splice(target, 0, moved);
  return { ...normalized, items };
}

export function setStatsOption(
  props: StatsWidgetProps,
  patch: Partial<Pick<StatsWidgetProps, "columns" | "align" | "style" | "animate">>,
): StatsWidgetProps {
  const normalized = normalizeStatsProps(props);
  return {
    ...normalized,
    ...(patch.columns !== undefined ? { columns: normalizeColumns(patch.columns) } : {}),
    ...(patch.align !== undefined ? { align: normalizeAlign(patch.align) } : {}),
    ...(patch.style !== undefined ? { style: normalizeStyle(patch.style) } : {}),
    ...(patch.animate !== undefined ? { animate: patch.animate === true } : {}),
  };
}

// ---------------------------------------------------------------------------
// Deep clone (duplicate widget / pattern insert): regenerate ids.
// ---------------------------------------------------------------------------

export function cloneStatItemsWithNewIds(items: StatItem[]): StatItem[] {
  return (Array.isArray(items) ? items : []).map((item) => ({
    ...item,
    id: genStatItemId(),
  }));
}

export function deepCloneStatsProps(props: unknown): StatsWidgetProps {
  const normalized = normalizeStatsProps(props);
  return { ...normalized, items: cloneStatItemsWithNewIds(normalized.items) };
}

// ---------------------------------------------------------------------------
// Factory (used by createDefaultWidget so each instance gets fresh ids)
// ---------------------------------------------------------------------------

export function createDefaultStatsProps(): StatsWidgetProps {
  return {
    items: [
      { id: genStatItemId(), value: "100", suffix: "+", label: "" },
      { id: genStatItemId(), value: "24", suffix: "/7", label: "" },
      { id: genStatItemId(), value: "15", label: "" },
    ],
    columns: 3,
    align: "center",
    style: "plain",
    animate: false,
  };
}

// ---------------------------------------------------------------------------
// Allowlisted Tailwind class helpers (static literals only).
// ---------------------------------------------------------------------------

export function getStatsColumnsClass(columns: StatsColumns): string {
  switch (columns) {
    case 2:
      return "grid-cols-1 sm:grid-cols-2";
    case 4:
      return "grid-cols-2 sm:grid-cols-2 lg:grid-cols-4";
    case 3:
    default:
      return "grid-cols-1 sm:grid-cols-3";
  }
}

export function getStatsAlignClass(align: StatsAlign): string {
  switch (align) {
    case "start":
      return "text-start items-start";
    case "end":
      return "text-end items-end";
    case "center":
    default:
      return "text-center items-center";
  }
}
