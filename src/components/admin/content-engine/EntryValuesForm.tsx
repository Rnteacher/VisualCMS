"use client";

import { useState } from "react";
import { he } from "@/lib/i18n/he";

type Field = {
  id?: string;
  key: string;
  label: string;
  fieldType: string;
  required?: boolean;
  sortOrder?: number;
};

type Props = {
  entryId: string;
  fields: Field[];
  /** Initial values keyed by fieldKey. */
  initialValues: Record<string, string>;
};

export function EntryValuesForm({ entryId, fields, initialValues }: Props) {
  const [values, setValues] = useState<Record<string, string>>(initialValues);
  const [pending, setPending] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const textFields = fields.filter((f) => f.fieldType === "text");
  const unsupportedFields = fields.filter((f) => f.fieldType !== "text");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSavedOk(false);
    setPending(true);

    // Build values payload — only text fields.
    const payload: Record<string, string> = {};
    for (const field of textFields) {
      payload[field.key] = values[field.key] ?? "";
    }

    try {
      const res = await fetch(
        `/admin/content-engine/entries/${encodeURIComponent(entryId)}/values`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ values: payload }),
        },
      );

      const data = (await res.json()) as { ok: boolean; error?: string };

      if (!data.ok) {
        setError(he.admin.contentEngine.valuesSaveFailed);
        return;
      }

      setSavedOk(true);
    } catch {
      setError(he.admin.contentEngine.valuesSaveFailed);
    } finally {
      setPending(false);
    }
  }

  if (fields.length === 0) {
    return (
      <p className="text-sm text-zinc-500">
        {he.admin.contentEngine.noEntries}
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      {textFields.map((field) => (
        <div key={field.key} className="flex flex-col gap-1">
          <label className="text-sm font-medium text-zinc-700">
            {field.label}
            {field.required && (
              <span className="mr-1 text-red-500" aria-hidden>*</span>
            )}
          </label>
          <input
            type="text"
            value={values[field.key] ?? ""}
            onChange={(e) =>
              setValues((prev) => ({ ...prev, [field.key]: e.target.value }))
            }
            disabled={pending}
            className="rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:outline-none disabled:opacity-50"
          />
        </div>
      ))}

      {unsupportedFields.map((field) => (
        <div key={field.key} className="flex flex-col gap-1">
          <label className="text-sm font-medium text-zinc-400">
            {field.label}{" "}
            <span className="text-xs text-zinc-400">({field.fieldType})</span>
          </label>
          <p className="text-xs text-zinc-400">
            {he.admin.contentEngine.unsupportedFieldType}
          </p>
        </div>
      ))}

      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
        >
          {pending
            ? he.admin.contentEngine.savingValues
            : he.admin.contentEngine.saveValues}
        </button>

        {savedOk && !error && (
          <span className="text-sm text-green-600">
            {he.admin.contentEngine.valuesSaved}
          </span>
        )}

        {error && (
          <span className="text-sm text-red-600">{error}</span>
        )}
      </div>
    </form>
  );
}
