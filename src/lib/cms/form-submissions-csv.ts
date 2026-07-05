/**
 * form-submissions-csv — pure CSV builder for form submissions (Milestone 1.4).
 *
 * Turns submission rows into a CSV with fixed metadata columns plus one column
 * per distinct data field (the sorted union across the rows, so jagged
 * submissions still line up). Uses the shared CSV-injection-safe serializer.
 *
 * Pure: no React, no Supabase, no `server-only`. Takes a minimal structural row
 * shape so it never imports the server-only DAL (the route passes
 * `FormSubmissionRow[]`, which matches).
 */

import { serializeCsv } from "@/lib/grid-cms/csv-utils";

export type SubmissionCsvRow = {
  id: string;
  created_at: string;
  status: string;
  submitter_name: string | null;
  submitter_email: string | null;
  mapped_entry_id: string | null;
  data: Record<string, unknown>;
};

const FIXED_COLUMNS = [
  "id",
  "created_at",
  "status",
  "submitter_name",
  "submitter_email",
  "mapped_entry_id",
] as const;

/** The sorted union of every submission's data-field keys. */
export function collectSubmissionFieldKeys(
  rows: readonly SubmissionCsvRow[],
): string[] {
  const keys = new Set<string>();
  for (const row of rows) {
    if (row.data && typeof row.data === "object") {
      for (const k of Object.keys(row.data)) keys.add(k);
    }
  }
  return Array.from(keys).sort();
}

/** Builds the full CSV (header row + one row per submission). Pure. */
export function buildSubmissionsCsv(rows: readonly SubmissionCsvRow[]): string {
  const fieldKeys = collectSubmissionFieldKeys(rows);
  const header = [...FIXED_COLUMNS, ...fieldKeys];
  const matrix: unknown[][] = [header];
  for (const row of rows) {
    matrix.push([
      row.id,
      row.created_at,
      row.status,
      row.submitter_name ?? "",
      row.submitter_email ?? "",
      row.mapped_entry_id ?? "",
      ...fieldKeys.map((k) => row.data?.[k] ?? ""),
    ]);
  }
  return serializeCsv(matrix);
}
