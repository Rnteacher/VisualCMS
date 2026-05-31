"use client";

/**
 * SaveSectionPatternForm — Phase 6AC
 *
 * Compact form that saves the currently selected section as a reusable
 * section pattern via POST /admin/section-patterns.
 *
 * Constraints:
 *   - Does NOT mark the page layout dirty.
 *   - Does NOT trigger a page draft save.
 *   - Does NOT mutate the current layout or insert anything.
 *   - Does NOT call cloneSectionsForPatternInsert (that is for insertion, not saving).
 *   - Sends a JSON-safe clone of the section object to prevent accidental mutation.
 *
 * All display strings come from he.ts — no Hebrew is hard-coded here.
 */

import { useState } from "react";
import type { GridSection } from "@/lib/grid-cms/schema";
import { he } from "@/lib/i18n/he";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export type SaveSectionPatternFormProps = {
  section: GridSection;
};

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type FormStatus = "idle" | "saving" | "saved" | "error";

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

const t = he.admin.pages.detail.fullScreenEditor.sectionPattern;

const inputClass =
  "w-full rounded-md border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-[12.5px] text-slate-900 outline-none transition-colors focus:border-indigo-400 focus:bg-white focus:ring-1 focus:ring-indigo-400 disabled:opacity-50";

export function SaveSectionPatternForm({ section }: SaveSectionPatternFormProps) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState("general");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<FormStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function resetStatusOnChange() {
    if (status !== "idle") setStatus("idle");
    setErrorMessage(null);
  }

  async function handleSave() {
    if (!name.trim()) {
      setErrorMessage(t.nameRequired);
      return;
    }

    setStatus("saving");
    setErrorMessage(null);

    try {
      // JSON-safe clone prevents accidental mutation of live React state
      // and ensures the POST body is plain serialisable JSON.
      // Note: we do NOT call cloneSectionsForPatternInsert here — that
      // helper is for future insertion (ID remapping), not for saving the
      // pattern source.
      const sectionClone = JSON.parse(JSON.stringify(section)) as GridSection;

      const response = await fetch("/admin/section-patterns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || undefined,
          category: category.trim() || "general",
          sections: [sectionClone],
        }),
      });

      const result = (await response.json()) as { ok?: boolean; error?: string };

      if (!response.ok || !result.ok) {
        setStatus("error");
        setErrorMessage(mapError(result.error));
        return;
      }

      // Success — clear name and description, keep category
      setStatus("saved");
      setName("");
      setDescription("");
    } catch {
      setStatus("error");
      setErrorMessage(t.saveFailed);
    }
  }

  function mapError(error?: string): string {
    switch (error) {
      case "invalid_name":
        return t.nameRequired;
      case "invalid_category":
        return t.categoryRequired;
      case "invalid_sections":
      case "only_one_section_allowed":
      default:
        return t.saveFailed;
    }
  }

  const saveLabel =
    status === "saving"
      ? t.saving
      : status === "saved"
        ? t.saved
        : status === "error"
          ? t.saveFailed
          : t.save;

  const saveBtnClass =
    status === "saved"
      ? "bg-emerald-600 hover:bg-emerald-500"
      : status === "error"
        ? "bg-red-600 hover:bg-red-500"
        : "bg-indigo-600 hover:bg-indigo-500";

  return (
    <div className="space-y-2.5 rounded-lg border border-gray-200 bg-gray-50 p-3">
      {/* Section header */}
      <p className="text-[11.5px] font-semibold text-slate-700">
        {t.sectionTitle}
      </p>

      {/* Explanation hint */}
      <p className="text-[10.5px] leading-4 text-slate-400">
        {t.explanation}
      </p>

      {/* Pattern name */}
      <label className="flex flex-col gap-1">
        <span className="text-[11.5px] font-medium text-slate-500">
          {t.nameLabel}
        </span>
        <input
          type="text"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            resetStatusOnChange();
          }}
          placeholder={t.namePlaceholder}
          className={inputClass}
          dir="rtl"
          disabled={status === "saving"}
        />
      </label>

      {/* Category */}
      <label className="flex flex-col gap-1">
        <span className="text-[11.5px] font-medium text-slate-500">
          {t.categoryLabel}
        </span>
        <input
          type="text"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            resetStatusOnChange();
          }}
          placeholder={t.categoryGeneral}
          className={inputClass}
          dir="ltr"
          disabled={status === "saving"}
        />
      </label>

      {/* Description (optional) */}
      <label className="flex flex-col gap-1">
        <span className="text-[11.5px] font-medium text-slate-500">
          {t.descriptionLabel}
        </span>
        <input
          type="text"
          value={description}
          onChange={(e) => {
            setDescription(e.target.value);
            resetStatusOnChange();
          }}
          placeholder={t.descriptionPlaceholder}
          className={inputClass}
          dir="rtl"
          disabled={status === "saving"}
        />
      </label>

      {/* Inline error */}
      {errorMessage && (
        <p className="text-[11px] text-red-500">{errorMessage}</p>
      )}

      {/* Save button */}
      <button
        type="button"
        onClick={handleSave}
        disabled={status === "saving"}
        className={`w-full rounded-md px-3 py-2 text-xs font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${saveBtnClass}`}
      >
        {saveLabel}
      </button>
    </div>
  );
}
