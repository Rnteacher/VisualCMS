"use client";

/**
 * EditorTopBar — Phase 7C
 *
 * Light top toolbar matching the Claude Design "Studio Light" mockup.
 * Phase 7C adds: publish button with status feedback, page-settings toggle.
 *
 * All display strings come from he.ts — no Hebrew is hard-coded here.
 * Receives all state and callbacks as props; owns no local state.
 */

import type { BreakpointName } from "@/lib/grid-cms/schema";
import {
  ZOOM_DEFAULT,
  canZoomIn,
  canZoomOut,
  formatZoom,
  zoomIn,
  zoomOut,
} from "@/lib/grid-cms/editor-zoom";
import { he } from "@/lib/i18n/he";
import type { EditorZoom, PublishStatus, SaveStatus } from "../usePageEditorState";
import type { DesignUnitEditorKind } from "./design-unit-editor-context";
import {
  TemplatePreviewEntrySelector,
  type TemplateEntryOption,
  type TemplatePreviewLoadStatus,
} from "./TemplatePreviewEntrySelector";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const t = he.admin.pages.detail.fullScreenEditor;
const componentT = he.admin.components.editor;
const designUnitT = he.admin.designUnits;
const breakpointT = t.breakpointSwitcher;
const zoomT = he.admin.pages.detail.visualEditor.zoom;

const STATUS_CHIP: Record<"draft" | "published" | "archived", string> = {
  published: "border-emerald-200 bg-emerald-50 text-emerald-700",
  draft: "border-amber-200 bg-amber-50 text-amber-700",
  archived: "border-zinc-200 bg-zinc-100 text-zinc-600",
};

const NEUTRAL_CHIP = "border-indigo-200 bg-indigo-50 text-indigo-700";

function isKnownStatus(
  status: string,
): status is "draft" | "published" | "archived" {
  return status === "draft" || status === "published" || status === "archived";
}

// ---------------------------------------------------------------------------
// Inline SVG device icons
// ---------------------------------------------------------------------------

function DesktopIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <line x1="8" y1="21" x2="16" y2="21" />
      <line x1="12" y1="17" x2="12" y2="21" />
    </svg>
  );
}

function TabletIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="4" y="2" width="16" height="20" rx="2" />
      <circle cx="12" cy="18.5" r="0.75" fill="currentColor" stroke="none" />
    </svg>
  );
}

function MobileIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="7" y="2" width="10" height="20" rx="2" />
      <circle cx="12" cy="18.5" r="0.75" fill="currentColor" stroke="none" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

