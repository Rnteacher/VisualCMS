"use client";

import { useState } from "react";
import { MediaAssetPickerModal } from "@/components/admin/media/MediaAssetPickerModal";
import type {
  GalleryAspectRatio,
  GalleryColumns,
  GalleryGap,
  GalleryLayout,
  GalleryWidgetProps,
} from "@/lib/grid-cms/schema";
import {
  GALLERY_ASPECT_RATIOS,
  GALLERY_COLUMNS,
  GALLERY_GAPS,
  GALLERY_LAYOUTS,
  MAX_GALLERY_ITEMS,
  addGalleryItem,
  clearGalleryItems,
  moveGalleryItem,
  normalizeGalleryProps,
  removeGalleryItem,
  setGalleryOption,
  updateGalleryItem,
} from "@/lib/grid-cms/gallery-utils";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const galleryT = he.admin.pages.detail.structuredEditor.widgetEditor.gallery;

type Props = {
  props: GalleryWidgetProps;
  onChange: (next: Partial<GalleryWidgetProps>) => void;
};

const layoutLabel: Record<GalleryLayout, string> = {
  grid: galleryT.layoutGrid,
  strip: galleryT.layoutStrip,
};

export function GalleryContentEditor({ props, onChange }: Props) {
  const normalized = normalizeGalleryProps(props);
  const [pickerOpen, setPickerOpen] = useState(false);
  const atMax = normalized.items.length >= MAX_GALLERY_ITEMS;

  return (
    <div className="grid gap-3">
      <p className="text-xs leading-5 text-zinc-500">{galleryT.description}</p>

      {/* Display options */}
      <div className="grid gap-3 md:grid-cols-2">
        <Field label={galleryT.layout}>
          <select
            value={normalized.layout}
            onChange={(e) =>
              onChange(setGalleryOption(normalized, { layout: e.target.value as GalleryLayout }))
            }
            className={inputClass}
          >
            {GALLERY_LAYOUTS.map((l) => (
              <option key={l} value={l}>
                {layoutLabel[l]}
              </option>
            ))}
          </select>
        </Field>

        <Field label={galleryT.columns}>
          <select
            value={String(normalized.columns)}
            onChange={(e) =>
              onChange(
                setGalleryOption(normalized, {
                  columns: Number(e.target.value) as GalleryColumns,
                }),
              )
            }
            className={inputClass}
          >
            {GALLERY_COLUMNS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>

        <Field label={galleryT.gap}>
          <select
            value={normalized.gap}
            onChange={(e) =>
              onChange(setGalleryOption(normalized, { gap: e.target.value as GalleryGap }))
            }
            className={inputClass}
          >
            {GALLERY_GAPS.map((g) => (
              <option key={g} value={g}>
                {galleryT.gapOptions[g]}
              </option>
            ))}
          </select>
        </Field>

        <Field label={galleryT.aspectRatio}>
          <select
            value={normalized.aspectRatio}
            onChange={(e) =>
              onChange(
                setGalleryOption(normalized, {
                  aspectRatio: e.target.value as GalleryAspectRatio,
                }),
              )
            }
            className={inputClass}
          >
            {GALLERY_ASPECT_RATIOS.map((r) => (
              <option key={r} value={r}>
                {galleryT.aspectRatioOptions[r]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <label className="flex items-center gap-2 text-[11.5px] text-zinc-600">
        <input
          type="checkbox"
          checked={normalized.showCaptions}
          onChange={(e) =>
            onChange(setGalleryOption(normalized, { showCaptions: e.target.checked }))
          }
        />
        {galleryT.showCaptions}
      </label>

      {/* Items */}
      <div className="grid gap-2">
        <div className="flex items-center justify-between">
          <p className="text-[11.5px] font-semibold text-zinc-600">
            {galleryT.itemsLabel}
          </p>
          {normalized.items.length > 0 ? (
            <button
              type="button"
              onClick={() => onChange(clearGalleryItems(normalized))}
              className="rounded border border-zinc-200 bg-white px-2 py-0.5 text-[11px] text-zinc-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
            >
              {galleryT.clearGallery}
            </button>
          ) : null}
        </div>

        {normalized.items.length === 0 ? (
          <p className="text-[11px] text-zinc-400">{galleryT.emptyPlaceholder}</p>
        ) : null}

        {normalized.items.map((item, index) => (
          <div
            key={item.id}
            className="grid gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-sky-700">
                {galleryT.selectedAsset}{" "}
                <span dir="ltr" className="font-mono">
                  {item.mediaAssetId ?? "—"}
                </span>
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onChange(moveGalleryItem(normalized, index, -1))}
                  disabled={index === 0}
                  title={galleryT.moveUp}
                  aria-label={galleryT.moveUp}
                  className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => onChange(moveGalleryItem(normalized, index, 1))}
                  disabled={index === normalized.items.length - 1}
                  title={galleryT.moveDown}
                  aria-label={galleryT.moveDown}
                  className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => onChange(removeGalleryItem(normalized, item.id))}
                  title={galleryT.removeImage}
                  aria-label={galleryT.removeImage}
                  className="rounded border border-red-300 bg-white px-2 py-0.5 text-[11px] text-red-600 hover:bg-red-50"
                >
                  ✕
                </button>
              </div>
            </div>

            <Field label={galleryT.altLabel}>
              <input
                type="text"
                value={item.alt ?? ""}
                onChange={(e) =>
                  onChange(updateGalleryItem(normalized, item.id, { alt: e.target.value }))
                }
                className={inputClass}
              />
            </Field>

            <Field label={galleryT.captionLabel}>
              <input
                type="text"
                value={item.caption ?? ""}
                onChange={(e) =>
                  onChange(
                    updateGalleryItem(normalized, item.id, { caption: e.target.value }),
                  )
                }
                className={inputClass}
              />
            </Field>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => setPickerOpen(true)}
        disabled={atMax}
        className="rounded-md border border-indigo-300 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {galleryT.addImage}
      </button>
      {atMax ? (
        <p className="text-[11px] text-amber-600">{galleryT.maxItemsReached}</p>
      ) : (
        <p className="text-[11px] text-zinc-400">{galleryT.pickerHelper}</p>
      )}

      {pickerOpen ? (
        <MediaAssetPickerModal
          kind="image"
          onSelect={(asset) => {
            onChange(addGalleryItem(normalized, asset.id));
            setPickerOpen(false);
          }}
          onClose={() => setPickerOpen(false)}
        />
      ) : null}
    </div>
  );
}
