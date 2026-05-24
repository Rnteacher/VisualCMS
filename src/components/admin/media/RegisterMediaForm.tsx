"use client";

/**
 * RegisterMediaForm — client component for registering a Google Drive file
 * as a media asset.
 *
 * POSTs to /admin/media/register (route handler).  Calls router.refresh()
 * on success so the server-rendered asset list re-fetches automatically.
 *
 * No Supabase import, no Drive API call, no file upload.
 * All Hebrew labels come from he.ts.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { he } from "@/lib/i18n/he";
import { parseDriveFileId } from "@/lib/media/drive-url";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const t = he.admin.media;

const inputClass =
  "w-full rounded border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 " +
  "focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400";

type RegisterStatus = "idle" | "registering" | "success" | "error";

// ---------------------------------------------------------------------------
// Field wrapper
// ---------------------------------------------------------------------------

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold text-zinc-500">{label}</span>
      {children}
    </label>
  );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function RegisterMediaForm() {
  const router = useRouter();

  const [driveInput, setDriveInput] = useState("");
  const [name, setName] = useState("");
  const [mimeType, setMimeType] = useState("");
  const [status, setStatus] = useState<RegisterStatus>("idle");
  const [errorKey, setErrorKey] = useState<string | null>(null);

  // Client-side Drive ID detection used only for the inline hint.
  // Actual validation is performed server-side in the route handler.
  const detectedId = parseDriveFileId(driveInput);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("registering");
    setErrorKey(null);

    try {
      const response = await fetch("/admin/media/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ driveInput, name, mimeType }),
      });

      const result = (await response.json()) as {
        ok?: boolean;
        error?: string;
      };

      if (!response.ok || !result.ok) {
        setErrorKey(result.error ?? null);
        setStatus("error");
        return;
      }

      // Success: clear fields and refresh the server-rendered list.
      setStatus("success");
      setDriveInput("");
      setName("");
      setMimeType("");
      router.refresh();
    } catch {
      setStatus("error");
      setErrorKey(null);
    }
  }

  // Map server error codes to Hebrew strings; fall back to the generic
  // failure message for unexpected codes.
  const errorMessage =
    errorKey && errorKey in t.registerErrors
      ? t.registerErrors[errorKey as keyof typeof t.registerErrors]
      : t.registerFailed;

  return (
    <section className="rounded-lg border border-indigo-200 bg-indigo-50 p-4">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-zinc-950">
          {t.registerTitle}
        </h2>
        <p className="mt-1 text-sm leading-6 text-zinc-600">
          {t.registerDescription}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        {/* Drive URL / file ID */}
        <Field label={t.driveInputLabel}>
          <input
            dir="ltr"
            type="text"
            value={driveInput}
            onChange={(e) => setDriveInput(e.target.value)}
            placeholder={t.driveInputPlaceholder}
            className={inputClass}
          />
          {/* Inline hint — shown when a file ID can be extracted client-side */}
          {driveInput.trim() && detectedId ? (
            <p className="text-xs font-medium text-emerald-600">
              ✓ {t.driveFileDetected}
            </p>
          ) : null}
        </Field>

        {/* Name + MIME type side by side on wider screens */}
        <div className="grid gap-3 md:grid-cols-2">
          <Field label={t.nameLabel}>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.namePlaceholder}
              className={inputClass}
            />
          </Field>

          <Field label={t.mimeTypeLabel}>
            <input
              dir="ltr"
              type="text"
              value={mimeType}
              onChange={(e) => setMimeType(e.target.value)}
              placeholder={t.mimeTypePlaceholder}
              className={inputClass}
            />
          </Field>
        </div>

        {/* Submit row */}
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <button
            type="submit"
            disabled={status === "registering"}
            className="self-start rounded-md border border-indigo-700 bg-indigo-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-600 disabled:cursor-not-allowed disabled:border-zinc-300 disabled:bg-zinc-300"
          >
            {status === "registering" ? t.registering : t.registerSubmit}
          </button>

          {status === "success" ? (
            <p className="text-sm font-medium text-emerald-700">
              {t.registerSuccess}
            </p>
          ) : null}

          {status === "error" ? (
            <p className="text-sm font-medium text-red-700">{errorMessage}</p>
          ) : null}
        </div>
      </form>
    </section>
  );
}
