# Milestone 6 / #22 — Keyframe timeline (zero-JS CSS compiler)

**Date:** 2026-06-15
**Status:** ● Compiler + model + renderer wiring shipped. **No package, no migration.** Authoring UI deferred
(foundation→UI split — timelines are data-driven + asserted today).

---

## What shipped

A widget can carry a **keyframe timeline** — a bounded list of keyframes at percentages (0–100) with
opacity / translateX / translateY / scale / rotate — that compiles to **pure CSS `@keyframes`** and plays on load.
No client JS, no runtime; degrades to the resting (final) state with JS off or reduced motion.

## Design — pure compiler + safe scoped injection

- **Pure, self-contained compiler** [`animation-timeline.ts`]:
  - `normalizeWidgetTimeline` — clamps duration (100–10000ms), drops unknown easings, normalises + clamps each
    keyframe (`at` 0–100, opacity 0–1, translate ±2000px, scale 0–5, rotate ±1080°), **sorts by `at`, dedupes
    identical positions (last wins), caps at 12**, and requires **≥ 2 keyframes** (else `undefined`).
  - `compileWidgetTimeline(timeline, name)` → `{ className, css }`: a scoped `@keyframes <name>` block, a
    `.<name>` rule that runs it (`<dur>ms <easing> <iter> both`), and a **`prefers-reduced-motion` override that
    disables it**. Everything is bounded numeric CSS — no `<`/`>` or arbitrary strings can reach the output.
  - `widgetTimelineClassName(id)` → a safe `vc-tl-<sanitised-id>` ident.
  - Self-contained (no import from the legacy `animation` module ⇒ no cycle).
- **Model**: `WidgetAnimation.timeline?: WidgetTimeline`. `normalizeWidgetAnimation` normalises it;
  `validateWidgetAnimation` accepts the `timeline` key and rejects a malformed one (must yield ≥ 2 valid
  keyframes). So it round-trips through the load-normaliser like the other animation fields.
- **Renderer** [`WidgetRenderer`]: a widget with a usable timeline emits a scoped `<style>` (the compiled CSS)
  next to its wrapper and adds the generated class. **Additive** — widgets without a timeline emit no `<style>`
  and are byte-identical to before. Pure CSS, zero-JS, no `RuntimeScripts` change.

## Constraints honoured

Zero-JS (load-triggered CSS) · reduced-motion-safe (the compiled CSS disables itself) · JS-off degrades to the
resting state · framework-free output · all values bounded/clamped (safe by construction) · legacy output
unchanged for non-timeline widgets.

## Verification

- `animation-timeline.assertions.ts` (30): normalise (sort/dedupe/clamp/cap/≥2/duration/easing/loop), class-name
  sanitisation, compile (keyframes block, 0%/100% stops, opacity+transform, class rule with duration/easing/`both`,
  reduced-motion override, no `<`/`>`, loop→infinite, scale+rotate transform, unusable→undefined), and **WidgetRenderer
  wiring** (emits the scoped `<style>` + class + reduced-motion CSS, keeps content; a non-timeline widget emits no
  `<style>`).
- Full sweep **127 assertion files green** · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew scan = `he.ts` only ·
  RGL scan clean · no package/migration.

## Authoring UI (shipped 2026-06-16)

The inspector authoring surface is now in: `WidgetTimelineControl.tsx` in the advanced tab (shown for any widget
that can animate). The author adds a timeline (a default 2-keyframe fade), sets **duration / easing / loop**, and
edits per-keyframe **at% / opacity / X / Y / scale / rotate** with add/remove keyframe rows. It's a thin shell over
the pure, asserted edit core `editor-timeline.ts` (`createDefaultTimeline` / `addKeyframe` / `removeKeyframe` /
`updateKeyframe` / `setTimeline{Duration,Easing,Loop}`, all immutable; asserted 19×). It attaches to
`widget.animation.timeline` (sibling to entrance/exit/hover); `emitAnimation`'s empties-check now includes
`timeline` so it isn't dropped. The renderer compiles it to scoped zero-JS CSS (unchanged). **No package, no
migration.**

## Milestone 6 status — COMPLETE
- #20 split-mode editor — ✅
- #21 inline create-CPT — ✅
- #22 keyframe timeline — ✅ compiler + model + rendering **+ authoring UI** (`editor-timeline.assertions.ts`, 19).
