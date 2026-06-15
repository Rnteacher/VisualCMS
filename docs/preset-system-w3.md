# Preset / Skin System — Phase W3 (foundation)

**Phase:** W3 (Master Implementation Plan §2.6 / Track W) · **Date:** 2026-06-13
**Status:** **Foundation + first presets complete.** Rolling presets out to more widgets,
propPatch-style decorative presets, and live preset thumbnails (E4) remain.

A single mechanism for "design templates per widget" (vision §9/§16): one-click curated looks the
user can still customize on top of. Two preset kinds, **both sanitization-safe** — token-style
overlays expressed in the existing `DesignStyle` system, and curated **skin classes** shipped in the
platform stylesheet (the "what you can't build by hand" presets). **No arbitrary CSS ever reaches
the DB.**

## Shipped

- **Schema** — additive `WidgetInstance.presetId?: string`. Normalized in `validate.ts`
  (`normalizeWidgetDesignField`): an id that does not name a real preset for the widget type is
  **dropped** (fail-safe ⇒ no preset).
- **Registry (`widget-presets.ts`, pure)** — `WidgetPreset { id, labelKey, style?: DesignStyle,
  skinClass? }`; `WIDGET_PRESETS: Partial<Record<WidgetType, WidgetPreset[]>>`. Helpers:
  `getWidgetPresets`, `widgetTypeHasPresets`, `resolveWidgetPreset`, `normalizeWidgetPresetId`,
  `mergePresetStyle`, `getPresetSkinClass`. No React/Supabase/Hebrew (labels live in he.ts via
  `labelKey`).
- **Render integration (`WidgetRenderer`)** — resolves the preset, computes
  `effectiveStyle = mergePresetStyle(preset.style, widget.style)` (**the user's own style always
  wins** at top-level-key granularity), feeds it to the SAME sanitized helpers
  (`getWidgetStyleClassName`/`getWidgetInlineStyle`/`getWidgetSpacingStyle`), and appends the
  preset's curated skin class to the wrapper. So presets render through the exact pipeline as
  hand-set styles — editor↔public parity preserved, zero new render forks.
- **Skin CSS (`globals.css`)** — curated `vc-preset-*` classes for the decorative presets
  (`underline` accent border, `quote` start-border + italic, `polaroid`), theme-token aware, no JS.
- **Inspector** — a **preset strip** at the top of the Design tab (`WidgetDesignControls`): chips per
  preset + a "none" chip that clears `presetId`. Wired through a new history-tracked op:
  `updateWidgetPreset` (editor-utils) → `updateSelectedWidgetPreset` (`usePageEditorState`,
  coalesce key `preset:<id>`) → `EditorRightInspector` (`onWidgetPresetChange`) →
  `WidgetDesignControls` (`onPresetChange`).
- **First presets** — heading (`accent`/`boxed`/`underline`), text (`card`/`muted`/`quote`), image
  (`rounded`/`circle`/`shadow`/`framed`/`polaroid`). i18n labels in
  `structuredEditor.widgetPresetLabels`.

### Validation
New `widget-presets.assertions.ts` (**40 checks**): registry integrity (unique ids, every preset
has style or skin, **token styles are normalize-idempotent so they survive a DB round-trip**, skin
classes exist in globals.css, labels exist in he.ts); lookup/normalize (unknown/wrong-type/non-string
dropped); merge precedence (preset fills, **user wins** on a shared group); render composition
(`boxed`→`rounded-lg`+surface var, `accent`→accent text var, user radius overrides preset, skin
class for `underline`). The `widget-design-controls` parity guard updated to the new
`getWidgetStyleClassName(effectiveStyle)` + `mergePresetStyle(...)` lines. tsc ✓, build ✓, full
sweep ✓, Hebrew/RGL scans clean. **No migration, no package.**

## Design notes / honest limits
- **Merge granularity** is top-level-key (shallow): a preset sets some style groups; if the user
  customizes that *same* group, theirs replaces the preset's for that group. Predictable and enough
  for presets (which mostly set distinct groups or rely on skin classes). A deep merge is a later
  refinement if needed.
- **`propPatches`** (e.g. heading decorations that change content structure, not just styling) are
  intentionally **not** in this foundation — style + skinClass only.
- **Live preset thumbnails** (a visual strip rendering each preset on a fixture) depend on the E4
  snapshot mechanism and are deferred; the strip currently shows text labels.

## Next
Author presets for the remaining major widgets (button, frame, cardsGrid, table, divider, video,
testimonial, faq, timeline), add propPatch decorative presets, and wire live preset thumbnails once
E4 lands. Frame's `variant` skins and these presets share the same curated-CSS philosophy.
