"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MediaAssetPickerModal } from "@/components/admin/media/MediaAssetPickerModal";
import { he } from "@/lib/i18n/he";
import type { MediaAsset } from "@/lib/media/media-assets";

type LogoBrandingEditorProps = {
  initialLogoMediaAssetId: string | null;
};

type SaveState = "idle" | "saving" | "saved" | "error";

type LogoBrandingUpdateResult =
  | { ok: true }
  | { ok: false; error?: string };

const t = he.admin.design;

function errorLabel(errorCode: string | undefined): string {
  if (errorCode === "media_asset_not_found") {
    return t.logoMediaAssetNotFound;
  }

  if (errorCode === "media_asset_not_image") {
    return t.logoMediaAssetNotImage;
  }

  return t.logoSaveFailed;
}

export function LogoBrandingEditor({
  initialLogoMediaAssetId,
}: LogoBrandingEditorProps) {
  const router = useRouter();
  const [logoMediaAssetId, setLogoMediaAssetId] = useState(
    initialLogoMediaAssetId,
  );
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [error, setError] = useState<string | null>(null);

  async function saveLogo(nextLogoMediaAssetId: string | null) {
    setSaveState("saving");
    setError(null);

    try {
      const response = await fetch("/admin/design/branding/logo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ logoMediaAssetId: nextLogoMediaAssetId }),
      });
      const result = (await response.json()) as LogoBrandingUpdateResult;

      if (!response.ok || !result.ok) {
        const errorCode = result.ok ? undefined : result.error;
        setSaveState("error");
        setError(errorLabel(errorCode));
        return;
      }

      setLogoMediaAssetId(nextLogoMediaAssetId);
      setSaveState("saved");
      router.refresh();
    } catch {
      setSaveState("error");
      setError(t.logoSaveFailed);
    }
  }

  function handleSelect(asset: MediaAsset) {
    setIsPickerOpen(false);
    void saveLogo(asset.id);
  }

  function handleClear() {
    void saveLogo(null);
  }

  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-5">
      <div className="max-w-2xl">
        <h3 className="text-lg font-semibold text-zinc-950">
          {t.logoBrandingTitle}
        </h3>
        <p className="mt-2 text-sm leading-7 text-zinc-600">
          {t.logoBrandingDescription}
        </p>
      </div>

      <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex h-24 w-40 items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50">
          {logoMediaAssetId ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              alt={t.logoAlt}
              className="max-h-full max-w-full object-contain"
              src={`/media/${logoMediaAssetId}`}
            />
          ) : (
            <span className="px-4 text-center text-sm text-zinc-400">
              {t.noLogoPlaceholder}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            className="rounded-md bg-zinc-950 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-400"
            disabled={saveState === "saving"}
            onClick={() => setIsPickerOpen(true)}
            type="button"
          >
            {logoMediaAssetId ? t.replaceLogo : t.chooseLogo}
          </button>

          {logoMediaAssetId ? (
            <button
              className="rounded-md border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:bg-zinc-100"
              disabled={saveState === "saving"}
              onClick={handleClear}
              type="button"
            >
              {t.clearLogo}
            </button>
          ) : null}

          {saveState === "saving" ? (
            <p className="text-sm font-medium text-zinc-500">{t.logoSaving}</p>
          ) : null}
          {saveState === "saved" ? (
            <p className="text-sm font-medium text-emerald-700">
              {t.logoSaved}
            </p>
          ) : null}
          {saveState === "error" && error ? (
            <p className="text-sm font-medium text-red-700">{error}</p>
          ) : null}
        </div>
      </div>

      {isPickerOpen ? (
        <MediaAssetPickerModal
          kind="image"
          onClose={() => setIsPickerOpen(false)}
          onSelect={handleSelect}
        />
      ) : null}
    </div>
  );
}
