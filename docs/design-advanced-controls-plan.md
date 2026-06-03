# Design / Advanced Controls — Architecture Plan

> **Phase:** X8A (docs-only — no implementation in this document)
> **Date:** 2026-06-01
> **Status:** Architecture plan for owner review.
> **Scope:** No application code, no DB migrations, no packages, no widgets, no
> renderer changes, no editor changes, no data changes. This document defines the
> data model, storage, renderer, and inspector strategy for real Design and
> Advanced controls — and the phasing to build them safely. Nothing here is
> implemented in this phase.

> **Relationship to prior docs:** Builds on `unified-component-model-plan.md`
> (typed `DesignUnit` model), `editor-ux-architecture-plan.md`, and
> `editor-component-boundary-map.md`. It assumes the invariants in
> `AGENT_RULES.md`: RGL is editor-only, the public renderer is RGL-free, the
> canonical layout schema is library-agnostic (`col/row/colSpan/rowSpan`), and
> Hebrew lives only in `src/lib/i18n/he.ts`.

---

## 1. Purpose

The editor flow is now coherent (X5.7–X5.9): linked components resolve into live
preview, pages and components share one `DesignUnitEditorShell`, and page creation
is editor-first. The owner deliberately paused before building the Claude Design
home/creation screen (X7A) because the **editor itself is not yet useful enough
for real page authoring**.

The concrete gap: the inspector has **Content**, **Design**, and **Advanced**
tabs, but only **Content** has real controls. **Design** and **Advanced** are
empty placeholders (`tabsT.designPlaceholder` / `tabsT.advancedPlaceholder` in
`EditorRightInspector.tsx`). An author cannot change a heading's color, a
section's spacing beyond three padding presets, a widget's alignment, or hide an
element on mobile.

This phase exists to define — before any code — **what belongs in Design and
Advanced**, **how to store it** without breaking the canonical schema, and **how
to render it** while keeping the public renderer RGL-free and token-based. The
goal is Elementor-*like* usefulness that fits *this* CMS architecture, not a
clone of Elementor.

---

## 2. Current Editor State

- **Content tab** edits widget-specific content props via `WidgetPropsEditor`,
  which dispatches to per-widget content editors (`HeadingContentEditor`,
  `TextContentEditor`, `CardsContentEditor`, …). These edit semantic data only
  (text, href, level, items, media references).
- **Design tab** exists in `EditorRightInspector` (and in the standalone, now
  shell-unused `InspectorTabs.tsx`) but renders a placeholder string for both
  widgets and sections.
- **Advanced tab** exists but renders a placeholder string for both widgets and
  sections.
- **Sections** already have real settings in `GridSectionSettings`: `maxWidth`
  (narrow/normal/wide/full), `background` (default/muted/dark/brand), `paddingY`
  (none/sm/md/lg/xl), and `anchorId`. These are edited in `SectionInspector`
  (Content tab) and consumed by `SectionRenderer` via `section-style.ts` helpers.
- **Global Header/Footer** are locked, non-selectable slots in the page editor
  (X5.6B); they are edited only at their component source.
- **Components and pages** share the `DesignUnitEditorShell` (X5.8) — the same
  canvas, inspector, and breakpoint controls.
- **Theme tokens** already exist in `site_settings.theme` and are injected
  server-side as `--cms-*` CSS custom properties by `ThemeVariables`
  (colors: primary/secondary/accent/background/surface/text/mutedText/border;
  spacing.gridGap; typography heading/body font; buttons.style/radius). Widgets
  already consume a subset of these (`--cms-color-primary`, `--cms-btn-radius`,
  `--cms-font-heading`, `--cms-font-body`, `--cms-color-text`, `--cms-grid-gap`).
- **Widget registry** (`widgets.ts`) already carries `capabilities`
  (`canHaveBackground`, `canAnimate`, `canLink`) and `constraints` per widget
  type — a natural gate for which Design/Advanced controls to surface.

The architecture is ready for styling controls; it just has no styling data model
yet.

---

## 3. Core Design Principle

**Separate content from styling from behavior.** Each inspector tab owns one
concern, and the same separation applies uniformly to every typed `DesignUnit`
(page, section, reusable component, widget):

| Tab | Owns | Examples |
|---|---|---|
| **Content** | Semantic/content data | text, heading level, href, card items, media reference, bindings |
| **Design** | Visual styling | spacing, color (token-first), typography, background, border, shadow, alignment |
| **Advanced** | Behavior & technical attributes | anchor/HTML id, custom class, responsive show/hide, stacking, aria-label, future motion |

