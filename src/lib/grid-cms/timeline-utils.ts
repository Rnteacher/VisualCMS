/**
 * timeline-utils.ts — pure helpers for the `timeline` leaf widget (X7O-D).
 *
 * A Timeline is a flat ordered list of steps/milestones/events (marker + title +
 * optional text + optional meta). It is NOT a Design Unit and NOT a Container
 * Widget — no nested layouts, no media, never stores raw RGL keys.
 *
 * Rules (enforced here, asserted in timeline.assertions.ts):
 *   - Pure functions only. No React, no DB, no I/O. Never mutate inputs.
 *   - Every item gets a stable, unique `id`; duplicates/missing ids are repaired.
 *   - Icons come ONLY from the curated allowlist; unknown ids drop to undefined.
 *   - Strings are coerced and length-capped. At most MAX_TIMELINE_ITEMS items.
 *   - Display options fall back to safe defaults.
 */

import { isIconName } from "./foundation-widgets";
import type {
  TimelineAlign,
  TimelineItem,
  TimelineLayout,
  TimelineMarkerStyle,
  TimelineWidgetProps,
} from "./schema";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const TIMELINE_LAYOUTS = ["vertical", "horizontal"] as const;
export const TIMELINE_MARKER_STYLES = ["number", "dot", "icon"] as const;
export const TIMELINE_ALIGNS = ["start", "center"] as const;

/** Hard cap on the number of timeline items in one widget. */
export const MAX_TIMELINE_ITEMS = 12;

const MAX_TITLE_LENGTH = 160;
const MAX_TEXT_LENGTH = 600;
const MAX_META_LENGTH = 80;

const DEFAULT_LAYOUT: TimelineLayout = "vertical";
const DEFAULT_MARKER_STYLE: TimelineMarkerStyle = "number";
const DEFAULT_ALIGN: TimelineAlign = "start";
const DEFAULT_ITEM_COUNT = 3;

export type NormalizedTimelineProps = {
  items: TimelineItem[];
  layout: TimelineLayout;
  markerStyle: TimelineMarkerStyle;
  align: TimelineAlign;
};

// ---------------------------------------------------------------------------
// ID generation
// ---------------------------------------------------------------------------

let idCounter = 0;
export function genTimelineItemId(): string {
  idCounter = (idCounter + 1) % 1_000_000;
  const rand = Math.random().toString(36).slice(2, 8);
  return `tl-${Date.now().toString(36)}${idCounter.toString(36)}${rand}`;
}

// ---------------------------------------------------------------------------
// Coercion / normalization
// ---------------------------------------------------------------------------

function coerceString(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  const s = value;
  return s.length > max ? s.slice(0, max) : s;
}

function normalizeIcon(value: unknown): string | undefined {
  return isIconName(value) ? (value as string) : undefined;
}

function normalizeLayout(value: unknown): TimelineLayout {
  return TIMELINE_LAYOUTS.includes(value as TimelineLayout)
    ? (value as TimelineLayout)
    : DEFAULT_LAYOUT;
}

function normalizeMarkerStyle(value: unknown): TimelineMarkerStyle {
  return TIMELINE_MARKER_STYLES.includes(value as TimelineMarkerStyle)
    ? (value as TimelineMarkerStyle)
    : DEFAULT_MARKER_STYLE;
}

function normalizeAlign(value: unknown): TimelineAlign {
  return TIMELINE_ALIGNS.includes(value as TimelineAlign)
    ? (value as TimelineAlign)
    : DEFAULT_ALIGN;
}

export function normalizeTimelineProps(props: unknown): NormalizedTimelineProps {
  const raw =
    typeof props === "object" && props !== null
      ? (props as Partial<TimelineWidgetProps>)
      : {};

  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const seenIds = new Set<string>();
  const items: TimelineItem[] = [];

  for (const entry of rawItems.slice(0, MAX_TIMELINE_ITEMS)) {
    const candidate =
      typeof entry === "object" && entry !== null
        ? (entry as Partial<TimelineItem>)
        : {};
    const rawId = typeof candidate.id === "string" ? candidate.id : "";
    const id = rawId && !seenIds.has(rawId) ? rawId : genTimelineItemId();
    seenIds.add(id);

    const text = coerceString(candidate.text, MAX_TEXT_LENGTH);
    const meta = coerceString(candidate.meta, MAX_META_LENGTH);
    const icon = normalizeIcon(candidate.icon);
    items.push({
      id,
      title: coerceString(candidate.title, MAX_TITLE_LENGTH),
      ...(text ? { text } : {}),
      ...(meta ? { meta } : {}),
      ...(icon ? { icon } : {}),
    });
  }

  return {
    items,
    layout: normalizeLayout(raw.layout),
    markerStyle: normalizeMarkerStyle(raw.markerStyle),
    align: normalizeAlign(raw.align),
  };
}

