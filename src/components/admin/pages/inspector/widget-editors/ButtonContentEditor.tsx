"use client";

import type { ButtonWidgetProps } from "@/lib/grid-cms/schema";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { HrefPrefixButtons } from "../HrefPrefixButtons";
import { inputClass } from "../field-styles";
import { shouldShowHrefWarning } from "../inspector-helpers";

const t = he.admin.pages.detail.structuredEditor.widgetEditor;
const buttonT = t.button;

const BUTTON_VARIANTS: NonNullable<ButtonWidgetProps["variant"]>[] = [
  "primary",
  "secondary",
  "accent",
];

type Props = {
  props: ButtonWidgetProps;
  onChange: (next: Partial<ButtonWidgetProps>) => void;
};

export function ButtonContentEditor({ props, onChange }: Props) {
  return (
    <div className="grid gap-3">
      <Field label={buttonT.label}>
        <input
          type="text"
          value={props.label}
          onChange={(e) => onChange({ label: e.target.value })}
          className={inputClass}
        />
      </Field>

      <div className="flex flex-col gap-1">
        <Field label={buttonT.href}>
          <input
            dir="ltr"
            type="text"
            value={props.href}
            onChange={(e) => onChange({ href: e.target.value })}
            className={inputClass}
            placeholder="https://..."
          />
        </Field>
        {shouldShowHrefWarning(props.href) ? (
          <p className="mt-0.5 text-xs text-amber-600">{t.hrefWarning}</p>
        ) : null}
        <HrefPrefixButtons
          value={props.href}
          onApply={(next) => onChange({ href: next })}
        />
      </div>

      <Field label={buttonT.variant}>
        <select
          value={props.variant ?? "primary"}
          onChange={(e) =>
            onChange({
              variant: e.target.value as NonNullable<ButtonWidgetProps["variant"]>,
            })
          }
          className={inputClass}
        >
          {BUTTON_VARIANTS.map((variant) => (
            <option key={variant} value={variant}>
              {buttonT.variantOptions[variant]}
            </option>
          ))}
        </select>
      </Field>
    </div>
  );
}
