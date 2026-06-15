# Alert / Callout Widget — Phase W2

**Phase:** W2 (Master Implementation Plan Track W) · **Date:** 2026-06-13
**Status:** **Complete.** New `alert` leaf widget — a semantic callout box, **pure HTML + CSS**.

A new **alert / callout** leaf widget renders a semantic message box in one of four conventional
variants — **info / success / warning / error** — each with its own colour skin and leading icon.
It is **pure HTML + CSS**: no client JS, no runtime gate, no external library, no icon-registry
expansion (variant icons are inline SVG in the widget).

## Design

- **Four semantic variants.** `info` (blue), `success` (green), `warning` (amber), `error` (red).
  Colours are fixed semantic palettes (alerts convey severity, not theme accent) defined in
  `globals.css` as `.vc-alert-<variant>` skins.
- **Inline SVG icons.** Each variant's leading icon is an inline 20×20 `currentColor` SVG inside
  `AlertWidget` — so the widget adds **no** entries to the curated lucide icon allowlist.
- **ARIA severity.** `warning`/`error` get `role="alert"`; `info`/`success` get `role="status"`
  (`getAlertRole`). RTL via `dir="rtl"`.
- **Zero JS.** No runtime is registered and `GridPageRenderer` is untouched — the widget renders
  entirely server-side and is fully functional with scripting off.

## Shipped

- **Model (`src/lib/grid-cms/alert-utils.ts`, pure)** — `ALERT_VARIANTS` / `AlertVariant`,
  `DEFAULT_ALERT_VARIANT="info"`, `AlertWidgetProps { variant?, title?, text?, showIcon? }`,
  `normalizeAlertVariant`, `normalizeAlertProps` (coerce variant, trim, drop empty, default
  `showIcon=true`), `getAlertClassName`, `getAlertRole`, `setAlertOptions`.
- **Schema** — `"alert"` added to the `WidgetType` union; `AlertWidgetProps` re-exported from
  `alert-utils`; `alert` added to `WidgetPropsMap`.
- **Registry (`widgets.ts`)** — `alert` entry (default `info`/empty/`showIcon:true`,
  `canHaveBackground:false` (own skin), `canAnimate:true`, `canLink:false`).
- **Render (`AlertWidget.tsx` + `WidgetRenderer` case)** — variant skin class + inline icon + title/
  text; reads through `normalizeAlertVariant`.
- **CSS (`globals.css`)** — `.vc-alert` base + four `.vc-alert-<variant>` skins + `.vc-alert-icon` /
  `.vc-alert-title`.
- **Authoring** — `AlertContentEditor` (variant `<select>`, title, text `<textarea>`, show-icon
  checkbox) wired into `WidgetPropsEditor`; palette entry in the **structure** group +
  `WIDGET_ENTRIES` icon in `EditorLeftSidebar`; `WIDGET_LABELS` in `SectionEditorPanel`.
- **i18n (`he.ts`)** — `widgetLabels.alert`, widget hint, search keywords, and
  `widgetEditor.alert` (description, variant label + 4 options, title/text/show-icon labels).

### Validation
`alert.assertions.ts` (28): model (variants/normalize/role/className/immutable setter), registry
(registered, default variant, leaf), render (skin class, title+text, role per severity, icon
toggle, RTL, **no `<script>`**, no raw RGL, empty-alert default skin), CSS skins present. The widget
count guard bumped **37 → 38**. tsc ✓, build ✓, full sweep ✓, Hebrew/RGL scans clean. **No
migration, no package.**

> tsc follow-up: adding `alert` (with optional `text?`) to the widget-props union widened
> `props.text` to `string | undefined` after the `"text" in props` narrowing in
> `GridVisualSectionEditor.getEditorPlaceholderType`; the `heading`/`text` branches gained a
> `typeof props.text === "string"` guard (matching the existing `button` branch).

## Deferred
- **Dismissible** alerts (a close button) — would need a tiny runtime; non-dismissible is the
  zero-JS MVP.
- **Theme-tinted** variants (vs. fixed semantic palettes) and a custom-accent variant.
- Rich-text body (currently plain text) — pairs with the Rich Text v2 work.

## Next
Remaining W2: **Pricing table** widget. Or continue Track H (assignment-in-settings) / the chamama
benchmark (P3).
