"use client";

import type {
  FeatureListColumns,
  FeatureListIconStyle,
  FeatureListLayout,
  FeatureListWidgetProps,
} from "@/lib/grid-cms/schema";
import {
  FEATURE_LIST_ALIGNS,
  FEATURE_LIST_COLUMNS,
  FEATURE_LIST_ICON_STYLES,
  FEATURE_LIST_LAYOUTS,
  MAX_FEATURE_LIST_ITEMS,
  addFeatureItem,
  moveFeatureItem,
  normalizeFeatureListProps,
  removeFeatureItem,
  setFeatureListOption,
  updateFeatureItem,
  type FeatureListAlign,
} from "@/lib/grid-cms/feature-list-utils";
import { listIconEntries } from "@/lib/grid-cms/icon-registry";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass, textareaClass } from "../field-styles";

const featureT = he.admin.pages.detail.structuredEditor.widgetEditor.featureList;
const ICON_OPTIONS = listIconEntries().map((e) => e.id);

type Props = {
  props: FeatureListWidgetProps;
  onChange: (next: Partial<FeatureListWidgetProps>) => void;
};

export function FeatureListContentEditor({ props, onChange }: Props) {
  const normalized = normalizeFeatureListProps(props);
  const atMax = normalized.items.length >= MAX_FEATURE_LIST_ITEMS;
  const showIconPicker = normalized.iconStyle === "icon";

  return (
    <div className="grid gap-3">
      <p className="text-xs leading-5 text-zinc-500">{featureT.description}</p>

      {/* Display options */}
      <div className="grid gap-3 md:grid-cols-2">
        <Field label={featureT.layout}>
          <select
            value={normalized.layout}
            onChange={(e) =>
              onChange(setFeatureListOption(normalized, { layout: e.target.value as FeatureListLayout }))
            }
            className={inputClass}
          >
            {FEATURE_LIST_LAYOUTS.map((l) => (
              <option key={l} value={l}>
                {featureT.layoutOptions[l]}
              </option>
            ))}
          </select>
        </Field>

        <Field label={featureT.columns}>
          <select
            value={String(normalized.columns)}
            onChange={(e) =>
              onChange(
                setFeatureListOption(normalized, {
                  columns: Number(e.target.value) as FeatureListColumns,
                }),
              )
            }
            className={inputClass}
          >
            {FEATURE_LIST_COLUMNS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>

        <Field label={featureT.iconStyle}>
          <select
            value={normalized.iconStyle}
            onChange={(e) =>
              onChange(
                setFeatureListOption(normalized, {
                  iconStyle: e.target.value as FeatureListIconStyle,
                }),
              )
            }
            className={inputClass}
          >
            {FEATURE_LIST_ICON_STYLES.map((s) => (
              <option key={s} value={s}>
                {featureT.iconStyleOptions[s]}
              </option>
            ))}
          </select>
        </Field>

        <Field label={featureT.align}>
          <select
            value={normalized.align}
            onChange={(e) =>
              onChange(setFeatureListOption(normalized, { align: e.target.value as FeatureListAlign }))
            }
            className={inputClass}
          >
            {FEATURE_LIST_ALIGNS.map((a) => (
              <option key={a} value={a}>
                {featureT.alignOptions[a]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {/* Items */}
      <div className="grid gap-2">
        <p className="text-[11.5px] font-semibold text-zinc-600">{featureT.itemsLabel}</p>

        {normalized.items.length === 0 ? (
          <p className="text-[11px] text-zinc-400">{featureT.emptyPlaceholder}</p>
        ) : null}

        {normalized.items.map((item, index) => (
          <div
            key={item.id}
            className="grid gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-zinc-500">{index + 1}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onChange(moveFeatureItem(normalized, index, -1))}
                  disabled={index === 0}
                  title={featureT.moveUp}
                  aria-label={featureT.moveUp}
                  className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => onChange(moveFeatureItem(normalized, index, 1))}
                  disabled={index === normalized.items.length - 1}
                  title={featureT.moveDown}
                  aria-label={featureT.moveDown}
                  className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => onChange(removeFeatureItem(normalized, item.id))}
                  title={featureT.removeItem}
                  aria-label={featureT.removeItem}
                  className="rounded border border-red-300 bg-white px-2 py-0.5 text-[11px] text-red-600 hover:bg-red-50"
                >
                  ✕
                </button>
              </div>
            </div>

            <Field label={featureT.titleLabel}>
              <input
                type="text"
                value={item.title}
                onChange={(e) =>
                  onChange(updateFeatureItem(normalized, item.id, { title: e.target.value }))
                }
                className={inputClass}
              />
            </Field>

            <Field label={featureT.textLabel}>
              <textarea
                value={item.text ?? ""}
                onChange={(e) =>
                  onChange(updateFeatureItem(normalized, item.id, { text: e.target.value }))
                }
                className={textareaClass}
                rows={2}
              />
            </Field>

            {showIconPicker ? (
              <Field label={featureT.iconLabel}>
                <select
                  value={item.icon ?? ""}
                  onChange={(e) =>
                    onChange(
                      updateFeatureItem(normalized, item.id, { icon: e.target.value || null }),
                    )
                  }
                  className={inputClass}
                  dir="ltr"
                >
                  <option value="">{featureT.iconNone}</option>
                  {ICON_OPTIONS.map((id) => (
                    <option key={id} value={id}>
                      {id}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => onChange(addFeatureItem(normalized))}
        disabled={atMax}
        className="rounded-md border border-indigo-300 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {featureT.addItem}
      </button>
      {atMax ? <p className="text-[11px] text-amber-600">{featureT.maxItemsReached}</p> : null}
    </div>
  );
}
