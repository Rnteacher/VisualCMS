import Link from "next/link";
import { connection } from "next/server";
import { ArchivePageButton } from "@/components/admin/pages/ArchivePageButton";
import { DuplicatePageButton } from "@/components/admin/pages/DuplicatePageButton";
import { PageMetadataEditor } from "@/components/admin/pages/PageMetadataEditor";
import { PublishPageButton } from "@/components/admin/pages/PublishPageButton";
import { StructuredLayoutEditor } from "@/components/admin/pages/StructuredLayoutEditor";
import { GridVisualEditor } from "@/components/admin/pages/visual-editor/GridVisualEditor";
import { getAdminPageById } from "@/lib/cms/admin-pages";
import { formatHebrewDateTime } from "@/lib/format/date";
import { GridPageRenderer } from "@/lib/grid-cms/renderer/GridPageRenderer";
import { he } from "@/lib/i18n/he";
import { normalizeGridPageLayout } from "@/lib/grid-cms/validate";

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

function JsonBlock({
  label,
  value,
}: {
  label: string;
  value: Record<string, unknown>;
}) {
  return (
    <section className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-zinc-950">{label}</h2>
      <pre
        dir="ltr"
        className="mt-4 overflow-x-auto rounded-md bg-zinc-950 p-4 text-left text-xs leading-6 text-zinc-50"
      >
        {JSON.stringify(value, null, 2)}
      </pre>
    </section>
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

  if (!page) {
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

  const normalizedLayout = normalizeGridPageLayout(page.layout);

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
              {he.admin.pages.detail.eyebrow}
            </p>
            <h1 className="mt-2 text-3xl font-bold text-zinc-950">
              {page.title}
            </h1>
            <p className="mt-2 font-mono text-sm text-zinc-500">
              /{page.slug}
            </p>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-zinc-600">
              {he.admin.pages.detail.editorEarlyNote}
            </p>
          </div>

          {page.status === "published" ? (
            <Link
              href={`/preview/${page.slug}`}
              className="rounded-md border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
            >
              {he.admin.pages.detail.previewLink}
            </Link>
          ) : null}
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
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <PublishPageButton pageId={page.id} currentStatus={page.status} />
        <DuplicatePageButton pageId={page.id} />
        <ArchivePageButton pageId={page.id} currentStatus={page.status} />
      </div>

      <StructuredLayoutEditor pageId={page.id} initialLayout={normalizedLayout} />

      <GridVisualEditor pageId={page.id} initialLayout={normalizedLayout} />

      <section className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-zinc-950">
          {he.admin.pages.detail.sections.seo}
        </h2>
        <dl className="mt-4 grid gap-4 md:grid-cols-2">
          <DetailField
            label={he.admin.pages.detail.fields.seoTitle}
            value={page.seo_title}
          />
          <DetailField
            label={he.admin.pages.detail.fields.seoDescription}
            value={page.seo_description}
          />
        </dl>
      </section>

      <section className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-zinc-950">
          {he.admin.pages.detail.sections.content}
        </h2>
        <dl className="mt-4">
          <DetailField
            label={he.admin.pages.detail.fields.description}
            value={page.description}
          />
        </dl>
      </section>

      <section className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
        <div>
          <h2 className="text-lg font-semibold text-zinc-950">
            {he.admin.pages.detail.sections.visualPreview}
          </h2>
          <p className="mt-2 text-sm leading-6 text-zinc-600">
            {he.admin.pages.detail.visualPreviewNote}
          </p>
        </div>
        <div className="mt-4 overflow-hidden rounded-lg border border-zinc-200 bg-white">
          <GridPageRenderer layout={normalizedLayout} />
        </div>
      </section>

      <JsonBlock
        label={he.admin.pages.detail.sections.layoutJson}
        value={normalizedLayout}
      />
      <JsonBlock
        label={he.admin.pages.detail.sections.settingsJson}
        value={page.settings}
      />
    </div>
  );
}
