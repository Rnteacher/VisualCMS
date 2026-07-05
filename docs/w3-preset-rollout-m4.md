# Milestone 4 / W3 — Preset rollout to the remaining widgets

**Date:** 2026-06-15
**Status:** ● Shipped. **No package, no migration, no new CSS, no new he strings.**

---

## What shipped

Curated visual presets are now available on **15 more widget types**, extending the W3 foundation
(heading/text/image + richText/icon/stats). The author picks a preset in the inspector; it overlays the
widget's wrapper through the existing token-style pipeline (preset style applies UNDER the user's own style;
user always wins).

New preset-bearing widgets: **cta, video, embed, gallery, table, list, testimonial, pricing, map, socialLinks,
logoStrip, featureList, faq, countdown, timeline**.

## Design — pure data, zero new surface

The renderer (`WidgetRenderer` → `resolveWidgetPreset`/`mergePresetStyle`/`getPresetSkinClass`), the validator
(`normalizeWidgetPresetId`), and the inspector picker (`getWidgetPresets`) are all **generic over widget type**.
So the rollout is a pure **data** change in `widget-presets.ts` — no renderer, validator, or UI wiring.

To stay safe-by-construction and dependency-free, every rollout preset is **token-only** (no skin class), built
from five shared wrapper-box constants — `CARD` / `BOXED` / `SHADOW` / `FRAMED` / `ROUNDED` — and **reuses the
existing labelKeys**, so:
- **No new CSS** (no skin classes ⇒ nothing added to globals.css).
- **No new he strings** (labels already exist).
- Presets read only through the widget wrapper box, so the same curated treatment is valid for any widget type
  and renders byte-identically to a hand-set token style.

## Verification

- `widget-presets.assertions.ts` — the existing **registry-integrity loop** now validates every new entry
  (unique ids, style normalizes to something renderable + normalize-idempotent ⇒ survives a DB round-trip, label
  exists in he.ts). Added a targeted rollout block: all 15 widgets have presets, all token-only, all reuse known
  labelKeys, `card` carries a surface background, and a still-preset-less widget (`divider`) stays empty.
- Full sweep **124 assertion files green** · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew scan = `he.ts` only ·
  RGL scan clean · no package/migration/CSS.

## Milestone 4 status

- #12 **E4 live thumbnails** — still **gated on the `unit_snapshots` migration** (owner approval pending).
- #13 **W3 preset rollout** — ✅ this slice.
- #14 Modal unit kind + off-canvas runtime + H2 menu animations — pending.
- #15 `page` sticky mode (renderer-architecture-touching) — pending.
