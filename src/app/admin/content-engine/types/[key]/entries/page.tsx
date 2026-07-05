import Link from "next/link";
import {
  listContentEntries,
  type ListContentEntriesInput,
} from "@/lib/cms/content-entries";
import { getContentTypeByKey } from "@/lib/cms/content-engine";
import { CreateEntryForm } from "@/components/admin/content-engine/CreateEntryForm";
import { he } from "@/lib/i18n/he";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

function statusLabel(status: string) {
  if (status === "published") return he.admin.contentEngine.statusPublished;
  if (status === "archived") return he.admin.contentEngine.statusArchived;
  return he.admin.contentEngine.statusDraft;
}

function statusBadgeClass(status: string) {
  if (status === "published")
    return "bg-green-50 text-green-700 ring-green-600/20";
  if (status === "archived")
    return "bg-zinc-100 text-zinc-500 ring-zinc-500/20";
  return "bg-amber-50 text-amber-700 ring-amber-600/20";
}

function formatDate(iso: string | undefined) {
  if (!iso) return he.common.emptyValue;
  try {
    return new Date(iso).toLocaleDateString("he-IL", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return he.common.emptyValue;
  }
}

export default async function EntriesListPage({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  const SITE_SLUG = await getActiveAdminSiteSlug();

  const input: ListContentEntriesInput = {
    siteSlug: SITE_SLUG,
    contentTypeKey: key,
  };

  const [typeResult, entriesResult] = await Promise.all([
    getContentTypeByKey(SITE_SLUG, key),
    listContentEntries(input),
  ]);

  const typeLabel = typeResult.ok ? typeResult.contentType.label : key;
  const entries = entriesResult.ok ? entriesResult.entries : [];

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/admin/content-engine"
        className="text-xs text-zinc-400 hover:text-zinc-700"
      >
        ← {he.admin.contentEngine.backToTypes}
      </Link>

      <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-zinc-400">
        {he.admin.nav.content}
      </p>
      <h1 className="mt-1 text-2xl font-bold text-zinc-900">
        {typeLabel}
      </h1>
      <p className="mt-2 text-sm text-zinc-500">
        {he.admin.contentEngine.entriesDescription}
      </p>

      {/* Create entry form */}
      <div className="mt-8">
        <CreateEntryForm contentTypeKey={key} />
      </div>

      {/* Entries table */}
      {!entriesResult.ok && (
        <p className="mt-6 text-sm text-red-600">{entriesResult.error}</p>
      )}

      {entries.length === 0 ? (
        <p className="mt-8 text-sm text-zinc-400">
          {he.admin.contentEngine.noEntries}
        </p>
      ) : (
        <div className="mt-8 overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-100 bg-zinc-50 text-right">
                <th className="px-4 py-3 text-xs font-semibold text-zinc-500">
                  {he.admin.contentEngine.titleLabel}
                </th>
                <th className="px-4 py-3 text-xs font-semibold text-zinc-500">
                  {he.admin.contentEngine.slugLabel}
                </th>
                <th className="px-4 py-3 text-xs font-semibold text-zinc-500">
                  {he.admin.contentEngine.statusLabel}
                </th>
                <th className="px-4 py-3 text-xs font-semibold text-zinc-500">
                  {he.admin.contentEngine.updatedLabel}
                </th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr
                  key={entry.id}
                  className="border-b border-zinc-100 last:border-0"
                >
                  <td className="px-4 py-3 font-medium text-zinc-900">
                    {entry.title}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-zinc-400">
                    {entry.slug ?? he.common.emptyValue}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${statusBadgeClass(entry.status)}`}
                    >
                      {statusLabel(entry.status)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-zinc-400">
                    {formatDate(entry.updatedAt)}
                  </td>
                  <td className="px-4 py-3 text-left">
                    {entry.id && (
                      <Link
                        href={`/admin/content-engine/entries/${entry.id}`}
                        className="text-xs font-medium text-zinc-600 hover:text-zinc-900"
                      >
                        {he.admin.contentEngine.editAction} ←
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
