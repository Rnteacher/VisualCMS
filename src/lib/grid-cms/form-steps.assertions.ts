/**
 * form-steps.assertions — Phase F3 (multi-step form wizard)
 *
 * Run: npx tsx src/lib/grid-cms/form-steps.assertions.ts
 */

import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FormWidget } from "./renderer/widgets/FormWidget";
import {
  clampFormStep,
  deepCloneFormProps,
  formIsMultiStep,
  formStepLabel,
  groupFieldsIntoSteps,
  MAX_FORM_STEPS,
  normalizeFormProps,
  sectionsNeedFormsRuntime,
  setFormOption,
  setFormStepLabel,
  updateFormField,
} from "./form-utils";
import type { FormField, FormWidgetProps, GridSection } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("form multi-step (F3) assertions");

function render(props: FormWidgetProps): string {
  return renderToStaticMarkup(createElement(FormWidget, { props }));
}

function field(id: string, name: string, step?: number): FormField {
  return { id, type: "text", label: name, name, ...(step ? { step } : {}) };
}

const multi: FormWidgetProps = {
  multiStep: true,
  fields: [
    field("a", "first", 1),
    field("b", "second", 1),
    field("c", "third", 2),
    field("d", "fourth", 3),
  ],
};

// --- clampFormStep ---------------------------------------------------------
check("clampFormStep defaults to 1", clampFormStep(undefined) === 1);
check("clampFormStep floors below 1", clampFormStep(0) === 1 && clampFormStep(-3) === 1);
check("clampFormStep caps at MAX_FORM_STEPS", clampFormStep(99) === MAX_FORM_STEPS);
check("clampFormStep rounds floats", clampFormStep(2.6) === 3);

// --- normalize: step persisted only when > 1 -------------------------------
{
  const n = normalizeFormProps({ fields: [field("a", "x", 1), field("b", "y", 2)] });
  check("step omitted when === 1", n.fields[0].step === undefined);
  check("step kept when > 1", n.fields[1].step === 2);
  const clamped = normalizeFormProps({ fields: [{ id: "z", type: "text", label: "", name: "z", step: 50 }] });
  check("out-of-range step clamped on normalize", clamped.fields[0].step === MAX_FORM_STEPS);
}

// --- grouping --------------------------------------------------------------
{
  const groups = groupFieldsIntoSteps(normalizeFormProps(multi).fields, true);
  check("multi-step groups into 3 steps", groups.length === 3);
  check("step 1 holds two fields", groups[0].length === 2);
  check("step 2 holds one field", groups[1].length === 1);
  check("non-multi-step collapses to a single group", groupFieldsIntoSteps(normalizeFormProps(multi).fields, false).length === 1);
  check("empty fields → no groups", groupFieldsIntoSteps([], true).length === 0);

  // Sparse step numbers (1,3,5) remap to contiguous back-to-back steps.
  const sparse = groupFieldsIntoSteps(
    normalizeFormProps({ fields: [field("a", "a", 1), field("b", "b", 3), field("c", "c", 5)] }).fields,
    true,
  );
  check("sparse steps 1,3,5 remap to 3 contiguous steps", sparse.length === 3);
}

// --- formIsMultiStep -------------------------------------------------------
check("formIsMultiStep true for >1 step", formIsMultiStep(multi));
check("formIsMultiStep false when flag off", !formIsMultiStep({ ...multi, multiStep: false }));
check(
  "formIsMultiStep false when only one step used even with flag on",
  !formIsMultiStep({ multiStep: true, fields: [field("a", "x", 1), field("b", "y", 1)] }),
);

// --- formStepLabel ---------------------------------------------------------
check("formStepLabel uses author label", formStepLabel(["Intro"], 0, "Step") === "Intro");
check("formStepLabel falls back to 'Step N'", formStepLabel([], 2, "Step") === "Step 3");
check("formStepLabel falls back on blank", formStepLabel(["", "  "], 1, "Step") === "Step 2");

