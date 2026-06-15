/**
 * form-entry-mapping.assertions — Phase F4 (first-party submissions + mapping)
 *
 * Run: npx tsx src/lib/grid-cms/form-entry-mapping.assertions.ts
 */

import {
  HONEYPOT_FIELD,
  fieldIsVisible,
  formHasEntryMapping,
  isHoneypotTripped,
  mapSubmissionToEntry,
  validateSubmission,
} from "./form-entry-mapping";
import { normalizeFormProps } from "./form-utils";
import type { FormWidgetProps } from "./schema";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("form entry-mapping (F4) assertions");

const props: FormWidgetProps = {
  fields: [
    { id: "a", type: "text", label: "Name", name: "name", required: true },
    { id: "b", type: "email", label: "Email", name: "email", required: true },
    { id: "c", type: "select", label: "Reason", name: "reason", options: ["sales", "other"] },
    { id: "d", type: "text", label: "Details", name: "details", required: true, visibleWhen: { field: "reason", value: "other" } },
  ],
  store: true,
  mapToContentType: "leads",
  mapTitleField: "name",
  fieldMap: { name: "full_name", email: "contact_email", details: "note" },
};

// --- honeypot --------------------------------------------------------------
check("HONEYPOT_FIELD is bot-field", HONEYPOT_FIELD === "bot-field");
check("honeypot empty → not tripped", !isHoneypotTripped({ name: "x" }));
check("honeypot filled → tripped", isHoneypotTripped({ [HONEYPOT_FIELD]: "spam" }));

// --- visibility ------------------------------------------------------------
{
  const fields = normalizeFormProps(props).fields;
  const details = fields.find((f) => f.name === "details")!;
  check("conditional field hidden when controller mismatches", !fieldIsVisible(details, { reason: "sales" }));
  check("conditional field visible when controller matches", fieldIsVisible(details, { reason: "other" }));
  const name = fields.find((f) => f.name === "name")!;
  check("unconditional field always visible", fieldIsVisible(name, {}));
}

// --- validation ------------------------------------------------------------
{
  const v = validateSubmission(props, { name: "Dana", email: "d@x.com", reason: "sales" });
  check("valid when required visible fields present", v.ok && v.missing.length === 0);
  check("hidden conditional required field does NOT block", !v.missing.includes("details"));
  check("cleaned drops conditionally-hidden fields", v.cleaned.details === undefined);
  check("cleaned keeps known fields", v.cleaned.name === "Dana" && v.cleaned.email === "d@x.com");

  const missing = validateSubmission(props, { name: "", email: "d@x.com", reason: "sales" });
  check("blank required field is flagged", !missing.ok && missing.missing.includes("name"));

  const condReq = validateSubmission(props, { name: "Dana", email: "d@x.com", reason: "other" });
  check("visible conditional required field IS enforced", !condReq.ok && condReq.missing.includes("details"));

  const stripped = validateSubmission(props, { name: "Dana", email: "d@x.com", reason: "sales", evil: "x", _csrf: "y" });
  check("unknown payload keys are stripped", stripped.cleaned.evil === undefined && stripped.cleaned._csrf === undefined);
  check("values are trimmed", validateSubmission(props, { name: "  Dana  ", email: "d@x.com" }).cleaned.name === "Dana");
}

// --- mapping ---------------------------------------------------------------
{
  check("formHasEntryMapping true when content type set", formHasEntryMapping(props));
  check("formHasEntryMapping false without content type", !formHasEntryMapping({ ...props, mapToContentType: "" }));

  const cleaned = validateSubmission(props, { name: "Dana", email: "d@x.com", reason: "other", details: "hi" }).cleaned;
  const entry = mapSubmissionToEntry(props, cleaned, "Submission");
  check("title comes from mapTitleField", entry.title === "Dana");
  check("mapped values use content-field keys", entry.values.full_name === "Dana" && entry.values.contact_email === "d@x.com" && entry.values.note === "hi");
  check("unmapped form fields are not in values", entry.values.reason === undefined);

  const noTitle = mapSubmissionToEntry({ ...props, mapTitleField: "" }, { email: "d@x.com" }, "Submission");
  check("title falls back to first mapped value", noTitle.title === "d@x.com" || noTitle.title === "Submission");
  const fallback = mapSubmissionToEntry({ ...props, mapTitleField: "missing" }, {}, "Fallback");
  check("title falls back to provided fallback when nothing maps", fallback.title === "Fallback");
}

// --- normalization: store/map fields ---------------------------------------
{
  const n = normalizeFormProps({ fields: [{ id: "a", type: "text", label: "", name: "x" }], store: true, mapToContentType: "My Leads!!", fieldMap: { "Full Name": "full_name", "": "skip", drop: "" } });
  check("store normalises to boolean", n.store === true);
  check("mapToContentType slug-sanitised", n.mapToContentType === "my-leads");
  check("fieldMap drops blank-key / blank-value pairs", n.fieldMap["full-name"] === "full_name" && Object.keys(n.fieldMap).length === 1);
}

if (failures > 0) {
  console.error(`\n✗ ${failures} form entry-mapping assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ form entry-mapping (F4) assertions passed.");
