import type { CtaWidgetProps } from "@/lib/grid-cms/schema";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { HrefPrefixButtons } from "../HrefPrefixButtons";
import { inputClass, textareaClass } from "../field-styles";
import { shouldShowHrefWarning } from "../inspector-helpers";

const t = he.admin.pages.detail.structuredEditor.widgetEditor;

const ctaAlignClasses: Record<CtaWidgetProps["align"], string> = {
  start: "items-start text-start",
  center: "items-center text-center",
  end: "items-end text-end",
};

type Props = {
  props: CtaWidgetProps;
  onChange: (next: Partial<CtaWidgetProps>) => void;
};

export function CtaContentEditor({ props, onChange }: Props) {
  const ctaT = t.cta;

  return (
    <div className="grid gap-3 md:grid-cols-2">
      <Field label={ctaT.heading}>
        <input
          type="text"
          value={props.heading}
          onChange={(e) => onChange({ heading: e.target.value })}
          className={inputClass}
        />
      </Field>

      <Field label={ctaT.align}>
        <select
          value={props.align}
          onChange={(e) =>
            onChange({ align: e.target.value as CtaWidgetProps["align"] })
          }
          className={inputClass}
        >
          <option value="start">{ctaT.alignOptions.start}</option>
          <option value="center">{ctaT.alignOptions.center}</option>
          <option value="end">{ctaT.alignOptions.end}</option>
        </select>
      </Field>

      <div className="md:col-span-2">
        <Field label={ctaT.body}>
          <textarea
            value={props.body}
            onChange={(e) => onChange({ body: e.target.value })}
            className={textareaClass}
          />
        </Field>
      </div>

      <Field label={ctaT.buttonLabel}>
        <input
          type="text"
          value={props.buttonLabel}
          onChange={(e) => onChange({ buttonLabel: e.target.value })}
          className={inputClass}
        />
      </Field>

      <div className="flex flex-col gap-1">
        <Field label={ctaT.buttonHref}>
          <input
            dir="ltr"
            type="text"
            value={props.buttonHref}
            onChange={(e) => onChange({ buttonHref: e.target.value })}
            className={inputClass}
            placeholder="https://..."
          />
        </Field>
        {shouldShowHrefWarning(props.buttonHref) ? (
          <p className="mt-0.5 text-xs text-amber-600">{t.hrefWarning}</p>
        ) : null}
        <HrefPrefixButtons
          value={props.buttonHref}
          onApply={(next) => onChange({ buttonHref: next })}
        />
      </div>

      <div className="md:col-span-2">
        <p className="mb-1.5 text-xs font-semibold text-zinc-500">
          {ctaT.previewTitle}
        </p>
        <div
          className={`flex flex-col rounded border border-zinc-200 bg-white p-4 ${
            ctaAlignClasses[props.align]
          }`}
        >
          <p className="text-sm font-bold text-zinc-900">
            {props.heading || ctaT.previewHeadingPlaceholder}
          </p>
          {props.body ? (
            <p className="mt-1.5 text-xs leading-5 text-zinc-500">
              {props.body}
            </p>
          ) : (
            <p className="mt-1.5 text-xs italic leading-5 text-zinc-300">
              {ctaT.previewBodyPlaceholder}
            </p>
          )}
          <a
            href={props.buttonHref || "#"}
            onClick={(e) => e.preventDefault()}
            className="cms-themed-button mt-3 inline-flex px-3 py-1.5 text-xs font-semibold"
          >
            {props.buttonLabel || ctaT.previewButtonPlaceholder}
          </a>
        </div>
      </div>
    </div>
  );
}
