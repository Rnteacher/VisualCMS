/**
 * form-f-render assertions — Phase F (field/container renderers + submit assembler).
 *
 * Run: npx tsx src/lib/grid-cms/form-f-render.assertions.ts
 */

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FormFieldWidget } from "./renderer/widgets/FormFieldWidget";
import { FormContainerWidget } from "./renderer/widgets/FormContainerWidget";
import { WidgetRenderer } from "./renderer/WidgetRenderer";
import { createDefaultWidget } from "./defaults";
import { widgetRegistry } from "./widgets";
import { getAllowedWidgetTypes } from "./design-unit-profiles";
import { assembleFormV2Submission } from "./form-submit-v2";
import { findFormContainerPropsById } from "./form-enumeration-v2";
import type { FormContainerWidgetProps, FormFieldWidgetProps, GridSection, WidgetInstance } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ok  ${label}`);
  else {
    console.error(`  FAIL  ${label}`);
    failures++;
  }
}

const field = (props: Partial<FormFieldWidgetProps>) =>
  renderToStaticMarkup(React.createElement(FormFieldWidget, { props: props as FormFieldWidgetProps }));

console.log("form-f render assertions (Phase F)");

// ── Registration ─────────────────────────────────────────────────────────────
check("registry has formContainer", widgetRegistry.formContainer?.type === "formContainer");
check("registry has formField", widgetRegistry.formField?.type === "formField");
{
  const fc = createDefaultWidget("formContainer");
  check("createDefaultWidget formContainer has a formId", (fc.props as FormContainerWidgetProps).formId.length > 0);
  const ff = createDefaultWidget("formField");
  check("createDefaultWidget formField defaults to text", (ff.props as FormFieldWidgetProps).fieldType === "text");
}
check("formContainer IS an insertable page palette tile", getAllowedWidgetTypes("page").includes("formContainer"));
check("formField is NOT a top-level palette tile (form-only)", !getAllowedWidgetTypes("page").includes("formField"));

// ── Field renderer (per kind) ────────────────────────────────────────────────
{
  const text = field({ fieldType: "text", key: "full_name", label: "Full Name", required: true });
  check("text field renders a text input named by key", text.includes('name="full_name"') && text.includes('type="text"'));
  check("required field emits required attr", text.includes("required"));
  check("text field associates label via htmlFor", text.includes('for="f_full_name"') && text.includes('id="f_full_name"'));

  const email = field({ fieldType: "email", key: "email", label: "Email" });
  check("email field uses type=email", email.includes('type="email"'));

  const phone = field({ fieldType: "phone", key: "phone", label: "Phone" });
  check("phone field maps to type=tel", phone.includes('type="tel"'));

  const area = field({ fieldType: "textarea", key: "msg", label: "Message" });
  check("textarea renders a textarea", area.includes("<textarea") && area.includes('name="msg"'));

  const select = field({ fieldType: "select", key: "country", label: "Country", options: [{ id: "o1", label: "Israel", value: "il" }, { id: "o2", label: "USA", value: "us" }] });
  check("select renders options", select.includes("<select") && select.includes('value="il"') && select.includes("Israel"));

  const radio = field({ fieldType: "radio", key: "plan", label: "Plan", options: [{ id: "o1", label: "A", value: "a" }] });
  check("radio renders a radiogroup with typed radios", radio.includes('role="radiogroup"') && radio.includes('type="radio"') && radio.includes('name="plan"'));

  const checkGroup = field({ fieldType: "checkbox", key: "tags", label: "Tags", options: [{ id: "o1", label: "X", value: "x" }, { id: "o2", label: "Y", value: "y" }] });
  check("checkbox group renders multiple checkboxes on one name", (checkGroup.match(/type="checkbox"/g) ?? []).length === 2 && checkGroup.includes('name="tags"'));

  const checkSingle = field({ fieldType: "checkbox", key: "agree", label: "I agree", required: true });
  check("single checkbox renders one boolean input", (checkSingle.match(/type="checkbox"/g) ?? []).length === 1 && checkSingle.includes('name="agree"'));

  const date = field({ fieldType: "date", key: "dob", label: "DOB" });
  check("date field uses type=date", date.includes('type="date"'));

  const number = field({ fieldType: "number", key: "qty", label: "Qty" });
  check("number field uses type=number", number.includes('type="number"'));

  const hidden = field({ fieldType: "hidden", key: "ref", label: "", placeholder: "abc" });
  check("hidden field renders a hidden input carrying its value", hidden.includes('type="hidden"') && hidden.includes('name="ref"') && hidden.includes('value="abc"'));

  const submit = field({ fieldType: "submit", key: "send", label: "Send now" });
  check("submit field renders a submit button", submit.includes('type="submit"') && submit.includes("Send now"));
}

// ── Container renderer (<form> emission) ──────────────────────────────────────
function sectionWith(widgets: WidgetInstance[]): GridSection {
  return { id: "sec", type: "gridSection", settings: { maxWidth: "normal", background: "default", paddingY: "md" }, layouts: { desktop: [], tablet: [], mobile: [] }, widgets };
}
{
  const emptyProps: FormContainerWidgetProps = { formId: "signup", panels: [{ id: "p", title: "F", sections: [sectionWith([])] }] };
  const html = renderToStaticMarkup(
    React.createElement(FormContainerWidget, { props: emptyProps, pageId: "page-1", widgetId: "w-1" }),
  );
  check("container emits one <form> method=post", html.includes("<form") && html.includes('method="post"'));
  check("public container posts to /api/forms/submit", html.includes('action="/api/forms/submit"'));
  check("container stamps hidden form_id/page_id/widget_id", html.includes('name="form_id"') && html.includes('value="signup"') && html.includes('name="page_id"') && html.includes('name="widget_id"'));
  // The fallback submit is uniquely marked by `self-start` (a field's own submit is not),
  // so it identifies the fallback independent of SectionRenderer placement rendering.
  check("container adds a fallback submit when no submit field present", html.includes("self-start") && html.includes('type="submit"'));

  const submitField = { id: "wf", type: "formField", props: { fieldType: "submit", key: "send", label: "Go" } } as unknown as WidgetInstance;
  const withSubmit: FormContainerWidgetProps = { formId: "signup", panels: [{ id: "p", title: "F", sections: [sectionWith([submitField])] }] };
  const html2 = renderToStaticMarkup(
    React.createElement(FormContainerWidget, { props: withSubmit, pageId: "page-1", widgetId: "w-1" }),
  );
  check("no fallback submit when the author placed a submit field", !html2.includes("self-start"));

  // No page context ⇒ no server action / identity (editor/preview).
  const noCtx = renderToStaticMarkup(React.createElement(FormContainerWidget, { props: emptyProps }));
  check("container omits action + page identity without page context", !noCtx.includes('action="/api/forms/submit"') && !noCtx.includes('name="page_id"'));
}

// ── WidgetRenderer integration + depth guard ─────────────────────────────────
{
  const widget: WidgetInstance = { id: "form-1", type: "formContainer", props: { formId: "contact", panels: [{ id: "p", title: "F", sections: [sectionWith([])] }] } } as unknown as WidgetInstance;
  const top = renderToStaticMarkup(React.createElement(WidgetRenderer, { widget, pageId: "page-9" }));
  check("WidgetRenderer renders a formContainer as a form", top.includes("<form") && top.includes('data-form-id="contact"'));
  const nested = renderToStaticMarkup(React.createElement(WidgetRenderer, { widget, depth: 1 }));
  check("formContainer is a no-op when nested (depth guard)", !nested.includes("<form"));
}

// ── Submit assembler / validator ─────────────────────────────────────────────
function containerFor(fields: WidgetInstance[]) {
  return { formId: "contact", panels: [{ id: "p", title: "F", sections: [sectionWith(fields)] }] };
}
const ff = (fieldType: string, key: string, extra: Record<string, unknown> = {}) =>
  ({ id: `w-${key}`, type: "formField", props: { fieldType, key, label: key, ...extra } } as unknown as WidgetInstance);

{
  const container = containerFor([
    ff("text", "name", { required: true }),
    ff("email", "email", { required: true }),
    ff("select", "country", { options: [{ id: "o", label: "IL", value: "il" }] }),
    ff("submit", "send"),
  ]);

  const good = assembleFormV2Submission(container, { name: "Dana", email: "d@x.co", country: "il", evil: "drop-me" });
  check("valid submission is ok", good.ok === true);
  check("assembled data keeps schema keys", good.ok && good.data.name === "Dana" && good.data.email === "d@x.co");
  check("unknown request keys are stripped", good.ok && !("evil" in good.data));
  check("submit control is not a data key", good.ok && !("send" in good.data));

  const missing = assembleFormV2Submission(container, { email: "d@x.co", country: "il" });
  check("missing required name → error", !missing.ok && missing.errors.some((e) => e.key === "name" && e.code === "required"));

  const badEmail = assembleFormV2Submission(container, { name: "x", email: "nope", country: "il" });
  check("invalid email → email error", !badEmail.ok && badEmail.errors.some((e) => e.code === "email"));

  const badOption = assembleFormV2Submission(container, { name: "x", email: "d@x.co", country: "zz" });
  check("select value outside options → option error", !badOption.ok && badOption.errors.some((e) => e.code === "option"));
}

{
  const container = containerFor([ff("number", "qty"), ff("date", "when"), ff("checkbox", "tags", { options: [{ id: "o1", label: "X", value: "x" }, { id: "o2", label: "Y", value: "y" }] }), ff("hidden", "ref")]);
  const badNum = assembleFormV2Submission(container, { qty: "abc" });
  check("non-numeric number → number error", !badNum.ok && badNum.errors.some((e) => e.code === "number"));
  const okAll = assembleFormV2Submission(container, { qty: "3", when: "2026-07-03", tags: ["x", "zzz"], ref: "r1" });
  check("checkbox group keeps only real option values", okAll.ok && Array.isArray(okAll.data.tags) && (okAll.data.tags as string[]).join(",") === "x");
  check("hidden field value is stored", okAll.ok && okAll.data.ref === "r1");
  check("optional empty fields are omitted", okAll.ok && !("when2" in okAll.data));
}

// ── Route helper: locate the formContainer by id in a published layout ───────
{
  const container: WidgetInstance = { id: "fc-1", type: "formContainer", props: { formId: "signup", panels: [{ id: "p", title: "F", sections: [sectionWith([])] }] } } as unknown as WidgetInstance;
  const sections = [sectionWith([container])];
  check("finds a formContainer by id", findFormContainerPropsById(sections, "fc-1")?.formId === "signup");
  check("returns null for a missing id", findFormContainerPropsById(sections, "nope") === null);
  const heading = { id: "h1", type: "heading", props: {} } as unknown as WidgetInstance;
  check("returns null when the id is not a form container", findFormContainerPropsById([sectionWith([heading])], "h1") === null);
}

if (failures > 0) {
  console.error(`\n${failures} form-f render assertion(s) failed.`);
  process.exit(1);
}
console.log("form-f render assertions passed");