// --- setFormStepLabel ------------------------------------------------------
{
  const withLabel = setFormStepLabel(multi, 1, "Details");
  check("setFormStepLabel sets the indexed label, padding gaps", withLabel.stepLabels?.[1] === "Details" && withLabel.stepLabels?.[0] === "");
  check("setFormStepLabel ignores out-of-range index", setFormStepLabel(multi, 99, "x").stepLabels?.length === 0);
}

// --- updateFormField step patch --------------------------------------------
{
  const moved = updateFormField(multi, "a", { step: 4 });
  check("updateFormField sets a field's step", moved.fields.find((f) => f.id === "a")?.step === 4);
  const reset = updateFormField(multi, "c", { step: 1 });
  check("updateFormField step=1 clears the field's step", reset.fields.find((f) => f.id === "c")?.step === undefined);
}

// --- setFormOption multiStep -----------------------------------------------
check("setFormOption toggles multiStep", setFormOption({ ...multi, multiStep: false }, { multiStep: true }).multiStep === true);

// --- deep clone preserves step ---------------------------------------------
{
  const clone = deepCloneFormProps(multi);
  check("deep clone regenerates ids", clone.fields.every((f) => !["a", "b", "c", "d"].includes(f.id)));
  check("deep clone preserves field steps", clone.fields[2].step === 2 && clone.fields[3].step === 3);
}

// --- SSR markup ------------------------------------------------------------
{
  const html = render(multi);
  check("multi-step form carries data-form-multistep", html.includes("data-form-multistep"));
  check("multi-step form declares step count", html.includes('data-form-steps="3"'));
  check("renders one container per step", (html.match(/data-form-step="/g) ?? []).length === 3);
  check("renders progress indicator", html.includes("data-form-progress") && (html.match(/data-form-step-dot=/g) ?? []).length === 3);
  check("prev/next buttons are runtime-only (hidden) in SSR", html.includes("data-form-prev") && html.includes("data-form-next") && html.includes("hidden"));
  check("real submit button always renders", html.includes("data-form-submit"));
  check("ALL fields render in SSR (JS-off fail-open)", html.includes('name="first"') && html.includes('name="third"') && html.includes('name="fourth"'));
}

// --- single-step path is unchanged (no multi-step scaffolding) -------------
{
  const single = render({ fields: [field("a", "name"), field("b", "email")] });
  check("single-step form has NO data-form-multistep", !single.includes("data-form-multistep"));
  check("single-step form has NO step containers", !single.includes("data-form-step"));
  check("single-step form has NO progress indicator", !single.includes("data-form-progress"));
}

// --- runtime gating --------------------------------------------------------
{
  const sec = (props: FormWidgetProps): GridSection => ({
    id: "s",
    type: "gridSection",
    settings: { maxWidth: "wide", background: "default", paddingY: "md" },
    widgets: [{ id: "w", type: "form", props }],
    layouts: { desktop: [{ widgetId: "w", col: 1, row: 1, colSpan: 6, rowSpan: 2 }] },
  });
  check("multi-step form needs the forms runtime", sectionsNeedFormsRuntime([sec(multi)]));
  check("plain single-step form does NOT need the runtime", !sectionsNeedFormsRuntime([sec({ fields: [field("a", "x")] })]));
}

// --- runtime file ----------------------------------------------------------
{
  const runtime = readFileSync("public/runtime/forms.js", "utf8");
  check("forms.js has no imports/require", !/\bimport\b|\brequire\(/.test(runtime));
  check("forms.js handles multi-step", runtime.includes("data-form-multistep") && runtime.includes("setupSteps"));
  check("forms.js validates a step before advancing", runtime.includes("checkValidity"));
  check("forms.js intercepts submit on non-final steps", runtime.includes("preventDefault"));
}

if (failures > 0) {
  console.error(`\n✗ ${failures} form multi-step assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ form multi-step (F3) assertions passed.");
