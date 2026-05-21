import { connection } from "next/server";
import Link from "next/link";
import { getAdminPagesForSite } from "@/lib/cms/admin-pages";
import { formatHebrewDateTime } from "@/lib/format/date";
import { he } from "@/lib/i18n/he";

const statusClasses = {
  published: "border-emerald-200 bg-emerald-50 text-emerald-700",
  draft: "border-amber-200 bg-amber-50 text-amber-700",
  archived: "border-zinc-200 bg-zinc-100 text-zinc-600",
} as const;

export default async function AdminPagesPage() {
  await connection();
  const pages = await getAdminPagesForSite("local-site");

  return (
    <div dir="rtl" className="space-y-6">
      <header className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <p className="text-sm font-semibold text-zinc-500">
            {he.admin.pages.eyebrow}
          </p>
          <h1 className="mt-2 text-3xl font-bold text-zinc-950">
            {he.admin.pages.title}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-zinc-600">
            {he.admin.pages.description}
          </p>
        </div>

        <div className="flex flex-col items-start gap-2 md:items-end">
          <button
            type="button"
            disabled
            className="cursor-not-allowed rounded-md border border-zinc-200 bg-zinc-100 px-4 py-2 text-sm font-medium text-zinc-400"
          >
            {he.admin.pages.newPageButton}
          </button>
          <p className="text-xs text-zinc-500">
            {he.admin.pages.createNotImplemented}
          </p>
        </div>
      </header>

      {pages.length === 0 ? (
        <section className="rounded-lg border border-dashed border-zinc-300 bg-white p-8 text-center">
          <h2 className="text-lg font-semibold text-zinc-950">
            {he.admin.pages.emptyTitle}
          </h2>
          <p className="mt-2 text-sm leading-6 text-zinc-600">
            {he.admin.pages.emptyDescription}
          </p>
        </section>
      ) : (
        <section className="overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-zinc-200 text-right text-sm">
              <thead className="bg-zinc-50 text-xs font-semibold text-zinc-500">
                <tr>
                  <th className="px-4 py-3">{he.admin.pages.columns.title}</th>
                  <th className="px-4 py-3">{he.admin.pages.columns.slug}</th>
                  <th className="px-4 py-3">{he.admin.pages.columns.status}</th>
                  <th className="px-4 py-3">
                    {he.admin.pages.columns.pageKind}
                  </th>
                  <th className="px-4 py-3">
                    {he.admin.pages.columns.updatedAt}
                  </th>
                  <th className="px-4 py-3">
                    {he.admin.pages.columns.publishedAt}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {pages.map((page) => (
                  <tr key={page.id} className="text-zinc-700">
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-zinc-950">
                      <Link
                        href={`/admin/pages/${page.id}`}
                        className="hover:text-zinc-600 hover:underline"
                      >
                        {page.title}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-zinc-600">
                      /{page.slug}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${statusClasses[page.status]}`}
                      >
                        {he.admin.pages.statusLabels[page.status]}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {he.admin.pages.pageKindLabels[page.page_kind]}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {formatHebrewDateTime(page.updated_at)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {formatHebrewDateTime(page.published_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
