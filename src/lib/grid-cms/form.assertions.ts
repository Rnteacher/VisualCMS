/**
 * form.assertions — Phase F1 (contact form widget)
 *
 * Run: npx tsx src/lib/grid-cms/form.assertions.ts
 */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FormWidget } from "./renderer/widgets/FormWidget";
import {
  FORM_FIELD_TYPES,
  MAX_FORM_FIELDS,
  MAX_FORM_OPTIONS,
  addFormField,
  addFormFieldOption,
  createDefaultFormProps,
  deepCloneFormProps,
  genFormFieldId,
  moveFormField,
  normalizeFormMethod,
  normalizeFormProps,
  removeFormField,
  sanitizeFieldName,
  setFormOption,
  updateFormField,
} from "./form-utils";
import { widgetRegistry } from "./widgets";
import type { FormWidgetProps } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("form (contact) widget assertions");

const RGL_RE = new RegExp(
  [["react", "grid", "layout"].join("-"), "ReactGrid" + "Layout", "Width" + "Provider"].join("|"),
);

function render(props: FormWidgetProps): string {
  return renderToStaticMarkup(createElement(FormWidget, { props }));
}

// --- sanitizeFieldName ----------------------------------------------------
check("sanitizeFieldName lowercases + slugs", sanitizeFieldName("Full Name") === "full-name");
check("sanitizeFieldName strips unsafe chars", sanitizeFieldName("e‑mail!@#") === "e-mail");
check("sanitizeFieldName falls back to 'field'", sanitizeFieldName("***") === "field");

// --- normalizeFormMethod --------------------------------------------------
check("method defaults to post", normalizeFormMethod(undefined) === "post" && normalizeFormMethod("x") === "post");
check("method keeps get", normalizeFormMethod("get") === "get");

// --- normalize ------------------------------------------------------------
check("normalize repairs missing/duplicate field ids", (() => {
  const n = normalizeFormProps({ fields: [{ id: "x", type: "text", label: "A", name: "a" }, { id: "x", type: "text", label: "B", name: "b" }] });
  return n.fields.length === 2 && n.fields[0].id !== n.fields[1].id;
})());
check("normalize derives name from label when empty", normalizeFormProps({ fields: [{ id: "a", type: "text", label: "Phone Number", name: "" }] }).fields[0].name === "phone-number");
check("normalize caps fields at MAX_FORM_FIELDS", (() => {
  const many = Array.from({ length: MAX_FORM_FIELDS + 4 }, (_, i) => ({ id: "f" + i, type: "text" as const, label: "L", name: "n" + i }));
  return normalizeFormProps({ fields: many }).fields.length === MAX_FORM_FIELDS;
})());
check("normalize sanitises an unsafe action to empty", normalizeFormProps({ fields: [{ id: "a", type: "text", label: "L", name: "n" }], action: "javascript:alert(1)" }).action === "");
check("normalize keeps a safe action", normalizeFormProps({ fields: [{ id: "a", type: "text", label: "L", name: "n" }], action: "https://formspree.io/x" }).action === "https://formspree.io/x");
check("select field gets an options array", normalizeFormProps({ fields: [{ id: "a", type: "select", label: "L", name: "n" }] }).fields[0].options !== undefined);

// --- operations -----------------------------------------------------------
const base: FormWidgetProps = {
  honeypot: true,
  fields: [
    { id: "a", type: "text", label: "Name", name: "name", required: true },
    { id: "b", type: "email", label: "Email", name: "email", required: true },
  ],
};
check("addFormField appends", addFormField(base).fields.length === 3);
check("addFormField respects cap", (() => {
  const full: FormWidgetProps = { fields: Array.from({ length: MAX_FORM_FIELDS }, () => ({ id: genFormFieldId(), type: "text" as const, label: "", name: "x" })) };
  return addFormField(full).fields.length === MAX_FORM_FIELDS;
})());
check("removeFormField drops by id", removeFormField(base, "a").fields.every((f) => f.id !== "a"));
check("moveFormField reorders", moveFormField(base, 0, 1).fields[0].id === "b");
check("updateFormField type→select seeds options + clears on switch back", (() => {
  const sel = updateFormField(base, "a", { type: "select" });
  const selField = sel.fields.find((f) => f.id === "a")!;
  const back = updateFormField(sel, "a", { type: "text" });
  const backField = back.fields.find((f) => f.id === "a")!;
  return selField.options !== undefined && backField.options === undefined;
})());
check("addFormFieldOption only on select + capped", (() => {
  const sel = updateFormField(base, "a", { type: "select" });
  let p = addFormFieldOption(sel, "a");
  for (let i = 0; i < MAX_FORM_OPTIONS + 3; i++) p = addFormFieldOption(p, "a");
  return (p.fields.find((f) => f.id === "a")!.options?.length ?? 0) === MAX_FORM_OPTIONS;
})());
check("setFormOption toggles netlify + sanitises action", (() => {
  const p = setFormOption(base, { netlify: true, action: "//evil" });
  return p.netlify === true && p.action === "";
})());
check("deepCloneFormProps regenerates ids", (() => {
  const c = deepCloneFormProps(base);
  return c.fields.length === 2 && c.fields[0].id !== "a" && c.fields[1].id !== "b";
})());

