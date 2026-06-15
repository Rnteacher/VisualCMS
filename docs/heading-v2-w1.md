# Heading v2 — Phase W1

**Phase:** W1 (Master Implementation Plan Track W / vision §19) · **Date:** 2026-06-13
**Status:** **Heading v2 complete.** Rich Text v2, Button v2, Image v2, Video unification, and
legacy removal remain in W1.

The `heading` widget gains the v2 capabilities from the plan ("optional subtitle, two-tone spans,
rotating/typed dynamic text … decoration presets"). Fully **additive** — every existing
`{text, level}` heading renders unchanged.

## Shipped

- **Schema** — `HeadingWidgetProps` gains `eyebrow?`, `highlight?`, `subtitle?`, and
  `rotate?: { words: string[], mode?: "fade" | "type" }`. New `HeadingRotate`/`HeadingRotateMode`.
- **Pure core (`heading-utils.ts`)** — `normalizeHeadingProps` (trim/clamp, drop empty optionals,
  level fallback `h2`), rotate normalization (filter blanks, **cap 8 words**, mode fallback
  `fade`), `headingNeedsTextfx` (true only for ≥2 rotating words), `sectionsNeedTextfxRuntime`
  (deep scan incl. nested panels/cards for the runtime-load gate), `setHeadingOptions` (editor
  add/clear helper). **34 assertions.**
- **Renderer (`HeadingWidget.tsx`)** — eyebrow (accent uppercase label) → heading line
  (`text` + accent `highlight` span + rotating span) → muted `subtitle`. The **rotating span SSRs
  the first word** (so the heading is fully readable with JS off); the full word list rides in
  `data-textfx-words` (JSON) + `data-textfx-rotate` (mode). Two-tone uses the accent token; all
  text is escaped React text.
- **Runtime (`public/runtime/textfx.js`, ~2KB dep-free IIFE)** — cycles the rotating words:
  `fade` cross-fades via a short opacity transition; `type` is a typewriter (delete then retype)
  with a blinking caret (`vc-textfx-caret` in globals.css). **Skips entirely under
  `prefers-reduced-motion`** (and for <2 words), leaving the SSR first word. Loaded by
  `GridPageRenderer` only when `sectionsNeedTextfxRuntime()` finds a rotating heading — other
  pages ship zero textfx JS.
- **Editor** — `HeadingContentEditor` gains eyebrow / highlight / subtitle inputs and a rotating
  words textarea (one per line) + mode select, all through `setHeadingOptions`.
- **i18n** — labels for every new field + rotate hint.

### Validation
heading-utils assertions (34): normalize (level fallback, trim, drop-empty, keep-set), rotate
(empty-drop, blank-filter, cap, mode default/keep/reject), needs-runtime gate (<2 vs ≥2, nested
deep scan), `setHeadingOptions` add/clear/preserve, render (empty→nothing, eyebrow+subtitle,
accent highlight span, **rotate SSRs first word only as visible text**, word list in data attr,
HTML escaping, no RGL), runtime is import/RGL-free, caret CSS present. tsc ✓, build ✓, full sweep
✓, Hebrew/RGL scans clean. **No migration, no package** (no widget-count change — existing widget).

## Deferred
- **Decoration presets** beyond `highlight` (W3 already added a heading `underline`/`accent`/`boxed`
  preset strip — the two systems compose).
- Per-word colours, gradient text, multi-line typed sequences, and binding the rotating list to a
  content field (the existing `WidgetPropBindingPanel` covers `text`).

## Next
Remaining W1: Rich Text v2 (D2 contenteditable), Button v2, Image v2, Video unification, legacy
removal. The `runtime/textfx.js` loading pattern matches the other conditional runtimes
(animations/conditions/table/carousel/countdown).
