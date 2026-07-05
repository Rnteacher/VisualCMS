/**
 * form-submissions-csv.assertions — Milestone 1.4 (submissions CSV export)
 *
 * Covers the PURE builder. The route (`/admin/forms/submissions/export`) is
 * server/DB and build-verified.
 *
 * Run: npx tsx src/lib/cms/form-submissions-csv.assertions.ts
 */

import {
  buildSubmissionsCsv,
  collectSubmissionFieldKeys,
  type SubmissionCsvRow,
} from "./form-submissions-csv";
import { parseCsv } from "@/lib/grid-cms/csv-utils";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

console.log("form-submissions-csv (M1.4) assertions");

function row(over: Partial<SubmissionCsvRow>): SubmissionCsvRow {
  return {
    id: "s1",
    created_at: "2026-06-15T10:00:00Z",
    status: "submitted",
    submitter_name: null,
    submitter_email: null,
    mapped_entry_id: null,
    data: {},
    ...over,
  };
}

// --- collectSubmissionFieldKeys --------------------------------------------
check("union of data keys, sorted", (() => {
  const keys = collectSubmissionFieldKeys([
    row({ data: { name: "A", topic: "x" } }),
    row({ data: { email: "e", name: "B" } }),
  ]);
  return keys.join(",") === "email,name,topic";
})());
check("no data → no field columns", collectSubmissionFieldKeys([row({})]).length === 0);

// --- buildSubmissionsCsv ---------------------------------------------------
{
  const csv = buildSubmissionsCsv([
    row({ id: "a", submitter_name: "Dana", submitter_email: "d@x.co", data: { name: "Dana", topic: "Sales" } }),
    row({ id: "b", data: { name: "Ron" } }), // jagged: no topic
  ]);
  const matrix = parseCsv(csv);
  check("header = fixed columns + sorted data fields", matrix[0].join(",") === "id,created_at,status,submitter_name,submitter_email,mapped_entry_id,name,topic");
  check("row count = header + 2", matrix.length === 3);
  check("first row maps fixed + data columns", matrix[1][0] === "a" && matrix[1][3] === "Dana" && matrix[1][6] === "Dana" && matrix[1][7] === "Sales");
  check("jagged row leaves missing field empty", matrix[2][6] === "Ron" && matrix[2][7] === "");
  check("null submitter fields export as empty", matrix[2][3] === "" && matrix[2][4] === "");
}
check("empty submissions → header only", (() => {
  const m = parseCsv(buildSubmissionsCsv([]));
  return m.length === 1 && m[0][0] === "id";
})());

// CSV-injection safety carries through the builder.
check("a formula-looking value is neutralised in the output", (() => {
  const csv = buildSubmissionsCsv([row({ data: { note: "=cmd()" } })]);
  return csv.includes("'=cmd()");
})());

if (failures > 0) {
  console.error(`\n✗ ${failures} form-submissions-csv assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ form-submissions-csv (M1.4) assertions passed.");
