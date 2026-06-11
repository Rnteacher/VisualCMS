# Widget Controls Audit and Roadmap

Phase X8I documented the widget authoring surface and the next safe
implementation sequence. X8J builds on that audit and expands the minimal
X8I-A style restoration into a real, still-safe widget style foundation. No new
widgets, CardsGrid/Card model changes, Section Patterns, Forms, Content Engine
work, packages, or migrations are part of X8J.

## Executive Summary

The widget system now has broad content coverage: every registered widget type
has a Content inspector path, including containers (`tabs`, `accordion`,
`cardsGrid`) and the linked `componentInstance` special case.

The main gap is not content editing. It is style authoring. The `DesignStyle`
model and renderer mapping still exist, and existing saved `widget.style` data
continues to render through `WidgetRenderer`, but the visible Design tab is
currently an honest placeholder after X8H because earlier widget-level controls
were rejected in manual QA as not meaningfully reliable.

Advanced controls are intentionally narrow and usable today: numeric widget
padding stored in `widget.style.spacingBox.padding`, plus responsive visibility
stored in `widget.advanced.visibility`. Other `DesignAdvanced` fields exist in
the model but are not exposed in the inspector yet.

X8I-A restored a deliberately minimal style surface. Owner feedback corrected
that this was too initial for the product direction. X8J expands the Design tab
toward a professional builder surface: custom color picking, real typography,
full border controls, configurable box shadow, text shadow, and explicit
editor/public parity checks while keeping all data under `widget.style`.

## X8J Implementation Addendum

Root causes addressed:

1. Color and style changes rendered publicly because `WidgetRenderer` applied
   `widget-style.ts` helpers, but several editor previews bypassed that wrapper:
   spacer, video, embed, tabs, accordion, cardsGrid, and the locked
   component-instance frame.
2. Normal leaf widgets in the editor already used the same `WidgetRenderer`
   style wrapper as public preview.
3. Some widget internals set explicit theme colors (`cms-themed-button`, badge
   tones, tables, lists, stats, feature-list, timeline, testimonial), so parent
   wrapper text color did not always win.
4. X8I-A controls showed only token selects and small swatches; they did not
   expose custom color inputs or a clear selected token/custom value model.
5. `DesignStyle` previously held token-oriented fields for background, text,
   typography, border, shadow, and alignment. X8J adds custom/bounded values
   additively and preserves those legacy token fields.

Implemented controls:

- Colors: background, text, border, box shadow, and text shadow support token
  presets plus safe custom hex (`#rgb` or `#rrggbb`, normalized to `#rrggbb`).
- Typography: font token/custom safe family name, token/custom size, numeric
  weight, token/custom line height, letter spacing, and text alignment.
- Border: width px, style `none|solid|dashed|dotted`, token/custom color, and
  token/custom radius.
- Box shadow: enabled toggle, offset X/Y, blur, spread, opacity, token/custom
  color, plus legacy token shadow support.
- Text shadow: enabled toggle, offset X/Y, blur, opacity, token/custom color for
  text-bearing widgets only.
- Alignment: horizontal block alignment remains gated to widgets where it is
  visually meaningful.

Safety model:

- No arbitrary CSS textareas, raw `className`, JS, HTML, remote font loading, or
  unbounded values.
- All custom colors are safe hex only; named colors, rgba strings, CSS
  variables, URLs, and expressions are rejected by normalization.
- Numeric values are clamped to explicit ranges in `design-style.ts`.
- Style updates normalize after merge in `updateWidgetStyle`.
- Existing X8I-A token data remains JSON-compatible and renders without a DB
  migration.
- Margin remains deferred because it can misrepresent fixed grid item sizing in
  the editor.

Parity model:

- Public widgets render through `WidgetRenderer` and generated style helpers.
- Normal editor widgets already used `WidgetRenderer`.
- Special editor preview paths now receive an `EditorWidgetStyleFrame` that uses
  the same `getWidgetStyleClassName`, `getWidgetInlineStyle`, and
  `getWidgetSpacingStyle` helpers.
