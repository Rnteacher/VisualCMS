export const dynamic = "force-dynamic";

/**
 * /admin/site-layout — Site layout assignment management.
 *
 * Shows:
 *   1. Current header/footer assignments (active + inactive).
 *   2. Available reusable components.
 *   3. Create assignment form.
 *
 * Protected by `/admin/**` proxy middleware.
 * Server-rendered (force-dynamic).
 *
 * Phase X6: admin UI for site layout slot assignments.
 * No schema changes, no packages, no RGL changes, no renderer changes.
 */

import Link from "next/link";
import {
  listSiteLayoutAssignments,
} from "@/lib/cms/site-layout-assignments";
import { listReusableComponents } from "@/lib/cms/reusable-components";
import { DeactivateAssignmentButton } from "@/components/admin/site-layout/DeactivateAssignmentButton";
import { CreateAssignmentForm } from "@/components/admin/site-layout/CreateAssignmentForm";
import { he } from "@/lib/i18n/he";

const SITE_SLUG = "local-site";
const t = he.admin.siteLayout;

function scopeTargetLabel(
  scope: string,
  pageId?: string,
  routeBase?: string,
  contentTypeId?: string,
): string {
  if (scope === "all") return t.scopeAllLabel;
  if (scope === "page" && pageId) return pageId.slice(0, 8) + "…";
  if (scope === "route_base" && routeBase) return `/${routeBase}/*`;
  if (scope === "content_type" && contentTypeId) return contentTypeId.slice(0, 8) + "…";
  return t.noTarget;
}

