/**
 * progress-utils.ts — pure helpers for the `progress` leaf widget (W2).
 *
 * A Progress widget is a small stack of labelled progress bars ("skill bars"):
 * each item has a label, a 0–100 value, and a colour tone. Pure HTML + CSS, no
 * client JS. NOT a Design Unit / Container Widget.
 *
 * Rules (asserted in progress.assertions.ts):
 *   - Pure functions only. Never mutate inputs.
 *   - Every item gets a stable unique id; duplicates/missing ids repaired.
 *   - `value` clamped to [0, 100]; `tone` coerced to a known tone.
 *   - At most MAX_PROGRESS_ITEMS items.
 */

import type { ProgressItem, ProgressTone, ProgressWidgetProps } from "./schema";

export const PROGRESS_TONES = [
  "primary",
  "accent",
  "success",
  "warning",
  "danger",
  "neutral",
] as const;

export const MAX_PROGRESS_ITEMS = 12;
const MAX_LABEL_LENGTH = 80;
const DEFAULT_TONE: ProgressTone = "primary";

export type NormalizedProgressProps = {
  items: ProgressItem[];
  showValue: boolean;
};

let idCounter = 0;
export function genProgressItemId(): string {
  idCounter = (idCounter + 1) % 1_000_000;
  const rand = Math.random().toString(36).slice(2, 8);
  return `pg-${Date.now().toString(36)}${idCounter.toString(36)}${rand}`;
}

function coerceString(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.length > max ? value.slice(0, max) : value;
}

export function normalizeProgressTone(value: unknown): ProgressTone {
  return PROGRESS_TONES.includes(value as ProgressTone) ? (value as ProgressTone) : DEFAULT_TONE;
}

export function clampProgressValue(value: unknown): number {
  const n = typeof value === "number" && Number.isFinite(value) ? Math.round(value) : 0;
  if (n < 0) return 0;
  if (n > 100) return 100;
  return n;
}

function normalizeItem(entry: unknown, id: string): ProgressItem {
  const c = typeof entry === "object" && entry !== null ? (entry as Partial<ProgressItem>) : {};
  return {
    id,
    label: coerceString(c.label, MAX_LABEL_LENGTH),
    value: clampProgressValue(c.value),
    tone: normalizeProgressTone(c.tone),
  };
}

export function normalizeProgressProps(props: unknown): NormalizedProgressProps {
  const raw = typeof props === "object" && props !== null ? (props as Partial<ProgressWidgetProps>) : {};
  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const seen = new Set<string>();
  const items: ProgressItem[] = [];
  for (const entry of rawItems.slice(0, MAX_PROGRESS_ITEMS)) {
    const c = typeof entry === "object" && entry !== null ? (entry as Partial<ProgressItem>) : {};
    const rawId = typeof c.id === "string" ? c.id : "";
    const id = rawId && !seen.has(rawId) ? rawId : genProgressItemId();
    seen.add(id);
    items.push(normalizeItem(entry, id));
  }
  return { items, showValue: raw.showValue !== false };
}

export function addProgressItem(props: ProgressWidgetProps): ProgressWidgetProps {
  const n = normalizeProgressProps(props);
  if (n.items.length >= MAX_PROGRESS_ITEMS) return n;
  return { ...n, items: [...n.items, { id: genProgressItemId(), label: "", value: 50, tone: "primary" }] };
}

export function removeProgressItem(props: ProgressWidgetProps, itemId: string): ProgressWidgetProps {
  const n = normalizeProgressProps(props);
  return { ...n, items: n.items.filter((i) => i.id !== itemId) };
}

export function moveProgressItem(props: ProgressWidgetProps, index: number, delta: number): ProgressWidgetProps {
  const n = normalizeProgressProps(props);
  const items = [...n.items];
  const target = index + delta;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) return n;
  const [moved] = items.splice(index, 1);
  items.splice(target, 0, moved);
  return { ...n, items };
}

export function updateProgressItem(
  props: ProgressWidgetProps,
  itemId: string,
  patch: Partial<Omit<ProgressItem, "id">>,
): ProgressWidgetProps {
  const n = normalizeProgressProps(props);
  return {
    ...n,
    items: n.items.map((item) =>
      item.id === itemId
        ? {
            ...item,
            ...(patch.label !== undefined ? { label: coerceString(patch.label, MAX_LABEL_LENGTH) } : {}),
            ...(patch.value !== undefined ? { value: clampProgressValue(patch.value) } : {}),
            ...(patch.tone !== undefined ? { tone: normalizeProgressTone(patch.tone) } : {}),
          }
        : item,
    ),
  };
}

export function setProgressOption(
  props: ProgressWidgetProps,
  patch: Partial<Pick<ProgressWidgetProps, "showValue">>,
): ProgressWidgetProps {
  const n = normalizeProgressProps(props);
  return { ...n, ...(patch.showValue !== undefined ? { showValue: patch.showValue === true } : {}) };
}

export function deepCloneProgressProps(props: unknown): ProgressWidgetProps {
  const n = normalizeProgressProps(props);
  return { ...n, items: n.items.map((i) => ({ ...i, id: genProgressItemId() })) };
}

export function createDefaultProgressProps(): ProgressWidgetProps {
  return {
    showValue: true,
    items: [
      { id: genProgressItemId(), label: "", value: 80, tone: "primary" },
      { id: genProgressItemId(), label: "", value: 65, tone: "accent" },
      { id: genProgressItemId(), label: "", value: 90, tone: "success" },
    ],
  };
}

/** CSS colour for a tone (theme vars for primary/accent; fixed semantics otherwise). */
export function getProgressToneColor(tone: ProgressTone): string {
  switch (tone) {
    case "accent":
      return "var(--cms-color-accent, #7c3aed)";
    case "success":
      return "#16a34a";
    case "warning":
      return "#d97706";
    case "danger":
      return "#dc2626";
    case "neutral":
      return "#64748b";
    case "primary":
    default:
      return "var(--cms-color-primary, #2563eb)";
  }
}
