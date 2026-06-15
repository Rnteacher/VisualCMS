/**
 * ImageCompareWidget — public renderer for the `imageCompare` leaf widget (W2).
 *
 * A before/after image slider. Both images are full-width; the BEFORE image is
 * clipped on the right via `clip-path` keyed off a `--vc-pos` CSS variable, and a
 * divider handle sits at the same position. SSR renders a static split at
 * `startPosition`; `runtime/compare.js` (gated, injected by the page) makes the
 * divider draggable. JS-off ⇒ the static split. RGL-free, no inline scripts.
 */

import type { CSSProperties } from "react";
import type { ImageCompareWidgetProps } from "@/lib/grid-cms/schema";
import { normalizeImageCompareProps } from "@/lib/grid-cms/imagecompare-utils";

export function ImageCompareWidget({ props }: { props: ImageCompareWidgetProps }) {
  const { beforeUrl, afterUrl, beforeLabel, afterLabel, startPosition, orientation } =
    normalizeImageCompareProps(props);

  // Needs both images to render meaningfully.
  if (!beforeUrl || !afterUrl) return null;

  const rootStyle = { ["--vc-pos" as string]: `${startPosition}%` } as CSSProperties;
  const vertical = orientation === "vertical";

  return (
    <div
      data-widget="imageCompare"
      data-widget-type="imageCompare"
      data-compare
      data-compare-orientation={orientation}
      className={`vc-compare relative w-full select-none overflow-hidden rounded-lg${vertical ? " vc-compare-vertical" : ""}`}
      style={rootStyle}
    >
      {/* AFTER (full, underneath — shows on the right of the divider). */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={afterUrl} alt="" className="block w-full" draggable={false} />
      {afterLabel ? (
        <span className="absolute bottom-2 right-2 rounded bg-black/60 px-2 py-0.5 text-xs font-medium text-white">
          {afterLabel}
        </span>
      ) : null}

      {/* BEFORE (clipped overlay — shows on the left of the divider). */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={beforeUrl} alt="" className="vc-compare-before absolute inset-0 w-full" draggable={false} />
      {beforeLabel ? (
        <span className="absolute bottom-2 left-2 rounded bg-black/60 px-2 py-0.5 text-xs font-medium text-white">
          {beforeLabel}
        </span>
      ) : null}

      {/* Divider handle */}
      <div className="vc-compare-handle" aria-hidden>
        <span className="vc-compare-grip" />
      </div>
    </div>
  );
}
