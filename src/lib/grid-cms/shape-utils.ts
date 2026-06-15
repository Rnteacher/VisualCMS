/**
 * shape-utils.ts — pure helpers for the `shape` leaf widget (W1).
 *
 * A Shape is a single curated decorative SVG filled with a theme color token.
 * No arbitrary SVG/HTML, no upload, no links, no scripts. SSR-only, zero JS.
 */

import type { ShapeKind, ShapeTone, ShapeWidgetProps } from "./schema";

export const SHAPE_KINDS: readonly ShapeKind[] = [
  "blob",
  "circle",
  "square",
  "triangle",
  "wave",
  "diagonal",
  "ring",
  "star",
];

export const SHAPE_TONES: readonly ShapeTone[] = [
  "primary",
  "accent",
  "muted",
  "text",
];

const DEFAULT_KIND: ShapeKind = "blob";
const DEFAULT_TONE: ShapeTone = "primary";
const DEFAULT_OPACITY = 100;

/** Theme CSS variable a tone resolves to (with a safe literal fallback). */
export const SHAPE_TONE_VAR: Record<ShapeTone, string> = {
  primary: "var(--cms-color-primary, #4f46e5)",
  accent: "var(--cms-color-accent, #0ea5e9)",
  muted: "var(--cms-color-muted-text, #64748b)",
  text: "var(--cms-color-text, #0f172a)",
};

export type NormalizedShapeProps = {
  kind: ShapeKind;
  tone: ShapeTone;
  opacity: number;
};

function normalizeKind(value: unknown): ShapeKind {
  return SHAPE_KINDS.includes(value as ShapeKind)
    ? (value as ShapeKind)
    : DEFAULT_KIND;
}

function normalizeTone(value: unknown): ShapeTone {
  return SHAPE_TONES.includes(value as ShapeTone)
    ? (value as ShapeTone)
    : DEFAULT_TONE;
}

function normalizeOpacity(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return DEFAULT_OPACITY;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function normalizeShapeProps(props: unknown): NormalizedShapeProps {
  const raw =
    typeof props === "object" && props !== null
      ? (props as Partial<ShapeWidgetProps>)
      : {};
  return {
    kind: normalizeKind(raw.kind),
    tone: normalizeTone(raw.tone),
    opacity: normalizeOpacity(raw.opacity),
  };
}

export function setShapeOptions(
  props: ShapeWidgetProps,
  patch: Partial<ShapeWidgetProps>,
): ShapeWidgetProps {
  const normalized = normalizeShapeProps(props);
  return {
    kind: patch.kind !== undefined ? normalizeKind(patch.kind) : normalized.kind,
    tone: patch.tone !== undefined ? normalizeTone(patch.tone) : normalized.tone,
    opacity:
      patch.opacity !== undefined
        ? normalizeOpacity(patch.opacity)
        : normalized.opacity,
  };
}
