/**
 * useFieldBinding — Phase 6K
 *
 * Reusable hook that owns all fetch/state/action logic for a single
 * widget-prop → content-field binding.
 *
 * Responsibilities:
 * - Fetch the existing binding for `pageId`, `widgetId`, `propPath`.
 * - Expose content-type and field picker state.
 * - Create and delete page-scoped bindings.
 * - Fetch entries for the bound content type.
 * - Fetch and resolve the field value for the selected entry.
 * - Build the preview URL and edit-entry URL.
 * - Surface loading and error states to the consuming component.
 *
 * Constraints:
 * - Uses fetch() only — no Supabase, no Drive, no editor layout state.
 * - Does not render UI.
 * - Does not contain Hebrew strings — error codes are returned to the
 *   consuming component, which translates them via he.ts.
 * - Does not mutate widget props or set layout dirty state.
 * - Does not add routes or change runtime resolver behavior.
 *
 * Designed for use in `HeadingBindingPanel` (Phase 6K) and future
 * `WidgetPropBindingPanel` (Phase 6L).
 */

import { useCallback, useEffect, useState } from "react";

// ---------------------------------------------------------------------------
// Client-side picker types
// ---------------------------------------------------------------------------

export type EnrichedBinding = {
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

export type ContentTypePickerItem = {
  id: string;
  key: string;
  label: string;
};

export type ContentFieldPickerItem = {
  id: string;
  key: string;
  label: string;
};

export type ContentEntryPickerItem = {
  id: string;
  slug: string | null;
  title: string;
  status: string;
};

// ---------------------------------------------------------------------------
// Hook input / output
// ---------------------------------------------------------------------------

export type UseFieldBindingInput = {
  pageId: string;
  widgetId: string;
  /** The prop path on the widget, e.g. "heading". */
  propPath: string;
  /** The content field type to filter the picker, e.g. "text". */
  fieldType: string;
  /** Page slug — used to build the entry-scoped preview URL. */
  pageSlug?: string;
  /**
   * Optional external control for the selected entry ID.
   * When provided (even as null), internal entry state is bypassed and
   * `onSelectedEntryChange` is called instead of setting internal state.
   * Leave undefined to use panel-local entry state (Phase 6K default).
   */
  selectedEntryId?: string | null;
  onSelectedEntryChange?: (entryId: string | null) => void;
};

export type UseFieldBindingResult = {
  /** Overall binding-fetch status. "ready" includes both bound and unbound. */
  status: "loading" | "ready" | "error";

  /** The active binding for this widget+prop, or null if unbound. */
  binding: EnrichedBinding | null;

  contentTypes: ContentTypePickerItem[];
  fields: ContentFieldPickerItem[];
  entries: ContentEntryPickerItem[];

  selectedContentTypeKey: string;
  selectedFieldKey: string;
  selectedEntryId: string;
  resolvedValue: string | null;

  setSelectedContentTypeKey: (key: string) => void;
  setSelectedFieldKey: (key: string) => void;
  setSelectedEntryId: (entryId: string) => void;

  /**
   * Loads the list of content types. Call when the binding picker opens.
   * Also clears any previous save error.
   */
  loadContentTypes: () => Promise<void>;

  /**
   * Creates a binding using the currently selected content type and field.
   * Returns true on success, false on failure.
   */
  createBinding: () => Promise<boolean>;

  /** Removes the current binding. */
  deleteBinding: () => Promise<void>;

  /** Re-fetches the binding from the server. */
  refetchBinding: () => Promise<void>;

  /** Re-fetches the resolved field value for the selected entry. */
  refetchResolvedValue: () => Promise<void>;

  /**
   * Preview URL for the current page with the selected entry context.
   * Null when pageSlug or selectedEntryId is absent.
   */
  previewUrl: string | null;

  /**
   * Edit-entry link for the selected entry.
   * Null when selectedEntryId is absent.
   */
  editEntryUrl: string | null;

  /**
   * Error codes — truthy means an error is present.
   * The consuming component is responsible for translating to display strings.
   */
  errors: {
    binding?: string;
    entries?: string;
    value?: string;
    save?: string;
    remove?: string;
  };

  loading: {
    binding: boolean;
    contentTypes: boolean;
    fields: boolean;
    entries: boolean;
    value: boolean;
    saving: boolean;
    removing: boolean;
  };
};

// ---------------------------------------------------------------------------
// Pure URL helpers
// ---------------------------------------------------------------------------

function buildPreviewUrl(
  pageSlug: string | undefined,
  entryId: string,
): string | null {
  if (!pageSlug || !entryId) return null;
  return `/preview/${encodeURIComponent(pageSlug)}?entryId=${encodeURIComponent(entryId)}`;
}

function buildEditEntryUrl(entryId: string): string | null {
  if (!entryId) return null;
  return `/admin/content-engine/entries/${entryId}`;
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useFieldBinding({
  pageId,
  widgetId,
  propPath,
  fieldType,
  pageSlug,
  selectedEntryId: controlledEntryId,
  onSelectedEntryChange,
}: UseFieldBindingInput): UseFieldBindingResult {
  const isControlled = controlledEntryId !== undefined;

  // ---- Binding status ----
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [binding, setBinding] = useState<EnrichedBinding | null>(null);
  const [bindingError, setBindingError] = useState<string | undefined>(
    undefined,
  );

  // ---- Picker state ----
  const [contentTypes, setContentTypes] = useState<ContentTypePickerItem[]>(
    [],
  );
  const [loadingContentTypes, setLoadingContentTypes] = useState(false);
  const [selectedContentTypeKey, setSelectedContentTypeKeyInternal] =
    useState("");
  const [fields, setFields] = useState<ContentFieldPickerItem[]>([]);
  const [loadingFields, setLoadingFields] = useState(false);
  const [selectedFieldKey, setSelectedFieldKeyInternal] = useState("");

  // ---- Action state ----
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | undefined>(undefined);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | undefined>(undefined);

  // ---- Entry selector state ----
  const [entries, setEntries] = useState<ContentEntryPickerItem[]>([]);
  const [loadingEntries, setLoadingEntries] = useState(false);
  const [entriesError, setEntriesError] = useState<string | undefined>(
    undefined,
  );
  const [internalEntryId, setInternalEntryId] = useState("");
  const [resolvedValue, setResolvedValue] = useState<string | null>(null);
  const [loadingValue, setLoadingValue] = useState(false);
  const [valueError, setValueError] = useState<string | undefined>(undefined);

  // Effective entry ID: prefer external control when provided.
  const selectedEntryId = isControlled
    ? (controlledEntryId ?? "")
    : internalEntryId;

  // -------------------------------------------------------------------------
  // Fetch binding
  // -------------------------------------------------------------------------

  const refetchBinding = useCallback(async () => {
    setStatus("loading");
    setBindingError(undefined);
    try {
      const res = await fetch(`/admin/pages/${pageId}/bindings`);
      if (!res.ok) throw new Error("http_error");
      const data = (await res.json()) as {
        ok: boolean;
        bindings?: EnrichedBinding[];
      };
      if (!data.ok || !Array.isArray(data.bindings))
        throw new Error("bad_response");
      const found =
        data.bindings.find(
          (b) => b.widgetId === widgetId && b.propPath === propPath,
        ) ?? null;
      setBinding(found);
      setStatus("ready");
    } catch {
      setStatus("error");
      setBindingError("load_error");
    }
  }, [pageId, widgetId, propPath]);

  useEffect(() => {
    void refetchBinding();
  }, [refetchBinding]);

  // -------------------------------------------------------------------------
  // Fetch entries when binding content type changes
  // -------------------------------------------------------------------------

  useEffect(() => {
    const typeKey = binding?.contentTypeKey;
    if (!typeKey) {
      setEntries([]);
      setEntriesError(undefined);
      if (isControlled) {
        onSelectedEntryChange?.(null);
      } else {
        setInternalEntryId("");
      }
      setResolvedValue(null);
      return;
    }
    setLoadingEntries(true);
    setEntriesError(undefined);
    setEntries([]);
    if (isControlled) {
      onSelectedEntryChange?.(null);
    } else {
      setInternalEntryId("");
    }
    setResolvedValue(null);

    void (async () => {
      try {
        const res = await fetch(
          `/admin/content-engine/types/${encodeURIComponent(typeKey)}/entries/list`,
        );
        const data = (await res.json()) as {
          ok: boolean;
          entries?: ContentEntryPickerItem[];
        };
        setEntries(
          data.ok && Array.isArray(data.entries) ? data.entries : [],
        );
      } catch {
        setEntriesError("failed_to_load_entries");
      } finally {
        setLoadingEntries(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [binding?.contentTypeKey]);

  // -------------------------------------------------------------------------
  // Fetch resolved value when selected entry or bound fieldKey changes
  // -------------------------------------------------------------------------

  const refetchResolvedValue = useCallback(async () => {
    const fieldKey = binding?.fieldKey;
    if (!selectedEntryId || !fieldKey) {
      setResolvedValue(null);
      setValueError(undefined);
      return;
    }
    setLoadingValue(true);
    setValueError(undefined);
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
        setValueError("failed_to_load_value");
      }
    } catch {
      setValueError("failed_to_load_value");
    } finally {
      setLoadingValue(false);
    }
  }, [selectedEntryId, binding?.fieldKey]);

  useEffect(() => {
    void refetchResolvedValue();
  }, [refetchResolvedValue]);

  // -------------------------------------------------------------------------
  // Load content types — call when the picker opens
  // -------------------------------------------------------------------------

  const loadContentTypes = useCallback(async () => {
    setSaveError(undefined); // clear previous save error on picker open
    setLoadingContentTypes(true);
    try {
      const res = await fetch("/admin/content-engine/types");
      const data = (await res.json()) as {
        ok: boolean;
        types?: ContentTypePickerItem[];
      };
      setContentTypes(
        data.ok && Array.isArray(data.types) ? data.types : [],
      );
    } catch {
      setContentTypes([]);
    } finally {
      setLoadingContentTypes(false);
    }
  }, []);

  // -------------------------------------------------------------------------
  // Fetch fields when selected content type changes
  // -------------------------------------------------------------------------

  useEffect(() => {
    if (!selectedContentTypeKey) {
      setFields([]);
      return;
    }
    setLoadingFields(true);
    setFields([]);
    void (async () => {
      try {
        const res = await fetch(
          `/admin/content-engine/types/${encodeURIComponent(selectedContentTypeKey)}/fields?fieldType=${encodeURIComponent(fieldType)}`,
        );
        const data = (await res.json()) as {
          ok: boolean;
          fields?: ContentFieldPickerItem[];
        };
        setFields(
          data.ok && Array.isArray(data.fields) ? data.fields : [],
        );
      } catch {
        setFields([]);
      } finally {
        setLoadingFields(false);
      }
    })();
  }, [selectedContentTypeKey, fieldType]);

  // -------------------------------------------------------------------------
  // Public setters
  // -------------------------------------------------------------------------

  const setSelectedContentTypeKey = useCallback((key: string) => {
    setSelectedContentTypeKeyInternal(key);
    setSelectedFieldKeyInternal(""); // reset field when type changes
  }, []);

  const setSelectedFieldKey = useCallback((key: string) => {
    setSelectedFieldKeyInternal(key);
  }, []);

  const setSelectedEntryId = useCallback(
    (entryId: string) => {
      if (isControlled) {
        onSelectedEntryChange?.(entryId || null);
      } else {
        setInternalEntryId(entryId);
      }
    },
    [isControlled, onSelectedEntryChange],
  );

  // -------------------------------------------------------------------------
  // Create binding
  // -------------------------------------------------------------------------

  const createBinding = useCallback(async (): Promise<boolean> => {
    if (!selectedContentTypeKey || !selectedFieldKey) return false;
    setSaving(true);
    setSaveError(undefined);
    try {
      const res = await fetch(`/admin/pages/${pageId}/bindings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          widgetId,
          propPath,
          contentTypeKey: selectedContentTypeKey,
          contentFieldKey: selectedFieldKey,
          fallbackPolicy: "literal",
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        binding?: EnrichedBinding;
      };
      if (data.ok && data.binding) {
        // Merge client-known keys/labels into the binding record for display,
        // since the POST response does not run the enrichment query.
        const mergedBinding: EnrichedBinding = {
          ...data.binding,
          contentTypeKey: selectedContentTypeKey,
          contentTypeLabel:
            contentTypes.find((ct) => ct.key === selectedContentTypeKey)
              ?.label ?? selectedContentTypeKey,
          fieldKey: selectedFieldKey,
          fieldLabel:
            fields.find((f) => f.key === selectedFieldKey)?.label ??
            selectedFieldKey,
        };
        setBinding(mergedBinding);
        return true;
      } else {
        setSaveError("save_error");
        return false;
      }
    } catch {
      setSaveError("save_error");
      return false;
    } finally {
      setSaving(false);
    }
  }, [
    pageId,
    widgetId,
    propPath,
    selectedContentTypeKey,
    selectedFieldKey,
    contentTypes,
    fields,
  ]);

  // -------------------------------------------------------------------------
  // Delete binding
  // -------------------------------------------------------------------------

  const deleteBinding = useCallback(async () => {
    if (!binding?.id) return;
    setRemoving(true);
    setRemoveError(undefined);
    try {
      const res = await fetch(
        `/admin/pages/${pageId}/bindings/${binding.id}`,
        { method: "DELETE" },
      );
      const data = (await res.json()) as { ok: boolean };
      if (data.ok) {
        setBinding(null);
      } else {
        setRemoveError("remove_error");
      }
    } catch {
      setRemoveError("remove_error");
    } finally {
      setRemoving(false);
    }
  }, [pageId, binding?.id]);

  // -------------------------------------------------------------------------
  // Computed URLs
  // -------------------------------------------------------------------------

  const previewUrl = buildPreviewUrl(pageSlug, selectedEntryId);
  const editEntryUrl = buildEditEntryUrl(selectedEntryId);

  // -------------------------------------------------------------------------
  // Result
  // -------------------------------------------------------------------------

  return {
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
    refetchBinding,
    refetchResolvedValue,
    previewUrl,
    editEntryUrl,
    errors: {
      binding: bindingError,
      entries: entriesError,
      value: valueError,
      save: saveError,
      remove: removeError,
    },
    loading: {
      binding: status === "loading",
      contentTypes: loadingContentTypes,
      fields: loadingFields,
      entries: loadingEntries,
      value: loadingValue,
      saving,
      removing,
    },
  };
}
