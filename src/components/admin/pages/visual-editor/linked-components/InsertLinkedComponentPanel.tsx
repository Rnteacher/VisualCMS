"use client";

/**
 * InsertLinkedComponentPanel - Phase X8H.1-Fix-2
 *
 * Fetches PUBLISHED reusable components via GET /admin/components/list and
 * renders a 2-column grid of draggable tiles matching the widget palette.
 *
 * Insertion:
 *   Each component is a draggable tile. Dragging it onto a section in the canvas
 *   creates a `componentInstance` widget referencing the component (handled by
 *   GridVisualSectionEditor's drop handler). Clicking the tile acts as a
 *   secondary insert fallback for keyboard accessibility.
 *
 * Visually:
 *   - No quick-add button or visible footer action remains.
 *   - No numeric section/widget counters are rendered.
 *   - Every tile renders a visible CSS-only schematic miniature.
 */

import { useEffect, useState } from "react";
import { he } from "@/lib/i18n/he";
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
  /** Called with the chosen component's id + name so the caller can add a
   * componentInstance widget referencing it. */
  onInsertComponent: (componentId: string, name: string) => void | Promise<void>;
};

const t = he.admin.pages.detail.fullScreenEditor.linkedComponent;

export function InsertLinkedComponentPanel({
  onInsertComponent,
}: InsertLinkedComponentPanelProps) {
  const [loadStatus, setLoadStatus] = useState<LoadStatus>("loading");
  const [components, setComponents] = useState<LinkedComponentSummary[]>([]);
  const [insertingId, setInsertingId] = useState<string | null>(null);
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

  async function handleInsert(component: LinkedComponentSummary) {
    if (insertingId !== null) return;
    setInsertingId(component.id);
    try {
      await onInsertComponent(component.id, component.name);
    } finally {
      setInsertingId(null);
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
        {components.map((component) => (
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
            onClick={() => void handleInsert(component)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                void handleInsert(component);
              }
            }}
            tabIndex={0}
            role="button"
            aria-disabled={insertingId !== null}
            aria-label={`${t.dragToInsertAria}: ${component.name}`}
            className="group relative flex cursor-grab select-none flex-col items-center gap-1.5 rounded-lg border border-gray-200 bg-gray-50 px-3 py-3.5 text-center transition-all active:cursor-grabbing hover:border-indigo-300 hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-400"
          >
            <div
              className="relative flex h-16 w-full flex-col justify-center overflow-hidden rounded border border-slate-300 bg-slate-100 p-1.5 transition-colors"
              aria-hidden="true"
            >
              {renderSchematicPreview(component.firstWidgetTypes)}
            </div>

            <div className="w-full text-center">
              <p className="truncate text-[11.5px] font-medium leading-tight text-slate-700 group-hover:text-indigo-700">
                {insertingId === component.id ? t.inserting : component.name}
              </p>
              <p className="mt-0.5 truncate text-[9.5px] leading-normal text-slate-400 group-hover:text-indigo-500/60">
                {component.category} | {t.versionLabel} {component.version}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="pt-2 text-right">
        {refreshButton}
      </div>
    </div>
  );
}
