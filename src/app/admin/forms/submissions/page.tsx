/**
 * /admin/forms/submissions — first-party form submissions viewer (Phase F4).
 *
 * Protected by the auth proxy (matcher: "/admin/:path*"). Reads submissions for
 * the active site via the service-role helper (the table is RLS-locked). Lists
 * unit-keyed (leaf-widget) submissions newest first.
 */

import { he } from "@/lib/i18n/he";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";
import { getActiveSiteBySlug } from "@/lib/cms/site";
import { listFormSubmissionsForSite } from "@/lib/cms/form-submissions";

const t = he.admin.formSubmissions;

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("he-IL", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default async function FormSubmissionsPage() {
  const SITE_SLUG = await getActiveAdminSiteSlug();
  const site = await getActiveSiteBySlug(SITE_SLUG);
  const result = site
    ? await listFormSubmissionsForSite(site.id)
    : ({ ok: false as const, error: "site_not_found" });
  const submissions = result.ok ? result.submissions : [];

  return (
    <div className="mx-auto max-w-4xl" dir="rtl">
      <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
        {he.admin.nav.content}
      </p>
      <div className="mt-1 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-zinc-900">{t.title}</h1>
        <div className="flex shrink-0 items-center gap-2">
          <a
            href="/admin/forms/notify-rules"
            className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            {t.manageRules}
          </a>
          {submissions.length > 0 ? (
            <a
              href="/admin/forms/submissions/export"
              className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
            >
              {t.exportCsv}
            </a>
          ) : null}
        </div>
      </div>
      <p className="mt-2 text-sm text-zinc-500">{t.description}</p>

      {submissions.length === 0 ? (
        <p className="mt-10 text-sm text-zinc-400">{t.empty}</p>
      ) : (
        <ul className="mt-8 flex flex-col gap-3">
          {submissions.map((s) => {
            const entries = Object.entries(s.data ?? {});
            return (
              <li
                key={s.id}
                className="rounded-lg border border-zinc-200 bg-white px-5 py-4 shadow-sm"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-zinc-800">
                    {s.submitter_name || s.submitter_email || t.anonymous}
                  </span>
                  <div className="flex items-center gap-3">
                    <a
                      href={`/admin/forms/submissions/${s.id}/pdf`}
                      className="rounded border border-zinc-300 px-2 py-0.5 text-[11px] font-medium text-zinc-600 hover:bg-zinc-50"
                    >
                      {t.exportPdf}
                    </a>
                    <time className="text-xs text-zinc-400">{formatDate(s.created_at)}</time>
                  </div>
                </div>

                <dl className="mt-3 grid gap-1.5">
                  {entries.map(([key, value]) => (
                    <div key={key} className="grid grid-cols-[140px_1fr] gap-2 text-sm">
                      <dt className="truncate font-medium text-zinc-500" dir="ltr">
                        {key}
                      </dt>
                      <dd className="whitespace-pre-wrap break-words text-zinc-800">
                        {String(value)}
                      </dd>
                    </div>
                  ))}
                </dl>

                {s.mapped_entry_id ? (
                  <p className="mt-3 inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                    {t.mappedEntry}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
