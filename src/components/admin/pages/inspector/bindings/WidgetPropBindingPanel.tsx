"use client";

/**
 * WidgetPropBindingPanel — Phase 6L
 *
 * Reusable UI wrapper around `useFieldBinding`.  Owns only `isPicking` local
 * state; all fetch/state/action logic lives in the hook.
 *
 * All display strings are received as the `labels` prop — this file contains
 * no Hebrew strings.  `HeadingBindingPanel` is the thin compatibility wrapper
 * that passes the `hero.heading`-specific labels from `he.ts`.
 *
 * Rendering is pixel-identical to Phase 6K `HeadingBindingPanel`.
 *
 * Does NOT affect layout dirty state — binding is external to layout JSON.
 * Does NOT implement runtime binding resolution or content entry editing.
 * Does NOT know about any specific widget type or prop path.
 */

import { useCallback, useEffect, useState } from "react";
import { useFieldBinding } from "./useFieldBinding";

// ---------------------------------------------------------------------------
// Shared active-entry context type — exported so it can be threaded down
// from VisualPageEditorShell without coupling to any specific widget type.
// ---------------------------------------------------------------------------

export type ActiveEntryContext = {
  /** Currently selected entry id, keyed by content type key. */
  activeEntryByContentType: Record<string, string | null>;
  /** Update the active entry for a content type. */
  setActiveEntryForContentType: (
    contentTypeKey: string,
    entryId: string | null,
  ) => void;
};

// ---------------------------------------------------------------------------
// Label contract (all passed in — no Hebrew in this file)
// ---------------------------------------------------------------------------

export type WidgetPropBindingPanelLabels = {
  /** Generic loading indicator (reused across multiple states). */
  loading: string;
  /** Shown when the initial binding fetch fails. */
  loadError: string;

  /** Chip prefix shown in the bound chip header (translated by the wrapper). */
  bound: string;
  /** Hint under the bound chip about the literal-prop fallback. */
  literalFallbackHint: string;
  /** Remove-binding button label. */
  removeButton: string;
  /** Error shown when remove fails. */
  removeError: string;

  /** Shown while entries are loading. */
  loadingEntries: string;
  /** Shown when entries fail to load. */
  failedToLoadEntries: string;
  /** Shown when the content type has no entries. */
  noEntries: string;
  /** Entry selector label. */
  chooseEntry: string;

  /** Label before the resolved field value. */
  resolvedValue: string;
  /** Shown when the field has no value for the selected entry. */
  noValueSet: string;
  /** Shown when resolving the field value fails. */
  failedToLoadValue: string;

  /** "Edit entry" link text. */
  editEntry: string;
  /** "Preview with entry" link text. */
  previewWithEntry: string;

  /** Shown in the unbound state. */
  unbound: string;
  /** Open-picker button label. */
  bindButton: string;

  /** Shown when there are no content types. */
  noContentTypes: string;
  /** Content type picker label. */
  chooseContentType: string;
  /** Field picker label. */
  chooseField: string;
  /** Shown when the selected content type has no compatible fields. */
  noCompatibleFields: string;

  /** Shown when saving the binding fails. */
  saveError: string;
  /** Confirm-bind button label. */
  bindAction: string;
  /** Cancel picker button label. */
  cancel: string;
  /**
   * Optional hint shown below the entry selector when the active entry context
   * is provided.  Informs the user that the selected entry is shared across all
   * binding panels for the same content type on this page.
   */
  activeEntryHint?: string;
};

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export type WidgetPropBindingPanelProps = {
  pageId: string;
  widgetId: string;
  /** The prop path to bind, e.g. "heading". */
  propPath: string;
  /** The content field type to filter the picker, e.g. "text". */
  fieldType: string;
  /** The current page slug — used to build the entry-scoped preview URL. */
  pageSlug?: string;
  /** All UI display strings. No Hebrew is hard-coded here. */
  labels: WidgetPropBindingPanelLabels;
  /**
   * When provided, the panel participates in the page-level active entry
   * context: selecting an entry here updates the shared context so every other
   * binding panel for the same content type on the page follows along.
   * Does NOT affect dirty state, layout JSON, or any persisted data.
   */
  activeEntryContext?: ActiveEntryContext;
};

// ---------------------------------------------------------------------------
// Shared className constants
// ---------------------------------------------------------------------------

const selectClass =
  "mt-0.5 w-full rounded border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-900 focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400";

