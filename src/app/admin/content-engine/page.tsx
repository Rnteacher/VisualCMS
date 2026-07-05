import Link from "next/link";
import { listContentTypes } from "@/lib/cms/content-engine";
import { he } from "@/lib/i18n/he";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

export default async function ContentEnginePage() {
  const SITE_SLUG = await getActiveAdminSiteSlug();
  const result = await listContentTypes(SITE_SLUG);
  const contentTypes = result.ok ? result.contentTypes : [];

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
        {he.admin.nav.content}
      </p>
      <h1 className="mt-1 text-2xl font-bold text-zinc-900">
        {he.admin.contentEngine.typesTitle}
      </h1>
      <p className="mt-2 text-sm text-zinc-500">
        {he.admin.contentEngine.typesDescription}
      </p>

      {!result.ok && (
        <p className="mt-6 text-sm text-red-600">{result.error}</p>
      )}

      {contentTypes.length === 0 ? (
        <p className="mt-8 text-sm text-zinc-400">
          {he.admin.contentEngine.noContentTypes}
        </p>
      ) : (
        <ul className="mt-8 flex flex-col gap-3">
          {contentTypes.map((ct) => (
            <li key={ct.id ?? ct.key}>
              <Link
                href={`/admin/content-engine/types/${encodeURIComponent(ct.key)}/entries`}
                className="flex items-center justify-between rounded-lg border border-zinc-200 bg-white px-5 py-4 shadow-sm hover:border-zinc-300 hover:bg-zinc-50"
              >
                <div>
                  <p className="text-sm font-semibold text-zinc-900">
                    {ct.label}
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-zinc-400">
                    {ct.key}
                  </p>
                  {ct.description && (
                    <p className="mt-1 text-xs text-zinc-500">
                      {ct.description}
                    </p>
                  )}
                </div>
                <span className="text-sm text-zinc-400">←</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
