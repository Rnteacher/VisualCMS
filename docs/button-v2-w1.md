# Button v2 — Phase W1

**Phase:** W1 (Master Implementation Plan Track W / vision §19) · **Date:** 2026-06-13
**Status:** **Button v2 complete.** Rich Text v2, Image v2, Video unification, and legacy removal
remain in W1.

The `button` widget gains the v2 capabilities from the plan ("hover/click animation presets,
direction-aware hover, icon button, presets"). Fully **additive** — every existing
`{label, href, variant}` button renders unchanged.

## Shipped

- **Schema** — `ButtonWidgetProps` gains `buttonStyle?` (`filled`/`outline`/`ghost`/`soft`),
  `size?` (`sm`/`md`/`lg`), `fullWidth?`, `icon?` (curated icon id), `iconPosition?`
  (`start`/`end`). New `ButtonStyleKind`/`ButtonSize`.
- **Pure core (`button-utils.ts`)** — `normalizeButtonProps` (defaults filled/md/start, label
  clamp, variant/style/size fallbacks, `fullWidth` coercion, `icon` validated against the icon
  registry via `isIconName`); `getButtonLayoutClassName` (size + full-width + icon-gap Tailwind
  classes); `getButtonAppearanceStyle`; `getButtonIconSize`; `setButtonOptions`. **30 assertions.**
- **Self-contained appearance** — `getButtonAppearanceStyle` returns **bounded inline CSS** layered
  over the existing `.cms-themed-button` class: `filled` keeps the class default (variant colour via
  `--cms-color-primary`); `outline`/`ghost`/`soft` override `background`/`border`/`color` to the
  variant CSS variable, with `soft` using `color-mix(in srgb, var(--cms-color-…) 14%, transparent)`.
  **Only CSS variables + color-mix over them are emitted — no raw input, no new stylesheet rules,
  no JS.** This makes a button look correct regardless of the page-level
  `[data-cms-button-style]` ancestor (which only switched filled/outline/ghost globally before).
- **Icon (`ButtonWidget`)** — reuses the curated icon registry (`getIconEntry`) to render an
  optional lucide icon (SSR, `aria-hidden`, `currentColor`) before or after the label; icon size
  scales with the button size. Layout uses `inline-flex` + gap; `fullWidth` → `w-full
  justify-center`.
- **Editor** — `ButtonContentEditor` gains appearance / size selects, a full-width toggle, and an
  icon picker (registry ids) + position select (shown only when an icon is chosen). The `variant`
  field is relabelled "ערכת צבע" (colour scheme) to disambiguate from the new "מראה" (appearance).
- **Composes with prior phases** — hover/click animation come free via **B2c**
  (`widget.animation.hover`), and one-click visual templates via **W3** presets; Button v2 adds the
  button-specific structure those layer on top of.

### Validation
button-utils assertions (30): normalize (defaults, trim, fallbacks, icon valid/invalid,
fullWidth coercion), layout classes (size/full-width/icon-gap), appearance (filled minimal,
outline/ghost transparent + variant colour, soft color-mix), `setButtonOptions` (set/clear icon,
preserve label/href/variant, reject bad size), render (empty→nothing, anchor + themed class, icon
svg + order before/after label, outline transparent bg, HTML escaping, RGL-free). tsc ✓, build ✓,
full sweep ✓, Hebrew/RGL scans clean. **No migration, no package** (no widget-count change).

## Deferred
- **Direction-aware hover** (mouse-enter-side aware fill) — a `runtime/hoverdir.js` micro-effect,
  later.
- **Image button** (background-image button face) — pairs with Image v2 / the media flow.
- Custom per-side icon + label spacing, loading/disabled states.

## Next
Remaining W1: Rich Text v2 (D2 contenteditable), Image v2, Video unification, legacy removal.