- `componentInstance` applies style only to the outer locked host frame; source
  internals remain sealed and edited at source.

Deferred after X8J:

- Per-widget bespoke style subpanels and deeper inheritance polish for every
  possible nested internal text node.
- Margin, z-index/layering, animation, arbitrary class/CSS hooks.
- Forms, Content Engine expansion, Section Patterns, and CardsGrid/Card model
  changes.
- Authenticated manual browser QA, which is still needed for final UX
  confirmation.

## Inventory Table

Legend:

- Content: `Yes` means a dedicated editor is dispatched from `WidgetPropsEditor`.
- Style: `Placeholder` means the visible Design tab has no live controls today;
  saved style data still renders when already present.
- Advanced: `Padding + visibility` means shared numeric padding and responsive
  hide flags apply to the selected widget.
- Preview: `Shared` means normal editor preview uses `WidgetRenderer`; named
  exceptions use editor wrappers that still reuse public renderers internally.
- Contexts: `page`/`component` are standard palettes unless noted. `nested`
  means nested panels/cards in Tabs, Accordion, and CardsGrid.

| Type | Hebrew label | Palette category | Family | Default placement | Content | Style | Advanced | Preview path | Allowed contexts |
|---|---|---|---|---|---|---|---|---|---|
| `heading` | כותרת | Base | Primitive text | 6x2 | Yes | Placeholder | Padding + visibility | Shared | page, component, header, footer, hero, cta, card, nested |
| `text` | טקסט | Base | Primitive text | 6x3 | Yes | Placeholder | Padding + visibility | Shared | page, component, header, footer, hero, cta, card, nested |
| `richText` | טקסט עשיר | Base | Structured text | 6x3 | Yes | Placeholder | Padding + visibility | Shared | page, component, footer, hero, cta, card, nested |
| `button` | כפתור | Base | Primitive action | 3x2 | Yes | Placeholder | Padding + visibility | Shared | page, component, header, footer, hero, cta, card, nested |
| `image` | תמונה | Base | Media leaf | 4x4 | Yes | Placeholder | Padding + visibility | Shared | page, component, header, footer, hero, cta, card, nested |
| `divider` | מפריד | Base | Primitive layout | 12x1 | Yes | Placeholder | Padding + visibility | Shared | page, component, footer, card, nested |
| `spacer` | ריווח | Base | Primitive layout | 12x2 | No fields; resize-driven | Placeholder | Padding + visibility | Editor placeholder | page, component, footer, hero, cta, card, nested |
| `icon` | אייקון | Base | Primitive visual | 2x2 | Yes | Placeholder | Padding + visibility | Shared | page, component, header, footer, hero, cta, card, nested |
| `badge` | תגית | Base | Primitive label | 3x1 | Yes | Placeholder | Padding + visibility | Shared | page, component, footer, card |
| `dynamicField` | שדה דינמי | Base | Dynamic content | 6x2 | Yes | Placeholder | Padding + visibility | Shared | page, component |
| `list` | רשימה | Structure | Structured text | 6x3 | Yes | Placeholder | Padding + visibility | Shared | page, component, footer, card |
| `table` | טבלה | Structure | Structured data | 12x5 | Yes | Placeholder | Padding + visibility | Shared | page, component |
| `featureList` | רשימת יתרונות | Structure | Structured marketing | 12x4 | Yes | Placeholder | Padding + visibility | Shared | page, component |
| `timeline` | ציר זמן / תהליך | Structure | Structured process | 12x5 | Yes | Placeholder | Padding + visibility | Shared | page, component |
| `faq` | שאלות נפוצות | Structure | Structured disclosure | 12x5 | Yes | Placeholder | Padding + visibility | Shared | page, component |
| `anchorMenu` | תפריט עוגנים | Structure | Page navigation | 8x2 | Yes | Placeholder | Padding + visibility | Shared | page, component |
| `nav` | ניווט | Structure | Navigation | 12x2 | Yes | Placeholder | Padding + visibility | Shared | page, component, header, footer |
| `video` | וידאו | Media | Media leaf | 12x6 | Yes | Placeholder | Padding + visibility | Editor media preview | page, component |
| `embed` | הטמעת וידאו | Media | Safe embed | 12x6 | Yes | Placeholder | Padding + visibility | Editor embed preview | page, component |
| `gallery` | גלריה | Media | Media collection | 12x6 | Yes | Placeholder | Padding + visibility | Shared | page, component |
| `map` | מפה | Media | Safe embed | 12x5 | Yes | Placeholder | Padding + visibility | Shared | page, component |
| `stats` | נתונים ומספרים | Marketing | Structured metric | 12x4 | Yes | Placeholder | Padding + visibility | Shared | page, component |
| `socialLinks` | קישורים חברתיים | Marketing | Link collection | 6x2 | Yes | Placeholder | Padding + visibility | Shared | page, component, footer |
| `logoStrip` | רצועת לוגואים | Marketing | Media collection | 12x3 | Yes | Placeholder | Padding + visibility | Shared | page, component |
| `testimonial` | ציטוט / המלצה | Marketing | Structured quote | 8x4 | Yes | Placeholder | Padding + visibility | Shared | page, component |
| `tabs` | טאבים | Interactive | Container | 12x8 | Yes; panel controls | Placeholder | Padding + visibility | Editor wrapper + public `SectionRenderer` | page, component |
| `accordion` | אקורדיון | Interactive | Container | 12x8 | Yes; panel controls | Placeholder | Padding + visibility | Editor wrapper + public `SectionRenderer` | page, component |
| `cardsGrid` | גריד כרטיסים | Interactive | Container/card grid | 12x8 | Yes; local/linked cards | Placeholder | Padding + visibility | Public `CardsGridWidget` wrapper | page, component |
| `cards` | כרטיסיות פשוטות | Legacy | Legacy compound | 12x6 | Yes | Placeholder | Padding + visibility | Shared | page, component |
| `hero` | Hero | Legacy | Legacy compound | 12x4 | Yes | Placeholder | Padding + visibility | Shared | page, component |
| `cta` | קריאה לפעולה | Legacy | Legacy compound | 6x3 | Yes | Placeholder | Padding + visibility | Shared | page, component |
| `componentInstance` | רכיב מוטמע | Linked special | Linked reusable unit | 12x4 | Yes; source/label | Placeholder | Padding + visibility | Editor linked frame + public component renderer | page via linked-component panel only |

