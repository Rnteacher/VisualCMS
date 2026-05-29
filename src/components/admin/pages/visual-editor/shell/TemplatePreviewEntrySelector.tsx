"use client";

/**
 * TemplatePreviewEntrySelector — Phase 6T
 *
 * Compact entry selector rendered in the EditorTopBar when the current page
 * is assigned as an active single content template.
 *
 * Selecting an entry calls `onEntryChange`, which updates the shared
 * ActiveEntryContext in VisualPageEditorShell — the same context used by all
 * widget binding panels on the page.
 *
 * Receives all data as props; no fetching, no local state beyond the select
 * value mirror. Does NOT set layout dirty state, save draft, or mutate layout.
 *
 * All display strings come from he.ts — no Hebrew hard-coded here.
 */

import { he } from "@/lib/i18n/he";

const tPreview = he.admin.pages.detail.fullScreenEditor.templatePreview;

export type TemplateEntryOption = {
  id: string;
  slug: string | null;
  title: string;
};

export type TemplatePreviewLoadStatus =
  | "loading"
  | "ready"
  | "error"
  | "none";

type Props = {
  /** "loading" | "ready" | "error" | "none". None = page is not a template. */
  loadStatus: TemplatePreviewLoadStatus;
  /** Available entries for the template's content type. */
  entries: TemplateEntryOption[];
  /** Currently selected entry id (from ActiveEntryContext). */
  selectedEntryId: string | null;
  /** Called when the user selects an entry (or the placeholder → null). */
  onEntryChange: (entryId: string | null) => void;
};

export function TemplatePreviewEntrySelector({
  loadStatus,
  entries,
  selectedEntryId,
  onEntryChange,
}: Props) {
  // Render nothing if the page is not assigned as a template.
  if (loadStatus === "none") return null;

  if (loadStatus === "loading") {
    return (
      <span className="shrink-0 text-[11px] text-slate-400">
        {tPreview.loadingPreviewEntries}
      </span>
    );
  }

  if (loadStatus === "error") {
    return (
      <span className="shrink-0 text-[11px] text-red-400">
        {tPreview.failedToLoadPreviewEntries}
      </span>
    );
  }

  // loadStatus === "ready"
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <span className="shrink-0 text-[11px] font-medium text-slate-500">
        {tPreview.previewEntry}:
      </span>
      <select
        value={selectedEntryId ?? ""}
        onChange={(e) => {
          const v = e.target.value;
          onEntryChange(v === "" ? null : v);
        }}
        disabled={entries.length === 0}
        className="h-7 max-w-[140px] rounded border border-gray-200 bg-gray-50 px-1.5 py-0 text-[11.5px] text-slate-700 outline-none transition-colors focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
        dir="rtl"
      >
        <option value="">
          {entries.length === 0
            ? tPreview.noPreviewEntries
            : tPreview.choosePreviewEntry}
        </option>
        {entries.map((entry) => (
          <option key={entry.id} value={entry.id}>
            {entry.title}
            {entry.slug ? ` (${entry.slug})` : ""}
          </option>
        ))}
      </select>
    </div>
  );
}
