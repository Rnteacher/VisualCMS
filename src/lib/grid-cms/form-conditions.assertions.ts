/**
 * form-conditions.assertions — Phase F2 (conditional form fields)
 *
 * Run: npx tsx src/lib/grid-cms/form-conditions.assertions.ts
 */

import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FormWidget } from "./renderer/widgets/FormWidget";
import {
  formFieldIsConditional,
  formHasConditionalFields,
  normalizeFormProps,
  sectionsNeedFormsRuntime,
  updateFormField,
} from "./form-utils";
import type { FormWidgetProps, GridSection } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("form conditional-fields assertions");

function render(props: FormWidgetProps): string {
  return renderToStaticMarkup(createElement(FormWidget, { props }));
}

const conditional: FormWidgetProps = {
  fields: [
    { id: "a", type: "select", label: "Reason", name: "reason", options: ["sales", "other"] },
    { id: "b", type: "text", label: "Details", name: "details", visibleWhen: { field: "reason", value: "other" } },
    { id: "c", type: "email", label: "Email", name: "email" },
  ],
};

// --- model ---------------------------------------------------------------
check("normalize keeps a usable visibleWhen", (() => {
  const n = normalizeFormProps(conditional);
  return n.fields[1].visibleWhen?.field === "reason" && n.fields[1].visibleWhen?.value === "other";
})());
check("normalize drops visibleWhen with a blank field ref", (() => {
  const n = normalizeFormProps({ fields: [{ id: "a", type: "text", label: "L", name: "n", visibleWhen: { field: "  ", value: "x" } }] });
  return n.fields[0].visibleWhen === undefined;
})());
check("normalize sanitises the controlling field ref to a name token", (() => {
  const n = normalizeFormProps({ fields: [{ id: "a", type: "text", label: "L", name: "n", visibleWhen: { field: "My Field!", value: "x" } }] });
  return n.fields[0].visibleWhen?.field === "my-field";
})());
check("formFieldIsConditional", (() => {
  const n = normalizeFormProps(conditional);
  return formFieldIsConditional(n.fields[1]) && !formFieldIsConditional(n.fields[0]);
})());
check("formHasConditionalFields true/false", formHasConditionalFields(conditional) && !formHasConditionalFields({ fields: [{ id: "a", type: "text", label: "L", name: "n" }] }));
check("updateFormField sets a condition", (() => {
  const p = updateFormField(conditional, "c", { visibleWhen: { field: "reason", value: "sales" } });
  return p.fields.find((f) => f.id === "c")?.visibleWhen?.value === "sales";
})());
check("updateFormField clears a condition via blank field", (() => {
  const p = updateFormField(conditional, "b", { visibleWhen: { field: "", value: "" } });
  return p.fields.find((f) => f.id === "b")?.visibleWhen === undefined;
})());

// --- runtime gate --------------------------------------------------------
function section(props: FormWidgetProps): GridSection {
  return {
    id: "s",
    type: "gridSection",
    settings: { maxWidth: "wide", background: "default", paddingY: "md" },
    widgets: [{ id: "f", type: "form", props }],
    layouts: { desktop: [] },
  };
}
check("sectionsNeedFormsRuntime true with a conditional field", sectionsNeedFormsRuntime([section(conditional)]));
check("sectionsNeedFormsRuntime false without conditions", !sectionsNeedFormsRuntime([section({ fields: [{ id: "a", type: "text", label: "L", name: "n" }] })]));

// --- render --------------------------------------------------------------
{
  const html = render(conditional);
  check("conditional field wrapper carries data-form-cond", html.includes("data-form-cond"));
  check("emits the controlling field + value attrs", html.includes('data-form-cond-field="reason"') && html.includes('data-form-cond-value="other"'));
  check("non-conditional fields do NOT carry the attr (count is 1)", (html.match(/data-form-cond-field=/g) ?? []).length === 1);
  check("SSR renders the conditional field VISIBLE (fail-open, no display:none)", html.includes("Details") && !html.includes("display:none"));
  check("renders no <script> in the widget itself (runtime injected by page)", !html.includes("<script"));
}

// --- runtime file --------------------------------------------------------
const runtime = readFileSync("public/runtime/forms.js", "utf8");
check("runtime/forms.js has no imports/require", !/\bimport\b|\brequire\(/.test(runtime));
check("runtime disables hidden inputs (so required/submit are skipped)", runtime.includes(".disabled"));
check("runtime targets form[data-widget=\"form\"]", runtime.includes('form[data-widget="form"]'));

if (failures > 0) {
  console.error(`\n✗ ${failures} form-conditions assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ form conditional-fields assertions passed.");
