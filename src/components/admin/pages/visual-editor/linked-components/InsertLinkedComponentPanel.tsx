"use client";

/**
 * InsertLinkedComponentPanel — "My Elements" unified insert (Phase L1)
 *
 * Fetches PUBLISHED reusable components via GET /admin/components/list and
 * renders a 2-column grid of tiles. Each tile offers a capability-gated choice
 * (the L1 unified insert flow), both routed through the pure `resolveUnitDrop`:
 *
 *   - 🔗 **link** (global): insert a sealed `componentInstance` referencing the
 *     source. Only shown for page-linkable categories; edits live at the source
 *     and propagate to every instance. (Existing `onInsertComponent` path.)
 *   - 📄 **copy** (local): fetch the component's resolved sections, clone them
 *     with fresh ids, and insert as editable content decoupled from the source.
 *     (Existing `onInsertSections` path.)
 *
 * Dragging a tile carries the link payload (the existing canvas drop behaviour);
 * the copy action is click-only because it must resolve the source document.
 *
 * All display strings come from he.ts — no Hebrew is hard-coded here.
 */

import { useEffect, useState } from "react";
import { he } from "@/lib/i18n/he";
import type { GridSection } from "@/lib/grid-cms/schema";
import {
  getUnitDropCapabilities,
  resolveUnitDrop,
} from "@/lib/grid-cms/editor-unit-drop";
import { getLinkedComponentPreviewVariant } from "./linked-component-preview";

type LinkedComponentSummary = {
  id: string;
  name: string;
  category: string;
  status: string;
  version: number;
  firstWidgetTypes?: string[];
};

type LoadStatus = "loading" | "ready" | "error";

/**
 * DnD payload key for dragging a reusable component tile onto a section.
 * Must match the key read by GridVisualSectionEditor's drop handler.
 * The transferred value is JSON: { id, name }.
 */
const DND_LINKED_COMPONENT_KEY = "application/x-linked-component";

export type InsertLinkedComponentPanelProps = {
  /** Called with the chosen component's id + name to insert a sealed
   * componentInstance (global "link"). */
  onInsertComponent: (componentId: string, name: string) => void | Promise<void>;
  /** Called with freshly-cloned sections to insert an editable "copy" (local). */
  onInsertSections?: (sections: GridSection[]) => void;
};

const t = he.admin.pages.detail.fullScreenEditor.linkedComponent;