type Props = {
  /** Editing context (Phase X5.10). Drives labels and which controls render. */
  kind: DesignUnitEditorKind;
  title: string;
  status: string;
  activeBreakpoint: BreakpointName;
  zoom: EditorZoom;
  isDirty: boolean;
  saveStatus: SaveStatus;
  /** Specific save-failure message (e.g. CardsGrid linked-Card validation). */
  saveErrorMessage?: string | null;
  onBreakpointChange: (bp: BreakpointName) => void;
  onZoomChange: (zoom: EditorZoom) => void;
  onSave: () => void;
  onBack: () => void;
  /** Back button label (context-specific: page → settings, component → list/page). */
  backLabel: string;
  // ── Page-only controls. Each renders only when its prop is provided. ──────
  slug?: string;
  publishStatus?: PublishStatus;
  onPublish?: () => void;
  showPageSettings?: boolean;
  onTogglePageSettings?: () => void;
  // Phase 6T — template preview entry selector (page only)
  templatePreviewStatus?: TemplatePreviewLoadStatus;
  templatePreviewEntries?: TemplateEntryOption[];
  selectedPreviewEntryId?: string | null;
  onPreviewEntryChange?: (entryId: string | null) => void;
  // ── Component-only meta (e.g. category / version). ────────────────────────
  metaLabels?: Array<{ label: string; value: string }>;
  // ── Undo / redo (Phase E2). ───────────────────────────────────────────────
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function EditorTopBar({
  kind,
  title,
  status,
  activeBreakpoint,
  zoom,
  isDirty,
  saveStatus,
  saveErrorMessage,
  onBreakpointChange,
  onZoomChange,
  onSave,
  onBack,
  backLabel,
  slug,
  publishStatus,
  onPublish,
  showPageSettings,
  onTogglePageSettings,
  templatePreviewStatus,
  templatePreviewEntries,
  selectedPreviewEntryId,
  onPreviewEntryChange,
  metaLabels,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
}: Props) {
  const isPage = kind === "page";
  const isHeader = kind === "header";
  const isHero = kind === "hero";
  const isCta = kind === "cta";
  const isCard = kind === "card";

  // Save-status label — page and component use their own string sets. A
  // specific save-error message (X7N-E CardsGrid validation) overrides the
  // generic failure label when present.
  const saveLabel =
    saveStatus === "error" && saveErrorMessage
      ? saveErrorMessage
      : isPage
        ? saveStatus === "saving"
          ? t.saving
          : saveStatus === "error"
            ? isDirty
              ? t.saveFailedWhileDirty
              : t.saveFailed
            : isDirty
              ? t.unsavedChanges
              : t.autoSaved
        : saveStatus === "saving"
          ? componentT.saving
          : saveStatus === "error"
            ? componentT.saveFailed
            : isDirty
              ? componentT.dirty
              : componentT.clean;

  const statusChipClass = isKnownStatus(status)
    ? STATUS_CHIP[status]
    : NEUTRAL_CHIP;
  const statusLabel = isKnownStatus(status)
    ? he.admin.pages.statusLabels[status]
    : status;

  const saveLabelColor =
    saveStatus === "error"
      ? "text-red-600"
      : isDirty
        ? "text-amber-600"
        : "text-slate-400";

  const saveDotColor =
    saveStatus === "error"
      ? "bg-red-500"
      : isDirty
        ? "bg-amber-400"
        : "bg-emerald-500";

  const publishLabel =
    publishStatus === "publishing"
      ? t.publishing
      : publishStatus === "success"
        ? t.publishedSuccess
        : publishStatus === "error"
          ? t.publishFailed
          : t.publishButton;

  let saveButtonLabel: string = componentT.save;
  if (saveStatus === "saving") {
    saveButtonLabel = isPage ? t.saving : componentT.saving;
  } else if (isPage) {
    saveButtonLabel = t.saveDraft;
  } else if (isHeader) {
    saveButtonLabel = designUnitT.saveHeader;
  } else if (isHero) {
    saveButtonLabel = designUnitT.saveHero;
  } else if (isCta) {
    saveButtonLabel = designUnitT.saveCta;
  } else if (isCard) {
    saveButtonLabel = designUnitT.saveCard;
  }

  const publishBtnClass =
    publishStatus === "success"
      ? "bg-emerald-600 hover:bg-emerald-500"
      : publishStatus === "error"
        ? "bg-red-600 hover:bg-red-500"
        : "bg-violet-600 hover:bg-violet-500";

  function handleZoomDown() {
    onZoomChange(zoomOut(zoom));
  }

  function handleZoomUp() {
    onZoomChange(zoomIn(zoom));
  }

  function handleZoomReset() {
    onZoomChange(ZOOM_DEFAULT);
  }

  return (
    <header className="flex min-h-[52px] shrink-0 items-center gap-2 border-b border-gray-200 bg-white px-3">
      {/* ── Left group: logo + title + undo/redo ─────────────────────── */}
      <div className="flex shrink-0 items-center gap-2 border-e border-gray-200 pe-3">
        {/* Logo mark */}
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
          V
        </div>

        {/* Title + status + save info */}
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="max-w-[120px] truncate text-sm font-semibold text-slate-900">
              {title}
            </span>
            <span
              className={`inline-flex shrink-0 rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${statusChipClass}`}
            >
              {statusLabel}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${saveDotColor}`}
            />
            <span className={`text-[10.5px] ${saveLabelColor}`}>
              {saveLabel}
            </span>
          </div>
        </div>
      </div>

      {/* Back button */}
      <button
        type="button"
        onClick={onBack}
        className="shrink-0 rounded border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-gray-50"
      >
        {backLabel}
      </button>

      {/* Context meta labels (component category / version) */}
      {metaLabels && metaLabels.length > 0 ? (
        <div className="flex shrink-0 items-center gap-2 text-[11px] text-slate-500">
          {metaLabels.map((meta) => (
            <span key={meta.label}>
              {meta.label}: {meta.value}
            </span>
          ))}
        </div>
      ) : null}

      {/* Undo / Redo (Phase E2) */}
      <div className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          disabled={!canUndo}
          onClick={onUndo}
          title={t.undoAction}
          aria-label={t.undoAction}
          className="flex h-7 w-7 items-center justify-center rounded text-slate-600 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:text-slate-400 disabled:opacity-40 disabled:hover:bg-transparent"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M9 14 4 9l5-5" />
            <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
          </svg>
        </button>
        <button
          type="button"
          disabled={!canRedo}
          onClick={onRedo}
          title={t.redoAction}
          aria-label={t.redoAction}
          className="flex h-7 w-7 items-center justify-center rounded text-slate-600 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:text-slate-400 disabled:opacity-40 disabled:hover:bg-transparent"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="m15 14 5-5-5-5" />
            <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
          </svg>
        </button>
      </div>

      {/* ── Center: flex spacer + device switcher + flex spacer ──────── */}
      <div className="flex-1" />

      <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-gray-200 bg-gray-100 p-1">
        {(
          [
            { id: "desktop" as const, Icon: DesktopIcon },
            { id: "tablet" as const, Icon: TabletIcon },
            { id: "mobile" as const, Icon: MobileIcon },
          ] as const
        ).map(({ id, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => onBreakpointChange(id)}
            title={breakpointT[id]}
            aria-label={breakpointT[id]}
            className={`flex h-7 w-9 items-center justify-center rounded-md transition-colors ${
              activeBreakpoint === id
                ? "bg-white text-indigo-600 shadow-sm"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <Icon />
          </button>
        ))}
      </div>

      <div className="flex-1" />

      {/* ── Right group: zoom + preview + save ───────────────────────── */}

      {/* Zoom −/n/+ (E3 continuous zoom; click % to reset to 100) */}
      <div className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          onClick={handleZoomDown}
          disabled={!canZoomOut(zoom)}
          title={zoomT.zoomOut}
          aria-label={zoomT.zoomOut}
          className="flex h-7 w-7 items-center justify-center rounded text-base leading-none text-slate-500 transition-colors hover:bg-gray-100 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          −
        </button>
        <button
          type="button"
          onClick={handleZoomReset}
          disabled={zoom === ZOOM_DEFAULT}
          title={zoomT.reset}
          aria-label={zoomT.reset}
          className="min-w-[42px] rounded text-center text-xs font-medium tabular-nums text-slate-700 transition-colors hover:bg-gray-100 disabled:cursor-default disabled:hover:bg-transparent"
        >
          {formatZoom(zoom)}
        </button>
        <button
          type="button"
          onClick={handleZoomUp}
          disabled={!canZoomIn(zoom)}
          title={zoomT.zoomIn}
          aria-label={zoomT.zoomIn}
          className="flex h-7 w-7 items-center justify-center rounded text-base leading-none text-slate-500 transition-colors hover:bg-gray-100 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          +
        </button>
      </div>

      {/* Page Settings toggle — page context only */}
      {onTogglePageSettings ? (
        <>
          {/* Separator */}
          <div className="h-5 w-px shrink-0 bg-gray-200" />

          <button
            type="button"
            onClick={onTogglePageSettings}
            title={t.pageSettings}
            aria-label={t.pageSettings}
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded transition-colors ${
              showPageSettings
                ? "bg-indigo-100 text-indigo-700"
                : "text-slate-500 hover:bg-gray-100 hover:text-slate-800"
            }`}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </button>
        </>
      ) : null}

      {/* Template preview + public preview link — page context only */}
      {isPage && slug ? (
        <>
          {/* Separator */}
          <div className="h-5 w-px shrink-0 bg-gray-200" />

          {/* Template preview entry selector — only visible when page is a template */}
          {templatePreviewStatus ? (
            <TemplatePreviewEntrySelector
              loadStatus={templatePreviewStatus}
              entries={templatePreviewEntries ?? []}
              selectedEntryId={selectedPreviewEntryId ?? null}
              onEntryChange={onPreviewEntryChange ?? (() => {})}
            />
          ) : null}

          {/* Preview link — appends ?entryId when a preview entry is selected */}
          <a
            href={
              selectedPreviewEntryId
                ? `/preview/${encodeURIComponent(slug)}?entryId=${encodeURIComponent(selectedPreviewEntryId)}`
                : `/preview/${encodeURIComponent(slug)}`
            }
            target="_blank"
            rel="noreferrer"
            className="shrink-0 rounded border border-gray-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-gray-50 hover:border-gray-300"
          >
            {t.preview}
          </a>
        </>
      ) : null}

      {/* Save (draft for pages, component source for components) */}
      <button
        type="button"
        onClick={onSave}
        disabled={saveStatus === "saving"}
        className="shrink-0 rounded bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-indigo-300"
      >
        {saveButtonLabel}
      </button>

      {/* Publish — page context only (no faked component publish) */}
      {onPublish ? (
        <button
          type="button"
          onClick={onPublish}
          disabled={saveStatus === "saving" || publishStatus === "publishing"}
          className={`shrink-0 rounded px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${publishBtnClass}`}
        >
          {publishLabel}
        </button>
      ) : null}
    </header>
  );
}
