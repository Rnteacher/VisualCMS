"use client";

import { useState } from "react";
import { MediaAssetPickerModal } from "@/components/admin/media/MediaAssetPickerModal";
import type { CardsWidgetItem, CardsWidgetProps } from "@/lib/grid-cms/schema";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass, textareaClass } from "../field-styles";
import { getInspectorPreviewSrc } from "../inspector-helpers";

const t = he.admin.pages.detail.structuredEditor.widgetEditor.cards;
const mediaT = he.admin.media;
const MAX_CARDS = 6;

const selectClass =
  "w-full rounded border border-zinc-200 bg-white px-2.5 py-1.5 text-sm text-zinc-900 " +
  "focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400";

type Props = {
  props: CardsWidgetProps;
  onChange: (next: Partial<CardsWidgetProps>) => void;
};

export function CardsContentEditor({ props, onChange }: Props) {
  const items = props.items ?? [];
  const [pickerItemIndex, setPickerItemIndex] = useState<number | null>(null);

  // ---------------------------------------------------------------------------
  // Item mutation helpers
  // ---------------------------------------------------------------------------

  function updateItem(
    idx: number,
    patch: Partial<CardsWidgetItem>,
  ): void {
    const next = items.map((item, i) =>
      i === idx ? { ...item, ...patch } : item,
    );
    onChange({ items: next });
  }

  function clearItemMediaAsset(idx: number): void {
    const next = items.map((item, i) => {
      if (i !== idx) return item;
      const { mediaAssetId: _mediaAssetId, ...rest } = item;
      return rest;
    });
    onChange({ items: next });
  }

  function addCard(): void {
    if (items.length >= MAX_CARDS) return;
    onChange({ items: [...items, { title: "" }] });
  }

  function removeCard(idx: number): void {
    onChange({ items: items.filter((_, i) => i !== idx) });
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <div className="grid gap-4">
      {/* X7N-Fix-2: make it unmistakable this is the legacy/simple cards widget,
          and point owners to CardsGrid for linked Cards. */}
      <div className="grid gap-1 rounded-md border border-amber-200 bg-amber-50/70 px-2.5 py-2">
        <p className="text-[11px] leading-4 text-amber-800">{t.legacyNote}</p>
        <p className="text-[11px] leading-4 text-amber-700">{t.linkedHint}</p>
      </div>

      {/* Section title */}
      <Field label={t.titleLabel}>
        <input
          type="text"
          value={props.title ?? ""}
          onChange={(e) => onChange({ title: e.target.value })}
          className={inputClass}
          dir="rtl"
        />
      </Field>

      {/* Intro text */}
      <Field label={t.introLabel}>
        <textarea
          value={props.intro ?? ""}
          onChange={(e) => onChange({ intro: e.target.value })}
          className={textareaClass}
          dir="rtl"
          rows={2}
        />
      </Field>

      {/* Columns select */}
      <Field label={t.columnsLabel}>
        <select
          value={props.columns ?? 3}
          onChange={(e) =>
            onChange({ columns: Number(e.target.value) as 2 | 3 | 4 })
          }
          className={selectClass}
          dir="ltr"
        >
          <option value={2}>2</option>
          <option value={3}>3</option>
          <option value={4}>4</option>
        </select>
      </Field>

      {/* Card list */}
      <div className="flex flex-col gap-2">
        <span className="text-xs font-semibold text-zinc-500">{t.itemsLabel}</span>

        {items.length === 0 ? (
          <p className="text-xs text-slate-400">{t.emptyCardsHint}</p>
        ) : (
          <div className="flex flex-col gap-3">
            {items.map((item, idx) => {
              const imagePreview = getInspectorPreviewSrc(
                item.imageUrl ?? "",
                800,
                item.mediaAssetId,
              );
              const imagePreviewSrc = imagePreview.previewSrc;

              return (
                <div
                  key={idx}
                  className="rounded-md border border-gray-200 bg-gray-50 p-2.5"
                >
                  {/* Card header row */}
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-500">
                      {idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeCard(idx)}
                      className="text-[11px] text-red-500 hover:text-red-700"
                    >
                      {t.removeCard}
                    </button>
                  </div>

                  <div className="grid gap-1.5">
                    {/* Title */}
                    <Field label={t.cardTitleLabel}>
                      <input
                        type="text"
                        value={item.title}
                        onChange={(e) => updateItem(idx, { title: e.target.value })}
                        className={inputClass}
                        dir="rtl"
                      />
                    </Field>

                    {/* Body text */}
                    <Field label={t.cardTextLabel}>
                      <textarea
                        value={item.text ?? ""}
                        onChange={(e) => updateItem(idx, { text: e.target.value })}
                        className={textareaClass}
                        dir="rtl"
                        rows={2}
                      />
                    </Field>

                    {/* Link href */}
                    <Field label={t.cardHrefLabel}>
                      <input
                        type="text"
                        value={item.href ?? ""}
                        onChange={(e) => updateItem(idx, { href: e.target.value })}
                        className={inputClass}
                        dir="ltr"
                        placeholder="/ or #section or https://..."
                      />
                    </Field>

                    {/* Link label */}
                    <Field label={t.cardLinkLabelLabel}>
                      <input
                        type="text"
                        value={item.linkLabel ?? ""}
                        onChange={(e) => updateItem(idx, { linkLabel: e.target.value })}
                        className={inputClass}
                        dir="rtl"
                      />
                    </Field>

                    {/* Image URL */}
                    <Field label={t.cardImageUrlLabel}>
                      <input
                        type="text"
                        value={item.imageUrl ?? ""}
                        onChange={(e) => updateItem(idx, { imageUrl: e.target.value })}
                        className={inputClass}
                        dir="ltr"
                        placeholder="https://..."
                      />
                    </Field>

                    {/* Media asset */}
                    <Field label={t.cardMediaAssetLabel}>
                      <div className="grid gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPickerItemIndex(idx)}
                            className="rounded border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                          >
                            {mediaT.chooseFromLibrary}
                          </button>
                          {item.mediaAssetId ? (
                            <>
                              <span className="text-xs font-medium text-sky-700">
                                {mediaT.selectedAsset}{" "}
                                <span dir="ltr" className="font-mono">
                                  {item.mediaAssetId}
                                </span>
                              </span>
                              <button
                                type="button"
                                onClick={() => clearItemMediaAsset(idx)}
                                className="rounded border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-xs text-zinc-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                              >
                                {mediaT.clearSelectedAsset}
                              </button>
                            </>
                          ) : null}
                        </div>

                        {imagePreviewSrc ? (
                          <div className="h-24 overflow-hidden rounded border border-zinc-200 bg-zinc-100">
                            <img
                              src={imagePreviewSrc}
                              alt={item.title || t.cardImagePreviewAlt}
                              className="h-full w-full object-cover"
                            />
                          </div>
                        ) : null}
                      </div>
                    </Field>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Add / max hint */}
        {items.length < MAX_CARDS ? (
          <button
            type="button"
            onClick={addCard}
            className="mt-1 self-start rounded border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50"
          >
            {t.addCard}
          </button>
        ) : (
          <p className="mt-1 text-xs text-slate-400">{t.maxCardsHint}</p>
        )}
      </div>

      {pickerItemIndex !== null ? (
        <MediaAssetPickerModal
          kind="image"
          onSelect={(asset) => {
            updateItem(pickerItemIndex, { mediaAssetId: asset.id });
            setPickerItemIndex(null);
          }}
          onClose={() => setPickerItemIndex(null)}
        />
      ) : null}
    </div>
  );
}