## Pain Points

1. The Design tab is visible but has no operational styling controls. This is
   better than fake controls, but it leaves authors without a clear widget-level
   visual editing workflow.
2. The `DesignStyle` type is broader than the current inspector surface. Text
   color, background, typography, border, shadow, and alignment can be rendered
   when already saved, but cannot be authored through the current widget Design
   tab.
3. Padding lives in Advanced for historical X8H reasons even though authors may
   expect spacing under Design. This is acceptable for now, but should be
   revisited once a reliable Design tab returns.
4. Margin is deliberately deferred because widget-level margin can clip inside
   the grid editor and misrepresent frame sizing.
5. Some previews require editor-specific wrappers for safe selection and
   focused editing. These are valid, but they need regression checks so parity
   does not drift.
6. Legacy widgets remain authorable for compatibility and page/component
   convenience, but they should continue to be visually labeled as legacy.

## Style Audit

Current model support in `design-style.ts`:

- `spacing`: legacy token margin/padding/gap.
- `spacingBox.padding`: numeric px top/right/bottom/left with linked mode.
- `background.colorToken`.
- `typography`: font token, size, weight, line height, text alignment.
- `color`: text and link tokens.
- `border`: width, token color, style, radius.
- `shadow`.
- `alignment.horizontal`.

Current rendering support in `widget-style.ts`:

