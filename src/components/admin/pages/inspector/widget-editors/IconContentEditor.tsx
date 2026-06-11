"use client";

import { useMemo, useState } from "react";
import type { IconWidgetProps } from "@/lib/grid-cms/schema";
import {
  FOUNDATION_TONES,
  ICON_SIZES,
  type IconName,
} from "@/lib/grid-cms/foundation-widgets";
import { listIconEntries } from "@/lib/grid-cms/icon-registry";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const iconT = he.admin.pages.detail.structuredEditor.widgetEditor.icon;

type Props = {
  props: IconWidgetProps;
  onChange: (next: Partial<IconWidgetProps>) => void;
};

const ALL_ICONS = listIconEntries();

export function IconContentEditor({ props, onChange }: Props) {
  const decorative = props.decorative !== false;
  const selected: IconName = props.icon ?? "star";
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ALL_ICONS;
    return ALL_ICONS.filter((entry) => {
      const label = (iconT.iconOptions[entry.id] ?? "").toLowerCase();
      return entry.id.toLowerCase().includes(q) || label.includes(q);
    });
  }, [query]);

  return (
    <div className="grid gap-3">
      {/* Visual icon picker */}
      <Field label={iconT.pickerTitle}>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={iconT.searchPlaceholder}
          className={inputClass}
          aria-label={iconT.searchPlaceholder}
        />
        <div
          dir="rtl"
          className="mt-2 grid max-h-56 grid-cols-5 gap-2 overflow-y-auto rounded-md border border-zinc-200 bg-zinc-50 p-2"
        >
          {filtered.map(({ id, Icon }) => {
            const isSelected = id === selected;
            const label = iconT.iconOptions[id] ?? id;
            return (
              <button
                key={id}
                type="button"
                title={label}
                aria-label={label}
                aria-pressed={isSelected}
                onClick={() => onChange({ icon: id })}
                className={`flex aspect-square items-center justify-center rounded-md border bg-white transition ${
                  isSelected
                    ? "border-sky-500 text-sky-600 ring-2 ring-sky-300"
                    : "border-zinc-200 text-zinc-600 hover:border-zinc-300 hover:text-zinc-900"
                }`}
              >
                <Icon width={22} height={22} strokeWidth={1.75} aria-hidden="true" />
              </button>
            );
          })}
          {filtered.length === 0 ? (
            <p className="col-span-5 py-3 text-center text-xs text-zinc-400">
              {iconT.searchEmpty}
            </p>
          ) : null}
        </div>
        <p className="mt-1 text-xs text-zinc-500">
          {iconT.selectedLabel}: {iconT.iconOptions[selected] ?? selected}
        </p>
      </Field>

      <div className="grid gap-3 md:grid-cols-2">
        <Field label={iconT.size}>
          <select
            value={props.size ?? "md"}
            onChange={(e) =>
              onChange({ size: e.target.value as IconWidgetProps["size"] })
            }
            className={inputClass}
          >
            {ICON_SIZES.map((size) => (
              <option key={size} value={size}>
                {iconT.sizeOptions[size]}
              </option>
            ))}
          </select>
        </Field>

        <Field label={iconT.tone}>
          <select
            value={props.tone ?? "primary"}
            onChange={(e) =>
              onChange({ tone: e.target.value as IconWidgetProps["tone"] })
            }
            className={inputClass}
          >
            {FOUNDATION_TONES.map((tone) => (
              <option key={tone} value={tone}>
                {iconT.toneOptions[tone]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <label className="flex items-start gap-2 rounded border border-zinc-200 bg-zinc-50 p-2 text-xs text-zinc-600">
        <input
          type="checkbox"
          checked={decorative}
          onChange={(e) => onChange({ decorative: e.target.checked })}
          className="mt-0.5"
        />
        <span>
          <span className="block font-semibold text-zinc-700">
            {iconT.decorative}
          </span>
          <span>{iconT.decorativeHint}</span>
        </span>
      </label>

      <div>
        <Field label={iconT.label}>
          <input
            type="text"
            value={props.label ?? ""}
            onChange={(e) => onChange({ label: e.target.value })}
            className={inputClass}
            aria-describedby="icon-label-help"
          />
        </Field>
        <p id="icon-label-help" className="mt-1 text-xs leading-5 text-zinc-500">
          {decorative ? iconT.labelDecorativeHint : iconT.labelAccessibleHint}
        </p>
      </div>
    </div>
  );
}