export default async function SiteLayoutAdminPage() {
  const [assignmentsResult, componentsResult] = await Promise.all([
    listSiteLayoutAssignments({ siteSlug: SITE_SLUG, includeInactive: true }),
    listReusableComponents({
      siteSlug: SITE_SLUG,
      status: "published",
      includeArchived: false,
    }),
  ]);

  const assignments =
    assignmentsResult.ok ? assignmentsResult.assignments : [];
  const components =
    componentsResult.ok ? componentsResult.components : [];
  const activeGlobalAssignments = assignments.filter(
    (assignment) => assignment.isActive && assignment.scope === "all",
  );

  return (
    <main dir="rtl" className="mx-auto max-w-5xl px-6 py-10 space-y-12">
      {/* Page header */}
      <div>
        <div className="flex items-center gap-3 mb-1">
          <Link
            href="/admin"
            className="text-sm text-neutral-500 hover:text-neutral-800 transition-colors"
          >
            {he.admin.components.editor.backToAdmin}
          </Link>
          <span className="text-neutral-300">/</span>
          <span className="text-sm text-neutral-800">{t.pageTitle}</span>
        </div>
        <h1 className="text-2xl font-bold text-neutral-900 mb-2">
          {t.pageTitle}
        </h1>
        <p className="text-sm text-neutral-600 max-w-2xl">{t.pageDescription}</p>
      </div>

      {/* Overview */}
      <section className="rounded border border-neutral-200 bg-white p-5">
        <h2 className="text-lg font-semibold text-neutral-800 mb-2">
          {t.overviewTitle}
        </h2>
        <p className="text-sm leading-6 text-neutral-600">
          {t.overviewDescription}
        </p>
        <p className="mt-2 text-sm leading-6 text-neutral-600">
          {t.overviewScopeAllNote}
        </p>
        <p className="mt-2 text-sm leading-6 text-neutral-500">
          {t.overviewScratchNote}
        </p>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {(["header", "footer"] as const).map((slot) => {
            const assignment = activeGlobalAssignments.find(
              (item) => item.slot === slot,
            );
            const component = assignment
              ? components.find((c) => c.id === assignment.componentId)
              : null;
            return (
              <div
                key={slot}
                className="rounded border border-neutral-200 bg-neutral-50 p-3"
              >
                <p className="text-sm font-semibold text-neutral-800">
                  {slot === "header" ? t.activeHeaderLabel : t.activeFooterLabel}
                </p>
                {assignment ? (
                  <div className="mt-1 text-xs leading-5 text-neutral-600">
                    {component ? (
                      <Link
                        href={`/admin/components/${assignment.componentId}?from=site-layout`}
                        className="font-medium text-indigo-600 hover:underline"
                      >
                        {component.name}
                      </Link>
                    ) : (
                      <span dir="ltr" className="font-mono">
                        {assignment.componentId}
                      </span>
                    )}
                    <p>
                      {t.colPriority}: {assignment.priority} / {t.colStatus}:{" "}
                      {t.statusActive}
                    </p>
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-neutral-500">
                    {t.activeGlobalEmpty}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Active assignments table */}
      <section>
        <h2 className="text-lg font-semibold text-neutral-800 mb-3">
          {t.assignmentsTitle}
        </h2>
        {assignments.length === 0 ? (
          <p className="text-sm text-neutral-500">{t.noAssignments}</p>
        ) : (
          <div className="overflow-x-auto rounded border border-neutral-200">
            <table className="w-full text-sm text-right">
              <thead className="bg-neutral-50 border-b border-neutral-200">
                <tr>
                  <th className="px-4 py-2 font-medium text-neutral-600">{t.colSlot}</th>
                  <th className="px-4 py-2 font-medium text-neutral-600">{t.colScope}</th>
                  <th className="px-4 py-2 font-medium text-neutral-600">{t.colTarget}</th>
                  <th className="px-4 py-2 font-medium text-neutral-600">{t.colComponent}</th>
                  <th className="px-4 py-2 font-medium text-neutral-600">{t.colPriority}</th>
                  <th className="px-4 py-2 font-medium text-neutral-600">{t.colStatus}</th>
                  <th className="px-4 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {assignments.map((a) => {
                  const comp = components.find((c) => c.id === a.componentId);
                  return (
                    <tr
                      key={a.id}
                      className={a.isActive ? "" : "opacity-50"}
                    >
                      <td className="px-4 py-2 font-mono text-xs">{a.slot}</td>
                      <td className="px-4 py-2 font-mono text-xs">{a.scope}</td>
                      <td className="px-4 py-2 text-xs text-neutral-500 font-mono">
                        {scopeTargetLabel(a.scope, a.pageId, a.routeBase, a.contentTypeId)}
                      </td>
                      <td className="px-4 py-2">
                        {comp ? (
                          <Link
                            href={`/admin/components/${a.componentId}?from=site-layout`}
                            className="text-indigo-600 hover:underline text-xs"
                          >
                            {comp.name}
                          </Link>
                        ) : (
                          <span className="text-xs text-neutral-400 font-mono">
                            {a.componentId.slice(0, 8)}…
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2 text-xs text-center">{a.priority}</td>
                      <td className="px-4 py-2 text-xs text-center">
                        <span
                          className={
                            a.isActive
                              ? "rounded-full bg-green-100 text-green-700 px-2 py-0.5 text-xs font-medium"
                              : "rounded-full bg-neutral-100 text-neutral-500 px-2 py-0.5 text-xs font-medium"
                          }
                        >
                          {a.isActive ? t.statusActive : t.statusInactive}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-left">
                        {a.isActive && (
                          <DeactivateAssignmentButton assignmentId={a.id} />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Reusable components list */}
      <section>
        <h2 className="text-lg font-semibold text-neutral-800 mb-3">
          {t.componentListTitle}
        </h2>
        {components.length === 0 ? (
          <p className="text-sm text-neutral-500">{t.noComponents}</p>
        ) : (
          <div className="overflow-x-auto rounded border border-neutral-200">
            <table className="w-full text-sm text-right">
              <thead className="bg-neutral-50 border-b border-neutral-200">
                <tr>
                  <th className="px-4 py-2 font-medium text-neutral-600">
                    {t.componentNameHeader}
                  </th>
                  <th className="px-4 py-2 font-medium text-neutral-600">{t.categoryLabel}</th>
                  <th className="px-4 py-2 font-medium text-neutral-600">{t.colStatus}</th>
                  <th className="px-4 py-2 font-medium text-neutral-600">{t.versionLabel}</th>
                  <th className="px-4 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {components.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-2 font-medium text-neutral-900">{c.name}</td>
                    <td className="px-4 py-2 text-xs text-neutral-500 font-mono">{c.category}</td>
                    <td className="px-4 py-2 text-xs text-center">
                      <span className="rounded-full bg-green-100 text-green-700 px-2 py-0.5 text-xs font-medium">
                        {c.status}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-xs text-center">{c.version}</td>
                    <td className="px-4 py-2 text-left">
                      <Link
                        href={`/admin/components/${c.id}?from=site-layout`}
                        className="text-indigo-600 hover:underline text-xs"
                      >
                        {t.openEditorLink}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Create assignment form */}
      <section>
        <h2 className="text-lg font-semibold text-neutral-800 mb-3">
          {t.createTitle}
        </h2>
        <div className="max-w-lg">
          <CreateAssignmentForm components={components} />
        </div>
      </section>
    </main>
  );
}
