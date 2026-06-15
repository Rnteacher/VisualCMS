# Image v2 — Phase W1

**Phase:** W1 (Master Implementation Plan Track W / vision §19) · **Date:** 2026-06-13
**Status:** **Image v2 (display controls) complete.** Rich Text v2, Video unification, and legacy
removal remain in W1. The drop/paste + compact click-menu interaction model belongs to **E5**
(direct manipulation) and is intentionally out of scope here.

The `image` widget already had `src`/`alt`/`caption`/`aspectRatio`/`objectFit`. Image v2 adds the
two genuinely missing display controls — **configurable frame rounding** and a **focal point** —
fully additively.

## Shipped

- **Schema** — `ImageWidgetProps` gains `rounded?: ImageRadiusToken`
  (`none`/`sm`/`md`/`lg`/`xl`/`full`) and `focalX?` / `focalY?` (0–100 %). New `ImageRadiusToken`.
- **Pure core (`image-utils.ts`)** — `clampFocal` (0–100, round, default 50), `normalizeImageRadius`
  (default `lg` to preserve the v1 look), `getImageRadiusClass`, `getImageObjectPosition`
  (returns a bounded `"<x>% <y>%"` **only when it actually changes the crop** — skipped for
  `contain` and for the default centre), `setImageDisplay`. **25 assertions.**
- **Renderer (`ImageWidget`)** — the frame uses `getImageRadiusClass(props.rounded)` instead of a
  hardcoded `rounded-lg`; the `<img>` gets `objectPosition` inline only when a non-centre focal
  point is set under `cover`. So a `full` rounding + `1/1` aspect now yields a true circle crop,
  and a portrait cropped into a wide frame can keep the face in view.
- **Editor (`ImageContentEditor`)** — a rounding `<select>` and focal X/Y range sliders (shown only
  when `objectFit` is `cover`, since focal only affects a crop) + a hint.
- **i18n** — rounding label/options, focal labels, focal hint.

### Validation
image-utils assertions (25): `clampFocal` (default/clamp/round), radius normalize + class,
`getImageObjectPosition` (contain→none, no-focal→none, centre→none, off-centre→string, partial axis
defaults the other, clamps), `setImageDisplay` (set/clamp/preserve/normalize-bad-radius), render
(no-src→nothing, default rounded-lg, full→rounded-full, off-centre focal→object-position,
centre→none, contain ignores focal, alt escaped). tsc ✓, build ✓, full sweep ✓, Hebrew/RGL scans
clean. **No migration, no package** (no widget-count change).

## Deferred
- **Drop / paste image onto the widget** + the compact click-menu (upload / gallery / URL) — these
  are the **E5** direct-manipulation interaction model.
- Stock image search (Decision **D10**, deferred behind a provider interface).
- A 2-D focal-point picker (drag a dot on the preview) — sliders cover the MVP; the visual picker
  pairs with E5.
- Ken-Burns / image-scroll presets (a later **W3**/B-track skin pass).

## Next
Remaining W1: Rich Text v2 (D2 contenteditable), Video unification (merge `embed` → `video` with
URL auto-detection), legacy removal (D7, owner-gated).
