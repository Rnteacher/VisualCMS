# Countdown Widget — Phase W2

**Phase:** W2 (Master Implementation Plan Track W) · **Date:** 2026-06-12
**Status:** **Countdown widget complete** (SSR snapshot + `runtime/countdown.js`). Carousel, Alert/Pricing presets, and Table sort/search remain in W2.

A new `countdown` leaf widget — a live count down to a target datetime. The SSR render
shows the remaining time at render; a tiny dependency-free runtime ticks it each second.
JS-off shows the static SSR snapshot. Per the plan ("countdown = small leaf widget +
`runtime/countdown.js`").

## Shipped

- **Schema** — `WidgetType += "countdown"`; `CountdownWidgetProps {target?, title?, endedText?}`.
- **Pure core (`countdown-utils.ts`)** — `computeCountdown(targetMs, nowMs)` → days/hours/
  minutes/seconds + `ended` (floored at zero; ended when target ≤ now or non-finite);
  `padCountdownUnit`; `normalizeCountdownProps` (validates the ISO target → ms, coerces
  title/endedText). **13 assertions** (composite/seconds-only/ended/past/floor-not-round,
  pad, ISO parse).
- **Renderer (`CountdownWidget.tsx`)** — SSR units block (`data-countdown-unit` spans) + an
  SSR-hidden `data-countdown-ended` message, the correct one shown by `hidden` at render;
  `data-countdown-target` carries the ISO for the runtime; theme-token styled; Hebrew unit
  labels from `he.ts` (no hard-coded strings). Empty-target placeholder.
- **Runtime (`public/runtime/countdown.js`)** — ~1.5 KB dependency-free IIFE: reproduces the
  breakdown, updates each unit span every second, and on completion hides the units + reveals
  the ended message, then stops. No-target / JS-off ⇒ static SSR snapshot.
- **Conditional load** — `GridPageRenderer` injects `<script src="/runtime/countdown.js" defer>`
  **only** when a countdown widget is present (deep scan reusing
  `collectContainmentEdgesFromSections`, incl. nested). Reuses the B2b runtime-loading pattern.
- **Registry / palette / inspector** — registry entry (6×2 default); palette tile in the
  "marketing" group; `CountdownContentEditor` (`datetime-local` target + title + ended-text).
  Profiles **auto-derived**. Count guard 34→35.
- **i18n** — label, description, keywords, editor + public unit-label strings.

### Validation
tsc ✓, build ✓, all assertion suites ✓ (new `countdown-utils` 13; palette-discoverability +
profiles oracle green at 35 widgets), Hebrew/RGL/package/migration scans clean. **No migration,
no package** (runtime is plain JS, not React).

**Live browser QA:** the runtime ticks correctly in the real DOM — for a target ~1h out, the
seconds span counted down **59 → 56** over ~2.2s (`setInterval` fires even in a background tab,
unlike the IO in B2b). Runtime serves correctly; SSR markup is the same structure the runtime
drives.

## Deferred
Per-unit visibility toggles, "show only the largest unit" compact mode, recurring/looping
targets. Remaining W2: Carousel (`runtime/carousel.js`), Alert/Pricing presets (await Frame /
cardsGrid presets), Table public sort/search.

## Next
Continue W2 (Carousel, or Table sort/search) or another track.
