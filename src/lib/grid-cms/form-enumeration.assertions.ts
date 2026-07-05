/**
 * form-enumeration.assertions — F4 notify-rules form discovery.
 *
 * Run: npx tsx src/lib/grid-cms/form-enumeration.assertions.ts
 */

import {
  enumerateForms,
  findEnumeratedForm,
  isValidRuleTarget,
  type EnumerablePage,
} from "./form-enumeration";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("form-enumeration (F4) assertions");

/** Build a bare layout with one section holding the given widgets. */
function layout(widgets: Array<Record<string, unknown>>): Record<string, unknown> {
  return {
    sections: [
      {
        id: "s1",
        type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "md" },
        widgets,
        layouts: { desktop: [] },
      },
    ],
  };
}

const storedForm = {
  id: "f1",
  type: "form",
  props: {
    store: true,
    formName: "contact",
    fields: [
      { id: "a", type: "text", label: "Name", name: "name" },
      { id: "b", type: "email", label: "Email", name: "email" },
      { id: "c", type: "select", label: "Dept", name: "department", options: ["sales", "support"] },
    ],
  },
};

const pages: EnumerablePage[] = [
  {
    id: "p1",
    title: "Contact",
    layout: layout([
      { id: "t1", type: "text", props: { text: "hi" } },
      storedForm,
      // A non-stored form must be excluded (no first-party submit → no rules).
      { id: "f2", type: "form", props: { store: false, formName: "newsletter", fields: [{ id: "x", type: "email", label: "E", name: "email" }] } },
    ]),
  },
  { id: "p2", title: "About", layout: layout([{ id: "t9", type: "text", props: { text: "no forms here" } }]) },
];

const forms = enumerateForms(pages);

// --- enumeration ------------------------------------------------------------
check("discovers exactly the one STORED form", forms.length === 1);
check("keyed by page id + widget id", forms[0]?.pageId === "p1" && forms[0]?.widgetId === "f1");
check("carries the page title", forms[0]?.pageTitle === "Contact");
check("carries the form name", forms[0]?.formName === "contact");
check("lists the field names in order", JSON.stringify(forms[0]?.fieldNames) === JSON.stringify(["name", "email", "department"]));

// --- duplicate field names are de-duped ------------------------------------
{
  const dup = enumerateForms([
    {
      id: "p3",
      title: "Dup",
      layout: layout([
        {
          id: "f3",
          type: "form",
          props: {
            store: true,
            fields: [
              { id: "a", type: "text", label: "A", name: "topic" },
              { id: "b", type: "text", label: "B", name: "topic" },
            ],
          },
        },
      ]),
    },
  ]);
  check("duplicate field names collapse to one", JSON.stringify(dup[0]?.fieldNames) === JSON.stringify(["topic"]));
}

// --- empty pages ------------------------------------------------------------
check("a site with no stored forms enumerates nothing", enumerateForms([pages[1]]).length === 0);
check("an empty page list yields []", enumerateForms([]).length === 0);

// --- findEnumeratedForm -----------------------------------------------------
check("finds a form by its key", findEnumeratedForm(forms, "p1", "f1") === forms[0]);
check("missing key → null", findEnumeratedForm(forms, "p1", "nope") === null);

// --- isValidRuleTarget ------------------------------------------------------
check("a real field is a valid matchField", isValidRuleTarget(forms, "p1", "f1", "department"));
check("empty matchField (catch-all) is valid", isValidRuleTarget(forms, "p1", "f1", ""));
check("an unknown field is rejected", !isValidRuleTarget(forms, "p1", "f1", "ssn"));
check("an unknown form is rejected", !isValidRuleTarget(forms, "p1", "ghost", "name"));

if (failures > 0) {
  console.error(`\n✗ ${failures} form-enumeration assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ form-enumeration (F4) assertions passed.");