// --- registry / factory ---------------------------------------------------
check("form is registered", Boolean((widgetRegistry as Record<string, unknown>).form));
check("FORM_FIELD_TYPES has 8 (incl. date + radio)", FORM_FIELD_TYPES.length === 8 && FORM_FIELD_TYPES.includes("date") && FORM_FIELD_TYPES.includes("radio"));
check("createDefaultFormProps seeds 3 fields, unique ids, honeypot on", (() => {
  const p = createDefaultFormProps();
  const ids = new Set(p.fields.map((f) => f.id));
  return p.fields.length === 3 && ids.size === 3 && p.honeypot === true;
})());

// --- render ---------------------------------------------------------------
{
  const html = render({
    action: "/api/contact",
    method: "post",
    honeypot: true,
    submitLabel: "Send",
    fields: [
      { id: "a", type: "text", label: "Name", name: "name", required: true },
      { id: "b", type: "email", label: "Email", name: "email", required: true },
      { id: "c", type: "textarea", label: "Message", name: "message" },
      { id: "d", type: "select", label: "Topic", name: "topic", options: ["Sales", "  ", "Support"] },
      { id: "e", type: "checkbox", label: "Agree", name: "agree", required: true },
    ],
  });
  check("renders a <form> with the action + method", html.includes("<form") && html.includes('action="/api/contact"') && html.includes('method="post"'));
  check("renders a labelled text input", html.includes('type="text"') && html.includes('name="name"'));
  check("renders an email input", html.includes('type="email"'));
  check("renders a textarea", html.includes("<textarea"));
  check("renders a select with non-blank options only", html.includes("<select") && html.includes("Sales") && html.includes("Support"));
  check("renders a checkbox", html.includes('type="checkbox"'));
  check("required fields carry the required attribute", (html.match(/required/g) ?? []).length >= 3);
  check("honeypot bot-field present + hidden", html.includes('name="bot-field"') && html.includes("hidden"));
  check("submit button uses the custom label", html.includes("Send"));
  check("is RTL", html.includes('dir="rtl"'));
  check("renders no <script> (native validation, zero JS)", !html.includes("<script"));
  check("renders no raw RGL", !RGL_RE.test(html));
}
{
  const netlify = render({ netlify: true, formName: "contact", honeypot: true, fields: [{ id: "a", type: "text", label: "Name", name: "name" }] });
  check("netlify form emits data-netlify + hidden form-name", netlify.includes('data-netlify="true"') && netlify.includes('name="form-name"') && netlify.includes('value="contact"'));
}
{
  const unsafe = render({ action: "javascript:alert(1)", fields: [{ id: "a", type: "text", label: "N", name: "n" }] });
  check("unsafe action is dropped (no javascript:, no action attr)", !unsafe.includes("javascript:") && !unsafe.includes("action="));
}
check("empty fields → renders nothing", render({ fields: [] }) === "");

// --- date + radio field types (F1 follow-up) ------------------------------
{
  const dateHtml = render({ fields: [{ id: "d", type: "date", label: "When", name: "when", required: true }] });
  check("date field renders a native date input", dateHtml.includes('type="date"') && dateHtml.includes('name="when"'));
  check("date field works JS-off (no script)", !dateHtml.includes("<script"));

  const radioHtml = render({ fields: [{ id: "r", type: "radio", label: "Pick", name: "pick", required: true, options: ["A", "B", ""] }] });
  check("radio renders a radiogroup", radioHtml.includes('role="radiogroup"'));
  check("radio renders one input per non-blank option, sharing the name", (radioHtml.match(/type="radio"/g) ?? []).length === 2 && (radioHtml.match(/name="pick"/g) ?? []).length === 2);
  check("radio options carry their values", radioHtml.includes('value="A"') && radioHtml.includes('value="B"'));

  // normalize seeds/keeps options for radio (like select).
  const n = normalizeFormProps({ fields: [{ id: "r", type: "radio", name: "x", label: "", options: ["one", "two"] }] });
  check("normalize keeps options for a radio field", n.fields[0].options?.length === 2);
}

if (failures > 0) {
  console.error(`\n✗ ${failures} form assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ form (contact) widget assertions passed.");
