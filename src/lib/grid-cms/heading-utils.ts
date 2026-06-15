/**
 * heading-utils — pure normalizer for the Heading v2 widget (Phase W1).
 *
 * Heading v2 is additive: the existing `{text, level}` still works, plus an
 * optional eyebrow, a two-tone `highlight` span, a `subtitle`, and an animated
 * `rotate` word list driven by `runtime/textfx.js`. SSR renders the first
 * rotating word, so content is fully visible with JS disabled.
 *
 * Pure: no React, no Supabase, no `server-only`, no Hebrew.
 */

import type {
  HeadingRotate,
  HeadingRotateMode,
  HeadingWidgetProps,
} from "./schema";

export const HEADING_LEVELS = ["h1", "h2", "h3", "h4"] as const;
export const HEADING_ROTATE_MODES: readonly HeadingRotateMode[] = ["fade", "type"];

const DEFAULT_LEVEL: HeadingWidgetProps["level"] = "h2";
const MAX_TEXT_LENGTH = 240;
const MAX_LABEL_LENGTH = 120;
export const MAX_ROTATE_WORDS = 8;
const MAX_ROTATE_WORD_LENGTH = 60;

export type NormalizedHeadingProps = {
  text: string;
  level: HeadingWidgetProps["level"];
  eyebrow?: string;
  highlight?: string;
  subtitle?: string;
  rotate?: HeadingRotate;
};

function coerce(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed;
}

function normalizeLevel(value: unknown): HeadingWidgetProps["level"] {
  return (HEADING_LEVELS as readonly string[]).includes(value as string)
    ? (value as HeadingWidgetProps["level"])
    : DEFAULT_LEVEL;
}

function normalizeRotate(value: unknown): HeadingRotate | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const raw = value as { words?: unknown; mode?: unknown };
  if (!Array.isArray(raw.words)) return undefined;
  const words: string[] = [];
  for (const w of raw.words) {
    const word = coerce(w, MAX_ROTATE_WORD_LENGTH);
    if (word) words.push(word);
    if (words.length >= MAX_ROTATE_WORDS) break;
  }
  if (words.length === 0) return undefined;
  const mode: HeadingRotateMode =
    raw.mode === "type" ? "type" : "fade";
  return { words, mode };
}

/** Normalizes Heading v2 props; drops empty optional fields. Pure. */
export function normalizeHeadingProps(props: unknown): NormalizedHeadingProps {
  const raw =
    typeof props === "object" && props !== null
      ? (props as Partial<HeadingWidgetProps>)
      : {};
  const out: NormalizedHeadingProps = {
    text: coerce(raw.text, MAX_TEXT_LENGTH),
    level: normalizeLevel(raw.level),
  };
  const eyebrow = coerce(raw.eyebrow, MAX_LABEL_LENGTH);
  if (eyebrow) out.eyebrow = eyebrow;
  const highlight = coerce(raw.highlight, MAX_LABEL_LENGTH);
  if (highlight) out.highlight = highlight;
  const subtitle = coerce(raw.subtitle, MAX_TEXT_LENGTH);
  if (subtitle) out.subtitle = subtitle;
  const rotate = normalizeRotate(raw.rotate);
  if (rotate) out.rotate = rotate;
  return out;
}

/** A heading needs `runtime/textfx.js` only when it has 2+ rotating words. */
export function headingNeedsTextfx(props: unknown): boolean {
  const r = normalizeRotate((props as { rotate?: unknown })?.rotate);
  return !!r && r.words.length >= 2;
}

/**
 * Deep scan (incl. nested container panels / cardsGrid cards): does any heading
 * use animated rotating text? The page renderer loads `runtime/textfx.js` ONLY
 * when this is true. Pure; never throws.
 */
export function sectionsNeedTextfxRuntime(
  sections: readonly { widgets?: unknown }[] | undefined,
): boolean {
  if (!Array.isArray(sections)) return false;
  for (const section of sections) {
    const widgets = (section as { widgets?: unknown })?.widgets;
    if (!Array.isArray(widgets)) continue;
    for (const widget of widgets) {
      const w = widget as { type?: string; props?: Record<string, unknown> };
      if (w?.type === "heading" && headingNeedsTextfx(w.props)) return true;
      const props = w?.props as { panels?: unknown; cards?: unknown } | undefined;
      const panels = props?.panels;
      if (Array.isArray(panels)) {
        for (const panel of panels) {
          const ps = (panel as { sections?: unknown })?.sections;
          if (Array.isArray(ps) && sectionsNeedTextfxRuntime(ps as { widgets?: unknown }[])) {
            return true;
          }
        }
      }
      const cards = props?.cards;
      if (Array.isArray(cards)) {
        for (const card of cards) {
          const cs = (card as { sections?: unknown })?.sections;
          if (Array.isArray(cs) && sectionsNeedTextfxRuntime(cs as { widgets?: unknown }[])) {
            return true;
          }
        }
      }
    }
  }
  return false;
}

/** Sets Heading v2 option fields, coercing/clamping. Editor helper. Pure. */
export function setHeadingOptions(
  props: HeadingWidgetProps,
  patch: Partial<Pick<HeadingWidgetProps, "eyebrow" | "highlight" | "subtitle" | "rotate">>,
): HeadingWidgetProps {
  const normalized = normalizeHeadingProps(props);
  const next: HeadingWidgetProps = { text: normalized.text, level: normalized.level };
  if (normalized.eyebrow) next.eyebrow = normalized.eyebrow;
  if (normalized.highlight) next.highlight = normalized.highlight;
  if (normalized.subtitle) next.subtitle = normalized.subtitle;
  if (normalized.rotate) next.rotate = normalized.rotate;

  if ("eyebrow" in patch) {
    const v = coerce(patch.eyebrow, MAX_LABEL_LENGTH);
    if (v) next.eyebrow = v;
    else delete next.eyebrow;
  }
  if ("highlight" in patch) {
    const v = coerce(patch.highlight, MAX_LABEL_LENGTH);
    if (v) next.highlight = v;
    else delete next.highlight;
  }
  if ("subtitle" in patch) {
    const v = coerce(patch.subtitle, MAX_TEXT_LENGTH);
    if (v) next.subtitle = v;
    else delete next.subtitle;
  }
  if ("rotate" in patch) {
    const r = normalizeRotate(patch.rotate);
    if (r) next.rotate = r;
    else delete next.rotate;
  }
  return next;
}