export function InsertLinkedComponentPanel({
  onInsertComponent,
  onInsertSections,
}: InsertLinkedComponentPanelProps) {
  const [loadStatus, setLoadStatus] = useState<LoadStatus>("loading");
  const [components, setComponents] = useState<LinkedComponentSummary[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorId, setErrorId] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function fetchComponents() {
      setLoadStatus("loading");
      try {
        const response = await fetch("/admin/components/list");
        const result = (await response.json()) as {
          ok?: boolean;
          components?: LinkedComponentSummary[];
        };
        if (cancelled) return;

        if (!response.ok || !result.ok) {
          setLoadStatus("error");
          return;
        }

        setComponents(result.components ?? []);
        setLoadStatus("ready");
      } catch {
        if (!cancelled) setLoadStatus("error");
      }
    }

    void fetchComponents();
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  async function handleLink(component: LinkedComponentSummary) {
    if (busyId !== null) return;
    setBusyId(component.id);
    setErrorId(null);
    try {
      await onInsertComponent(component.id, component.name);
    } finally {
      setBusyId(null);
    }
  }

  async function handleCopy(component: LinkedComponentSummary) {
    if (busyId !== null || !onInsertSections) return;
    setBusyId(component.id);
    setErrorId(null);
    try {
      // Resolve the source document, then clone it locally with fresh ids.
      const response = await fetch(`/admin/components/${component.id}/resolved`);
      const result = (await response.json()) as {
        ok?: boolean;
        component?: { layoutJson?: GridSection[] };
      };
      const sections = result?.component?.layoutJson;
      if (!response.ok || !result.ok || !Array.isArray(sections)) {
        setErrorId(component.id);
        return;
      }

      const dropped = resolveUnitDrop(
        {
          mode: "local",
          source: "component",
          category: component.category,
          documentSections: sections,
        },
        // Local clone needs no recursion graph — it is a copy, not a link.
        { hostKind: "page", scope: "top-level", graph: {} },
      );
      if (!dropped.ok || dropped.mode !== "local") {
        setErrorId(component.id);
        return;
      }
      onInsertSections(dropped.sections);
    } catch {
      setErrorId(component.id);
    } finally {
      setBusyId(null);
    }
  }

  function renderSchematicPreview(firstWidgetTypes?: string[]) {
    const variant = getLinkedComponentPreviewVariant(firstWidgetTypes);

    return (
      <div className="flex h-full w-full flex-col justify-between gap-1" aria-hidden="true">
        <div
          className={`h-1.5 rounded-full bg-slate-400 ${
            variant.heading === "hero"
              ? "w-full"
              : variant.heading === "heading"
                ? "w-4/5"
                : "w-2/3"
          }`}
        />

        <div className="flex flex-col gap-1">
          <div className="h-1 w-full rounded-full bg-slate-300" />
          <div className="h-1 w-5/6 rounded-full bg-slate-300/90" />
        </div>

        {variant.block === "image" ? (
          <div className="flex h-5 w-full items-center gap-1.5 rounded bg-slate-200/80 px-1">
            <div className="h-3.5 w-4 shrink-0 rounded-sm bg-slate-400/70" />
            <div className="h-1 flex-1 rounded-full bg-slate-300" />
          </div>
        ) : variant.block === "cards" ? (
          <div className="grid h-5 w-full grid-cols-3 gap-1">
            <div className="rounded-sm bg-slate-300" />
            <div className="rounded-sm bg-slate-300" />
            <div className="rounded-sm bg-slate-300" />
          </div>
        ) : (
          <div className="h-5 w-full rounded bg-slate-300/80" />
        )}

        {variant.showButtonPill ? (
          <div className="h-1.5 w-8 rounded-full bg-indigo-300" />
        ) : null}
      </div>
    );
  }

  const refreshButton = (
    <button
      type="button"
      onClick={() => setRefreshKey((k) => k + 1)}
      className="text-[11px] text-slate-400 underline-offset-2 hover:text-slate-600 hover:underline"
    >
      {t.refresh}
    </button>
  );

  if (loadStatus === "loading") {
    return <p className="py-2 text-[11.5px] text-slate-400">{t.loading}</p>;
  }

  if (loadStatus === "error") {
    return (
      <div className="space-y-2">
        <p className="text-[11.5px] text-red-500">{t.failedToLoad}</p>
        {refreshButton}
      </div>
    );
  }

  if (components.length === 0) {
    return (
      <div className="space-y-2 rounded-lg border border-dashed border-gray-200 bg-gray-50/50 p-4 text-center">
        <p className="text-[12px] font-semibold text-slate-700">{t.noComponents}</p>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
          {t.emptyStateExplanation}
        </p>
        <div className="mt-3">{refreshButton}</div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-[10.5px] leading-4 text-slate-400">{t.dragHint}</p>

      <div className="mt-1 grid grid-cols-2 gap-2">
        {components.map((component) => {
          const caps = getUnitDropCapabilities({
            source: "component",
            category: component.category,
          });
          const canCopy = caps.local && !!onInsertSections;
          const isBusy = busyId === component.id;
          const hasError = errorId === component.id;

          return (
            <div
              key={component.id}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData(
                  DND_LINKED_COMPONENT_KEY,
                  JSON.stringify({ id: component.id, name: component.name }),
                );
                e.dataTransfer.effectAllowed = "copy";
              }}
              aria-label={`${t.dragToInsertAria}: ${component.name}`}
              className="group relative flex select-none flex-col items-center gap-1.5 rounded-lg border border-gray-200 bg-gray-50 px-3 py-3 text-center transition-all hover:border-indigo-300 hover:bg-indigo-50"
            >
              <div
                className="relative flex h-14 w-full flex-col justify-center overflow-hidden rounded border border-slate-300 bg-slate-100 p-1.5"
                aria-hidden="true"
              >
                {renderSchematicPreview(component.firstWidgetTypes)}
              </div>

              <div className="w-full text-center">
                <p className="truncate text-[11.5px] font-medium leading-tight text-slate-700 group-hover:text-indigo-700">
                  {isBusy ? t.copying : component.name}
                </p>
                <p className="mt-0.5 truncate text-[9.5px] leading-normal text-slate-400">
                  {component.category} | {t.versionLabel} {component.version}
                </p>
              </div>

              {/* L1 mode choice — capability-gated */}
              <div className="mt-0.5 grid w-full grid-cols-2 gap-1">
                {caps.global ? (
                  <button
                    type="button"
                    title={t.linkTooltip}
                    disabled={busyId !== null}
                    onClick={() => void handleLink(component)}
                    className="flex items-center justify-center gap-1 rounded-md border border-indigo-200 bg-white px-1.5 py-1 text-[10.5px] font-medium text-indigo-700 transition-colors hover:border-indigo-400 hover:bg-indigo-50 disabled:opacity-50"
                  >
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.5 1.5" />
                      <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.5-1.5" />
                    </svg>
                    {t.actionLink}
                  </button>
                ) : null}
                {canCopy ? (
                  <button
                    type="button"
                    title={t.copyTooltip}
                    disabled={busyId !== null}
                    onClick={() => void handleCopy(component)}
                    className={`flex items-center justify-center gap-1 rounded-md border border-gray-200 bg-white px-1.5 py-1 text-[10.5px] font-medium text-slate-600 transition-colors hover:border-indigo-400 hover:bg-indigo-50 disabled:opacity-50 ${caps.global ? "" : "col-span-2"}`}
                  >
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <rect x="9" y="9" width="13" height="13" rx="2" />
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                    </svg>
                    {t.actionCopy}
                  </button>
                ) : null}
              </div>

              {hasError ? (
                <p className="text-[9.5px] leading-tight text-red-500">
                  {t.copyFailed}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="pt-2 text-right">{refreshButton}</div>
    </div>
  );
}
