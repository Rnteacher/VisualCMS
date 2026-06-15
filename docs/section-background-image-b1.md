# Phase B1 — Section background image + video (full-bleed)

**Date:** 2026-06-14
**Status:** ✅ Shipped (image + video). Closes the one section/canvas-image gap from the P3 re-audit; adds full-bleed background video.
**No migration. No package.**

---

## What shipped

A section can now carry a **full-bleed background image** (cover/center) with an optional dark overlay —
the last B1 "section background image" deferral, and the only code gap the P3 re-audit found.

- **Schema (additive):** `GridSectionSettings.backgroundImage?` (sanitised relative or `http(s)` URL,
  e.g. a `/media/<id>` route) + `backgroundOverlay?` (dark overlay opacity, clamped `[0, 0.85]`).
- **Pure `section-style.ts`:** `clampSectionOverlay` + `getSectionBackgroundImageStyle(settings)` —
  returns a cover/center background-image style, layering `linear-gradient(rgba(0,0,0,o) …)` over
  `url("…")` when an overlay is set; `undefined` when there's no valid image. **Reuses the shared
  `sanitizeCanvasImageUrl`** (relative or http(s) only; rejects `javascript:`, protocol-relative `//`,
  backslashes, control bytes).
- **Render:** `SectionRenderer` merges the image style into the `<section>` style (alongside the existing
  background token), so the image is full-bleed while the inner content keeps its max-width.
- **Authoring:** `SectionEditorPanel` gains a background-image URL input + an overlay control; `he.ts`
  strings.

## Verification

- `section-background-image.assertions.ts` (15): overlay clamping; `getSectionBackgroundImageStyle`
  (no/blank/unsafe/protocol-relative URL → undefined; relative/http(s) → cover/center; overlay → layered
  gradient); **render** — a section with `backgroundImage` emits the cover background-image inline, an
  overlay adds the gradient layer, and a section without one emits no background-image.
- Full sweep (**111 assertion files green**) · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew / RGL /
  package scans clean · no migration.

## Notes

- Authors supply a URL (a `/media/<id>` route from the media picker, or an external `https://` image),
  consistent with the M2 per-canvas background-image approach. A direct media-picker button on the
  section control is a possible follow-up.
- Still deferred from B1: **video** backgrounds (DOM `<video>` layer) and **animated** gradients.

## Background video (added 2026-06-14)

A section can also carry a **full-bleed background video**:

- Additive `GridSectionSettings.backgroundVideo?` (sanitised URL, same allowlist as the image).
- `SectionRenderer` renders a native `<video autoPlay muted loop playsInline>` cover layer
  (`.vc-section-video`) behind the content; the section becomes `position:relative` and the content
  wrapper is raised (`.vc-section-content`, `z-index:2`). When a video is set, `backgroundImage` (if any)
  becomes the video **poster** and its CSS image-background is skipped; `backgroundOverlay` renders as a
  `.vc-section-video-overlay` layer.
- **Zero-JS** — native muted autoplay/loop, no runtime. **Reduced-motion-safe** — a
  `@media (prefers-reduced-motion: reduce)` rule hides the video, so motion-sensitive visitors get the
  poster / section background instead.
- `SectionEditorPanel` gains a video URL input; `he.ts` strings.
- Assertions extended (now 28): video-URL sanitisation (unsafe → empty), the `<video>` layer +
  muted/loop/autoplay/playsInline (case-insensitive — React 19 keeps camelCase in markup), poster from
  `backgroundImage`, the no-double-CSS-bg rule, the overlay layer, and the reduced-motion CSS guard.

## Section gradient (added 2026-06-14)

A section can also carry a **gradient background** (over its token colour):

- Additive `GridSectionSettings.backgroundGradient?` (`DesignGradient` — reuses the sanitised
  `buildGradientCss` emitter and the `.vc-gradient-animated` animation, so the section gradient supports
  the same animated pan as widget gradients).
- `SectionRenderer` applies it via `getSectionGradientStyle` / `getSectionGradientClassName`, with
  **precedence video > image > gradient > token** — the gradient renders only when no background
  video/image is set.
- `SectionEditorPanel` gains an enable toggle + two colour pickers + angle + an "animate" checkbox
  (reusing the design-tab gradient strings).
- Assertions extended (now 37) incl. the precedence-suppression checks (an image or video hides the
  gradient).

## Significance

B1's backgrounds are now **complete** across widgets and sections — solid, gradient, animated gradient,
full-bleed image, and full-bleed video. Section media backgrounds are native, no longer requiring the hero
widget / per-canvas background / image-widget workarounds. **P3 has zero code gaps.** (The last minor B1
remainder — a 3-stop authoring control — shipped 2026-06-15; see below.)

## B1 follow-up — 3-stop gradient control (2026-06-15)

The gradient model/normalizer/validator/emitter already supported **2–3 stops** (`DESIGN_GRADIENT_MAX_STOPS =
3`); only the section editor was capped at 2. `SectionEditorPanel` now offers a **middle-stop toggle + mid
colour picker**: `makeSectionGradient` builds 2 or 3 stops, with 2/3-stop-aware read helpers (`gStart`, `gEnd`
= LAST stop, `gMid`, `gradientHasMid`) so start/end/angle/animate edits preserve the middle stop. Reuses the
existing `gradientMiddleColor` / `gradientMiddleStop` he-strings. `section-background-image.assertions.ts`
locks the rendered output (a 3-stop gradient emits all three colours; the section renders the middle one).
Pure editor change exposing already-tested model capability — no migration, no package.

## M3 follow-up — Ken Burns on the background image (2026-06-15)

A section with a background image can opt into a slow **Ken Burns** drift (`GridSectionSettings.backgroundKenBurns?`).

- **Pure CSS, zero-JS, reduced-motion-safe** — `getSectionKenBurnsClassName` emits `vc-section-kenburns` only
  when the flag is set AND a (safe) background image is present; `SectionRenderer` adds it to the section
  class (and **never** when a video covers the image — Ken Burns is an image effect).
- **Safe by construction:** the section keeps its inline `background-size: cover`, so the image always fully
  covers; the keyframe animates **`background-position` only** (28%↔72%, `ease-in-out alternate`), panning
  within the cover overflow — it can never reveal a gap at any position. Travel is proportional to the cover
  overflow, so it auto-subtles for images whose aspect matches the section. `prefers-reduced-motion` restores
  the static cover/center image. (A true zoom would need a dedicated transform layer — deferred; the gap-safe
  pan is the shipped slice.)
- `SectionEditorPanel` checkbox (shown when a background image is set); `he.ts` `bgKenBurnsLabel`.
- `section-background-image.assertions.ts` extended (flag+image gating, unsafe-url drop, render adds the class
  + keeps cover + zero-JS, video-suppression, and the CSS contract: position-only keyframe, reduced-motion off).
