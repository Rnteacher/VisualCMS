# Milestone 5 / #17 — D6 scoped custom CSS (allowlist parser)

**Date:** 2026-06-15
**Status:** ● Shipped. **No package, no migration, no stored-layout rewrite** (additive policy relaxation).

---

## What shipped

Authors can add a few **scoped custom CSS** declarations to a widget (advanced tab) — e.g. `color: #333;
border-radius: 8px` — without opening a raw-CSS hole. The declarations apply as **inline style on the widget
wrapper**, so they affect only that one element.

## Safe by construction

The in-house parser ([`scoped-css.ts`]) is the whole security boundary — there is **no `<style>` tag and no
selector**, so there is no CSS-injection surface:
- **Declarations only** — no selectors, no `@rules`, no `{}` blocks; the input is `prop: value; …`.
- **Property allowlist** — a curated set of ~40 purely-visual properties (color, padding/margin, border*,
  border-radius, box-shadow, font-*, text-*, width/height, display/flex, filter, …). Anything else is dropped.
- **Value rejection** — a value is dropped if it contains `url(`, `expression`, `javascript:`, `@`, `<`/`>`,
  comment markers, or braces (no resource fetches, no break-out, no smuggled code).
- **Bounds** — ≤ 24 declarations, ≤ 120 chars/value, ≤ 2000 chars input, duplicate properties dropped (first
  wins). Applied as React inline style, which never executes JS.

The stored value is **canonicalised** (`normalizeScopedCss`) to only its allowlisted declarations, so the DB only
ever holds safe CSS; the validator rejects a non-canonical `advanced.customCss`. Idempotent.

## Pieces

- **Pure parser** [`scoped-css.ts`]: `parseScopedCss` / `serializeScopedCss` / `normalizeScopedCss` /
  `scopedCssToStyle` (kebab → camelCase React style).
- **Model**: `DesignAdvanced.customCss?: string`; `normalizeDesignAdvanced` canonicalises it,
  `validateDesignAdvanced` allows the key + rejects a non-canonical/unsafe value.
- **Renderer** [`WidgetRenderer`]: merges `scopedCssToStyle(advanced.customCss)` into the wrapper inline style,
  **last** (explicit author intent wins over token/animation styles).
- **Inspector** [`WidgetAdvancedControls`]: a monospace textarea (commit on blur); he `customCss*`.

## Verification

- `scoped-css.assertions.ts` (32): allowlist accept/reject, unsafe-value rejection (`url()`, `expression`,
  `javascript:`, brackets/braces/`@`, comments), malformed input, dedupe, count cap, serialize/normalize
  idempotence, kebab→camelCase; **DesignAdvanced round-trip** (canonicalise on normalize, validate accept/reject);
  **WidgetRenderer wiring** (applied as inline style, no `<style>` tag).
- Full sweep **129 assertion files green** · `tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew scan = `he.ts` only ·
  RGL scan clean · no package/migration.

## Milestone 5 status

- #17 D6 scoped custom CSS — ✅ this slice (no data rewrite).
- #16 legacy widget removal (D7) — **rewrites stored layouts** → needs a dry-run report + explicit confirm first.
- #18 grid density 12→24 — **rescales stored layouts** → needs a dry-run + confirm.
- #19 listing-template kind + per-page OG image — small additive (a per-page OG field may want a column/migration).
