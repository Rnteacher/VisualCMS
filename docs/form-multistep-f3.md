# Phase F3 — Multi-step form wizard (MVP)

**Date:** 2026-06-14
**Status:** ◐ Core shipped (leaf-widget multi-step). Canvas-as-step variant deferred.
**Touches:** `form-utils.ts`, `FormWidget.tsx`, `public/runtime/forms.js`, `FormContentEditor.tsx`, `he.ts`, `form-steps.assertions.ts`, `site-layout-document.assertions.ts` (stale-regex fix).
**No migration · no package · no new widget.** Widget count unchanged.

---

## What shipped

The existing `form` leaf widget can now render as a **multi-step wizard**: fields are grouped into
steps, only one step shows at a time (runtime), with prev/next navigation, a progress indicator, and
per-step validation. It is fully additive over F1 (contact form) + F2 (conditional fields) and reuses
the same `runtime/forms.js`.

The canonical plan F3 ("steps = canvases (M1) with B2 transitions") is the richer future design; this
slice delivers real multi-step value as a leaf widget — the same pragmatic, verifiable path F1/F2 took
— without the canvas/forms architectural merge or a submissions table.

### Schema (additive, in `form-utils.ts`)

- `FormField.step?: number` — 1-based step index. Clamped to `[1, MAX_FORM_STEPS]` (`MAX_FORM_STEPS = 6`).
  **Persisted only when `> 1`** so single-step data stays byte-clean.
- `FormWidgetProps.multiStep?: boolean` — render as a wizard.
- `FormWidgetProps.stepLabels?: string[]` — optional per-step display names (index 0 = step 1).

### Pure helpers

- `clampFormStep(value)` — integer in `[1, MAX_FORM_STEPS]`, default 1, rounds floats.
- `groupFieldsIntoSteps(fields, multiStep)` → `FormField[][]`. Single-step (or flag off) ⇒ one group
  with every field. Multi-step ⇒ the **distinct** step numbers actually used are sorted ascending and
  remapped to **contiguous** steps, so authoring steps 1, 3, 5 renders as three back-to-back steps with
  no empty gaps.
- `formIsMultiStep(props)` — true only when `multiStep` is on **and** more than one step is in use.
- `formStepLabel(stepLabels, index, fallback)` — author label or `"<fallback> N"`.
- `setFormStepLabel(props, index, value)` — set one step's label (pads gaps with `""`).
- `step` wired into `FieldPatch` / `updateFormField` (step = 1 clears the field's `step`); `multiStep`
  wired into `setFormOption`; `stepLabels` cloned in `deepCloneFormProps`.

### Renderer (`FormWidget.tsx`)

The per-field row was extracted into a shared `FieldRow` used by both modes. When
`multiStep && steps.length > 1`:

- the `<form>` carries `data-form-multistep` + `data-form-steps="<count>"`;
- a `<ol data-form-progress>` renders numbered `data-form-step-dot` items with labels;
- each step is a `<div data-form-step="<0-based>">` holding its `FieldRow`s;
- a nav row holds `data-form-prev` + `data-form-next` (both rendered **`hidden`** — runtime-only) and
  the **real** `type="submit"` (`data-form-submit`), which always renders.

Single-step path is **unchanged** (flat fields + submit, no scaffolding).

### Runtime (`public/runtime/forms.js`)

Grows a `setupSteps(form)` pass (only for `form[data-form-multistep]` with ≥ 2 step containers):

- `show(i)` toggles step-container `display`, updates dot `data-form-active`, and reveals prev/next/
  submit appropriately;
- `stepValid()` runs `checkValidity()` on the **visible** step's enabled controls (skips `disabled`,
  i.e. conditionally-hidden fields), `reportValidity()` on the first invalid;
- next/prev/Enter wired; **submit on a non-final step is intercepted** (`preventDefault` → advance).

It **composes** with F2 conditions: step visibility toggles the *container*, condition visibility
toggles the inner *field wrapper* and disables its inputs — different elements, so they never conflict.

### Runtime gating

`sectionsNeedFormsRuntime(sections)` now returns true for a `form` that has conditional fields **or**
is multi-step. Plain single-step, conditionless forms remain **zero-JS**.

### Editor (`FormContentEditor.tsx`)

- A "multi-step form (wizard)" toggle (`setFormOption`).
- When on, each field shows a step `<select>` (1…`MAX_FORM_STEPS`) via `updateFormField({ step })`.
- All strings in `he.ts` (`multiStepToggle`, `multiStepHint`, `stepFieldLabel`, `stepFallback`,
  `stepPrev`, `stepNext`).

---

## JS-off behaviour (fail-open)

SSR renders **every** step visible and the single real submit. With scripting off the wizard is just a
long single-page form that posts normally — no broken state, no hidden required fields blocking submit.

---

## Verification

- `form-steps.assertions.ts` — **42 checks**: clamping, step-persisted-only-when-`>1`, grouping +
  sparse remap, `formIsMultiStep` edge cases, labels, deep-clone, SSR markup (multi-step scaffolding
  present; single-step has none; all fields render), runtime gating, and `forms.js` source guards.
- Regression: `form.assertions.ts` (37) + `form-conditions.assertions.ts` (17) still green.
- Full sweep: **100 assertion files green** (after fixing a pre-existing stale `/grid-cms-canvas/g`
  over-match in `site-layout-document.assertions.ts` — the page-indicators added in the prior batch
  leaked into the loose regex; tightened to `grid-cms-canvas"`).
- `npx tsc --noEmit` ✓ · `npm run build` ✓ · Hebrew / RGL / package / migration scans clean.

## Deferred (the plan's canonical F3)

- Steps = **canvases** (M1) with **B2 transition animations** between steps.
- Click-object-to-advance interactions; per-step **branching** (next step depends on an answer).
- The first-party `form_submissions` store + submissions viewer — still gated on owner approval (F1).

## Hand-check note

The editor controls (multi-step toggle, per-field step selector) are live React state the assertion
harness can't exercise. Verifiable logic (normalizer, grouping, SSR markup, runtime gating, runtime
source) is fully green; the inspector wiring is tsc/build/reasoning-verified.
