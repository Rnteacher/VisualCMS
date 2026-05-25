"use client";

/**
 * MediaAssetPickerModal — lightweight media picker for the visual editor
 * inspector.
 *
 * Renders a fixed overlay with a scrollable grid of registered media assets.
 * The caller passes an `onSelect` callback that receives the chosen asset
 * and an `onClose` callback for cancel/backdrop-click.
 *
 * Data source:
 *   Fetches from GET /admin/media/picker (server route handler).
 *   No Supabase client, no service-role key, no Drive API in this component.
 *
 * Props:
 *   kind     — optional kind filter forwarded to the route as `?kind=`
 *   onSelect — called with the full MediaAsset when the user picks one
 *   onClose  — called on cancel or backdrop click
 *
 * All UI strings come from he.ts — no Hebrew hard-coded here.
 */

import { useEffect, useState } from "react";
import type { MediaAsset, MediaAssetKind } from "@/lib/media/media-assets";
import { he } from "@/lib/i18n/he";

const mt = he.admin.media;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type PickerStatus = "loading" | "loaded" | "error";

type PickerResponse =
  | { ok: true; assets: MediaAsset[] }
  | { ok: false; error: string };

type Props = {
  kind?: MediaAssetKind;
  onSelect: (asset: MediaAsset) => void;
  onClose: () => void;
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function MediaAssetPickerModal({ kind, onSelect, onClose }: Props) {
  const [search, setSearch] = useState("");
  // The submitted search value drives the fetch — only updates on form submit.
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [status, setStatus] = useState<PickerStatus>("loading");

  // Fetch (or re-fetch) assets whenever the submitted search or kind changes.
  useEffect(() => {
    let cancelled = false;

    async function load() {
      setStatus("loading");

      const params = new URLSearchParams();
      if (kind) params.set("kind", kind);
      if (submittedSearch) params.set("q", submittedSearch);

      try {
        const res = await fetch(
          `/admin/media/picker?${params.toString()}`,
        );
        const data = (await res.json()) as PickerResponse;
        if (cancelled) return;
        if (data.ok) {
          setAssets(data.assets);
          setStatus("loaded");
        } else {
          setStatus("error");
        }
      } catch {
        if (!cancelled) setStatus("error");
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [kind, submittedSearch]);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setSubmittedSearch(search);
  }

  // Close on backdrop click (only when the click target is the backdrop itself).
  function handleBackdropClick(e: React.MouseEvent<HTMLDivElement>) {
    if (e.target === e.currentTarget) onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
      onClick={handleBackdropClick}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
        dir="rtl"
      >
        {/* ── Header ── */}
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
          <h2 className="text-base font-semibold text-zinc-900">
            {mt.pickerTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={mt.pickerCancel}
            className="rounded p-1 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600"
          >
            ✕
          </button>
        </div>

        {/* ── Search bar ── */}
        <div className="border-b border-zinc-100 px-5 py-3">
          <form onSubmit={handleSearch} className="flex gap-2">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={mt.pickerSearchPlaceholder}
              className="flex-1 rounded border border-zinc-200 px-3 py-1.5 text-sm text-zinc-900 focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400"
            />
            <button
              type="submit"
              className="rounded border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100"
            >
              {mt.pickerSearchLabel}
            </button>
          </form>
        </div>

        {/* ── Asset grid ── */}
        <div className="flex-1 overflow-y-auto p-5">
          {status === "loading" ? (
            <p className="py-12 text-center text-sm text-zinc-400">
              {mt.pickerLoading}
            </p>
          ) : status === "error" ? (
            <p className="py-12 text-center text-sm text-red-500">
              {mt.pickerFailed}
            </p>
          ) : assets.length === 0 ? (
            <p className="py-12 text-center text-sm text-zinc-400">
              {mt.pickerEmpty}
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              {assets.map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => onSelect(asset)}
                  className="group flex flex-col items-center gap-2 rounded-lg border border-zinc-200 bg-white p-2 text-center transition-colors hover:border-indigo-400 hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                >
                  {/* Thumbnail or placeholder — proxy URL keeps Drive auth
                      server-side; only image/* assets have a thumbnail. */}
                  {asset.mime_type.startsWith("image/") ? (
                    <div className="h-20 w-full overflow-hidden rounded">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/admin/media/${asset.id}/thumbnail`}
                        alt={asset.name}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="flex h-20 w-full items-center justify-center rounded bg-zinc-100 text-xs text-zinc-400">
                      {mt.noThumbnail}
                    </div>
                  )}

                  {/* Asset name */}
                  <span className="line-clamp-2 text-xs text-zinc-700 group-hover:text-indigo-700">
                    {asset.name}
                  </span>

                  {/* "Select" badge — appears on hover */}
                  <span className="rounded bg-indigo-600 px-2 py-0.5 text-xs font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
                    {mt.pickerSelect}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ── Footer ── */}
        <div className="flex justify-end border-t border-zinc-200 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50"
          >
            {mt.pickerCancel}
          </button>
        </div>
      </div>
    </div>
  );
}
