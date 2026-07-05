/**
 * form-v2 assertions — Phase E (Form v2 foundation).
 *
 * Run: npx tsx src/lib/grid-cms/form-v2.assertions.ts
 */

import {
  FORM_CONTAINER_WIDGET_TYPE,
  FORM_FIELD_WIDGET_TYPE,
  canInsertFormWidgetInContext,
  canInsertInFormContainer,
  createDefaultFormContainerProps,
  createDefaultFormFieldProps,
  isDataFieldKind,
  isFormFieldAllowedInAncestry,
  isOptionFieldKind,
  normalizeFieldKey,
  normalizeFieldKind,
  normalizeFormContainerProps,
  normalizeFormFieldProps,
} from "./form-v2";
import {
  enumerateFormV2Fields,
  enumerateFormV2FromWidget,
} from "./form-enumeration-v2";
import type { ContainerPanel, GridSection, WidgetInstance } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ok  ${label}`);
  else {
    console.error(`  FAIL  ${label}`);
    failures++;
  }
}

console.log("form-v2 assertions (Phase E)");

// ── Field kinds + guards ─────────────────────────────────────────────────────
check("kind coerces unknown → text", normalizeFieldKind("nope") === "text");
check("kind passes valid", normalizeFieldKind("email") === "email");
check("select is an option kind", isOptionFieldKind("select"));
check("text is not an option kind", !isOptionFieldKind("text"));
check("submit is not a data kind", !isDataFieldKind("submit"));
check("hidden IS a data kind", isDataFieldKind("hidden"));

// ── Key slugging ─────────────────────────────────────────────────────────────
check("key slugs spaces + case", normalizeFieldKey("Full Name") === "full_name");
check("key strips punctuation + collapses", normalizeFieldKey("  E-mail!! Address ") === "e_mail_address");
check("key falls back to field", normalizeFieldKey("***") === "field");
check("key falls back on empty", normalizeFieldKey("") === "field");

// ── Field prop normalization ─────────────────────────────────────────────────
{
  const text = normalizeFormFieldProps({ fieldType: "text", label: "Full Name", required: true, options: [{ label: "x" }] });
  check("field derives key from label", text.key === "full_name");
  check("field keeps required", text.required === true);
  check("non-option field drops options", text.options === undefined);

  const select = normalizeFormFieldProps({ fieldType: "select", key: "Country", options: [{ label: "Israel" }, { label: "USA", value: "us" }] });
  check("option field keeps options", (select.options?.length ?? 0) === 2);
  check("option value derives from label when absent", select.options?.[0]?.value === "israel");
  check("option value preserved when given", select.options?.[1]?.value === "us");
  check("option gets an id", typeof select.options?.[0]?.id === "string" && !!select.options?.[0]?.id);
}

// ── Defaults ─────────────────────────────────────────────────────────────────
{
  const textDefault = createDefaultFormFieldProps("text");
  check("default text field has no options", textDefault.options === undefined);
  const radioDefault = createDefaultFormFieldProps("radio");
  check("default radio field seeds 2 options", (radioDefault.options?.length ?? 0) === 2);

  const container = createDefaultFormContainerProps();
  check("default container has a non-empty formId", typeof container.formId === "string" && container.formId.length > 0);
  check("default container has exactly one panel", container.panels.length === 1);
  check("default container panel has a section", (container.panels[0]?.sections.length ?? 0) === 1);
}

// ── Container normalization ──────────────────────────────────────────────────
{
  const norm = normalizeFormContainerProps({ formId: "  ", panels: [] });
  check("blank formId is regenerated", norm.formId.trim().length > 0);
  check("empty panels repaired to one", norm.panels.length === 1);

  const many = normalizeFormContainerProps({
    formId: "signup",
    panels: [
      { id: "p1", title: "A", sections: [] },
      { id: "p2", title: "B", sections: [] },
    ] as ContainerPanel[],
  });
  check("extra panels collapsed to one", many.panels.length === 1);
  check("kept formId", many.formId === "signup");
  check("panel with no sections repaired", many.panels[0].sections.length === 1);
}

// ── Containment policy ───────────────────────────────────────────────────────
check("leaf allowed in form container", canInsertInFormContainer("heading"));
check("formField allowed in form container", canInsertInFormContainer(FORM_FIELD_WIDGET_TYPE));
check("tabs NOT allowed in form container", !canInsertInFormContainer("tabs"));
check("componentInstance NOT allowed in form container", !canInsertInFormContainer("componentInstance"));
check("nested formContainer NOT allowed in form container", !canInsertInFormContainer(FORM_CONTAINER_WIDGET_TYPE));

check("field allowed when formContainer in ancestry", isFormFieldAllowedInAncestry(["frame", FORM_CONTAINER_WIDGET_TYPE]));
check("field denied without formContainer ancestry", !isFormFieldAllowedInAncestry(["tabs", "frame"]));

check("field insert denied at top level (no form ancestor)", !canInsertFormWidgetInContext(FORM_FIELD_WIDGET_TYPE, []));
check("field insert allowed inside a form", canInsertFormWidgetInContext(FORM_FIELD_WIDGET_TYPE, [FORM_CONTAINER_WIDGET_TYPE]));
check("form container denied inside another form", !canInsertFormWidgetInContext(FORM_CONTAINER_WIDGET_TYPE, [FORM_CONTAINER_WIDGET_TYPE]));
check("form container allowed at top level", canInsertFormWidgetInContext(FORM_CONTAINER_WIDGET_TYPE, []));
check("regular widget always allowed", canInsertFormWidgetInContext("heading", []));

// ── Enumeration ──────────────────────────────────────────────────────────────
function field(kind: string, key: string, extra: Record<string, unknown> = {}): WidgetInstance {
  return { id: `w-${key}-${kind}`, type: FORM_FIELD_WIDGET_TYPE, props: { fieldType: kind, key, label: key, ...extra } } as unknown as WidgetInstance;
}
function sectionOf(widgets: WidgetInstance[]): GridSection {
  return { id: "sec", type: "gridSection", settings: { maxWidth: "normal", background: "default", paddingY: "md" }, layouts: { desktop: [], tablet: [], mobile: [] }, widgets };
}
function containerProps(widgets: WidgetInstance[], formId = "contact") {
  return { formId, panels: [{ id: "p", title: "Form", sections: [sectionOf(widgets)] }] };
}

{
  const enumerated = enumerateFormV2Fields(
    containerProps([
      field("text", "name"),
      field("email", "email"),
      field("select", "country", { options: [{ label: "IL" }, { label: "US" }] }),
      field("submit", "send"),
    ]),
  );
  check("enumeration keeps formId", enumerated.formId === "contact");
  check("enumeration excludes submit (non-data)", enumerated.fields.length === 3);
  check("enumeration preserves order", enumerated.fields.map((f) => f.key).join(",") === "name,email,country");
  check("enumeration carries select options", (enumerated.fields[2].options?.length ?? 0) === 2);
  check("no duplicates reported", enumerated.droppedDuplicateKeys.length === 0);
}

{
  const dup = enumerateFormV2Fields(containerProps([field("text", "email"), field("email", "email")]));
  check("duplicate key kept once", dup.fields.length === 1);
  check("duplicate key reported", dup.droppedDuplicateKeys.includes("email"));
}

{
  // A field nested inside a layout container (frame-like widget with panels) is found.
  const nestedFrame = {
    id: "frame-1",
    type: "frame",
    props: { variant: "subtle", panels: [{ id: "fp", title: "F", sections: [sectionOf([field("text", "nested_note")])] }] },
  } as unknown as WidgetInstance;
  const enumerated = enumerateFormV2Fields(containerProps([field("text", "top"), nestedFrame]));
  check("field nested in a layout container is enumerated", enumerated.fields.map((f) => f.key).join(",") === "top,nested_note");
}

{
  const container: WidgetInstance = {
    id: "form-1",
    type: "formContainer",
    props: containerProps([field("text", "x")]),
  } as unknown as WidgetInstance;
  check("enumerateFromWidget works on a formContainer", (enumerateFormV2FromWidget(container)?.fields.length ?? 0) === 1);
  check("enumerateFromWidget returns null for a non-form widget", enumerateFormV2FromWidget({ id: "h", type: "heading", props: {} }) === null);
}

if (failures > 0) {
  console.error(`\n${failures} form-v2 assertion(s) failed.`);
  process.exit(1);
}
console.log("form-v2 assertions passed");
