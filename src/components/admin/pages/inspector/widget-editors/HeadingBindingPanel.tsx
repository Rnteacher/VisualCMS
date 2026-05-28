"use client";

/**
 * HeadingBindingPanel — Phase 6E Option B
 *
 * Minimal binding UI for Hero heading only.  Renders below the heading
 * input in `HeroContentEditor` when `pageId` and `widgetId` are available.
 *
 * Responsibilities:
 * - Fetch existing binding state from GET /admin/pages/[pageId]/bindings
 *   (filtered to propPath === "heading" for this widget)
 * - Show unbound / picker / bound states
 * - POST /admin/pages/[pageId]/bindings to create/update a binding
 * - DELETE /admin/pages/[pageId]/bindings/[id] to remove a binding
 *
 * Does NOT affect layout dirty state — binding is external to layout JSON.
 * Does NOT implement runtime binding resolution or content entry editing.
 */

import { useCallback, useEffect, useState } from "react";
import { he } from "@/lib/i18n/he";

const t = he.admin.pages.detail.fullScreenEditor.contentBinding;

// ---------------------------------------------------------------------------
// Client-side types for API responses
// ---------------------------------------------------------------------------

type ContentTypeItem = {
  id: string;
  key: string;
  label: string;
};

type FieldItem = {
  id: string;
  key: string;
  label: string;
};

type BindingRecord = {
  id: string;
  widgetId: string;
  propPath: string;
  contentTypeId: string | null;
  contentTypeKey: string | null;
  contentTypeLabel: string | null;
  fieldId: string | null;
  fieldKey: string | null;
  fieldLabel: string | null;
  fallbackPolicy: string;
};

type LoadStatus = "loading" | "loaded" | "error";

// ---------------------------------------------------------------------------
// Types for entry selector
// ---------------------------------------------------------------------------

type EntryItem = {
  id: string;
  slug: string | null;
  title: string;
  status: string;
};

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

