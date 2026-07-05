/**
 * csv-utils.assertions — Phase W2 (Table v2 CSV import)
 *
 * Pure assertions for the RFC 4180-subset parser + table mapper. Run:
 *   npx tsx src/lib/grid-cms/csv-utils.assertions.ts
 */

import { csvToTableProps, escapeCsvField, parseCsv, serializeCsv } from "./csv-utils";
import { MAX_TABLE_COLUMNS, MAX_TABLE_ROWS } from "./table-utils";

let failures = 0;
function check(label: string, condition: boolean) {
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    console.error(`  ✗ ${label}`);
    failures++;
  }
}

function eq(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

console.log("csv-utils assertions");

// --- parseCsv ------------------------------------------------------------
check("empty input → []", eq(parseCsv(""), []));
check("simple row", eq(parseCsv("a,b,c"), [["a", "b", "c"]]));
check("two rows (LF)", eq(parseCsv("a,b\nc,d"), [["a", "b"], ["c", "d"]]));
check("CRLF line endings", eq(parseCsv("a,b\r\nc,d"), [["a", "b"], ["c", "d"]]));
check("lone CR line endings", eq(parseCsv("a\rb"), [["a"], ["b"]]));
check("empty fields preserved", eq(parseCsv("a,,c"), [["a", "", "c"]]));
check(
  "trailing newline → no phantom empty row",
  eq(parseCsv("a,b\nc,d\n"), [["a", "b"], ["c", "d"]]),
);
check(
  "quoted field with a comma",
  eq(parseCsv('"a,b",c'), [["a,b", "c"]]),
);
check(
  "escaped double-quote inside a quoted field",
  eq(parseCsv('"a""b",c'), [['a"b', "c"]]),
);
check(
  "quoted field with an embedded newline",
  eq(parseCsv('"line1\nline2",c'), [["line1\nline2", "c"]]),
);
check(
  "quoted field with embedded CRLF normalises to LF",
  eq(parseCsv('"line1\r\nline2"'), [["line1\nline2"]]),
);
check(
  "spaces are preserved (RFC 4180)",
  eq(parseCsv(" a , b "), [[" a ", " b "]]),
);
check(
  "a blank line yields an empty-field row",
  eq(parseCsv("a\n\nb"), [["a"], [""], ["b"]]),
);

// --- csvToTableProps -----------------------------------------------------
check("empty text → null", csvToTableProps("") === null);
check(
  "first row → headers, rest → body",
  (() => {
    const t = csvToTableProps("Name,Age\nAda,36\nGrace,40");
    if (!t) return false;
    return (
      t.headers.length === 2 &&
      t.headers[0]!.text === "Name" &&
      t.rows.length === 2 &&
      t.rows[0]!.cells[1]!.text === "36" &&
      t.rows[1]!.cells[0]!.text === "Grace"
    );
  })(),
);
check(
  "ids are generated for headers/rows/cells",
  (() => {
    const t = csvToTableProps("A,B\n1,2");
    return (
      !!t &&
      typeof t.headers[0]!.id === "string" &&
      t.headers[0]!.id.length > 0 &&
      typeof t.rows[0]!.id === "string" &&
      typeof t.rows[0]!.cells[0]!.id === "string"
    );
  })(),
);
check(
  "columns clamp to MAX_TABLE_COLUMNS",
  (() => {
    const wide = Array.from({ length: 12 }, (_, i) => `c${i}`).join(",");
    const t = csvToTableProps(`${wide}\n${wide}`);
    return !!t && t.headers.length === MAX_TABLE_COLUMNS;
  })(),
);
check(
  "body rows clamp to MAX_TABLE_ROWS",
  (() => {
    const body = Array.from({ length: 50 }, (_, i) => `r${i},x`).join("\n");
    const t = csvToTableProps(`H1,H2\n${body}`);
    return !!t && t.rows.length === MAX_TABLE_ROWS;
  })(),
);
check(
  "short rows are padded to header width",
  (() => {
    const t = csvToTableProps("A,B,C\n1,2"); // row missing 3rd cell
    return !!t && t.rows[0]!.cells.length === 3 && t.rows[0]!.cells[2]!.text === "";
  })(),
);
check(
  "long rows are truncated to header width",
  (() => {
    const t = csvToTableProps("A,B\n1,2,3,4");
    return !!t && t.rows[0]!.cells.length === 2;
  })(),
);
check(
  "header-only CSV imports with zero body rows",
  (() => {
    const t = csvToTableProps("A,B,C");
    return !!t && t.headers.length === 3 && t.rows.length === 0;
  })(),
);

// --- serializeCsv / escapeCsvField (M1.4 export) ---------------------------
check("plain field unquoted", escapeCsvField("hello") === "hello");
check("null/undefined → empty", escapeCsvField(null) === "" && escapeCsvField(undefined) === "");
check("comma/quote/newline → quoted, inner quotes doubled", escapeCsvField('a,"b"\nc') === '"a,""b""\nc"');
check("CSV-injection: leading = + - @ get a quote prefix", escapeCsvField("=SUM(A1)") === "'=SUM(A1)" && escapeCsvField("+1") === "'+1" && escapeCsvField("-1") === "'-1" && escapeCsvField("@x") === "'@x");
check("serializeCsv joins with commas + CRLF rows", serializeCsv([["a", "b"], ["c", "d"]]) === "a,b\r\nc,d");
check("serializeCsv round-trips through parseCsv (quoted commas)", (() => {
  const csv = serializeCsv([["x", "a,b"], ["y", "z"]]);
  return eq(parseCsv(csv), [["x", "a,b"], ["y", "z"]]);
})());

if (failures > 0) {
  console.error(`\n✗ ${failures} csv-utils assertion(s) failed.`);
  process.exit(1);
}
console.log("\n✓ csv-utils assertions passed.");