Rules that follow from this principle:

- Content props (`WidgetPropsByType`) stay **content-only**. Styling never leaks
  into typed content props (no `headingColor` on `HeadingWidgetProps`).
- Styling lives in a **shared style object** reused by all widget types, so a
  control written once works everywhere it applies.
- The same conceptual model scales up: a section's styling and a page/component
  unit's styling use the same vocabulary, differing only in *which* fields apply.

---

## 4. Proposed Style Model

> Proposal only — **not implemented in this phase.**

**Recommended name: `DesignStyle`** (over `StyleProps` / `VisualStyle`). It aligns
with the established `DesignUnit` terminology, reads as "the styling of a design
unit," and avoids the generic "Props" suffix already overloaded by
`WidgetPropsByType`. Concrete typed subsets can be derived per surface
(`WidgetDesignStyle`, `SectionDesignStyle`) but should share one base shape so
controls are portable.

A `DesignStyle` is a flat, **optional-everywhere** object (every field optional;
absence = inherit theme/default). Proposed field groups:

- **spacing**: `margin`, `padding`, `gap` — each as a token from the spacing
  scale (preset-first; numeric later).
- **background**: `colorToken` (theme color reference), `customColor` (deferred /
  gated), `mediaAssetId` (image background, later).
- **typography**: `fontFamilyToken` (heading/body token), `size` (scale token),
  `weight`, `lineHeight`, `letterSpacing`, `textAlign`.
- **color**: `textColorToken`, `mutedTextColorToken`, `linkColorToken`.
- **border**: `width`, `colorToken`, `style` (solid/dashed/none), `radiusToken`.
- **shadow**: `none | sm | md | lg | custom-token`.
- **layout / alignment**: `horizontalAlign`, `verticalAlign`, `widthBehavior`
  (auto/full/constrained).
- **effects (later)**: `hover`, `transition`, `scrollAnimation` — deferred.

Clarifications:

- **Not all controls apply to every widget.** Applicability is gated by widget
  `capabilities`/type (e.g. typography applies to text-bearing widgets; background
  applies only where `canHaveBackground` is true).
- **Start with a safe subset** (see §13/§14): spacing, alignment, text color,
  background, border-radius — token-based — before typography and effects.
- **Token-first**: every color/spacing/radius/shadow field references a theme
  token by default; arbitrary custom values are a later, gated capability (§7).

---

## 5. Proposed Advanced Model

> Proposal only — **not implemented in this phase.**

**Recommended name: `DesignAdvanced`** (parallel to `DesignStyle`). Also a flat,
optional-everywhere object. Proposed fields:

- **htmlId / anchorId**: explicit HTML `id` / anchor target. (Sections already
  have `anchorId`; the widget-level field generalizes it. Must reuse the existing
  `normalizeSectionAnchorId`-style sanitizer.)
- **className**: author-supplied custom class name(s), validated against a safe
  charset; **not** raw CSS.
- **visibility**: per-breakpoint show/hide — `hideDesktop`, `hideTablet`,
  `hideMobile`.
- **responsive overrides** (later): per-breakpoint overrides of a *small* subset
  of `DesignStyle` fields.
- **stacking**: `zIndex` / stacking level (bounded integer; not free-form).
- **accessibility**: `ariaLabel` where relevant.
- **motion / interactions (later)**: entrance animation, sticky/fixed,
  scroll behavior — deferred, gated.
- **developer / custom CSS (deferred)**: raw CSS is **not** in early scope and
  only behind explicit owner approval + a developer-mode gate.

Clarifications:

- Advanced controls are powerful and easy to misuse; add them **incrementally**
  and validate hard.
- **No arbitrary raw CSS** in early implementation. `className` is allowed only as
  a sanitized token list; raw inline CSS / `<style>` injection is prohibited until
  explicitly approved.

---

## 6. Section vs Widget vs Page/Component Settings

Which controls belong to which surface:

**Sections** (extend `GridSectionSettings` gradually):
- background (exists), padding (exists as `paddingY`; add `paddingX`/asymmetric
  later), maxWidth (exists), anchorId (exists, Advanced), vertical spacing,
  optional divider/shape (later).

**Widgets** (new shared `DesignStyle` / `DesignAdvanced`):
- typography, colors, spacing inside the widget, border/radius/shadow, alignment;
  Advanced: htmlId, className, responsive visibility, stacking, aria-label.

**Pages / DesignUnits** (unit-level settings):
- page background, global body spacing; **route/SEO** for `page` units (already in
  the page-settings panel); **assignment settings** for `header`/`footer` units
  (deferred to X7B); **template/content settings** for template units (already in
  `PageTemplatePanel`).

