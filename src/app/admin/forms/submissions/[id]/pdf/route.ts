/**
 * GET /admin/forms/submissions/[id]/pdf — render one submission as a (Hebrew-RTL)
 * PDF via pdfmake (Milestone 2.1 / F5). Protected by the admin auth proxy
 * (`src/proxy.ts`), reads via the service-role DAL (RLS-locked table).
 *
 * Node runtime (pdfmake + fs). Hebrew glyphs require the owner-supplied font at
 * `assets/fonts/Hebrew.ttf` (see that dir's README); without it the PDF still
 * renders (Latin/numbers correct).
 */

export const runtime = "nodejs";

import { he } from "@/lib/i18n/he";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";
import { getActiveSiteBySlug } from "@/lib/cms/site";
import { getFormSubmissionById } from "@/lib/cms/form-submissions";
import { renderSubmissionPdf } from "@/lib/cms/submission-pdf-render";
import type { SubmissionCsvRow } from "@/lib/cms/form-submissions-csv";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const site = await getActiveSiteBySlug(await getActiveAdminSiteSlug());
  if (!site) return new Response("Not found", { status: 404 });

  const result = await getFormSubmissionById(site.id, id);
  if (!result.ok) return new Response("Not found", { status: 404 });

  const s = result.submission;
  const submission: SubmissionCsvRow = {
    id: s.id,
    created_at: s.created_at,
    status: s.status,
    submitter_name: s.submitter_name,
    submitter_email: s.submitter_email,
    mapped_entry_id: s.mapped_entry_id,
    data: s.data ?? {},
  };

  const pdf = await renderSubmissionPdf(submission, he.admin.formSubmissions.pdf);

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="submission-${id}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
