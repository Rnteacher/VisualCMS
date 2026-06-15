"use client";

import type {
  ButtonSize,
  ButtonStyleKind,
  ButtonWidgetProps,
} from "@/lib/grid-cms/schema";
import {
  BUTTON_SIZES,
  BUTTON_STYLES,
  normalizeButtonProps,
  setButtonOptions,
} from "@/lib/grid-cms/button-utils";
import { ICON_REGISTRY } from "@/lib/grid-cms/icon-registry";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { HrefPrefixButtons } from "../HrefPrefixButtons";
import { inputClass } from "../field-styles";
import { shouldShowHrefWarning } from "../inspector-helpers";

const t = he.admin.pages.detail.structuredEditor.widgetEditor;
const buttonT = t.button;
const iconLabels = t.icon.iconOptions;

const BUTTON_VARIANTS: NonNullable<ButtonWidgetProps["variant"]>[] = [
  "primary",
  "secondary",
  "accent",
];
const ICON_IDS = Object.keys(ICON_REGISTRY);

type Props = {
  props: ButtonWidgetProps;
  onChange: (next: Partial<ButtonWidgetProps>) => void;
};

export function ButtonContentEditor({ props, onChange }: Props) {
  const n = normalizeButtonProps(props);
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

      <div className="grid grid-cols-2 gap-2">
        <Field label={buttonT.style}>
          <select
            value={n.buttonStyle}
            onChange={(e) =>
              onChange(setButtonOptions(props, { buttonStyle: e.target.value as ButtonStyleKind }))
            }
            className={inputClass}
          >
            {BUTTON_STYLES.map((s) => (
              <option key={s} value={s}>
                {buttonT.styleOptions[s]}
              </option>
            ))}
          </select>
        </Field>
        <Field label={buttonT.size}>
          <select
            value={n.size}
            onChange={(e) =>
              onChange(setButtonOptions(props, { size: e.target.value as ButtonSize }))
            }
            className={inputClass}
          >
            {BUTTON_SIZES.map((s) => (
              <option key={s} value={s}>
                {buttonT.sizeOptions[s]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <label className="inline-flex items-center gap-2 text-xs text-zinc-700">
        <input
          type="checkbox"
          checked={n.fullWidth}
          onChange={(e) => onChange(setButtonOptions(props, { fullWidth: e.target.checked }))}
        />
        {buttonT.fullWidth}
      </label>

      <div className="grid grid-cols-2 gap-2">
        <Field label={buttonT.icon}>
          <select
            value={n.icon ?? ""}
            onChange={(e) =>
              onChange(setButtonOptions(props, { icon: e.target.value || undefined }))
            }
            className={inputClass}
          >
            <option value="">{buttonT.iconNone}</option>
            {ICON_IDS.map((id) => (
              <option key={id} value={id}>
                {iconLabels[id as keyof typeof iconLabels] ?? id}
              </option>
            ))}
          </select>
        </Field>
        {n.icon ? (
          <Field label={buttonT.iconPosition}>
            <select
              value={n.iconPosition}
              onChange={(e) =>
                onChange(
                  setButtonOptions(props, {
                    iconPosition: e.target.value as "start" | "end",
                  }),
                )
              }
              className={inputClass}
            >
              <option value="start">{buttonT.iconStart}</option>
              <option value="end">{buttonT.iconEnd}</option>
            </select>
          </Field>
        ) : null}
      </div>
    </div>
  );
}
