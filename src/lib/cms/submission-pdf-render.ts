/**
 * submission-pdf-render — renders a submission to PDF bytes via pdfmake (the
 * owner-approved dependency, Milestone 2.1). Node-only (pdfmake + fs); imported
 * by the admin PDF route and by assertions (it has NO DB/secret access, so it is
 * safe to exercise directly).
 *
 * Fonts: Roboto (bundled with pdfmake) is the Latin baseline. A Hebrew TTF at
 * `assets/fonts/Hebrew.ttf` (owner-supplied — see that dir's README) is used as
 * the default font when present, lighting up Hebrew glyphs. Without it, the PDF
 * still renders (Latin/numbers correct; Hebrew shows as tofu) so the pipeline is
 * verifiable today.
 */

import fs from "node:fs";
import path from "node:path";
import pdfmake from "pdfmake";
import { buildSubmissionPdfDocDefinition, type SubmissionPdfLabels } from "./submission-pdf";
import type { SubmissionCsvRow } from "./form-submissions-csv";

const ROBOTO_DIR = path.join(process.cwd(), "node_modules", "pdfmake", "fonts", "Roboto");
const HEBREW_FONT_PATH = path.join(process.cwd(), "assets", "fonts", "Hebrew.ttf");

let configured = false;

/** True when the owner-supplied Hebrew font is present (⇒ Hebrew glyphs render). */
export function hasHebrewFont(): boolean {
  return fs.existsSync(HEBREW_FONT_PATH);
}

/** Configure pdfmake's fonts once (idempotent). Restricts local file reads to TTFs. */
function ensureFonts(): void {
  if (configured) return;
  // Security: pdfmake may only read .ttf font files, and may never fetch external
  // URLs (the doc is built from trusted local content only).
  pdfmake.setLocalAccessPolicy((p: string) => p.endsWith(".ttf"));
  pdfmake.setUrlAccessPolicy(() => false);
  const fonts: Record<string, Record<string, string>> = {
    Roboto: {
      normal: path.join(ROBOTO_DIR, "Roboto-Regular.ttf"),
      bold: path.join(ROBOTO_DIR, "Roboto-Medium.ttf"),
      italics: path.join(ROBOTO_DIR, "Roboto-Italic.ttf"),
      bolditalics: path.join(ROBOTO_DIR, "Roboto-MediumItalic.ttf"),
    },
  };
  if (hasHebrewFont()) {
    fonts.Hebrew = { normal: HEBREW_FONT_PATH, bold: HEBREW_FONT_PATH, italics: HEBREW_FONT_PATH, bolditalics: HEBREW_FONT_PATH };
  }
  pdfmake.setFonts(fonts);
  configured = true;
}

/** Renders one submission to PDF bytes. Uses the Hebrew font when available. */
export async function renderSubmissionPdf(
  submission: SubmissionCsvRow,
  labels: SubmissionPdfLabels,
): Promise<Buffer> {
  ensureFonts();
  const font = hasHebrewFont() ? "Hebrew" : "Roboto";
  const docDef = buildSubmissionPdfDocDefinition(submission, { font, labels });
  const out = pdfmake.createPdf(docDef);
  const bytes = await out.getBuffer();
  return Buffer.from(bytes as Uint8Array);
}
