import Link from "next/link";
import { getContentEntryWithValues } from "@/lib/cms/content-entries";
import { EntryValuesForm } from "@/components/admin/content-engine/EntryValuesForm";
import { PublishEntryButton } from "@/components/admin/content-engine/PublishEntryButton";
import { ArchiveEntryButton } from "@/components/admin/content-engine/ArchiveEntryButton";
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

export default async function EntryEditPage({
  params,
}: {
  params: Promise<{ entryId: string }>;
}) {
  const { entryId } = await params;
  const SITE_SLUG = await getActiveAdminSiteSlug();

  const result = await getContentEntryWithValues({
    siteSlug: SITE_SLUG,
    entryId,
  });

  if (!result.ok) {
    return (
      <div className="mx-auto max-w-2xl">
        <Link
          href="/admin/content-engine"
          className="text-xs text-zinc-400 hover:text-zinc-700"
        >
          ← {he.admin.contentEngine.backToTypes}
        </Link>
        <p className="mt-6 text-sm text-red-600">
          {he.admin.contentEngine.entryNotFound}
        </p>
      </div>
    );
  }

  const { entry, fields, values } = result;

  // Build a map of current values (fieldKey → string) for initialising the form.
  const initialValues: Record<string, string> = {};
  for (const v of values) {
    if (v.fieldKey && typeof v.value === "string") {
      initialValues[v.fieldKey] = v.value;
    }
  }

  // Build the back-link to the entries list.
  const backHref = entry.contentTypeKey
    ? `/admin/content-engine/types/${encodeURIComponent(entry.contentTypeKey)}/entries`
    : "/admin/content-engine";

  return (
    <div className="mx-auto max-w-2xl">
      <Link
        href={backHref}
        className="text-xs text-zinc-400 hover:text-zinc-700"
      >
        ← {he.admin.contentEngine.backToEntries}
      </Link>

      <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-zinc-400">
        {he.admin.nav.content}
      </p>

      <div className="mt-1 flex items-center gap-3">
        <h1 className="text-2xl font-bold text-zinc-900">{entry.title}</h1>
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${statusBadgeClass(entry.status)}`}
        >
          {statusLabel(entry.status)}
        </span>
      </div>

      {entry.slug && (
        <p className="mt-1 font-mono text-xs text-zinc-400">{entry.slug}</p>
      )}

      {/* Field values form */}
      <div className="mt-8 rounded-lg border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="mb-5 text-base font-semibold text-zinc-900">
          {he.admin.contentEngine.fieldValuesTitle}
        </h2>

        <EntryValuesForm
          entryId={entryId}
          fields={fields}
          initialValues={initialValues}
        />
      </div>

      {/* Publish / Archive actions */}
      <div className="mt-6 rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
        <h2 className="mb-1 text-sm font-semibold text-zinc-700">
          {he.admin.contentEngine.entryStatus}
        </h2>
        <p className="mb-4 text-xs text-zinc-500">
          {entry.status === "published"
            ? he.admin.contentEngine.statusPublished
            : entry.status === "archived"
              ? he.admin.contentEngine.statusArchived
              : he.admin.contentEngine.statusDraft}
        </p>
        <div className="flex flex-wrap gap-3">
          <PublishEntryButton
            entryId={entryId}
            alreadyPublished={entry.status === "published"}
          />
          <ArchiveEntryButton
            entryId={entryId}
            alreadyArchived={entry.status === "archived"}
          />
        </div>
      </div>

      {/* Preview helper */}
      <div className="mt-6 rounded-lg border border-zinc-100 bg-zinc-50 p-5">
        <p className="text-sm font-medium text-zinc-700">
          {he.admin.contentEngine.previewWithEntry}
        </p>
        <p className="mt-1 text-xs text-zinc-500">
          {he.admin.contentEngine.previewUrlHint}
        </p>
        <code className="mt-2 block rounded bg-white px-3 py-2 text-xs text-zinc-600 ring-1 ring-zinc-200">
          /preview/[page-slug]?entryId={entryId}
        </code>
      </div>
    </div>
  );
}
