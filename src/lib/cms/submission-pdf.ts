/**
 * submission-pdf — pure pdfmake document-definition builder for a form
 * submission (Milestone 2.1 / F5, D9). Produces a plain `TDocumentDefinitions`
 * object (no I/O, no font loading), so it is fully assertable; the server module
 * `submission-pdf-render.ts` turns it into PDF bytes via pdfmake.
 *
 * RTL-first: the document is right-aligned for Hebrew. (Full bidi + Hebrew glyphs
 * require the owner-supplied Hebrew TTF — see `assets/fonts/README.md`; with only
 * the bundled Roboto, Latin/numbers render and Hebrew shows as tofu.)
 *
 * Pure: no React, no Supabase, no `server-only`, no inline Hebrew (labels are
 * passed in, sourced from `he.ts` by the route).
 */

import type { TDocumentDefinitions } from "pdfmake/interfaces";
import type { SubmissionCsvRow } from "./form-submissions-csv";

export type SubmissionPdfLabels = {
  title: string;
  date: string;
  submitter: string;
  fieldColumn: string;
  valueColumn: string;
  anonymous: string;
};

export type SubmissionPdfOptions = {
  /** Registered font name to render with ("Hebrew" when present, else "Roboto"). */
  font: string;
  labels: SubmissionPdfLabels;
};

/** Builds the pdfmake document definition for one submission. Pure. */
export function buildSubmissionPdfDocDefinition(
  submission: SubmissionCsvRow,
  options: SubmissionPdfOptions,
): TDocumentDefinitions {
  const { font, labels } = options;
  const entries = Object.entries(submission.data ?? {});
  const submitter = submission.submitter_name || submission.submitter_email || labels.anonymous;

  const tableBody: string[][] = [
    [labels.fieldColumn, labels.valueColumn],
    ...entries.map(([key, value]) => [key, value === null || value === undefined ? "" : String(value)]),
  ];

  return {
    pageMargins: [40, 48, 40, 48],
    defaultStyle: { font, alignment: "right", fontSize: 11 },
    content: [
      { text: labels.title, fontSize: 18, bold: true, margin: [0, 0, 0, 8] },
      { text: `${labels.submitter}: ${submitter}`, margin: [0, 0, 0, 2] },
      { text: `${labels.date}: ${submission.created_at}`, fontSize: 9, color: "#666666", margin: [0, 0, 0, 16] },
      {
        table: {
          headerRows: 1,
          widths: ["35%", "65%"],
          body: tableBody,
        },
        layout: "lightHorizontalLines",
      },
    ],
  };
}
