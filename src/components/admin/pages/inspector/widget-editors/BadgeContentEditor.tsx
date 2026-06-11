"use client";

import type {
  BadgeSize,
  BadgeTone,
  BadgeVariant,
  BadgeWidgetProps,
} from "@/lib/grid-cms/schema";
import {
  BADGE_SIZES,
  BADGE_TONES,
  BADGE_VARIANTS,
  normalizeBadgeProps,
  setBadgeOptions,
} from "@/lib/grid-cms/badge-utils";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const badgeT = he.admin.pages.detail.structuredEditor.widgetEditor.badge;

type Props = {
  props: BadgeWidgetProps;
  onChange: (next: Partial<BadgeWidgetProps>) => void;
};

export function BadgeContentEditor({ props, onChange }: Props) {
  const normalized = normalizeBadgeProps(props);

  return (
    <div className="grid gap-3">
      <p className="text-xs leading-5 text-zinc-500">{badgeT.description}</p>

      <Field label={badgeT.textLabel}>
        <input
          type="text"
          value={normalized.text}
          onChange={(e) =>
            onChange(setBadgeOptions(normalized, { text: e.target.value }))
          }
          className={inputClass}
        />
      </Field>

      <div className="grid gap-3 md:grid-cols-3">
        <Field label={badgeT.variant}>
          <select
            value={normalized.variant}
            onChange={(e) =>
              onChange(
                setBadgeOptions(normalized, {
                  variant: e.target.value as BadgeVariant,
                }),
              )
            }
            className={inputClass}
          >
            {BADGE_VARIANTS.map((variant) => (
              <option key={variant} value={variant}>
                {badgeT.variantOptions[variant]}
              </option>
            ))}
          </select>
        </Field>

        <Field label={badgeT.tone}>
          <select
            value={normalized.tone}
            onChange={(e) =>
              onChange(
                setBadgeOptions(normalized, {
                  tone: e.target.value as BadgeTone,
                }),
              )
            }
            className={inputClass}
          >
            {BADGE_TONES.map((tone) => (
              <option key={tone} value={tone}>
                {badgeT.toneOptions[tone]}
              </option>
            ))}
          </select>
        </Field>

        <Field label={badgeT.size}>
          <select
            value={normalized.size}
            onChange={(e) =>
              onChange(
                setBadgeOptions(normalized, {
                  size: e.target.value as BadgeSize,
                }),
              )
            }
            className={inputClass}
          >
            {BADGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {badgeT.sizeOptions[size]}
              </option>
            ))}
          </select>
        </Field>
      </div>
    </div>
  );
}