type Props = {
  pageId: string;
  widgetId: string;
  /** The current page's slug — used to construct the preview URL. */
  pageSlug?: string;
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function HeadingBindingPanel({ pageId, widgetId, pageSlug }: Props) {
  // Binding load state
  const [loadStatus, setLoadStatus] = useState<LoadStatus>("loading");
  const [binding, setBinding] = useState<BindingRecord | null>(null);

  // Picker state
  const [isPicking, setIsPicking] = useState(false);
  const [contentTypes, setContentTypes] = useState<ContentTypeItem[]>([]);
  const [loadingTypes, setLoadingTypes] = useState(false);
  const [selectedTypeKey, setSelectedTypeKey] = useState("");
  const [fields, setFields] = useState<FieldItem[]>([]);
  const [loadingFields, setLoadingFields] = useState(false);
  const [selectedFieldKey, setSelectedFieldKey] = useState("");

  // Action state
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  // Entry selector state (shown in bound state)
  const [entries, setEntries] = useState<EntryItem[]>([]);
  const [loadingEntries, setLoadingEntries] = useState(false);
  const [entriesError, setEntriesError] = useState<string | null>(null);
  const [selectedEntryId, setSelectedEntryId] = useState("");
  const [resolvedValue, setResolvedValue] = useState<string | null>(null);
  const [loadingValue, setLoadingValue] = useState(false);
  const [valueError, setValueError] = useState<string | null>(null);

  // -------------------------------------------------------------------------
  // Fetch binding on mount and after mutations
  // -------------------------------------------------------------------------

  const fetchBinding = useCallback(async () => {
    setLoadStatus("loading");
    try {
      const res = await fetch(`/admin/pages/${pageId}/bindings`);
      if (!res.ok) throw new Error("http_error");
      const data = (await res.json()) as {
        ok: boolean;
        bindings?: BindingRecord[];
      };
      if (!data.ok || !Array.isArray(data.bindings)) throw new Error("bad_response");
      const found =
        data.bindings.find(
          (b) => b.widgetId === widgetId && b.propPath === "heading",
        ) ?? null;
      setBinding(found);
      setLoadStatus("loaded");
    } catch {
      setLoadStatus("error");
    }
  }, [pageId, widgetId]);

  useEffect(() => {
    void fetchBinding();
  }, [fetchBinding]);

  // -------------------------------------------------------------------------
  // Fetch entries when binding content type changes
  // -------------------------------------------------------------------------

  useEffect(() => {
    const typeKey = binding?.contentTypeKey;
    if (!typeKey) {
      setEntries([]);
      setEntriesError(null);
      setSelectedEntryId("");
      setResolvedValue(null);
      return;
    }
    setLoadingEntries(true);
    setEntriesError(null);
    setEntries([]);
    setSelectedEntryId("");
    setResolvedValue(null);

    void (async () => {
      try {
        const res = await fetch(
          `/admin/content-engine/types/${encodeURIComponent(typeKey)}/entries/list`,
        );
        const data = (await res.json()) as {
          ok: boolean;
          entries?: EntryItem[];
        };
        setEntries(data.ok && Array.isArray(data.entries) ? data.entries : []);
      } catch {
        setEntriesError(t.failedToLoadEntries);
      } finally {
        setLoadingEntries(false);
      }
    })();
  }, [binding?.contentTypeKey]);

  // -------------------------------------------------------------------------
  // Fetch resolved value when selected entry or bound fieldKey changes
  // -------------------------------------------------------------------------

  useEffect(() => {
    const fieldKey = binding?.fieldKey;
    if (!selectedEntryId || !fieldKey) {
      setResolvedValue(null);
      setValueError(null);
      return;
    }
    setLoadingValue(true);
    setValueError(null);

    void (async () => {
      try {
        const res = await fetch(
          `/admin/content-engine/entries/${encodeURIComponent(selectedEntryId)}/values`,
        );
        const data = (await res.json()) as {
          ok: boolean;
          values?: { fieldKey: string; value: unknown }[];
        };
        if (data.ok && Array.isArray(data.values)) {
          const match = data.values.find((v) => v.fieldKey === fieldKey);
          setResolvedValue(
            match && typeof match.value === "string" ? match.value : null,
          );
        } else {
          setValueError(t.failedToLoadValue);
        }
      } catch {
        setValueError(t.failedToLoadValue);
      } finally {
        setLoadingValue(false);
      }
    })();
  }, [selectedEntryId, binding?.fieldKey]);

  // -------------------------------------------------------------------------
  // Open picker: fetch content types
  // -------------------------------------------------------------------------

  function openPicker() {
    setIsPicking(true);
    setSelectedTypeKey("");
    setSelectedFieldKey("");
    setFields([]);
    setSaveError(null);
    void loadContentTypes();
  }

  async function loadContentTypes() {
    setLoadingTypes(true);
    try {
      const res = await fetch("/admin/content-engine/types");
      const data = (await res.json()) as {
        ok: boolean;
        types?: ContentTypeItem[];
      };
      setContentTypes(data.ok && Array.isArray(data.types) ? data.types : []);
    } catch {
      setContentTypes([]);
    } finally {
      setLoadingTypes(false);
    }
  }

  // -------------------------------------------------------------------------
  // Content type selection: fetch compatible text fields
  // -------------------------------------------------------------------------

  async function handleTypeChange(typeKey: string) {
    setSelectedTypeKey(typeKey);
    setSelectedFieldKey("");
    setFields([]);
    if (!typeKey) return;
    setLoadingFields(true);
    try {
      const res = await fetch(
        `/admin/content-engine/types/${encodeURIComponent(typeKey)}/fields?fieldType=text`,
      );
      const data = (await res.json()) as {
        ok: boolean;
        fields?: FieldItem[];
      };
      setFields(data.ok && Array.isArray(data.fields) ? data.fields : []);
    } catch {
      setFields([]);
    } finally {
      setLoadingFields(false);
    }
  }

  // -------------------------------------------------------------------------
  // Create binding
  // -------------------------------------------------------------------------

  async function handleBind() {
    if (!selectedTypeKey || !selectedFieldKey) return;
    setSaving(true);
    setSaveError(null);
    try {
      const res = await fetch(`/admin/pages/${pageId}/bindings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          widgetId,
          propPath: "heading",
          contentTypeKey: selectedTypeKey,
          contentFieldKey: selectedFieldKey,
          fallbackPolicy: "literal",
        }),
      });
      const data = (await res.json()) as { ok: boolean; binding?: BindingRecord };
      if (data.ok && data.binding) {
        // Merge client-known keys/labels into the binding record for display,
        // since the POST response does not run the enrichment query.
        const mergedBinding: BindingRecord = {
          ...data.binding,
          contentTypeKey: selectedTypeKey,
          contentTypeLabel:
            contentTypes.find((ct) => ct.key === selectedTypeKey)?.label ??
            selectedTypeKey,
          fieldKey: selectedFieldKey,
          fieldLabel:
            fields.find((f) => f.key === selectedFieldKey)?.label ??
            selectedFieldKey,
        };
        setBinding(mergedBinding);
        setIsPicking(false);
      } else {
        setSaveError(t.saveError);
      }
    } catch {
      setSaveError(t.saveError);
    } finally {
      setSaving(false);
    }
  }

  // -------------------------------------------------------------------------
  // Remove binding
  // -------------------------------------------------------------------------

  async function handleRemove() {
    if (!binding?.id) return;
    setRemoving(true);
    setRemoveError(null);
    try {
      const res = await fetch(
        `/admin/pages/${pageId}/bindings/${binding.id}`,
        { method: "DELETE" },
      );
      const data = (await res.json()) as { ok: boolean };
      if (data.ok) {
        setBinding(null);
      } else {
        setRemoveError(t.removeError);
      }
    } catch {
      setRemoveError(t.removeError);
    } finally {
      setRemoving(false);
    }
  }

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  if (loadStatus === "loading") {
    return <p className="mt-1 text-xs text-zinc-400">{t.loading}</p>;
  }

  if (loadStatus === "error") {
    return <p className="mt-1 text-xs text-red-500">{t.loadError}</p>;
  }

  // ---- Bound state ----
  if (binding) {
    const displayLabel =
      binding.contentTypeKey && binding.fieldKey
        ? `${binding.contentTypeKey} / ${binding.fieldKey}`
        : binding.contentTypeId && binding.fieldId
          ? `${binding.contentTypeId.slice(0, 8)}… / ${binding.fieldId.slice(0, 8)}…`
          : "—";

    const previewUrl =
      pageSlug && selectedEntryId
        ? `/preview/${encodeURIComponent(pageSlug)}?entryId=${encodeURIComponent(selectedEntryId)}`
        : null;

    return (
      <div className="mt-1 rounded border border-sky-200 bg-sky-50 px-2.5 py-2">
        <p className="text-xs font-medium text-sky-800">
          🔗 {t.bound}:{" "}
          <span dir="ltr" className="font-mono">
            {displayLabel}
          </span>
        </p>
        <p className="mt-0.5 text-xs text-zinc-500">{t.literalFallbackHint}</p>

        {/* Entry selector */}
        <div className="mt-2">
          {loadingEntries ? (
            <p className="text-xs text-zinc-400">{t.loadingEntries}</p>
          ) : entriesError ? (
            <p className="text-xs text-red-500">{entriesError}</p>
          ) : entries.length === 0 ? (
            <p className="text-xs text-zinc-400">{t.noEntries}</p>
          ) : (
            <label className="block">
              <span className="text-xs font-medium text-zinc-600">
                {t.chooseEntry}
              </span>
              <select
                value={selectedEntryId}
                onChange={(e) => setSelectedEntryId(e.target.value)}
                className="mt-0.5 w-full rounded border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-900 focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400"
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

        {/* Resolved value preview */}
        {selectedEntryId ? (
          <div className="mt-2 rounded border border-zinc-200 bg-white px-2 py-1.5">
            {loadingValue ? (
              <p className="text-xs text-zinc-400">{t.loading}</p>
            ) : valueError ? (
              <p className="text-xs text-red-500">{valueError}</p>
            ) : resolvedValue !== null ? (
              <>
                <p className="text-xs font-medium text-zinc-500">
                  {t.resolvedValue}
                </p>
                <p
                  dir="rtl"
                  className="mt-0.5 text-xs font-medium text-zinc-900"
                >
                  {resolvedValue}
                </p>
              </>
            ) : (
              <p className="text-xs text-zinc-400">{t.noValueSet}</p>
            )}
          </div>
        ) : null}

        {/* Action links */}
        {selectedEntryId ? (
          <div className="mt-2 flex flex-wrap gap-2">
            <a
              href={`/admin/content-engine/entries/${selectedEntryId}`}
              target="_blank"
              rel="noreferrer"
              className="rounded border border-zinc-200 bg-white px-2 py-0.5 text-xs text-zinc-600 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
            >
              {t.editEntry} ↗
            </a>
            {previewUrl ? (
              <a
                href={previewUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded border border-zinc-200 bg-white px-2 py-0.5 text-xs text-zinc-600 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
              >
                {t.previewWithEntry} ↗
              </a>
            ) : null}
          </div>
        ) : null}

        {removeError ? (
          <p className="mt-1 text-xs text-red-500">{removeError}</p>
        ) : null}
        <button
          type="button"
          onClick={() => {
            void handleRemove();
          }}
          disabled={removing}
          className="mt-1.5 rounded border border-zinc-200 bg-white px-2 py-0.5 text-xs text-zinc-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {removing ? t.loading : t.removeButton}
        </button>
      </div>
    );
  }

  // ---- Unbound + not picking ----
  if (!isPicking) {
    return (
      <div className="mt-1">
        <p className="text-xs text-zinc-400">{t.unbound}</p>
        <button
          type="button"
          onClick={openPicker}
          className="mt-1 rounded border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-xs text-zinc-600 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
        >
          {t.bindButton}
        </button>
      </div>
    );
  }

  // ---- Picker ----
  return (
    <div className="mt-1 rounded border border-zinc-200 bg-zinc-50 px-2.5 py-2 text-xs">
      {loadingTypes ? (
        <p className="text-zinc-400">{t.loading}</p>
      ) : contentTypes.length === 0 ? (
        <p className="text-zinc-500">{t.noContentTypes}</p>
      ) : (
        <>
          <label className="block">
            <span className="font-medium text-zinc-600">
              {t.chooseContentType}
            </span>
            <select
              value={selectedTypeKey}
              onChange={(e) => {
                void handleTypeChange(e.target.value);
              }}
              className="mt-0.5 w-full rounded border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-900 focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400"
            >
              <option value="">—</option>
              {contentTypes.map((ct) => (
                <option key={ct.key} value={ct.key}>
                  {ct.label} ({ct.key})
                </option>
              ))}
            </select>
          </label>

          {selectedTypeKey ? (
            loadingFields ? (
              <p className="mt-1 text-zinc-400">{t.loading}</p>
            ) : fields.length === 0 ? (
              <p className="mt-1 text-zinc-500">{t.noCompatibleFields}</p>
            ) : (
              <label className="mt-2 block">
                <span className="font-medium text-zinc-600">
                  {t.chooseField}
                </span>
                <select
                  value={selectedFieldKey}
                  onChange={(e) => setSelectedFieldKey(e.target.value)}
                  className="mt-0.5 w-full rounded border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-900 focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400"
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

      {saveError ? (
        <p className="mt-1 text-red-500">{saveError}</p>
      ) : null}

      <div className="mt-2 flex gap-2">
        <button
          type="button"
          onClick={() => {
            void handleBind();
          }}
          disabled={!selectedTypeKey || !selectedFieldKey || saving}
          className="rounded border border-indigo-700 bg-indigo-700 px-2 py-0.5 font-medium text-white transition-colors hover:bg-indigo-600 disabled:cursor-not-allowed disabled:border-zinc-300 disabled:bg-zinc-300"
        >
          {saving ? t.loading : t.bindAction}
        </button>
        <button
          type="button"
          onClick={() => setIsPicking(false)}
          className="rounded border border-zinc-200 bg-white px-2 py-0.5 text-zinc-600 transition-colors hover:bg-zinc-100"
        >
          {t.cancel}
        </button>
      </div>
    </div>
  );
}
