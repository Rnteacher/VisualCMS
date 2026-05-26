# Design System — Radius & Shadow Strategy Decision

> **Phase**: Design System Phase 7D
> **Date**: 2026-05-25
> **Status**: Decided — no new editors; keep shadows and radius scale hidden

---

## 1. Purpose

This document records the radius and shadow strategy for the Grid CMS design token system after completing the Phase 7B cleanup (removing the hidden radii/shadows admin sections) and the Phase 7C color editor work. It answers two questions:

1. Should any radius tokens beyond `buttons.radius` be exposed in the admin UI?
2. Should shadow tokens be exposed in the admin UI, and if so, how?

---

## 2. Current State

### Radius tokens

| Token | CSS var emitted | Consumed by public widgets | Admin editor |
|-------|----------------|---------------------------|--------------|
| `radii.none` | `--cms-radius-none` | No | Hidden (removed Phase 7B) |
| `radii.sm` | `--cms-radius-sm` | No | Hidden (removed Phase 7B) |
| `radii.md` | `--cms-radius-md` | No | Hidden (removed Phase 7B) |
| `radii.lg` | `--cms-radius-lg` | No | Hidden (removed Phase 7B) |
| `radii.xl` | `--cms-radius-xl` | No | Hidden (removed Phase 7B) |
| `radii.full` | `--cms-radius-full` | No | Hidden (removed Phase 7B) |
| `buttons.radius` | `--cms-btn-radius` | **Yes** — `.cms-themed-button` in `globals.css` | **Editable** (Phase 7B) |

All six `radii.*` scale tokens are emitted by `buildCssVars()` but **no public widget reads them**. Widgets use hardcoded Tailwind classes instead:

```jsx
// HeroWidget.tsx
<div className="relative overflow-hidden rounded-lg border shadow-sm" ...>

// CtaWidget.tsx
<div className={`flex flex-col rounded-lg border p-6 shadow-sm ...`} ...>

// ImageWidget.tsx
<div className={`overflow-hidden rounded-lg ${aspectRatioClasses[...]}`}>
```

The only radius CSS var that widgets actually consume is `--cms-btn-radius`, already editable via the button tokens editor.

### Shadow tokens

| Token | CSS var emitted | Consumed by public widgets | Admin editor |
|-------|----------------|---------------------------|--------------|
| `shadows.card` | `--cms-shadow-card` | No | Hidden (removed Phase 7B) |
| `shadows.floating` | `--cms-shadow-floating` | No | Hidden (removed Phase 7B) |

Default values (from `default-theme.ts`):

```typescript
shadows: {
  card:     "0 1px 3px rgb(15 23 42 / 0.12), 0 1px 2px rgb(15 23 42 / 0.08)",
  floating: "0 20px 25px -5px rgb(15 23 42 / 0.12), 0 8px 10px -6px rgb(15 23 42 / 0.12)",
},
```

Both tokens are stored as raw multi-value CSS shadow strings. The normalization layer accepts them via `stringToken()` with no format validation.

SectionRenderer (`src/lib/grid-cms/renderer/SectionRenderer.tsx`) uses only `var(--cms-grid-gap, 1rem)` — no shadow or radius CSS vars.

---

## 3. Radius Decision

**Decision: Keep `buttons.radius` as the only user-facing radius token. Do not expose `radii.*` scale tokens.**

Rationale:

- The six `radii.*` scale tokens are not consumed by any public widget. Editing them in the DB would produce no visible change in the public preview. Exposing an editor would create false UX — the admin would change a value and see nothing happen.
- `buttons.radius` is the only token that matters right now. It is already editable via the button tokens section.
- Widget card/image rounding is currently hardcoded as `rounded-lg` Tailwind. Exposing a radius token without first wiring it into widget JSX would be misleading.

**What must happen before exposing a card/surface radius token:**

1. Decide on the token name (`radii.lg` vs. a new `surfaces.cardRadius` token).
2. Update `HeroWidget`, `CtaWidget`, and `ImageWidget` to consume the CSS var instead of `rounded-lg`.
3. Add a `normalizeThemeCardRadius()` with a constrained allowlist (matching the `buttons.radius` pattern).
4. Only then add the admin editor.

This is a scope decision, not a permanence decision. The DB schema and CSS var emission already support it; only the consumption side is missing.

---

## 4. Shadow Decision

**Decision: Keep shadows hidden. Do not add a raw CSS shadow editor.**

Rationale:

- `--cms-shadow-card` and `--cms-shadow-floating` are not consumed by any public widget. Same false-control problem as radius: changes would not be visible.
- The stored values are raw multi-value CSS shadow strings. Accepting arbitrary CSS shadow strings in an admin form is unsafe — no format validation exists in `normalize-theme.ts`, and constructing a secure validator for the full CSS shadow syntax is non-trivial.
- The cognitive cost of explaining raw box-shadow syntax to a school admin is high relative to the value delivered.

**What must happen before exposing a shadow editor:**

1. Widgets must consume `var(--cms-shadow-card, ...)` instead of hardcoded `shadow-sm`.
2. The editor must use a **constrained preset allowlist**, not a free-text field (see Section 6).
3. The preset key (e.g. `"subtle"`) must be stored, not the raw CSS string, to allow the string representation to evolve independently.
4. A safe normalizer with that allowlist must be added before any route accepts the value.

---

## 5. Why Not Now

