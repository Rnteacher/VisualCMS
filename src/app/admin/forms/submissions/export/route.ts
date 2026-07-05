/**
 * GET /admin/forms/submissions/export — CSV export of first-party form
 * submissions (Milestone 1.4). Protected by the admin auth proxy
 * (`src/proxy.ts`, matcher `/admin/:path*`), so unauthenticated requests never
 * reach this handler. Reads via the service-role DAL (the table is RLS-locked).
 */

import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";
import { getActiveSiteBySlug } from "@/lib/cms/site";
import { listFormSubmissionsForSite } from "@/lib/cms/form-submissions";
import { buildSubmissionsCsv } from "@/lib/cms/form-submissions-csv";

/** Export cap — generous but bounded (the viewer lists the most recent 200). */
const EXPORT_LIMIT = 5000;

export async function GET() {
  const site = await getActiveSiteBySlug(await getActiveAdminSiteSlug());
  const result = site
    ? await listFormSubmissionsForSite(site.id, EXPORT_LIMIT)
    : ({ ok: false as const, error: "site_not_found" });
  const submissions = result.ok ? result.submissions : [];

  const csv = buildSubmissionsCsv(submissions);
  // Prepend a UTF-8 BOM so Excel opens Hebrew correctly.
  const body = "﻿" + csv;
  const filename = `form-submissions-${new Date().toISOString().slice(0, 10)}.csv`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
