import Link from "next/link";
import { connection } from "next/server";
import { ArchivePageButton } from "@/components/admin/pages/ArchivePageButton";
import { DuplicatePageButton } from "@/components/admin/pages/DuplicatePageButton";
import { PageMetadataEditor } from "@/components/admin/pages/PageMetadataEditor";
import { PublishPageButton } from "@/components/admin/pages/PublishPageButton";
import { getAdminPageById } from "@/lib/cms/admin-pages";
import { currentUserOwnsPage } from "@/lib/cms/admin-page-actions";
import { formatHebrewDateTime } from "@/lib/format/date";
import { getSiteBaseUrl, pagePublicUrl } from "@/lib/site/site-url";
import { he } from "@/lib/i18n/he";

const statusClasses = {
  published: "border-emerald-200 bg-emerald-50 text-emerald-700",
  draft: "border-amber-200 bg-amber-50 text-amber-700",
  archived: "border-zinc-200 bg-zinc-100 text-zinc-600",
} as const;

function DetailField({
  label,
  value,
}: {
  label: string;
  value: string | null;
}) {
  return (
    <div>
      <dt className="text-xs font-semibold text-zinc-500">{label}</dt>
      <dd className="mt-1 break-words text-sm text-zinc-900">
        {value || he.common.emptyValue}
      </dd>
    </div>
  );
}

export default async function AdminPageDetailPage({
  params,
}: {
  params: Promise<{ pageId: string }>;
}) {
  await connection();

  const { pageId } = await params;
  const page = await getAdminPageById(pageId);
  const liveUrl = page ? pagePublicUrl(getSiteBaseUrl(), page.slug) : "";

  // Owner-gating (M7): hide pages outside the current user's workspace.
  if (!page || !(await currentUserOwnsPage(pageId))) {
    return (
      <div dir="rtl" className="space-y-6">
        <Link
          href="/admin/pages"
          className="text-sm font-medium text-zinc-600 hover:text-zinc-950 hover:underline"
        >
          {he.admin.pages.detail.backToList}
        </Link>

        <section className="rounded-lg border border-dashed border-zinc-300 bg-white p-8 text-center">
          <h1 className="text-2xl font-bold text-zinc-950">
            {he.admin.pages.detail.notFoundTitle}
          </h1>
          <p className="mt-3 text-sm leading-6 text-zinc-600">
            {he.admin.pages.detail.notFoundDescription}
          </p>
        </section>
      </div>
    );
  }

  return (
    <div dir="rtl" className="space-y-6">
      <header className="space-y-4">
        <Link
          href="/admin/pages"
          className="text-sm font-medium text-zinc-600 hover:text-zinc-950 hover:underline"
        >
          {he.admin.pages.detail.backToList}
        </Link>

        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div>
            <p className="text-sm font-semibold text-zinc-500">
              {he.admin.pages.detail.pageSettingsTitle}
            </p>
            <h1 className="mt-2 text-3xl font-bold text-zinc-950">
              {page.title}
            </h1>
            <p className="mt-2 font-mono text-sm text-zinc-500">
              /{page.slug}
            </p>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-zinc-600">
              {he.admin.pages.detail.pageSettingsNote}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href={`/admin/pages/${page.id}/editor`}
              className="rounded-md border border-zinc-900 bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700"
            >
              {he.admin.pages.detail.openVisualEditor}
            </Link>
            <a
              href={`/preview/${page.slug}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-md border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
            >
              {he.admin.pages.detail.previewLink}
            </a>
            {page.status === "published" ? (
              <a
                href={liveUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded-md border border-emerald-600 bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500"
              >
                {he.admin.pages.detail.liveLink}
              </a>
            ) : null}
          </div>
        </div>
      </header>

      <section className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-zinc-950">
          {he.admin.pages.detail.sections.metadata}
        </h2>
        <dl className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <DetailField label={he.admin.pages.detail.fields.id} value={page.id} />
          <DetailField
            label={he.admin.pages.detail.fields.siteId}
            value={page.site_id}
          />
          <DetailField
            label={he.admin.pages.detail.fields.themeId}
            value={page.theme_id}
          />
          <DetailField
            label={he.admin.pages.detail.fields.slug}
            value={`/${page.slug}`}
          />
          <div>
            <dt className="text-xs font-semibold text-zinc-500">
              {he.admin.pages.detail.fields.status}
            </dt>
            <dd className="mt-1">
              <span
                className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${statusClasses[page.status]}`}
              >
                {he.admin.pages.statusLabels[page.status]}
              </span>
            </dd>
          </div>
          <DetailField
            label={he.admin.pages.detail.fields.pageKind}
            value={he.admin.pages.pageKindLabels[page.page_kind]}
          />
          <DetailField
            label={he.admin.pages.detail.fields.createdAt}
            value={formatHebrewDateTime(page.created_at)}
          />
          <DetailField
            label={he.admin.pages.detail.fields.updatedAt}
            value={formatHebrewDateTime(page.updated_at)}
          />
          <DetailField
            label={he.admin.pages.detail.fields.publishedAt}
            value={formatHebrewDateTime(page.published_at)}
          />
        </dl>
      </section>

      <PageMetadataEditor
        pageId={page.id}
        initialTitle={page.title}
        initialSlug={page.slug}
        initialDescription={page.description}
        initialSeoTitle={page.seo_title}
        initialSeoDescription={page.seo_description}
        initialOgImage={page.og_image}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <PublishPageButton
          pageId={page.id}
          currentStatus={page.status}
          liveUrl={liveUrl}
        />
        <DuplicatePageButton pageId={page.id} />
        <ArchivePageButton pageId={page.id} currentStatus={page.status} />
      </div>
    </div>
  );
}
