/**
 * submission-pdf.assertions — Milestone 2.1 / F5 (submission PDF via pdfmake)
 *
 * Covers the PURE doc-definition builder AND the real render pipeline (pdfmake
 * actually produces valid PDF bytes — `renderSubmissionPdf` is DB-independent).
 *
 * Run: npx tsx src/lib/cms/submission-pdf.assertions.ts
 */

import { buildSubmissionPdfDocDefinition, type SubmissionPdfLabels } from "./submission-pdf";
import { renderSubmissionPdf, hasHebrewFont } from "./submission-pdf-render";
import type { SubmissionCsvRow } from "./form-submissions-csv";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("submission-pdf (M2.1) assertions");

const LABELS: SubmissionPdfLabels = {
  title: "Submission",
  date: "Date",
  submitter: "From",
  fieldColumn: "Field",
  valueColumn: "Value",
  anonymous: "Anonymous",
};

const sample: SubmissionCsvRow = {
  id: "s1",
  created_at: "2026-06-15T10:00:00Z",
  status: "submitted",
  submitter_name: "Dana",
  submitter_email: "d@x.co",
  mapped_entry_id: null,
  data: { name: "Dana", message: "Hello there" },
};

// --- pure doc definition ---------------------------------------------------
{
  const def = buildSubmissionPdfDocDefinition(sample, { font: "Roboto", labels: LABELS });
  check("RTL: defaultStyle right-aligned with the chosen font", def.defaultStyle?.alignment === "right" && def.defaultStyle?.font === "Roboto");
  const content = def.content as unknown as Array<Record<string, unknown>>;
  check("content starts with the bold title", content[0].text === "Submission" && content[0].bold === true);
  check("includes the submitter line", content.some((c) => typeof c.text === "string" && (c.text as string).startsWith("From: Dana")));
  check("includes the created-at date line", content.some((c) => typeof c.text === "string" && (c.text as string).includes("2026-06-15")));
  const table = content.find((c) => c.table) as { table: { body: string[][]; headerRows: number } };
  check("has a header row + one row per data field", table.table.headerRows === 1 && table.table.body.length === 3);
  check("header row is field/value, then the data rows", table.table.body[0].join("|") === "Field|Value" && table.table.body[1].join("|") === "name|Dana" && table.table.body[2].join("|") === "message|Hello there");
}
{
  // Anonymous fallback + empty data.
  const def = buildSubmissionPdfDocDefinition(
    { ...sample, submitter_name: null, submitter_email: null, data: {} },
    { font: "Roboto", labels: LABELS },
  );
  const content = def.content as unknown as Array<Record<string, unknown>>;
  check("anonymous submitter when no name/email", content.some((c) => c.text === "From: Anonymous"));
  const table = content.find((c) => c.table) as { table: { body: string[][] } };
  check("empty data → header row only", table.table.body.length === 1);
}

// --- real render (pdfmake produces a valid PDF) ----------------------------
async function main() {
  console.log(hasHebrewFont() ? "  (Hebrew font present)" : "  (no Hebrew font — Roboto baseline)");
  const pdf = await renderSubmissionPdf(sample, LABELS);
  check("renderSubmissionPdf returns a non-trivial Buffer", Buffer.isBuffer(pdf) && pdf.length > 500);
  check("output is a valid PDF (%PDF- header)", pdf.subarray(0, 5).toString("latin1") === "%PDF-");

  if (failures > 0) {
    console.error(`\n✗ ${failures} submission-pdf assertion(s) failed.`);
    process.exit(1);
  }
  console.log("\n✓ submission-pdf (M2.1) assertions passed.");
}

void main();