// ---------------------------------------------------------------------------
// Item operations (pure; never mutate input)
// ---------------------------------------------------------------------------

export function addTimelineItem(props: TimelineWidgetProps): TimelineWidgetProps {
  const normalized = normalizeTimelineProps(props);
  if (normalized.items.length >= MAX_TIMELINE_ITEMS) return normalized;
  return {
    ...normalized,
    items: [...normalized.items, { id: genTimelineItemId(), title: "" }],
  };
}

export function removeTimelineItem(
  props: TimelineWidgetProps,
  itemId: string,
): TimelineWidgetProps {
  const normalized = normalizeTimelineProps(props);
  return { ...normalized, items: normalized.items.filter((i) => i.id !== itemId) };
}

export function updateTimelineItem(
  props: TimelineWidgetProps,
  itemId: string,
  patch: { title?: string; text?: string; meta?: string; icon?: string | null },
): TimelineWidgetProps {
  const normalized = normalizeTimelineProps(props);
  return {
    ...normalized,
    items: normalized.items.map((item) => {
      if (item.id !== itemId) return item;
      const next: TimelineItem = { ...item };
      if (patch.title !== undefined) next.title = coerceString(patch.title, MAX_TITLE_LENGTH);
      if (patch.text !== undefined) {
        const v = coerceString(patch.text, MAX_TEXT_LENGTH);
        if (v) next.text = v;
        else delete next.text;
      }
      if (patch.meta !== undefined) {
        const v = coerceString(patch.meta, MAX_META_LENGTH);
        if (v) next.meta = v;
        else delete next.meta;
      }
      if (patch.icon !== undefined) {
        const v = normalizeIcon(patch.icon);
        if (v) next.icon = v;
        else delete next.icon;
      }
      return next;
    }),
  };
}

/** Moves an item by index delta (-1 = up/earlier, +1 = down/later). */
export function moveTimelineItem(
  props: TimelineWidgetProps,
  index: number,
  delta: number,
): TimelineWidgetProps {
  const normalized = normalizeTimelineProps(props);
  const items = [...normalized.items];
  const target = index + delta;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) {
    return normalized;
  }
  const [moved] = items.splice(index, 1);
  items.splice(target, 0, moved);
  return { ...normalized, items };
}

export function setTimelineOption(
  props: TimelineWidgetProps,
  patch: Partial<Pick<TimelineWidgetProps, "layout" | "markerStyle" | "align">>,
): TimelineWidgetProps {
  const normalized = normalizeTimelineProps(props);
  return {
    ...normalized,
    ...(patch.layout !== undefined ? { layout: normalizeLayout(patch.layout) } : {}),
    ...(patch.markerStyle !== undefined ? { markerStyle: normalizeMarkerStyle(patch.markerStyle) } : {}),
    ...(patch.align !== undefined ? { align: normalizeAlign(patch.align) } : {}),
  };
}

// ---------------------------------------------------------------------------
// Deep clone (duplicate widget / pattern insert): regenerate ids.
// ---------------------------------------------------------------------------

export function cloneTimelineItemsWithNewIds(items: TimelineItem[]): TimelineItem[] {
  return (Array.isArray(items) ? items : []).map((item) => ({
    ...item,
    id: genTimelineItemId(),
  }));
}

export function deepCloneTimelineProps(props: unknown): TimelineWidgetProps {
  const normalized = normalizeTimelineProps(props);
  return { ...normalized, items: cloneTimelineItemsWithNewIds(normalized.items) };
}

// ---------------------------------------------------------------------------
// Factory (used by createDefaultWidget)
// ---------------------------------------------------------------------------

export function createDefaultTimelineProps(): TimelineWidgetProps {
  return {
    items: Array.from({ length: DEFAULT_ITEM_COUNT }, () => ({
      id: genTimelineItemId(),
      title: "",
    })),
    layout: DEFAULT_LAYOUT,
    markerStyle: DEFAULT_MARKER_STYLE,
    align: DEFAULT_ALIGN,
  };
}
