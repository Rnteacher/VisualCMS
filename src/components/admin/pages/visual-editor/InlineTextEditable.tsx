"use client";

/**
 * InlineTextEditable — E5 on-canvas text editing overlay.
 *
 * The thin client shell over the pure `editor-inline-text` core: a focused
 * `contentEditable` seeded with the widget's current text. It does NOT own the
 * model — on commit it hands the raw DOM text up; the parent sanitises + applies
 * via `applyInlineTextToSection`. Commit/cancel fire exactly once (Enter / blur
 * commit; Escape cancels). Pointer/keys are stopped so editing never triggers
 * RGL drag or canvas selection.
 */

import { useEffect, useRef, type CSSProperties } from "react";

type Props = {
  /** Initial text to seed the editor with. */
  value: string;
  /** Multiline keeps Enter as a newline; single-line commits on Enter. */
  multiline: boolean;
  /** Commit with the raw text content of the editor. */
  onCommit: (raw: string) => void;
  /** Abandon the edit (Escape) — no model change. */
  onCancel: () => void;
  /**
   * The widget's effective text presentation — size/weight/leading/color/font —
   * so the editable looks like the real widget while editing (design preserved).
   * Background stays transparent so the surrounding style wrapper's fill shows.
   */
  presentationClassName?: string;
  presentationStyle?: CSSProperties;
};

export function InlineTextEditable({
  value,
  multiline,
  onCommit,
  onCancel,
  presentationClassName,
  presentationStyle,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  // Guard so blur-after-commit / unmount-after-cancel can't double-fire.
  const doneRef = useRef(false);

  // Seed text + place the caret at the end, once on mount. Uncontrolled
  // thereafter so typing never fights React re-renders (no caret jumps).
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.textContent = value;
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function finish(commit: boolean) {
    if (doneRef.current) return;
    doneRef.current = true;
    if (commit) onCommit(ref.current?.innerText ?? "");
    else onCancel();
  }

  return (
    <div
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      dir="rtl"
      role="textbox"
      aria-multiline={multiline}
      spellCheck={false}
      data-inline-text-editor
      // Phase A: exclude the inline editor from RGL drag so mouse text-selection
      // works and clicks/caret placement aren't swallowed by drag-tracking.
      data-no-drag
      // Structural only: sizing, caret, scroll, and the edit ring. Typography,
      // color, weight, and font come from the widget's own presentation (passed
      // in) so editing preserves the design. Background is transparent so the
      // style wrapper's fill/gradient stays visible.
      className={`h-full w-full cursor-text overflow-auto whitespace-pre-wrap break-words rounded bg-transparent px-2 py-1 outline-none ring-2 ring-sky-400 ${presentationClassName ?? ""}`}
      style={presentationStyle}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") {
          e.preventDefault();
          finish(false);
        } else if (e.key === "Enter" && (!multiline || e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          finish(true);
        }
      }}
      onBlur={() => finish(true)}
    />
  );
}
