"use client";

import type { FlipCardWidgetProps } from "@/lib/grid-cms/schema";
import { normalizeFlipCardProps, setFlipCardOption } from "@/lib/grid-cms/flipcard-utils";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass, textareaClass } from "../field-styles";

const t = he.admin.pages.detail.structuredEditor.widgetEditor.flipCard;

type Props = {
  props: FlipCardWidgetProps;
  onChange: (next: Partial<FlipCardWidgetProps>) => void;
};

export function FlipCardContentEditor({ props, onChange }: Props) {
  const n = normalizeFlipCardProps(props);

  return (
    <div className="grid gap-3" dir="rtl">
      <p className="text-xs leading-5 text-zinc-500">{t.description}</p>

      <div className="grid gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-2">
        <p className="text-[11px] font-semibold text-zinc-500">{t.frontLabel}</p>
        <Field label={t.headingLabel}>
          <input
            type="text"
            value={n.frontHeading}
            onChange={(e) => onChange(setFlipCardOption(n, { frontHeading: e.target.value }))}
            className={inputClass}
          />
        </Field>
        <Field label={t.textLabel}>
          <textarea
            value={n.frontText}
            onChange={(e) => onChange(setFlipCardOption(n, { frontText: e.target.value }))}
            className={textareaClass}
            rows={2}
          />
        </Field>
      </div>

      <div className="grid gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-2">
        <p className="text-[11px] font-semibold text-zinc-500">{t.backLabel}</p>
        <Field label={t.headingLabel}>
          <input
            type="text"
            value={n.backHeading}
            onChange={(e) => onChange(setFlipCardOption(n, { backHeading: e.target.value }))}
            className={inputClass}
          />
        </Field>
        <Field label={t.textLabel}>
          <textarea
            value={n.backText}
            onChange={(e) => onChange(setFlipCardOption(n, { backText: e.target.value }))}
            className={textareaClass}
            rows={2}
          />
        </Field>
      </div>

      <Field label={`${t.heightLabel}: ${n.height}px`}>
        <input
          type="range"
          min={120}
          max={800}
          step={10}
          value={n.height}
          onChange={(e) => onChange(setFlipCardOption(n, { height: Number(e.target.value) }))}
          className="w-full"
          dir="ltr"
        />
      </Field>
    </div>
  );
}
