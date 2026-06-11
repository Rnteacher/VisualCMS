"use client";

/**
 * DesignUnitPublishPanel — Phase X7I
 *
 * Minimal status + publish panel for a reusable-component-backed design unit
 * that is not assigned, i.e. Hero / CTA / source-only Card. It is intentionally
 * NOT the Header/Footer assignment panel: these units have no site-layout
 * assignment, so this panel only shows lifecycle status and an explicit publish
 * action.
 *
 * Publishing only flips the component status to "published" (via the shared
 * publish route). It never creates assignments and never touches pages.layout.
 * Hero/CTA appear in the page editor's linked-components panel after publish.
 * Card remains source-only in X7N-D and is filtered out until linked Card
 * insertion into CardsGrid is explicitly enabled later.
 */

import { useEffect, useState } from "react";
import type { ReusableComponentStatus } from "@/lib/content-engine/reusable-component-db-types";
import { he } from "@/lib/i18n/he";

type PublishState = "idle" | "publishing" | "published" | "error";

export function DesignUnitPublishPanel({
  componentId,
  status,
  kind = "hero",
  onStatusChange,
}: {
  componentId: string;
  status: string;
  kind?: "hero" | "cta" | "card";
  onStatusChange?: (status: string) => void;
}) {
  const t =
    kind === "card"
      ? he.admin.designUnits.cardSettings
      : kind === "cta"
      ? he.admin.designUnits.ctaSettings
      : he.admin.designUnits.heroSettings;
  const [currentStatus, setCurrentStatus] = useState(status);
  const [publishState, setPublishState] = useState<PublishState>("idle");
  const [publishError, setPublishError] = useState<string | null>(null);

  useEffect(() => {
    setCurrentStatus(status);
  }, [status]);

  const isArchived = currentStatus === "archived";
  const isPublished = currentStatus === "published";

  async function handlePublish() {
    if (isArchived || isPublished) return;
    setPublishState("publishing");
    setPublishError(null);
    try {
      const response = await fetch(
        `/admin/components/${encodeURIComponent(componentId)}/publish`,
        { method: "POST" },
      );
      const json = (await response.json()) as {
        ok?: boolean;
        component?: { status?: ReusableComponentStatus };
        error?: string;
      };
      if (!response.ok || !json.ok || !json.component?.status) {
        setPublishState("error");
        setPublishError(t.publishFailed);
        return;
      }
      setCurrentStatus(json.component.status);
      onStatusChange?.(json.component.status);
      setPublishState("published");
    } catch {
      setPublishState("error");
      setPublishError(t.errorNetwork);
    }
  }

  return (
    <section className="space-y-3 rounded-lg border border-violet-100 bg-violet-50/40 p-3">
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
              className="shrink-0 rounded-md bg-violet-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {publishState === "publishing"
                ? t.publishing
                : publishState === "error"
                  ? t.publishFailed
                  : t.publishButton}
            </button>
          ) : null}
        </div>
        <p
          className={`mt-2 text-[11px] leading-5 ${
            isPublished
              ? "text-violet-700"
              : isArchived
                ? "text-red-600"
                : "text-amber-700"
          }`}
        >
          {isPublished
            ? t.publishedCanInsert
            : isArchived
              ? t.archivedCannotPublish
              : t.draftExplanation}
        </p>
        {publishError ? (
          <p className="mt-1 text-[11px] leading-5 text-red-600">
            {publishError}
          </p>
        ) : null}
      </div>
    </section>
  );
}

function statusLabel(status: string): string {
  const labels = he.admin.designUnits.statusLabels;
  if (status === "draft") return labels.draft;
  if (status === "published") return labels.published;
  if (status === "archived") return labels.archived;
  return status;
}