- Public `WidgetRenderer` wraps rendered widgets only when a class or inline
  style is produced.
- Token spacing, radius, shadow, horizontal alignment, text alignment, font
  size/weight/line height, background color, text color, font family, and
  numeric padding all map to public output.
- Numeric margin is not currently exposed; legacy margin tokens may still map
  if present in saved data.

Current inspector support after X8J:

- `WidgetDesignControls` exposes compact widget-level color, typography,
  border, shadow, text-shadow, and alignment controls gated by widget type.
- Token presets and sanitized custom values are both supported for major style
  dimensions.
- Existing saved `widget.style` data is preserved and rendered; clearing
  controls removes empty groups rather than writing empty props.

Style recommendation after X8J:

Keep the shared style surface broad enough for professional authoring while
staying generated and bounded. Continue to avoid margin, arbitrary CSS, raw
class editing, animations, and unsafe per-widget escape hatches until the editor
layout model can represent them accurately.

## Advanced Audit

Current exposed Advanced controls:

- Numeric padding in px, 0-200, linked or per-side, saved under
  `widget.style.spacingBox.padding`.
- Responsive visibility checkboxes for desktop, tablet, and mobile, saved under
  `widget.advanced.visibility`.
- Editor hidden-state indicator keeps hidden widgets editable in the visual
  editor while the public renderer can hide them per breakpoint.

Current unexposed advanced model fields:

- `htmlId`
- `className`
- `stacking.zIndex`
- `accessibility.ariaLabel`

Advanced recommendation:

Keep the current Advanced surface stable until style controls are restored.
Then consider adding `ariaLabel` and `htmlId` with strict validation and clear
collision rules. Defer `className` and `zIndex` because they can undermine the
token-first styling model and grid layering expectations.

## Content Controls Audit

Content controls are broadly complete for the current registry:

- Simple primitives expose direct content fields: heading, text, rich text,
  button, image, divider, icon, badge, list, table, anchor menu, nav.
- Media widgets expose safe source controls: media asset/raw URL fallback where
  supported, normalized video/embed options, gallery/logo item management.
- Structured marketing widgets expose bounded item models: stats, feature list,
  FAQ, timeline, testimonial, logo strip, social links.
- Containers expose panel/card management and focused nested editing:
  `tabs`, `accordion`, and `cardsGrid`.
- Dynamic content exists only where deliberately supported today:
  `dynamicField`, Hero heading/subheading binding, and the binding panels wired
  through current content editors.
- `spacer` intentionally has no content fields; height is controlled by grid
  resize.
- `componentInstance` is a linked special case, not a palette widget. It is
  inserted from linked components and exposes source/label editing only.

Content recommendation:

Do not add new widgets in the next phase. Improve discoverability and confidence
around existing controls, especially style/preview behavior, before expanding
the registry.

## Preview Parity Audit

Public rendering path:

- `WidgetRenderer` dispatches every widget type and applies style wrappers using
  `getWidgetStyleClassName`, `getWidgetInlineStyle`, and
  `getWidgetSpacingStyle`.
- `SectionRenderer` remains the public CSS-grid renderer and is not based on
  React Grid Layout.
- `componentInstance` has a depth guard to prevent recursive component output.
- Container renderers guard against nested container recursion.

Editor preview path:

- Most leaf widgets preview through `WidgetRenderer`.
- `spacer` uses an editor-only selectable placeholder because it otherwise has
  no visible content.
- `video` and `embed` use editor-safe previews so source controls can be edited
  without playing or embedding unsafe/awkward media inside the grid frame.
- `tabs` and `accordion` use editor wrappers that render selected/open panel
  content through public `SectionRenderer` while keeping inner widgets
  pointer-events-none until focused nested editing is entered.