**Reusable components**:
- the same layout/style controls as pages/sections/widgets, but **no route
  settings** unless the unit type requires them. A component source is styled like
  a page body without slug/SEO/template fields.

This matches the unified model: same vocabulary, type-gated applicability.

---

## 7. Relationship to Theme Tokens

Design controls must **prefer theme tokens before arbitrary custom values**:

- Color controls offer `primary / secondary / accent / surface / text / mutedText
  / border` tokens first.
- Typography offers `heading` / `body` font tokens; sizes/weights from a scale.
- Border radius and button style come from `buttons.radius` / `buttons.style`.
- Spacing comes from a spacing scale (extending the existing `spacing.gridGap`
  idea).
- Shadow comes from a shadow scale (see `design-radius-shadow-decision.md`).

Recommended model:

- **Store token references**, not resolved values (e.g. `colorToken: "primary"`,
  not `#4f46e5`).
- The **renderer resolves token references to the existing `--cms-*` CSS
  variables** — exactly how widgets already consume `--cms-color-primary` etc.
- **Avoid hard-coded colors in widget props.** A custom-value escape hatch may be
  added later (gated), but it is never the default path, and it must still flow
  through a validated normalizer.

This keeps the theme system authoritative: re-theming the site continues to
restyle everything, because styling references tokens rather than freezing values.

---

## 8. Storage Strategy

Options considered:

| Option | Description | Verdict |
|---|---|---|
| **A** | Add style fields directly into each widget's typed `props`. | ✗ Pollutes content props; must be repeated per widget type; violates §3 separation. |
| **B** | Add shared optional `style` + `advanced` objects at the **widget instance** level (sibling to `props`). | ✓ Uniform, backward-compatible, one model for all types. |
| **C** | Store style rules in an external table keyed by widget id. | ✗ Splits a layout across two stores; sync/lifecycle complexity; premature. |
| **D** | Hybrid (B for widgets + extend `GridSectionSettings` for sections). | ✓ **Recommended.** |

**Recommendation — Option D (hybrid, B-based):**

- Add optional `style?: DesignStyle` and `advanced?: DesignAdvanced` to
  **`WidgetInstance`** (sibling to `props`), so styling is uniform across all
  widget types and content props stay untouched. Absent fields = inherit
  theme/default; **existing layouts load unchanged**.
