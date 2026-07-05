# Milestone 4 / #14 (part) — Modal & off-canvas overlay sections

**Date:** 2026-06-15
**Status:** ● Modal + off-canvas shipped. **No package, no migration.** (With H2 menu animations, #14 is
substantially complete; only "unit-panel references" remains — see below.)

---

## What shipped

Any **top-level page section** can now render as a page-level **overlay** instead of inline:
- `overlay: "modal"` — a centered dialog.
- `overlay: "offCanvas"` — a side drawer (inline-end, RTL-aware).

The overlay opens when a link targets its `#<anchorId>` (e.g. a button with `href="#promo"`) and closes via the
backdrop or the × — **all with zero JS** (pure CSS `:target`). `runtime/modal.js` enhances it (ESC, scroll-lock,
focus). It requires the section to have an `anchorId` (its open target); without one it stays a normal inline
section.

## Design — `:target` baseline + gated runtime, top-level only

- **Pure model** [`section-overlay.ts`]: `normalizeSectionOverlay`, `getActiveSectionOverlay` (active only with a
  mode AND a sanitised anchor id), `overlayModeClass`, `sectionsNeedModalRuntime`.
- **Renderer** [`OverlaySection.tsx` + `GridPageRenderer`]: the wrap happens at the **top-level page loop only**
  (overlays are page-level — a modal nested in a tab is nonsensical), so `SectionRenderer`, nested containers, and
  the editor canvas are **untouched** (an overlay section stays visible/editable in the editor). The wrapper owns
  the anchor `id` for `:target`; the inner section is rendered with its `anchorId` stripped ⇒ **no duplicate id**.
  Covers multi-canvas automatically (`GridDocumentRenderer` delegates per canvas to `GridPageRenderer`).
- **CSS** [globals.css]: `.vc-overlay { display:none } .vc-overlay:target { display:flex }`, backdrop, centered
  modal panel + inline-end off-canvas drawer, a `.vc-overlay-scroll-lock` body class, zoom/slide open keyframes —
  all **`prefers-reduced-motion`-gated**.
- **Runtime** [`public/runtime/modal.js`]: import-free; ESC closes, body scroll-lock while open, focus into the
  panel on open + restore on close. Animates nothing (CSS owns that), so no reduced-motion guard needed. Loaded
  ONLY when a page has an active overlay (`sectionsNeedModalRuntime` → `RuntimeScripts`).
- **Authoring** [`EditorRightInspector`]: an overlay `<select>` (none / modal / off-canvas) in the section
  advanced tab, next to the anchor-id input, with a hint that it needs an anchor id. he `sectionSettings.overlay*`.

## Constraints honoured

Zero-JS baseline (open/close works scripting-off via `:target`) · reduced-motion-safe · JS-off degrades
gracefully (the runtime only adds ESC/scroll-lock/focus) · framework-free public output · no duplicate ids.

## Verification

- `section-overlay.assertions.ts` (28): pure model + runtime gate; `OverlaySection` markup (wrapper id once,
  role=dialog/aria-modal, mode class, two `#` close links, inner content, no `<script>`); `GridPageRenderer`
  integration (overlay section wrapped, normal section inline); CSS contract (`:target`, hidden-by-default,
  modal+offcanvas panels, scroll-lock, reduced-motion gate); runtime contract (import-free, reads the hooks).
- Full sweep **125 assertion files green** · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew scan = `he.ts` only ·
  RGL scan clean · no package/migration.

## Owner hand-check (visual)

The actual open/close, focus, scroll-lock, and the off-canvas slide in RTL are the owner hand-check (needs a
browser). Author flow: give a section an `anchorId`, set `overlay`, and link a button to `#<anchorId>`.

## #14 remaining — "unit-panel references"

The one bullet of #14 not covered here: referencing a reusable **design unit** as the overlay's panel content.
In practice an overlay section can already host a `componentInstance` widget (a unit reference), so this is a
thin authoring nicety rather than new rendering — a candidate for a small follow-up if desired.

## Milestone 4 status
- #12 E4 live thumbnails — **gated on the `unit_snapshots` migration** (approval pending).
- #13 W3 preset rollout — ✅
- #14 — ✅ H2 menu animations · ✅ modal + off-canvas (this slice) · ◦ unit-panel references (optional follow-up).
- #15 `page` sticky mode — ✅
