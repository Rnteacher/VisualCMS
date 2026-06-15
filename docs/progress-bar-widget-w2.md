# Progress Bar Widget — Phase W2

**Phase:** W2 · **Date:** 2026-06-13 · **Status:** Complete.

New `progress` leaf widget — a stack of labelled progress / skill bars (label + 0–100 value + colour
tone). **Pure HTML + CSS, zero client JS**, RTL, accessible (`role="progressbar"` + `aria-valuenow`).

## Shipped
- **`progress-utils.ts`** (pure) — `PROGRESS_TONES` (primary/accent/success/warning/danger/neutral),
  `MAX_PROGRESS_ITEMS=12`, id-gen, `clampProgressValue` [0,100], `normalizeProgressTone`,
  `normalizeProgressProps`, item ops (add/remove/move/update), `setProgressOption(showValue)`,
  `deepCloneProgressProps`, `createDefaultProgressProps`, `getProgressToneColor` (theme var for
  primary/accent, fixed semantics otherwise).
- **Schema** — `ProgressTone` / `ProgressItem` / `ProgressWidgetProps`; union + `WidgetPropsMap`.
- **Render** — `ProgressWidget` (label + track + inline `width:<value>%` fill + optional `%`);
  `WidgetRenderer` case; `widgets.ts` registry; `defaults.ts` factory; `editor-utils.ts` deep-clone +
  `WidgetPartialProps`.
- **Authoring** — `ProgressContentEditor` (showValue toggle; per-item label + value range slider +
  tone select; add/remove/reorder); palette **marketing** group + icon; `SectionEditorPanel` label;
  `he.ts`.

### Validation
`progress.assertions.ts` (24): model (tones/clamp/normalize/caps/ops/deep-clone/tone-color),
registry/factory, render (label, fill width, value %, `role=progressbar`, RTL, no `<script>`, no RGL,
showValue=false, empty→nothing). Widget count **41 → 42**. tsc ✓, build ✓, full sweep ✓, Hebrew/RGL
clean. **No migration, no package.**

## Deferred
Count-up animation on scroll (would need a runtime); circular/radial variant.
