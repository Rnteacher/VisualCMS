"use client";

/**
 * InlineCreateContentType — L1 inline create-CPT dialog (M6 #21).
 *
 * A compact inline form to create a content type WITHOUT leaving the editor. It
 * validates with the pure `prepareNewContentType` (the same `normalizeContentKey`
 * /`isValidContentKey` the server applies), POSTs to the existing types route,
 * and reports the created key via `onCreated` so the caller can bind to it
 * immediately. Owner-verified UI over an asserted core + an existing endpoint.
 */

import { useState } from "react";
import { he } from "@/lib/i18n/he";
import { prepareNewContentType } from "@/lib/content-engine/helpers";

const t = he.admin.pages.detail.structuredEditor.inlineCreateType;

type Props = {
  /** Called with the new content type's key after a successful create. */
  onCreated: (key: string) => void;
};

export function InlineCreateContentType({ onCreated }: Props) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [key, setKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function reset() {
    setLabel("");
    setKey("");
    setError(null);
    setBusy(false);
  }

  async function submit() {
    const prepared = prepareNewContentType(key, label);
    if (!prepared.ok) {
      setError(prepared.error === "invalid_label" ? t.errorLabel : t.errorKey);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/admin/content-engine/types", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: prepared.key, label: prepared.label }),
      });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; contentType?: { key?: string } }
        | null;
      if (!res.ok || !data?.ok || !data.contentType?.key) {
        setError(t.errorFailed);
        setBusy(false);
        return;
      }
      onCreated(data.contentType.key);
      setOpen(false);
      reset();
    } catch {
      setError(t.errorFailed);
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="self-start rounded-md border border-zinc-300 bg-white px-2 py-1 text-[11px] font-medium text-zinc-600 hover:bg-zinc-50"
      >
        {t.openButton}
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-2.5" dir="rtl">
      <p className="text-[11.5px] font-semibold text-zinc-700">{t.title}</p>

      <label className="flex flex-col gap-1 text-[11px] text-zinc-500">
        {t.labelLabel}
        <input
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder={t.labelPlaceholder}
          className="rounded border border-zinc-300 px-2 py-1 text-[12px] text-zinc-800"
        />
      </label>

      <label className="flex flex-col gap-1 text-[11px] text-zinc-500">
        {t.keyLabel}
        <input
          type="text"
          value={key}
          dir="ltr"
          onChange={(e) => setKey(e.target.value)}
          placeholder="project"
          className="rounded border border-zinc-300 px-2 py-1 text-[12px] text-zinc-800"
        />
        <span className="text-[10px] text-zinc-400">{t.keyHint}</span>
      </label>

      {error ? <p className="text-[11px] text-red-600">{error}</p> : null}

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={submit}
          disabled={busy}
          className="rounded-md bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
        >
          {busy ? t.creating : t.create}
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            reset();
          }}
          className="rounded-md border border-zinc-300 px-2.5 py-1 text-[11px] font-medium text-zinc-600 hover:bg-white"
        >
          {t.cancel}
        </button>
      </div>
    </div>
  );
}
