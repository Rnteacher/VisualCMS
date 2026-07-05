"use client";

/**
 * SplitRatioControl — M6 split-mode editor: a draggable divider that sets the
 * `splitParallel` left-column ratio continuously (replacing the discrete picker).
 * All pointer→ratio math lives in the pure `editor-split` core; this is the thin
 * shell (pointer drag + keyboard). Rendered LTR so the handle fraction maps
 * directly to the left-column %.
 */

import { useRef } from "react";
import {
  splitRatioFromPointerX,
  snapSplitRatio,
  stepSplitRatio,
} from "@/lib/grid-cms/editor-split";
import { SPLIT_RATIO_MIN, SPLIT_RATIO_MAX } from "@/lib/grid-cms/document-model";

type Props = {
  value: number;
  onChange: (ratio: number) => void;
};

export function SplitRatioControl({ value, onChange }: Props) {
  const trackRef = useRef<HTMLDivElement>(null);

  function ratioFromEvent(clientX: number): number {
    const track = trackRef.current;
    if (!track) return value;
    const rect = track.getBoundingClientRect();
    return snapSplitRatio(splitRatioFromPointerX(clientX, rect.left, rect.width));
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    onChange(ratioFromEvent(e.clientX));
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.buttons !== 1) return; // only while the primary button is held
    onChange(ratioFromEvent(e.clientX));
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const delta = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (delta === 0) return;
    e.preventDefault();
    onChange(stepSplitRatio(value, delta));
  }

  return (
    <div className="flex items-center gap-2" dir="ltr">
      <div
        ref={trackRef}
        className="relative h-4 w-32 cursor-ew-resize rounded bg-zinc-200"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
      >
        {/* Left column fill */}
        <div
          className="absolute inset-y-0 left-0 rounded-s bg-indigo-300"
          style={{ width: `${value}%` }}
        />
        {/* Divider handle */}
        <div
          role="slider"
          tabIndex={0}
          aria-valuemin={SPLIT_RATIO_MIN}
          aria-valuemax={SPLIT_RATIO_MAX}
          aria-valuenow={value}
          aria-orientation="horizontal"
          onKeyDown={handleKeyDown}
          className="absolute top-1/2 h-5 w-2 -translate-x-1/2 -translate-y-1/2 rounded-sm border border-white bg-indigo-600 shadow outline-none focus:ring-2 focus:ring-indigo-400"
          style={{ left: `${value}%` }}
        />
      </div>
      <span className="min-w-[42px] text-[11px] tabular-nums text-zinc-600">
        {value}:{100 - value}
      </span>
    </div>
  );
}
