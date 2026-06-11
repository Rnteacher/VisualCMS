"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReusableComponentStatus } from "@/lib/content-engine/reusable-component-db-types";
import { DEFAULT_HEADER_ASSIGNMENT_PRIORITY } from "@/lib/grid-cms/header-assignment-rules";
import { canAssignHeader } from "@/lib/grid-cms/header-lifecycle-rules";
import { he } from "@/lib/i18n/he";

type AssignmentScope = "all" | "page";

type Assignment = {
  id: string;
  scope: AssignmentScope | "route_base" | "content_type";
  pageId?: string;
  routeBase?: string;
  contentTypeId?: string;
  priority: number;
  isActive: boolean;
  createdAt: string;
};

type PageOption = {
  id: string;
  title: string;
  slug: string;
  status: string;
};

type FetchState =
  | { phase: "loading" }
  | { phase: "error"; message: string }
  | { phase: "ready"; assignments: Assignment[]; pages: PageOption[] };

type SaveState = "idle" | "saving" | "saved" | "error";
type PublishState = "idle" | "publishing" | "published" | "error";

export function DesignUnitAssignmentPanel({
  componentId,
  status,
  category,
  onStatusChange,
}: {
  componentId: string;
  status: string;
  category: "header" | "footer";
  onStatusChange?: (status: string) => void;
}) {
  const [currentStatus, setCurrentStatus] = useState(status);
  const [fetchState, setFetchState] = useState<FetchState>({
    phase: "loading",
  });
  const [scope, setScope] = useState<AssignmentScope>("page");
  const [pageId, setPageId] = useState("");
  const [priority, setPriority] = useState(String(DEFAULT_HEADER_ASSIGNMENT_PRIORITY));
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [publishState, setPublishState] = useState<PublishState>("idle");
  const [publishError, setPublishError] = useState<string | null>(null);
  const [deactivatingId, setDeactivatingId] = useState<string | null>(null);

  const t = category === "header"
    ? he.admin.designUnits.headerAssignments
    : (he.admin.designUnits as any).footerAssignments;

  const isArchived = currentStatus === "archived";
  const isPublished = canAssignHeader({
    status: currentStatus,
    isArchived,
  });
  const endpoint = `/admin/components/${encodeURIComponent(componentId)}/assignments`;

  async function load() {
    setFetchState({ phase: "loading" });
    try {
      const response = await fetch(endpoint);
      const json = (await response.json()) as {
        ok?: boolean;
        component?: {
          status?: string;
        };
        assignments?: Assignment[];
        pages?: PageOption[];
        error?: string;
      };
      if (!response.ok || !json.ok) {
        setFetchState({
          phase: "error",
          message: mapError(json.error),
        });
        return;
      }
      if (typeof json.component?.status === "string") {
        setCurrentStatus(json.component.status);
        onStatusChange?.(json.component.status);
      }
      const pages = json.pages ?? [];
      setFetchState({
        phase: "ready",
        assignments: json.assignments ?? [],
        pages,
      });
      setPageId((current) => current || pages[0]?.id || "");
    } catch {
      setFetchState({ phase: "error", message: t.errorNetwork });
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [componentId]);

  useEffect(() => {
    setCurrentStatus(status);
  }, [status]);

  const pagesById = useMemo(() => {
    if (fetchState.phase !== "ready") return new Map<string, PageOption>();
    return new Map(fetchState.pages.map((page) => [page.id, page]));
  }, [fetchState]);

  async function handleCreate() {
    if (!isPublished) return;
    setSaveState("saving");
    setSaveError(null);

    const numericPriority = Number(priority);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scope,
          pageId: scope === "page" ? pageId : undefined,
          priority: Number.isInteger(numericPriority)
            ? numericPriority
            : DEFAULT_HEADER_ASSIGNMENT_PRIORITY,
        }),
      });
      const json = (await response.json()) as {
        ok?: boolean;
        error?: string;
      };
      if (!response.ok || !json.ok) {
        setSaveState("error");
        setSaveError(mapError(json.error));
        return;
      }
      setSaveState("saved");
      await load();
    } catch {
      setSaveState("error");
      setSaveError(t.errorNetwork);
    }
  }

  async function handlePublish() {
    if (isArchived) return;
    setPublishState("publishing");
    setPublishError(null);
    try {
      const response = await fetch(
        `/admin/components/${encodeURIComponent(componentId)}/publish`,
        { method: "POST" },
      );
      const json = (await response.json()) as {
        ok?: boolean;
        component?: {
          status?: ReusableComponentStatus;
          version?: number;
        };
        error?: string;
      };
      if (!response.ok || !json.ok || !json.component?.status) {
        setPublishState("error");
        setPublishError(mapError(json.error));
        return;
      }
      setCurrentStatus(json.component.status);
      onStatusChange?.(json.component.status);
      setPublishState("published");
      await load();
    } catch {
      setPublishState("error");
      setPublishError(t.errorNetwork);
    }
  }

  async function handleDeactivate(assignmentId: string) {
    setDeactivatingId(assignmentId);
    try {
      const response = await fetch(`${endpoint}/${assignmentId}/deactivate`, {
        method: "POST",
      });
      const json = (await response.json()) as {
        ok?: boolean;
        error?: string;
      };
      if (!response.ok || !json.ok) {
        setSaveError(mapError(json.error));
        return;
      }
      await load();
    } catch {
      setSaveError(t.errorNetwork);
    } finally {
      setDeactivatingId(null);
    }
  }

  const hasPages =
    fetchState.phase === "ready" && fetchState.pages.length > 0;
  const createDisabled =
    !isPublished ||
    saveState === "saving" ||
    fetchState.phase !== "ready" ||
    (scope === "page" && !pageId);
  const saveLabel =
    saveState === "saving"
      ? t.saving
      : saveState === "saved"
        ? t.saved
        : saveState === "error"
          ? t.saveFailed
          : t.createButton;

  function mapError(error?: string): string {
    switch (error) {
      case "header_not_published":
      case "footer_not_published":
        return t.errorNotPublished;
      case "header_archived":
      case "footer_archived":
        return t.errorArchived;
      case "not_a_header":
      case "not_a_footer":
        return t.errorNotHeader || (t as any).errorNotFooter;
      case "invalid_scope":
        return t.errorInvalidScope;
      case "invalid_priority":
        return t.errorInvalidPriority;
      case "invalid_target":
        return t.errorInvalidTarget;
      case "assignment_not_found":
        return t.errorAssignmentNotFound;
      default:
        return t.errorUnknown;
    }
  }

  return (
    <section className="space-y-3 rounded-lg border border-emerald-100 bg-emerald-50/40 p-3">
      <div>
        <p className="text-[12px] font-bold text-slate-900">{t.title}</p>
        <p className="mt-1 text-[10.5px] leading-4 text-slate-500">
          {t.description}
        </p>
      </div>

      <div className="rounded-md border border-slate-200 bg-white px-2.5 py-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold text-slate-500">
              {t.statusLabel}
            </p>
            <p className="mt-0.5 text-[12px] font-bold text-slate-900">
              {statusLabel(currentStatus)}
            </p>
          </div>
          {!isPublished && !isArchived ? (
            <button
              type="button"
              onClick={handlePublish}
              disabled={publishState === "publishing"}
              className="shrink-0 rounded-md bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {publishState === "publishing"
                ? t.publishing
                : publishState === "published"
                  ? t.publishedSuccess
                  : publishState === "error"
                    ? t.publishFailed
                  : t.publishButton}
            </button>
          ) : null}
        </div>
        <p
          className={`mt-2 text-[11px] leading-5 ${
            isPublished
              ? "text-emerald-700"
              : isArchived
                ? "text-red-600"
                : "text-amber-700"
          }`}
        >
          {isPublished
            ? t.publishedCanAssign
            : isArchived
              ? t.archivedCannotAssign
              : t.draftExplanation}
        </p>
        {publishError ? (
          <p className="mt-1 text-[11px] leading-5 text-red-600">
            {publishError}
          </p>
        ) : null}
      </div>

      {fetchState.phase === "loading" ? (
        <p className="text-[11.5px] text-slate-400">{t.loading}</p>
      ) : fetchState.phase === "error" ? (
        <p className="text-[11.5px] text-red-600">{fetchState.message}</p>
      ) : (
        <>
          <div className="space-y-2">
            <p className="text-[11.5px] font-semibold text-slate-700">
              {t.activeTitle}
            </p>
            {fetchState.assignments.length === 0 ? (
              <p className="rounded-md border border-dashed border-slate-200 bg-white/70 px-2.5 py-2 text-[11px] text-slate-400">
                {t.noAssignments}
              </p>
            ) : (
              <ul className="space-y-2">
                {fetchState.assignments.map((assignment) => (
                  <li
                    key={assignment.id}
                    className="rounded-md border border-slate-200 bg-white px-2.5 py-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11.5px] font-semibold text-slate-800">
                          {scopeLabel(assignment, pagesById, t)}
                        </p>
                        <p className="mt-0.5 text-[10.5px] text-slate-400">
                          {t.priorityLabel}: {assignment.priority}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeactivate(assignment.id)}
                        disabled={deactivatingId === assignment.id}
                        className="shrink-0 rounded-md border border-red-200 bg-white px-2 py-1 text-[10.5px] font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {deactivatingId === assignment.id
                          ? t.deactivating
                          : t.deactivateButton}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {isPublished ? (
            <div className="space-y-2 border-t border-emerald-100 pt-3">
              <p className="text-[11.5px] font-semibold text-slate-700">
                {t.createTitle}
              </p>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-slate-500">
                  {t.slotLabel}
                </span>
                <input
                  value={category === "header" ? t.slotHeader : (t as any).slotFooter}
                  readOnly
                  className={inputClass}
                  dir="ltr"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-slate-500">
                  {t.scopeLabel}
                </span>
                <select
                  value={scope}
                  onChange={(event) => {
                    setScope(event.target.value as AssignmentScope);
                    setSaveState("idle");
                    setSaveError(null);
                  }}
                  className={inputClass}
                >
                  <option value="page">{t.scopePage}</option>
                  <option value="all">{t.scopeAll}</option>
                </select>
              </label>

              {scope === "page" ? (
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium text-slate-500">
                    {t.pageLabel}
                  </span>
                  <select
                    value={pageId}
                    onChange={(event) => {
                       setPageId(event.target.value);
                       setSaveState("idle");
                       setSaveError(null);
                    }}
                    disabled={!hasPages}
                    className={inputClass}
                  >
                    {fetchState.pages.map((page) => (
                      <option key={page.id} value={page.id}>
                        {page.title} /{page.slug}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <p className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] leading-5 text-amber-700">
                  {t.allScopeWarning}
                </p>
              )}

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-slate-500">
                  {t.priorityLabel}
                </span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={priority}
                  onChange={(event) => {
                    setPriority(event.target.value);
                    setSaveState("idle");
                    setSaveError(null);
                  }}
                  className={inputClass}
                  dir="ltr"
                />
              </label>

              {saveError ? (
                <p className="text-[11px] leading-5 text-red-600">
                  {saveError}
                </p>
              ) : null}

              <button
                type="button"
                onClick={handleCreate}
                disabled={createDisabled}
                className="w-full rounded-md bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saveLabel}
              </button>
            </div>
          ) : (
            <p className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] leading-5 text-amber-700">
              {isArchived ? t.archivedCannotAssign : t.publishRequired}
            </p>
          )}
        </>
      )}
    </section>
  );
}

const inputClass =
  "w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-[12px] text-slate-900 outline-none transition-colors focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400";

function scopeLabel(
  assignment: Assignment,
  pagesById: Map<string, PageOption>,
  t: any,
): string {
  if (assignment.scope === "all") return t.targetAll;
  if (assignment.scope === "page" && assignment.pageId) {
    const page = pagesById.get(assignment.pageId);
    return page ? `${t.targetPage}: ${page.title} /${page.slug}` : t.targetPage;
  }
  if (assignment.scope === "route_base" && assignment.routeBase) {
    return `${t.targetRouteBase}: ${assignment.routeBase}`;
  }
  if (assignment.scope === "content_type" && assignment.contentTypeId) {
    return `${t.targetContentType}: ${assignment.contentTypeId}`;
  }
  return t.targetUnknown;
}

function statusLabel(status: string): string {
  if (status === "draft") return he.admin.designUnits.statusLabels.draft;
  if (status === "published") return he.admin.designUnits.statusLabels.published;
  if (status === "archived") return he.admin.designUnits.statusLabels.archived;
  return status;
}
