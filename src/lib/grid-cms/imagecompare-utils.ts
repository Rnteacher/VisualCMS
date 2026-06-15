/**
 * imagecompare-utils.ts — pure helpers for the `imageCompare` leaf widget (W2).
 *
 * A before/after image slider with a draggable divider. SSR renders a static
 * split at `startPosition`; `runtime/compare.js` makes the divider draggable
 * (gated — loaded only when a ready imageCompare widget is present). JS-off ⇒
 * the static split is shown (fully functional, just not draggable).
 */

import type { GridSection, ImageCompareWidgetProps } from "./schema";

const MAX_URL = 2048;
const MAX_LABEL = 60;

export type ImageCompareOrientation = "horizontal" | "vertical";

export type NormalizedImageCompareProps = {
  beforeUrl: string;
  afterUrl: string;
  beforeLabel: string;
  afterLabel: string;
  startPosition: number;
  orientation: ImageCompareOrientation;
};

function coerceString(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.length > max ? value.slice(0, max) : value;
}

/** A relative or http(s) image URL is renderable; anything else → "". */
export function safeImageUrl(value: unknown): string {
  const s = coerceString(value, MAX_URL).trim();
  if (!s) return "";
  // eslint-disable-next-line no-control-regex
  if (/[\x00-\x1f\x7f]/.test(s) || s.includes("\\") || s.startsWith("//")) return "";
  if (s.startsWith("/") || s.startsWith("https://") || s.startsWith("http://")) return s;
  return "";
}

export function clampComparePosition(value: unknown): number {
  const n = typeof value === "number" && Number.isFinite(value) ? Math.round(value) : 50;
  if (n < 0) return 0;
  if (n > 100) return 100;
  return n;
}

export function normalizeImageCompareProps(props: unknown): NormalizedImageCompareProps {
  const raw = typeof props === "object" && props !== null ? (props as Partial<ImageCompareWidgetProps>) : {};
  return {
    beforeUrl: safeImageUrl(raw.beforeUrl),
    afterUrl: safeImageUrl(raw.afterUrl),
    beforeLabel: coerceString(raw.beforeLabel, MAX_LABEL).trim(),
    afterLabel: coerceString(raw.afterLabel, MAX_LABEL).trim(),
    startPosition: clampComparePosition(raw.startPosition),
    orientation: raw.orientation === "vertical" ? "vertical" : "horizontal",
  };
}

export function setImageCompareOption(
  props: ImageCompareWidgetProps,
  patch: Partial<Pick<ImageCompareWidgetProps, "beforeUrl" | "afterUrl" | "beforeLabel" | "afterLabel" | "startPosition" | "orientation">>,
): ImageCompareWidgetProps {
  const n = normalizeImageCompareProps(props);
  return {
    ...n,
    ...(patch.beforeUrl !== undefined ? { beforeUrl: safeImageUrl(patch.beforeUrl) } : {}),
    ...(patch.afterUrl !== undefined ? { afterUrl: safeImageUrl(patch.afterUrl) } : {}),
    ...(patch.beforeLabel !== undefined ? { beforeLabel: coerceString(patch.beforeLabel, MAX_LABEL) } : {}),
    ...(patch.afterLabel !== undefined ? { afterLabel: coerceString(patch.afterLabel, MAX_LABEL) } : {}),
    ...(patch.startPosition !== undefined ? { startPosition: clampComparePosition(patch.startPosition) } : {}),
    ...(patch.orientation !== undefined ? { orientation: patch.orientation === "vertical" ? "vertical" : "horizontal" } : {}),
  };
}

/** Ready = both images present (the only state that needs the runtime / renders). */
export function imageCompareReady(props: ImageCompareWidgetProps): boolean {
  const n = normalizeImageCompareProps(props);
  return Boolean(n.beforeUrl && n.afterUrl);
}

/** True when a section tree has a ready imageCompare widget (needs compare.js). */
export function sectionsNeedCompareRuntime(sections: GridSection[]): boolean {
  for (const section of sections) {
    for (const widget of section.widgets) {
      if (widget.type === "imageCompare" && imageCompareReady(widget.props as ImageCompareWidgetProps)) {
        return true;
      }
    }
  }
  return false;
}
