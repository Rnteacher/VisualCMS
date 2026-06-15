"use client";

import type { ImageCompareWidgetProps } from "@/lib/grid-cms/schema";
import {
  normalizeImageCompareProps,
  setImageCompareOption,
} from "@/lib/grid-cms/imagecompare-utils";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const t = he.admin.pages.detail.structuredEditor.widgetEditor.imageCompare;

type Props = {
  props: ImageCompareWidgetProps;
  onChange: (next: Partial<ImageCompareWidgetProps>) => void;
};

export function ImageCompareContentEditor({ props, onChange }: Props) {
  const n = normalizeImageCompareProps(props);

  return (
    <div className="grid gap-3" dir="rtl">
      <p className="text-xs leading-5 text-zinc-500">{t.description}</p>

      <Field label={t.beforeUrlLabel}>
        <input
          type="text"
          value={n.beforeUrl}
          onChange={(e) => onChange(setImageCompareOption(n, { beforeUrl: e.target.value }))}
          className={inputClass}
          dir="ltr"
          placeholder="https://... or /media/..."
        />
      </Field>
      <Field label={t.afterUrlLabel}>
        <input
          type="text"
          value={n.afterUrl}
          onChange={(e) => onChange(setImageCompareOption(n, { afterUrl: e.target.value }))}
          className={inputClass}
          dir="ltr"
          placeholder="https://... or /media/..."
        />
      </Field>

      <div className="grid gap-2 md:grid-cols-2">
        <Field label={t.beforeLabelLabel}>
          <input
            type="text"
            value={n.beforeLabel}
            onChange={(e) => onChange(setImageCompareOption(n, { beforeLabel: e.target.value }))}
            className={inputClass}
          />
        </Field>
        <Field label={t.afterLabelLabel}>
          <input
            type="text"
            value={n.afterLabel}
            onChange={(e) => onChange(setImageCompareOption(n, { afterLabel: e.target.value }))}
            className={inputClass}
          />
        </Field>
      </div>

      <div className="grid gap-2 md:grid-cols-2">
        <Field label={`${t.startPositionLabel}: ${n.startPosition}%`}>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={n.startPosition}
            onChange={(e) => onChange(setImageCompareOption(n, { startPosition: Number(e.target.value) }))}
            className="w-full"
            dir="ltr"
          />
        </Field>
        <Field label={t.orientationLabel}>
          <select
            value={n.orientation}
            onChange={(e) =>
              onChange(setImageCompareOption(n, { orientation: e.target.value as "horizontal" | "vertical" }))
            }
            className={inputClass}
          >
            <option value="horizontal">{t.orientationHorizontal}</option>
            <option value="vertical">{t.orientationVertical}</option>
          </select>
        </Field>
      </div>
    </div>
  );
}
