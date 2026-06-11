/**
 * faq-utils.ts — pure helpers for the `faq` leaf widget (X7O-C).
 *
 * A FAQ is a flat list of question/answer items rendered with native
 * <details>/<summary>. It is NOT the Accordion Container Widget — it stores
 * structured Q/A directly in props, holds no nested layouts/sections, and never
 * stores raw RGL keys.
 *
 * Rules (enforced here, asserted in faq.assertions.ts):
 *   - Pure functions only. No React, no DB, no I/O. Never mutate inputs.
 *   - Every item gets a stable, unique `id`; duplicates/missing ids are repaired.
 *   - question/answer coerced to strings and length-capped (answers keep line
 *     breaks; no raw HTML is ever stored or emitted).
 *   - At most MAX_FAQ_ITEMS items. behavior/style fall back to safe defaults.
 */

import type { FaqBehavior, FaqItem, FaqStyle, FaqWidgetProps } from "./schema";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const FAQ_BEHAVIORS = ["multiple", "single"] as const;
export const FAQ_STYLES = ["plain", "cards"] as const;

/** Hard cap on the number of FAQ items in one widget. */
export const MAX_FAQ_ITEMS = 12;

const MAX_QUESTION_LENGTH = 300;
const MAX_ANSWER_LENGTH = 2000;

const DEFAULT_BEHAVIOR: FaqBehavior = "multiple";
const DEFAULT_STYLE: FaqStyle = "cards";
const DEFAULT_ITEM_COUNT = 3;

export type NormalizedFaqProps = {
  items: FaqItem[];
  behavior: FaqBehavior;
  style: FaqStyle;
};

// ---------------------------------------------------------------------------
// ID generation
// ---------------------------------------------------------------------------

let idCounter = 0;
export function genFaqItemId(): string {
  idCounter = (idCounter + 1) % 1_000_000;
  const rand = Math.random().toString(36).slice(2, 8);
  return `fq-${Date.now().toString(36)}${idCounter.toString(36)}${rand}`;
}

// ---------------------------------------------------------------------------
// Coercion / normalization
// ---------------------------------------------------------------------------

function coerceString(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  const s = value;
  return s.length > max ? s.slice(0, max) : s;
}

function normalizeBehavior(value: unknown): FaqBehavior {
  return FAQ_BEHAVIORS.includes(value as FaqBehavior) ? (value as FaqBehavior) : DEFAULT_BEHAVIOR;
}

function normalizeStyle(value: unknown): FaqStyle {
  return FAQ_STYLES.includes(value as FaqStyle) ? (value as FaqStyle) : DEFAULT_STYLE;
}

export function normalizeFaqProps(props: unknown): NormalizedFaqProps {
  const raw =
    typeof props === "object" && props !== null
      ? (props as Partial<FaqWidgetProps>)
      : {};

  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const seenIds = new Set<string>();
  const items: FaqItem[] = [];

  for (const entry of rawItems.slice(0, MAX_FAQ_ITEMS)) {
    const candidate =
      typeof entry === "object" && entry !== null
        ? (entry as Partial<FaqItem>)
        : {};
    const rawId = typeof candidate.id === "string" ? candidate.id : "";
    const id = rawId && !seenIds.has(rawId) ? rawId : genFaqItemId();
    seenIds.add(id);

    items.push({
      id,
      question: coerceString(candidate.question, MAX_QUESTION_LENGTH),
      answer: coerceString(candidate.answer, MAX_ANSWER_LENGTH),
      ...(candidate.initiallyOpen === true ? { initiallyOpen: true } : {}),
    });
  }

  return {
    items,
    behavior: normalizeBehavior(raw.behavior),
    style: normalizeStyle(raw.style),
  };
}

// ---------------------------------------------------------------------------
// Item operations (pure; never mutate input)
// ---------------------------------------------------------------------------

export function addFaqItem(props: FaqWidgetProps): FaqWidgetProps {
  const normalized = normalizeFaqProps(props);
  if (normalized.items.length >= MAX_FAQ_ITEMS) return normalized;
  return {
    ...normalized,
    items: [...normalized.items, { id: genFaqItemId(), question: "", answer: "" }],
  };
}

export function removeFaqItem(props: FaqWidgetProps, itemId: string): FaqWidgetProps {
  const normalized = normalizeFaqProps(props);
  return { ...normalized, items: normalized.items.filter((i) => i.id !== itemId) };
}

export function updateFaqItem(
  props: FaqWidgetProps,
  itemId: string,
  patch: { question?: string; answer?: string; initiallyOpen?: boolean },
): FaqWidgetProps {
  const normalized = normalizeFaqProps(props);
  return {
    ...normalized,
    items: normalized.items.map((item) => {
      if (item.id !== itemId) return item;
      const next: FaqItem = { ...item };
      if (patch.question !== undefined) next.question = coerceString(patch.question, MAX_QUESTION_LENGTH);
      if (patch.answer !== undefined) next.answer = coerceString(patch.answer, MAX_ANSWER_LENGTH);
      if (patch.initiallyOpen !== undefined) {
        if (patch.initiallyOpen === true) next.initiallyOpen = true;
        else delete next.initiallyOpen;
      }
      return next;
    }),
  };
}

/** Moves an item by index delta (-1 = up/earlier, +1 = down/later). */
export function moveFaqItem(
  props: FaqWidgetProps,
  index: number,
  delta: number,
): FaqWidgetProps {
  const normalized = normalizeFaqProps(props);
  const items = [...normalized.items];
  const target = index + delta;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) {
    return normalized;
  }
  const [moved] = items.splice(index, 1);
  items.splice(target, 0, moved);
  return { ...normalized, items };
}

export function setFaqOption(
  props: FaqWidgetProps,
  patch: Partial<Pick<FaqWidgetProps, "behavior" | "style">>,
): FaqWidgetProps {
  const normalized = normalizeFaqProps(props);
  return {
    ...normalized,
    ...(patch.behavior !== undefined ? { behavior: normalizeBehavior(patch.behavior) } : {}),
    ...(patch.style !== undefined ? { style: normalizeStyle(patch.style) } : {}),
  };
}

// ---------------------------------------------------------------------------
// Deep clone (duplicate widget / pattern insert): regenerate ids.
// ---------------------------------------------------------------------------

export function cloneFaqItemsWithNewIds(items: FaqItem[]): FaqItem[] {
  return (Array.isArray(items) ? items : []).map((item) => ({
    ...item,
    id: genFaqItemId(),
  }));
}

export function deepCloneFaqProps(props: unknown): FaqWidgetProps {
  const normalized = normalizeFaqProps(props);
  return { ...normalized, items: cloneFaqItemsWithNewIds(normalized.items) };
}

// ---------------------------------------------------------------------------
// Factory (used by createDefaultWidget)
// ---------------------------------------------------------------------------

export function createDefaultFaqProps(): FaqWidgetProps {
  return {
    items: Array.from({ length: DEFAULT_ITEM_COUNT }, () => ({
      id: genFaqItemId(),
      question: "",
      answer: "",
    })),
    behavior: DEFAULT_BEHAVIOR,
    style: DEFAULT_STYLE,
  };
}
