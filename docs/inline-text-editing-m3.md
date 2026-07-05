# Milestone 3 / E5 — Inline (on-canvas) text editing

**Date:** 2026-06-15
**Status:** ◐ First E5 sub-slice shipped — inline text editing. (E5 remainder: floating toolbar → context
menu → image drop/paste.) **No package, no migration.**

---

## What shipped

Double-click a text-bearing widget on the editor canvas to edit its text **in place** (a focused
`contentEditable`), instead of going to the right-inspector. Commit on **Enter** (single-line widgets) or
**Ctrl/Cmd+Enter** (multiline), or on **blur**; **Escape** cancels. Selection/drag are unaffected — editing
swallows its own pointer/keys so it never starts an RGL drag or re-selects.

Editable widgets (first slice): **`text`** (multiline), **`heading`** and **`button`** (single-line, on `label`).
Rich/structured (`richText`) and composite widgets keep using the inspector.

## Design — pure core + thin shell (the project's standard split)

- **Pure, asserted core** [`grid-cms/editor-inline-text.ts`]: a small registry (`widgetType → {prop, multiline,
  maxLen}`); `isInlineTextEditable` / `getInlineTextField` / `getInlineTextValue`; `sanitizeInlineText`
  (normalise CRLF→LF, **strip control chars except tab/newline**, single-line collapses whitespace / multiline
  tidies trailing spaces + caps blank-line runs + trims, then length-caps); and immutable
  `applyInlineText(widget)` / `applyInlineTextToSection(section, widgetId)` that **return the SAME reference on a
  no-op** (unknown id, non-editable, or unchanged value) so history/undo doesn't churn.
- **Thin client shell** [`visual-editor/InlineTextEditable.tsx`]: seeds the `contentEditable` once (uncontrolled —
  no caret jumps), places the caret at the end, and fires commit/cancel **exactly once** (a `doneRef` guards
  blur-after-commit). It owns no model state — on commit it hands the raw DOM text up; the editor sanitises +
  applies through the pure core and emits `onSectionChange` only when something changed.
- **Editor wiring** [`GridVisualSectionEditor.tsx`]: a double-click handler (only for inline-editable types)
  enters edit mode; the content branch renders the overlay for the editing widget; `commitInlineText` routes
  through `applyInlineTextToSection`. The RGL-only-file constraint is respected (no RGL added).

## Why this split

On-canvas editing is inherently visual (caret, focus, contentEditable quirks) — its correctness is owner
hand-checked. But the **value contract** (what text is actually stored) is the part that must be exactly right
and regression-proof, so it lives in the pure core and is fully asserted; the React shell stays minimal.

## Verification

- `editor-inline-text.assertions.ts` — **30 checks**: registry membership, value reads, multiline + single-line
  sanitisation (CRLF, control-char strip, whitespace, blank-line caps, length cap, non-string), immutability +
  no-op-returns-same-reference for `applyInlineText` and `applyInlineTextToSection`.
- Full sweep **119 assertion files green** · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew scan = `he.ts` only ·
  RGL scan clean · no new package/migration.

## Next E5 sub-slices (unchanged order)

floating contextual toolbar → canvas context menu → image drop/paste. Each ships green on its own.