- `cardsGrid` uses the public `CardsGridWidget` inside an editor wrapper, so
  linked Card sources and card layout match the public component path.
- `componentInstance` uses the locked editor frame/live preview path, while
  public output goes through `ComponentInstanceWidget`.

Parity recommendation:

Any future style control must be validated in both:

1. A normal leaf widget rendered through `WidgetRenderer`.
2. A container host preview.
3. A nested widget inside Tabs/Accordion/CardsGrid.
4. A linked `componentInstance` preview and public page render.

## Prioritized Roadmap

### X8I-A: Restore Shared Widget Style Controls

Scope:

- Re-enable a minimal Design tab for all selected widgets.
- Use only existing `DesignStyle` fields and existing renderer mappings.
- Start with background token, text token, radius, shadow, and alignment.
- Keep all UI strings in `he.ts`.
- Add assertions proving saved style changes are merged, removed when empty,
  and rendered through public helpers.

Exit criteria:

- Controls visibly affect editor preview and public preview for representative
  leaf widgets.
- No schema or saved-data migration.
- No raw CSS/class input.
- Margin still absent.

Implementation status, 2026-06-08: complete. The restored panel is intentionally
minimal and gated. It uses existing `DesignStyle` groups only, keeps style data
under `widget.style`, preserves renderer compatibility, and continues to defer
margin, arbitrary CSS/classes, animations, z-index, containers, and sealed linked
component internals.

### X8I-B: Style Parity Hardening for Containers

Scope:

- Verify style wrapper behavior around `tabs`, `accordion`, `cardsGrid`, nested
  widgets, and linked component previews.
- Add targeted assertions for style data on nested widgets and container hosts.
- Confirm hidden-on-breakpoint editor indicator coexists with style wrappers.

Exit criteria:

- Container host, nested panel, and public render outputs remain consistent.
- No additional container capabilities are introduced.

### X8I-C: Advanced Accessibility Basics

Scope:

- Expose `ariaLabel` for widgets where it is meaningful.
- Consider `htmlId` only with strict id normalization and duplicate guidance.
- Keep `className` and `zIndex` deferred.

Exit criteria:

- Accessible labels render where appropriate.
- Invalid ids cannot be saved.
- No arbitrary class/CSS escape hatch.

### X8I-D: Authoring QA Pass and Copy Cleanup

Scope:

- Manual browser QA of Content, Design, and Advanced tabs across representative
  widgets and profiles.
- Review current Hebrew strings for clarity, still centralized in `he.ts`.
- Tighten docs only after behavior is validated.

Exit criteria:

- Owner can author a styled page without resorting to hidden/internal data.
- No UI copy exists outside `he.ts`.

## Deferred Items

- Forms and form widgets.
- Content Engine expansion, entry list/archive patterns, and dynamic query
  widgets.
- Section Patterns implementation or changes to the section pattern model.
- New widgets or widget removal.
- CardsGrid/Card schema or public renderer changes.
- Header/footer/site assignment behavior changes.
- Widget-level margin controls.
- Arbitrary CSS, arbitrary classes, custom animations, or raw HTML/SVG style
  injection.
- Package additions and migrations.

## Validation/QA Checklist

For X8I itself:

- `npx next typegen`
- `npx tsc --noEmit`
- `npm run build`
- Confirm only docs/state files changed for this phase.
- Confirm no package file changes were introduced by this phase.
- Confirm no Supabase migrations were introduced by this phase.

For X8I-A and later implementation phases:

- Run the standard validation commands in `docs/state/VALIDATION_COMMANDS.md`.
- Add focused assertions for style merge/remove behavior.
- Add public-renderer scans confirming no editor/RGL dependency import crosses
  into the public renderer.
- Run source Hebrew scan to keep fixed UI strings centralized in `he.ts`.
- Browser QA: page widget, component widget, header/footer restricted profile,
  nested Tabs/Accordion/CardsGrid widget, linked Card source, and
  `componentInstance` preview/public output.