const linkClass =
  "rounded border border-zinc-200 bg-white px-2 py-0.5 text-xs text-zinc-600 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700";

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function WidgetPropBindingPanel({
  pageId,
  widgetId,
  propPath,
  fieldType,
  pageSlug,
  labels: lbl,
  activeEntryContext,
}: WidgetPropBindingPanelProps) {
  // UI-only state: whether the binding picker is open
  const [isPicking, setIsPicking] = useState(false);

  // All data/action logic lives in the hook
  const {
    status,
    binding,
    contentTypes,
    fields,
    entries,
    selectedContentTypeKey,
    selectedFieldKey,
    selectedEntryId,
    resolvedValue,
    setSelectedContentTypeKey,
    setSelectedFieldKey,
    setSelectedEntryId,
    loadContentTypes,
    createBinding,
    deleteBinding,
    previewUrl,
    editEntryUrl,
    errors,
    loading,
  } = useFieldBinding({ pageId, widgetId, propPath, fieldType, pageSlug });

  // -------------------------------------------------------------------------
  // Active entry context sync
  //
  // When the page-level active entry context changes (e.g. another binding
  // panel for the same content type updated the shared selection), mirror that
  // value into this panel's local entry selection.
  //
  // This DOES NOT modify the layout or mark the page dirty — it only drives
  // the local resolved-value preview.  The effect is idempotent: if the context
  // and the panel already agree on the entry id, React bails out silently.
  // -------------------------------------------------------------------------

  const ctKey = binding?.contentTypeKey ?? "";

  // Wrap setSelectedEntryId in useCallback so the effect dependency is stable.
  // React guarantees useState setters are stable, but wrapping here keeps the
  // eslint exhaustive-deps rule happy and documents the intent explicitly.
  const stableSetSelectedEntryId = useCallback(
    (id: string) => setSelectedEntryId(id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => {
    if (!ctKey || !activeEntryContext) return;
    const ctxEntry =
      activeEntryContext.activeEntryByContentType[ctKey] ?? null;
    stableSetSelectedEntryId(ctxEntry ?? "");
  }, [ctKey, activeEntryContext, stableSetSelectedEntryId]);

  // -------------------------------------------------------------------------
  // Open picker: reset type/field selection and load content types
  // -------------------------------------------------------------------------

  function openPicker() {
    setIsPicking(true);
    setSelectedContentTypeKey(""); // also resets field via hook
    void loadContentTypes();
  }

  // -------------------------------------------------------------------------
  // Bind action: create binding and close picker on success
  // -------------------------------------------------------------------------

  async function handleBind() {
    const ok = await createBinding();
    if (ok) setIsPicking(false);
  }

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  if (status === "loading") {
    return <p className="mt-1 text-xs text-zinc-400">{lbl.loading}</p>;
  }

  if (status === "error") {
    return <p className="mt-1 text-xs text-red-500">{lbl.loadError}</p>;
  }

  // ---- Bound state ----
  if (binding) {
    const displayLabel =
      binding.contentTypeKey && binding.fieldKey
        ? `${binding.contentTypeKey} / ${binding.fieldKey}`
        : binding.contentTypeId && binding.fieldId
          ? `${binding.contentTypeId.slice(0, 8)}… / ${binding.fieldId.slice(0, 8)}…`
          : "—";

    return (
      <div className="mt-1 rounded border border-sky-200 bg-sky-50 px-2.5 py-2">
        <p className="text-xs font-medium text-sky-800">
          🔗 {lbl.bound}:{" "}
          <span dir="ltr" className="font-mono">
            {displayLabel}
          </span>
        </p>
        <p className="mt-0.5 text-xs text-zinc-500">{lbl.literalFallbackHint}</p>

        {/* Entry selector */}
        <div className="mt-2">
          {loading.entries ? (
            <p className="text-xs text-zinc-400">{lbl.loadingEntries}</p>
          ) : errors.entries ? (
            <p className="text-xs text-red-500">{lbl.failedToLoadEntries}</p>
          ) : entries.length === 0 ? (
            <p className="text-xs text-zinc-400">{lbl.noEntries}</p>
          ) : (
            <label className="block">
              <span className="text-xs font-medium text-zinc-600">
                {lbl.chooseEntry}
              </span>
              <select
                value={selectedEntryId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedEntryId(id);
                  if (activeEntryContext && ctKey) {
                    activeEntryContext.setActiveEntryForContentType(
                      ctKey,
                      id || null,
                    );
                  }
                }}
                className={selectClass}
              >
                <option value="">—</option>
                {entries.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.title}
                    {entry.slug ? ` (${entry.slug})` : ""}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {activeEntryContext && lbl.activeEntryHint ? (
          <p className="mt-1 text-[10.5px] leading-4 text-zinc-400">
            {lbl.activeEntryHint}
          </p>
        ) : null}

        {/* Resolved value preview */}
        {selectedEntryId ? (
          <div className="mt-2 rounded border border-zinc-200 bg-white px-2 py-1.5">
            {loading.value ? (
              <p className="text-xs text-zinc-400">{lbl.loading}</p>
            ) : errors.value ? (
              <p className="text-xs text-red-500">{lbl.failedToLoadValue}</p>
            ) : resolvedValue !== null ? (
              <>
                <p className="text-xs font-medium text-zinc-500">
                  {lbl.resolvedValue}
                </p>
                <p
                  dir="rtl"
                  className="mt-0.5 text-xs font-medium text-zinc-900"
                >
                  {resolvedValue}
                </p>
              </>
            ) : (
              <p className="text-xs text-zinc-400">{lbl.noValueSet}</p>
            )}
          </div>
        ) : null}

        {/* Action links */}
        {selectedEntryId ? (
          <div className="mt-2 flex flex-wrap gap-2">
            {editEntryUrl ? (
              <a
                href={editEntryUrl}
                target="_blank"
                rel="noreferrer"
                className={linkClass}
              >
                {lbl.editEntry} ↗
              </a>
            ) : null}
            {previewUrl ? (
              <a
                href={previewUrl}
                target="_blank"
                rel="noreferrer"
                className={linkClass}
              >
                {lbl.previewWithEntry} ↗
              </a>
            ) : null}
          </div>
        ) : null}

        {errors.remove ? (
          <p className="mt-1 text-xs text-red-500">{lbl.removeError}</p>
        ) : null}
        <button
          type="button"
          onClick={() => {
            void deleteBinding();
          }}
          disabled={loading.removing}
          className="mt-1.5 rounded border border-zinc-200 bg-white px-2 py-0.5 text-xs text-zinc-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading.removing ? lbl.loading : lbl.removeButton}
        </button>
      </div>
    );
  }

  // ---- Unbound + not picking ----
  if (!isPicking) {
    return (
      <div className="mt-1">
        <p className="text-xs text-zinc-400">{lbl.unbound}</p>
        <button
          type="button"
          onClick={openPicker}
          className="mt-1 rounded border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-xs text-zinc-600 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
        >
          {lbl.bindButton}
        </button>
      </div>
    );
  }

  // ---- Picker ----
  return (
    <div className="mt-1 rounded border border-zinc-200 bg-zinc-50 px-2.5 py-2 text-xs">
      {loading.contentTypes ? (
        <p className="text-zinc-400">{lbl.loading}</p>
      ) : contentTypes.length === 0 ? (
        <p className="text-zinc-500">{lbl.noContentTypes}</p>
      ) : (
        <>
          <label className="block">
            <span className="font-medium text-zinc-600">
              {lbl.chooseContentType}
            </span>
            <select
              value={selectedContentTypeKey}
              onChange={(e) => {
                setSelectedContentTypeKey(e.target.value);
              }}
              className={selectClass}
            >
              <option value="">—</option>
              {contentTypes.map((ct) => (
                <option key={ct.key} value={ct.key}>
                  {ct.label} ({ct.key})
                </option>
              ))}
            </select>
          </label>

          {selectedContentTypeKey ? (
            loading.fields ? (
              <p className="mt-1 text-zinc-400">{lbl.loading}</p>
            ) : fields.length === 0 ? (
              <p className="mt-1 text-zinc-500">{lbl.noCompatibleFields}</p>
            ) : (
              <label className="mt-2 block">
                <span className="font-medium text-zinc-600">
                  {lbl.chooseField}
                </span>
                <select
                  value={selectedFieldKey}
                  onChange={(e) => setSelectedFieldKey(e.target.value)}
                  className={selectClass}
                >
                  <option value="">—</option>
                  {fields.map((f) => (
                    <option key={f.key} value={f.key}>
                      {f.label} ({f.key})
                    </option>
                  ))}
                </select>
              </label>
            )
          ) : null}
        </>
      )}

      {errors.save ? (
        <p className="mt-1 text-red-500">{lbl.saveError}</p>
      ) : null}

      <div className="mt-2 flex gap-2">
        <button
          type="button"
          onClick={() => {
            void handleBind();
          }}
          disabled={
            !selectedContentTypeKey || !selectedFieldKey || loading.saving
          }
          className="rounded border border-indigo-700 bg-indigo-700 px-2 py-0.5 font-medium text-white transition-colors hover:bg-indigo-600 disabled:cursor-not-allowed disabled:border-zinc-300 disabled:bg-zinc-300"
        >
          {loading.saving ? lbl.loading : lbl.bindAction}
        </button>
        <button
          type="button"
          onClick={() => setIsPicking(false)}
          className="rounded border border-zinc-200 bg-white px-2 py-0.5 text-zinc-600 transition-colors hover:bg-zinc-100"
        >
          {lbl.cancel}
        </button>
      </div>
    </div>
  );
}