- For **sections**, extend `GridSectionSettings` gradually with new optional
  fields (it is already the section's settings bag) rather than introducing a
  parallel object. Optionally converge later, but do not rewrite now.
- For **page/component unit-level** styling, add an optional unit-settings object
  in a later phase (reuse `DesignStyle` for the body).
- **Keep content props backward-compatible.** Never make a new field required.
- **Do not rewrite all widgets at once** — the shared model means controls light
  up per widget as the inspector gains them, with zero schema churn per widget.
- **Avoid external style tables** in the early phases (Option C) — defer until
  there is a proven need (e.g. cross-unit style sharing).

Hard constraints (unchanged):

- **Must not persist editor-library-specific layout.** `DesignStyle`/
  `DesignAdvanced` are library-agnostic semantic tokens, never RGL state.
- **Must not persist raw RGL `x/y/w/h`.** Placement stays `col/row/colSpan/
  rowSpan` in `layouts`.
- **Public renderer stays RGL-free.**

---

## 9. Renderer Strategy

How `DesignStyle` / `DesignAdvanced` should render:

- **Resolve to safe CSS classes or inline CSS variables**, mirroring the existing
  `section-style.ts` pattern (semantic token → Tailwind class or `--cms-*`
  variable). No arbitrary string concatenation into `style`.
- **No arbitrary unvalidated inline CSS.** Every value passes through a pure
  normalizer/allowlist (e.g. `resolveDesignStyle(style): { className, cssVars }`)
  that maps tokens to known classes/variables and drops unknown values.
- **Use pure helpers** for normalization (testable with assertions, no React/DOM
  deps) — same discipline as `normalizeSectionAnchorId`,
  `getSectionBackgroundClass`, etc.
- **RTL-safe**: alignment/spacing must use logical properties (`ps`/`pe`,
  `start`/`end`) so Hebrew RTL keeps working; never hard-code left/right.
- **Public renderer consumes style props with no editor dependencies** — the
  renderer reads `style`/`advanced` straight from the canonical layout; it never
  imports anything from `visual-editor/` or RGL.
- **Preserve existing layouts**: when `style`/`advanced` are absent, output is
  byte-for-byte the current output. Styling is purely additive.
- **Responsive visibility** renders via the existing 3-copy breakpoint approach
  (mobile/tablet/desktop wrappers in `SectionRenderer`) using Tailwind
  `hidden`/`block` toggles — no client JS.

---

## 10. Inspector UX Strategy

**Design tab** — grouped, progressively disclosed sections (collapsibles):

- Layout (alignment, width behavior)
- Spacing (margin, padding, gap)
- Typography (font token, size, weight, line height, align)
- Colors (text, muted, link — token pickers)
- Background (token color; image later)
- Border (width, color, style, radius)
- Shadow (scale)

**Advanced tab** — grouped:

- HTML attributes (id/anchor, className)
- Responsive visibility (show/hide per breakpoint)
- Position / stacking (z-index/level)
- Accessibility (aria-label)
- Motion (later)

Recommendations:

- **Progressive disclosure** — groups collapsed by default; simple controls
  surface first.
- **Consistent controls across widgets** — a color picker looks/behaves the same
  everywhere; a spacing control is the same component reused.
- **Hide unavailable controls** — gate by widget `type`/`capabilities`. Do not
  render a Background group for a widget where `canHaveBackground` is false; do
  not render typography for `image`. Empty/disabled controls should not appear
  unless meaningful.
- **Token-first pickers** — color/spacing/radius pickers show theme tokens as the
  primary choices; any custom-value entry is secondary and gated.
- Reuse the existing tab ownership in `EditorRightInspector` (the shell owns the
  one tab bar); the per-tab bodies become real `DesignControls` / `AdvancedControls`
  components instead of placeholder strings.

---

## 11. Responsive Design Strategy

- Controls may eventually need **per-breakpoint values**, but **full responsive
  style overrides should not ship immediately**.
- **Phase 1: global style values only** — one `DesignStyle` per widget/section
  applied across breakpoints. This covers most authoring needs with minimal
  complexity.
- **Phase 2: breakpoint-specific overrides for a small subset** only:
  - visibility (show/hide per breakpoint) — highest value, lowest risk,
  - spacing,
  - typography size.
- The editor must **preview desktop/tablet/mobile correctly** using the existing
  breakpoint switcher and the renderer's 3-copy wrappers, so an override is
  visible in the right device frame.
- Keep the override data shape additive (e.g. `advanced.responsive?` map) so the
  global value remains the default and the override is opt-in per breakpoint.

---

## 12. Compatibility With Existing Widgets

For each current widget: most-relevant Design controls, relevant Advanced
controls, and controls to disable. (Capabilities from `widgets.ts`.)

| Widget | Design (relevant) | Advanced (relevant) | Disable / N/A |
|---|---|---|---|
| **heading** | typography (size/weight/line-height/align), text color, spacing | id/anchor, className, responsive visibility | background, border, shadow (low value) |
| **text** | typography, text/muted color, spacing, align | id, className, visibility | background, link color |
| **button** | color token (variant already exists), radius, spacing, align | className, visibility, aria-label | typography block (keep minimal); background (uses variant) |
| **richText** | base typography, text color, spacing, width behavior | id, className, visibility | per-element styling (content owns inline markup); background |
| **image** | border/radius, shadow, spacing, alignment, width behavior | className, visibility, aria-label (alt is content) | typography, text/link color |
| **cards** | spacing/gap, background of section context, card radius/shadow (group-level), align | className, visibility | per-card design (deferred); typography overrides |
| **nav** | spacing, color tokens, align | className, visibility | typography-heavy controls; shadow (low value) |
| **dynamicField** | typography, text color, spacing, align (mirrors text) | id, className, visibility | background, border |
| **componentInstance** | outer spacing, alignment, width behavior only | visibility, stacking | **all inner styling disabled** — internals are sealed and styled at the source |
| **hero** *(temp scaffolding)* | background (token/overlay exists), spacing, align | visibility, id | defer deep typography until hero is replaced by a component |
| **cta** *(temp scaffolding)* | background, spacing, align | visibility, id | defer; will become a reusable component |

Notes:

- **componentInstance** must expose only **outer** layout controls; its sealed
  internals follow the component source (consistent with X5.7/X5.8).
- **hero/cta** are temporary compound scaffolding — give them only minimal Design
  controls; do not over-invest before they migrate to reusable components.

---

## 13. Implementation Phasing

Proposed phases after X8A:

- **X8B — Schema/types foundation.** Add optional `style?: DesignStyle` and
  `advanced?: DesignAdvanced` to `WidgetInstance`; define the token enums;
  pure normalizers/validators + assertion suites only. **No UI, no renderer wiring
  yet.** Prove backward compatibility (absent = unchanged).
- **X8C — Section design controls.** Real Design/Advanced controls for sections:
  background (exists), padding (extend), maxWidth cleanup, and move `anchorId` into
  the Advanced tab. Renderer already supports section styling — low risk, high
  value first.
- **X8D — Basic widget design controls.** Spacing, alignment, text color (token),
  background (where capable), border-radius — applied via the renderer's
  normalizer. Start with heading/text/button/image.
- **X8E — Typography controls.** Font token, size, weight, line height,
  letter-spacing, align for heading/text/richText/button/cards.
- **X8F — Responsive visibility controls.** Per-breakpoint show/hide in Advanced,
  rendered via the 3-copy wrappers; verify device-frame preview.
- **X8G — QA + cleanup.** Full regression: existing layouts unchanged, RGL-free
  public output, Hebrew centralized, token resolution correct, assertions green.

This sequence builds the **data model before controls**, ships the **lowest-risk
surface (sections) first**, and keeps every step additive and validated. (A
reasonable alternative is to swap X8D and X8E if typography proves more valuable
for the Chamama aesthetic — an open question in §15.)

---

## 14. What Not To Do Yet

- **Do not build the Claude Design home/creation screen** (X7A) yet.
- **Do not implement all Elementor features at once.**
- **Do not add arbitrary custom CSS** or raw `<style>`/inline-CSS injection.
- **Do not create a style system that bypasses theme tokens** — token-first,
  always.
- **Do not add per-widget one-off style props** without the shared model
  (no `headingColor` on `HeadingWidgetProps`).
- **Do not break existing page/component layouts** — every field is optional;
  absent = current output.
- **Do not change the public renderer architecture** unnecessarily — extend with
  pure normalizers, keep it RGL-free.
- **Do not implement animation / sticky / positioning** before the spacing/color/
  typography basics exist.
- **Do not implement responsive style overrides** beyond visibility in the first
  styling phases.

---

## 15. Open Questions for Owner

1. **Custom colors vs tokens:** allow arbitrary color entry from the start, or
   **theme tokens only** at first (recommended: tokens-only, custom later/gated)?
2. **Spacing model:** **presets only** (scale tokens) or numeric values too
   (recommended: presets first)?
3. **Elementor parity:** how much parity is required for MVP — a small useful set,
   or broad coverage?
4. **Scope of style settings:** per **widget instance** (recommended) or global
   per widget type, or both (type defaults + instance overrides later)?
5. **Shared model across surfaces:** should sections and widgets share the exact
   same style model, or keep `GridSectionSettings` separate and only share
   vocabulary (recommended: share vocabulary, converge later)?
6. **Responsive overrides:** available from day one, or visibility-only first
   (recommended: visibility-only first)?
7. **Custom CSS / className:** hidden behind an advanced/developer mode, and is
   `className` allowed before raw CSS (recommended: sanitized `className` later,
   raw CSS deferred/gated)?
8. **Chamama aesthetic:** which controls matter most for the Chamama site look
   (e.g. spacing rhythm, heading typography, brand-color backgrounds, card
   styling)? This should drive X8D/X8E ordering.

---

## 16. Recommendation

- **Do X8B next, not X7A.** Build the shared `DesignStyle` / `DesignAdvanced`
  **data model, validators, and assertions first** — no controls, no renderer
  wiring — so the foundation is proven backward-compatible before any UI.
- **Implement the shared style/advanced data model before adding controls**, and
  add it at the `WidgetInstance` level (Option D) plus gradual
  `GridSectionSettings` extension.
- **Start with sections + simple widget visual controls** (X8C → X8D): background,
  spacing, alignment, text color, border-radius — the highest value, lowest risk.
- **Keep everything token-based and validated**: store token references, resolve
  to `--cms-*` variables in the renderer, normalize through pure helpers, never
  hard-code colors or inject raw CSS.
- **Return to the Claude Design creation/home screen (X7A) only after the editor
  can actually style content** — once authors can meaningfully design sections and
  widgets, the creation/library screen sits on a genuinely useful editor.

> **Net:** the editor is structurally ready for styling but has no styling data
> model. Define one shared, token-first, optional-everywhere `DesignStyle` +
> `DesignAdvanced` model (X8B), wire it through pure renderer normalizers, and add
> controls section-first then widget-first (X8C–X8F) — all additive, all
> backward-compatible — before building the home/creation screen.
