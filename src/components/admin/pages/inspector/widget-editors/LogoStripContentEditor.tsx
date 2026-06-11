"use client";

import { useState } from "react";
import { MediaAssetPickerModal } from "@/components/admin/media/MediaAssetPickerModal";
import type {
  LogoStripAlign,
  LogoStripColumns,
  LogoStripLayout,
  LogoStripLogoSize,
  LogoStripWidgetProps,
} from "@/lib/grid-cms/schema";
import {
  LOGO_STRIP_ALIGNS,
  LOGO_STRIP_COLUMNS,
  LOGO_STRIP_LAYOUTS,
  LOGO_STRIP_SIZES,
  MAX_LOGO_STRIP_ITEMS,
  addLogoStripItem,
  clearLogoStripItemImage,
  moveLogoStripItem,
  normalizeLogoStripProps,
  removeLogoStripItem,
  safeLogoUrl,
  setLogoStripOption,
  updateLogoStripItem,
} from "@/lib/grid-cms/logo-strip-utils";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const logoT = he.admin.pages.detail.structuredEditor.widgetEditor.logoStrip;

type Props = {
  props: LogoStripWidgetProps;
  onChange: (next: Partial<LogoStripWidgetProps>) => void;
};

export function LogoStripContentEditor({ props, onChange }: Props) {
  const normalized = normalizeLogoStripProps(props);
  const atMax = normalized.items.length >= MAX_LOGO_STRIP_ITEMS;
  const [pickerItemId, setPickerItemId] = useState<string | null>(null);

  return (
    <div className="grid gap-3">
      <p className="text-xs leading-5 text-zinc-500">{logoT.description}</p>

      {/* Display options */}
      <div className="grid gap-3 md:grid-cols-2">
        <Field label={logoT.layout}>
          <select
            value={normalized.layout}
            onChange={(e) =>
              onChange(setLogoStripOption(normalized, { layout: e.target.value as LogoStripLayout }))
            }
            className={inputClass}
          >
            {LOGO_STRIP_LAYOUTS.map((l) => (
              <option key={l} value={l}>
                {logoT.layoutOptions[l]}
              </option>
            ))}
          </select>
        </Field>

        <Field label={logoT.columns}>
          <select
            value={String(normalized.columns)}
            onChange={(e) =>
              onChange(
                setLogoStripOption(normalized, {
                  columns: Number(e.target.value) as LogoStripColumns,
                }),
              )
            }
            className={inputClass}
          >
            {LOGO_STRIP_COLUMNS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>

        <Field label={logoT.logoSize}>
          <select
            value={normalized.logoSize}
            onChange={(e) =>
              onChange(
                setLogoStripOption(normalized, {
                  logoSize: e.target.value as LogoStripLogoSize,
                }),
              )
            }
            className={inputClass}
          >
            {LOGO_STRIP_SIZES.map((s) => (
              <option key={s} value={s}>
                {logoT.logoSizeOptions[s]}
              </option>
            ))}
          </select>
        </Field>

        <Field label={logoT.align}>
          <select
            value={normalized.align}
            onChange={(e) =>
              onChange(setLogoStripOption(normalized, { align: e.target.value as LogoStripAlign }))
            }
            className={inputClass}
          >
            {LOGO_STRIP_ALIGNS.map((a) => (
              <option key={a} value={a}>
                {logoT.alignOptions[a]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="flex flex-wrap gap-4">
        <label className="flex items-center gap-2 text-[11.5px] text-zinc-600">
          <input
            type="checkbox"
            checked={normalized.grayscale}
            onChange={(e) => onChange(setLogoStripOption(normalized, { grayscale: e.target.checked }))}
          />
          {logoT.grayscale}
        </label>
        <label className="flex items-center gap-2 text-[11.5px] text-zinc-600">
          <input
            type="checkbox"
            checked={normalized.showNames}
            onChange={(e) => onChange(setLogoStripOption(normalized, { showNames: e.target.checked }))}
          />
          {logoT.showNames}
        </label>
      </div>

      {/* Items */}
      <div className="grid gap-2">
        <p className="text-[11.5px] font-semibold text-zinc-600">{logoT.itemsLabel}</p>

        {normalized.items.length === 0 ? (
          <p className="text-[11px] text-zinc-400">{logoT.emptyPlaceholder}</p>
        ) : null}

        {normalized.items.map((item, index) => {
          const hrefInvalid =
            typeof item.href === "string" && item.href.length > 0 && !safeLogoUrl(item.href);
          return (
            <div
              key={item.id}
              className="grid gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-sky-700">
                  {logoT.selectedAsset}{" "}
                  <span dir="ltr" className="font-mono">
                    {item.mediaAssetId ?? "—"}
                  </span>
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onChange(moveLogoStripItem(normalized, index, -1))}
                    disabled={index === 0}
                    title={logoT.moveUp}
                    aria-label={logoT.moveUp}
                    className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange(moveLogoStripItem(normalized, index, 1))}
                    disabled={index === normalized.items.length - 1}
                    title={logoT.moveDown}
                    aria-label={logoT.moveDown}
                    className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange(removeLogoStripItem(normalized, item.id))}
                    title={logoT.removeLogo}
                    aria-label={logoT.removeLogo}
                    className="rounded border border-red-300 bg-white px-2 py-0.5 text-[11px] text-red-600 hover:bg-red-50"
                  >
                    ✕
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPickerItemId(item.id)}
                  className="rounded border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  {logoT.chooseImage}
                </button>
                {item.mediaAssetId || item.imageUrl ? (
                  <button
                    type="button"
                    onClick={() => onChange(clearLogoStripItemImage(normalized, item.id))}
                    className="rounded border border-zinc-200 bg-white px-2 py-0.5 text-xs text-zinc-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                  >
                    {logoT.clearImage}
                  </button>
                ) : null}
              </div>

              <Field label={logoT.nameLabel}>
                <input
                  type="text"
                  value={item.name}
                  onChange={(e) =>
                    onChange(updateLogoStripItem(normalized, item.id, { name: e.target.value }))
                  }
                  className={inputClass}
                />
              </Field>

              <Field label={logoT.imageUrlLabel}>
                <input
                  type="text"
                  value={item.imageUrl ?? ""}
                  onChange={(e) =>
                    onChange(updateLogoStripItem(normalized, item.id, { imageUrl: e.target.value }))
                  }
                  className={inputClass}
                  dir="ltr"
                  placeholder="https://..."
                />
              </Field>

              <Field label={logoT.hrefLabel}>
                <input
                  type="text"
                  value={item.href ?? ""}
                  onChange={(e) =>
                    onChange(updateLogoStripItem(normalized, item.id, { href: e.target.value }))
                  }
                  className={inputClass}
                  dir="ltr"
                  placeholder="https://..."
                />
              </Field>
              {hrefInvalid ? (
                <p className="text-[10.5px] leading-4 text-amber-600">{logoT.invalidUrlHint}</p>
              ) : null}
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => onChange(addLogoStripItem(normalized))}
        disabled={atMax}
        className="rounded-md border border-indigo-300 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {logoT.addLogo}
      </button>
      {atMax ? <p className="text-[11px] text-amber-600">{logoT.maxItemsReached}</p> : null}

      {pickerItemId ? (
        <MediaAssetPickerModal
          kind="image"
          onSelect={(asset) => {
            onChange(updateLogoStripItem(normalized, pickerItemId, { mediaAssetId: asset.id }));
            setPickerItemId(null);
          }}
          onClose={() => setPickerItemId(null)}
        />
      ) : null}
    </div>
  );
}
