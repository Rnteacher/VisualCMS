# Milestone 1.1 — Global tooltip (`advanced.tooltip`)

**Date:** 2026-06-15
**Status:** ✅ Shipped. First item of the ratified [REMAINING_WORK_PLAN](REMAINING_WORK_PLAN.md) execution order.
**No migration. No package. Zero public JS.**

---

## What shipped

Any widget can carry a hover/focus **tooltip** (`advanced.tooltip { text, placement }`) — the §16 "Tooltip
global" reference. **Pure CSS, zero-JS**: the public renderer stamps `data-tooltip="<text>"` + a
`vc-tooltip vc-tooltip-<placement>` class on the widget wrapper, and the stylesheet renders the bubble via
`::after { content: attr(data-tooltip) }` on `:hover` / `:focus-within`. Works with JS off; reduced-motion
drops the fade.

**Safe by construction:** the text is exposed *only* as a data attribute and rendered through CSS `attr()`
(plain text) — there is **no HTML-injection surface** (an `<img onerror>` payload is inert; proven in
assertions).

### Pieces (minimum, consistent with the existing `advanced.*` pattern)

- **Pure model** — new `tooltip.ts`: `WidgetTooltip = { text; placement }`, `TooltipPlacement`
  (top/bottom/left/right), `TOOLTIP_PLACEMENTS`, `normalizeTooltip` (trim, drop-empty, default top, 200-char
  cap), `getTooltipAttributes` / `getTooltipClassName`. Mirrors `wrapper-link.ts`.
- **Advanced wiring** — `DesignAdvanced.tooltip?`; `normalizeDesignAdvanced` + `validateDesignAdvanced`
  extended (known-key + shape validation).
- **Render** — `WidgetRenderer` merges the tooltip attribute into the wrapper data bag and the class into the
  wrapper className (the existing animation/parallax wrapper — no new element).
- **CSS** — `globals.css` `.vc-tooltip` + per-placement `::after`, `:hover`/`:focus-within` reveal,
  reduced-motion guard.
- **Authoring** — `WidgetAdvancedControls` gains a Tooltip group (text input + placement select, any widget);
  `he.ts` `tooltip*` strings.

## Verification

- `tooltip.assertions.ts` (23): normalize (trim/drop/default/clamp), emitters, advanced normalize+validate
  (accept/reject empty/unknown-placement/unknown-key), **render** (emits attr+class, zero-JS, no injection),
  and the CSS contract (`attr(data-tooltip)`, hover+focus reveal, reduced-motion off).
- Full sweep (**113 assertion files green**) · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew / RGL / package
  scans clean · no migration.

## Notes

`page` sticky and a JS `runtime/tooltip.js` were both considered unnecessary — the pure-CSS `::after` tooltip
is accessible (focus-within), zero-JS, and reduced-motion-safe, so no runtime was added. (A runtime would only
be needed for collision-aware repositioning, which is out of scope.)
