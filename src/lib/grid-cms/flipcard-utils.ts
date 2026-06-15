/**
 * flipcard-utils.ts — pure helpers for the `flipCard` leaf widget (W2).
 *
 * A card with a front and back face that flips on hover / focus. Pure CSS 3D
 * transform — ZERO client JS. NOT a Design Unit / Container Widget.
 */

import type { FlipCardWidgetProps } from "./schema";

const MAX_HEADING = 80;
const MAX_TEXT = 300;
const MIN_HEIGHT = 120;
const MAX_HEIGHT = 800;
const DEFAULT_HEIGHT = 220;

export type NormalizedFlipCardProps = {
  frontHeading: string;
  frontText: string;
  backHeading: string;
  backText: string;
  height: number;
};

function coerceString(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.length > max ? value.slice(0, max) : value;
}

export function clampFlipHeight(value: unknown): number {
  const n = typeof value === "number" && Number.isFinite(value) ? Math.round(value) : DEFAULT_HEIGHT;
  if (n < MIN_HEIGHT) return MIN_HEIGHT;
  if (n > MAX_HEIGHT) return MAX_HEIGHT;
  return n;
}

export function normalizeFlipCardProps(props: unknown): NormalizedFlipCardProps {
  const raw = typeof props === "object" && props !== null ? (props as Partial<FlipCardWidgetProps>) : {};
  return {
    frontHeading: coerceString(raw.frontHeading, MAX_HEADING),
    frontText: coerceString(raw.frontText, MAX_TEXT),
    backHeading: coerceString(raw.backHeading, MAX_HEADING),
    backText: coerceString(raw.backText, MAX_TEXT),
    height: clampFlipHeight(raw.height),
  };
}

export function setFlipCardOption(
  props: FlipCardWidgetProps,
  patch: Partial<Pick<FlipCardWidgetProps, "frontHeading" | "frontText" | "backHeading" | "backText" | "height">>,
): FlipCardWidgetProps {
  const n = normalizeFlipCardProps(props);
  return {
    ...n,
    ...(patch.frontHeading !== undefined ? { frontHeading: coerceString(patch.frontHeading, MAX_HEADING) } : {}),
    ...(patch.frontText !== undefined ? { frontText: coerceString(patch.frontText, MAX_TEXT) } : {}),
    ...(patch.backHeading !== undefined ? { backHeading: coerceString(patch.backHeading, MAX_HEADING) } : {}),
    ...(patch.backText !== undefined ? { backText: coerceString(patch.backText, MAX_TEXT) } : {}),
    ...(patch.height !== undefined ? { height: clampFlipHeight(patch.height) } : {}),
  };
}