Four specific reasons this work is deferred:

**5a. Tokens are not consumed — changes have no visible effect.**
All public widgets use hardcoded Tailwind classes. An admin editor for `--cms-shadow-card` or `--cms-radius-lg` would give the appearance of control without producing any change in the public-facing page. This is actively misleading.

**5b. Raw CSS shadow strings are unsafe to edit.**
The box-shadow CSS property accepts complex multi-value expressions. A free-text input that writes directly to a JSONB column without strict format validation is a CSS injection surface. The normalization layer currently accepts any string for shadow tokens, which is only safe because no route exposes an editor for them.

**5c. Engine stability is the current priority.**
Phases 7E (branding assets) and beyond are already scoped. Adding shadow/radius editors without the widget consumption side in place would be implementation debt that makes the design system harder, not easier, to reason about.

**5d. Owner approval required for shadow aesthetic direction.**
Shadow presets carry visual identity decisions (flat vs. layered vs. heavy elevation). The right preset set depends on the final site aesthetic, which has not been decided. Building presets now risks building the wrong ones.

---

## 6. Future Implementation Option

When widgets are ready to consume shadow and radius tokens, here is the recommended approach:

### Shadow preset model

Store a preset key, not a raw CSS string:

```typescript
// In theme schema (future addition — do NOT add now)
type ShadowPreset = "none" | "subtle" | "card" | "elevated" | "hard";

type ShadowTokens = {
  cardPreset: ShadowPreset;      // replaces raw `card` string
  floatingPreset: ShadowPreset;  // replaces raw `floating` string
};
```

Resolve preset keys to CSS strings in `buildCssVars()`:

```typescript
const SHADOW_PRESET_VALUES: Record<ShadowPreset, string> = {
  none:     "none",
  subtle:   "0 1px 2px rgb(15 23 42 / 0.06)",
  card:     "0 1px 3px rgb(15 23 42 / 0.12), 0 1px 2px rgb(15 23 42 / 0.08)",
  elevated: "0 4px 6px rgb(15 23 42 / 0.10), 0 2px 4px rgb(15 23 42 / 0.08)",
  hard:     "3px 3px 0 rgb(15 23 42 / 0.90)",
};
```

Normalize with a constrained allowlist (same pattern as `buttons.radius`):

```typescript
function normalizeThemeShadowPreset(value: unknown, fallback: ShadowPreset): ShadowPreset {
  return ALLOWED_SHADOW_PRESETS.includes(value as ShadowPreset)
    ? (value as ShadowPreset)
    : fallback;
}
```

This approach:
- Eliminates raw CSS injection risk
- Gives the admin a safe, understandable UI (radio buttons or a select)
- Allows the CSS strings behind each preset to be updated without DB migration
- Does not require schema changes if `ShadowTokens` is extended with optional preset fields (backward-compatible)

### Single surface radius token

When widgets are updated to consume a shared card radius:

1. Add a new token `surfaces.cardRadius` (or reuse `radii.lg`) with a constrained allowlist matching the `buttons.radius` pattern.
2. Update `HeroWidget`, `CtaWidget`, `ImageWidget` to read `var(--cms-radius-card, 0.5rem)` instead of `rounded-lg`.
3. Add `--cms-radius-card` to `buildCssVars()`.
4. Add a `normalizeThemeCardRadius()` with the same allowlist pattern.
5. Only then add the admin editor — a simple select identical to the button radius select.

Do not expose the full 6-token `radii.*` scale; a single shared surface token is sufficient for consistent card rounding.

---

## 7. Recommendation

**Phase 7D decision (this document):**

| Token group | Admin editor | Public consumption | Action |
|-------------|-------------|-------------------|--------|
| `buttons.radius` | Editable (existing) | Yes — `.cms-themed-button` | No change needed |
| `radii.*` (6 tokens) | Hidden | No | Keep hidden; wire widgets before exposing |
| `shadows.card` / `shadows.floating` | Hidden | No | Keep hidden; migrate to preset model before exposing |

**Next design system phase (7E):** Branding assets — site logo stored in `site_settings.branding` using the existing Drive/media infrastructure. No shadow or radius changes in Phase 7E.

The radius/shadow editors are **not blocked by a technical gap** in the DB schema or CSS var emission — they are blocked by the widget consumption gap and the safety requirement for a constrained preset model. Both are straightforward to implement when the time is right.

---

## 8. Open Questions for Owner

Before implementing shadow or radius editors, the following decisions are needed:

1. **Shadow aesthetic direction.** Should the site look flat (none/subtle only), softly layered (card), or support heavy elevation (elevated/hard)? The preset list depends on this.

2. **Shared card/section radius.** Should all cards (Hero, CTA, Image) share a single radius token, or should they be independently controllable? A single token is simpler; per-widget control requires more DB schema and more editor surface.

3. **Theme presets.** Is there a future concept of "apply a full theme preset" (e.g., "flat", "rounded", "sharp") that would set multiple tokens at once? If yes, shadow and radius presets should be designed with that preset system in mind rather than as standalone editors.

4. **Schema migration path.** If `shadows.card` / `shadows.floating` currently stores raw strings and the future stores preset keys, a migration will be needed. Should the raw string fields be preserved as a fallback, or replaced outright?

---

*No application code was created or modified for this decision. It is a documentation-only record of the token consumption gap analysis and the chosen strategy going forward.*
