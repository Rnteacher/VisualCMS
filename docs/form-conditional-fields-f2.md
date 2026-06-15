# Conditional Form Fields — Phase F2

**Phase:** F2 (Master Implementation Plan Track F) · **Date:** 2026-06-13
**Status:** **Complete (conditional-fields slice).** The `form` widget gains per-field conditional
visibility, powered by a tiny `runtime/forms.js` — loaded only when needed; **JS-off ⇒ all fields
visible** (fail-open).

A form field can now be shown **only when another field equals a value** (e.g. show a free-text
"Details" box only when "Reason" = "other"). The server renders every field, and a tiny dependency-free
runtime toggles + disables the conditional ones — so the form is fully functional with scripting off.

## Design — fail-open, runtime-gated

- **Model.** `FormField.visibleWhen?: { field: string; value: string }` — the controlling field's
  `name` + the value it must equal. The field ref is sanitised to a `name` token; the rule is dropped
  when the ref is blank.
- **SSR renders all fields visible.** The renderer adds `data-form-cond` / `data-form-cond-field` /
  `data-form-cond-value` to a conditional field's wrapper but never hides it server-side — so **JS-off
  shows everything** (no content is gated behind JS).
- **Runtime (`public/runtime/forms.js`, dep-free IIFE).** For each `form[data-widget="form"]`, on every
  `input`/`change` it reads the controlling field's current value and, for each conditional wrapper,
  sets `display:none` **and disables the wrapped inputs** when it doesn't match — so a hidden field
  neither submits nor blocks native `required` validation. Runs once on load. Handles text/select/
  checkbox/radio controllers.
- **Runtime-gated injection.** `GridPageRenderer` injects `runtime/forms.js` **only** when
  `sectionsNeedFormsRuntime` finds a form with a conditional field — forms without conditions stay
  zero-JS.

## Shipped

- **Model (`form-utils.ts`)** — `FormFieldCondition` type; `FormField.visibleWhen?`;
  `normalizeFieldCondition` (sanitise/drop-blank, wired into `normalizeField` + `updateFormField`);
  `formFieldIsConditional`, `formHasConditionalFields`, `sectionsNeedFormsRuntime`.
- **Schema** — `FormFieldCondition` re-exported.
- **Render (`FormWidget.tsx`)** — `conditionAttrs(field)` emits the `data-form-cond*` attrs on the
  field wrapper (both the labelled-div and checkbox-label layouts).
- **Runtime** — `public/runtime/forms.js`; gated by `sectionsNeedFormsRuntime` in `GridPageRenderer`.
- **Authoring (`FormContentEditor.tsx`)** — per-field "show only when" controls: a select of the
  OTHER fields (by label, value = name) + a value input (shown once a controlling field is chosen).
  Choosing "always shown" clears the rule.
- **i18n (`he.ts`)** — `widgetEditor.form.conditionLabel / conditionFieldLabel / conditionNoneOption /
  conditionValueLabel`.

### Validation
`form-conditions.assertions.ts` (17): model (normalize keep/drop/sanitise, `formFieldIsConditional`,
`formHasConditionalFields`, set/clear via `updateFormField`), runtime gate
(`sectionsNeedFormsRuntime` true/false), render (data-attrs present on the conditional field only,
**SSR visible / no `display:none`**, no inline `<script>`), runtime file (import-free, disables hidden
inputs, targets `form[data-widget="form"]`). The pre-existing `form.assertions.ts` (37) still passes.
tsc ✓, build ✓, full sweep ✓, Hebrew/RGL scans clean. **No migration, no package, no new widget.**

## Deferred (rest of F2 / F3)
- **Multi-condition / operators** (AND/OR, not-equals, contains) — MVP is a single equals rule.
- **Conditional STEPS, variables, repeaters** (the rest of F2) and **multi-step forms** (F3, steps =
  canvases per M1).
- First-party submissions store + `/api/forms/[unitId]` endpoint (F1 deferred — needs a migration).

## Next
Continue the recommended order — F3 (multi-step forms) depends on M1 (document model v2), so the next
in-order non-P3 phase is **M1** (or the remaining H2 unit-panel mega). 
