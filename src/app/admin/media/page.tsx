export const dynamic = "force-dynamic";

/**
 * /admin/media — media asset list with kind filter, name search,
 * thumbnail display, delete action, and Drive file registration form.
 *
 * Server-rendered (force-dynamic).  Filters are applied via a plain GET
 * form so no client JS is required for filtering.  Mutations (register /
 * delete) use Client Components that POST to route handlers and call
 * router.refresh() on success.
 *
 * Drive upload (via POST /admin/media/upload), Drive folder sync, and
 * manual Drive-file registration are available as separate forms.
 * Binary content always lives in Google Drive — no Supabase Storage.
 */

import { listMediaAssets } from "@/lib/cms/media-assets";
import type { MediaAssetKind } from "@/lib/media/media-assets";
import { RegisterMediaForm } from "@/components/admin/media/RegisterMediaForm";
import { DeleteMediaAssetButton } from "@/components/admin/media/DeleteMediaAssetButton";
import { DriveSyncButton } from "@/components/admin/media/DriveSyncButton";
import { DriveUploadForm } from "@/components/admin/media/DriveUploadForm";
import { he } from "@/lib/i18n/he";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

const t = he.admin.media;

/** Kind values accepted from the filter form. */
const VALID_KINDS: MediaAssetKind[] = [
  "image",
  "video",
  "audio",
  "document",
  "other",
];

export default async function AdminMediaPage(props: PageProps<"/admin/media">) {
  // Next.js 16: searchParams is a Promise and must be awaited.
  const searchParams = await props.searchParams;

  // Validate & extract filter values from query string.
  const rawKind = typeof searchParams?.kind === "string" ? searchParams.kind : "";
  const kind: MediaAssetKind | undefined = VALID_KINDS.includes(
    rawKind as MediaAssetKind,
  )
    ? (rawKind as MediaAssetKind)
    : undefined;

  const rawSearch =
    typeof searchParams?.q === "string" ? searchParams.q.trim() : "";
  const search = rawSearch.length > 0 ? rawSearch : undefined;

  const result = await listMediaAssets(await getActiveAdminSiteSlug(), { kind, search });
  const assets = result.ok ? result.assets : [];

  // Build the clear-filters URL (strips kind and q params).
  const hasFilters = kind !== undefined || search !== undefined;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-zinc-400">
          {t.eyebrow}
        </p>
        <h1 className="mt-1 text-2xl font-bold text-zinc-900">{t.title}</h1>
        <p className="mt-2 max-w-prose text-sm leading-6 text-zinc-500">
          {t.description}
        </p>
      </div>

      {/* Filter form — plain GET, no client JS required */}
      <form
        method="GET"
        action="/admin/media"
        className="flex flex-wrap items-end gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4"
        dir="rtl"
      >
        <fieldset className="contents">
          <legend className="sr-only">{t.filtersTitle}</legend>

          {/* Name search */}
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-zinc-500">
              {t.searchLabel}
            </span>
            <input
              type="search"
              name="q"
              defaultValue={rawSearch}
              placeholder={t.searchPlaceholder}
              className="rounded border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400"
            />
          </label>

          {/* Kind filter */}
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-zinc-500">
              {t.kindFilterLabel}
            </span>
            <select
              name="kind"
              defaultValue={rawKind}
              className="rounded border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400"
            >
              <option value="">{t.kindAll}</option>
              {VALID_KINDS.map((k) => (
                <option key={k} value={k}>
                  {t.kindLabels[k]}
                </option>
              ))}
            </select>
          </label>

          {/* Actions */}
          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-md border border-indigo-700 bg-indigo-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-600"
            >
              {t.filterSubmit}
            </button>
            {hasFilters ? (
              <a
                href="/admin/media"
                className="rounded-md border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50"
              >
                {t.clearFilters}
              </a>
            ) : null}
          </div>
        </fieldset>
      </form>

      {/* Upload to Drive */}
      <DriveUploadForm />

      {/* Registration form (existing Drive file) */}
      <RegisterMediaForm />

      {/* Drive sync */}
      <DriveSyncButton />

      {/* Asset list */}
      {assets.length === 0 ? (
        <div className="rounded-md border border-zinc-200 bg-white px-6 py-12 text-center">
          <p className="text-sm font-semibold text-zinc-700">{t.emptyTitle}</p>
          <p className="mt-1 text-sm text-zinc-500">{t.emptyDescription}</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-md border border-zinc-200 bg-white">
          <table className="w-full text-sm" dir="rtl">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold text-zinc-500">
              <tr>
                <th className="px-4 py-3 text-right">
                  {t.thumbnailColumn}
                </th>
                <th className="px-4 py-3 text-right">{t.columns.name}</th>
                <th className="px-4 py-3 text-right">{t.columns.kind}</th>
                <th className="px-4 py-3 text-right">{t.columns.mimeType}</th>
                <th className="px-4 py-3 text-right">{t.columns.createdAt}</th>
                <th className="px-4 py-3 text-right" />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {assets.map((asset) => (
                <tr key={asset.id} className="hover:bg-zinc-50">
                  {/* Thumbnail — served via the server-side proxy so the
                      browser never needs Drive auth cookies. */}
                  <td className="px-4 py-3">
                    {asset.mime_type.startsWith("image/") ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`/admin/media/${asset.id}/thumbnail`}
                        alt={asset.name}
                        width={64}
                        height={48}
                        className="h-12 w-16 rounded object-cover"
                      />
                    ) : (
                      <span className="text-xs text-zinc-400">
                        {t.noThumbnail}
                      </span>
                    )}
                  </td>

                  {/* Name */}
                  <td className="px-4 py-3 font-medium text-zinc-900">
                    {asset.name}
                  </td>

                  {/* Kind */}
                  <td className="px-4 py-3 text-zinc-600">
                    {t.kindLabels[asset.kind]}
                  </td>

                  {/* MIME type */}
                  <td className="px-4 py-3 font-mono text-xs text-zinc-400">
                    {asset.mime_type}
                  </td>

                  {/* Created at */}
                  <td className="px-4 py-3 text-zinc-500">
                    {new Date(asset.created_at).toLocaleDateString("he-IL")}
                  </td>

                  {/* Delete */}
                  <td className="px-4 py-3">
                    <DeleteMediaAssetButton assetId={asset.id} />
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
