"use client";

import type { PricingColumns, PricingWidgetProps } from "@/lib/grid-cms/schema";
import {
  MAX_PRICING_FEATURES,
  MAX_PRICING_PLANS,
  PRICING_COLUMNS,
  addPricingFeature,
  addPricingPlan,
  movePricingPlan,
  normalizePricingProps,
  removePricingFeature,
  removePricingPlan,
  setPricingOption,
  updatePricingFeature,
  updatePricingPlan,
} from "@/lib/grid-cms/pricing-utils";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const t = he.admin.pages.detail.structuredEditor.widgetEditor.pricing;

type Props = {
  props: PricingWidgetProps;
  onChange: (next: Partial<PricingWidgetProps>) => void;
};

export function PricingContentEditor({ props, onChange }: Props) {
  const normalized = normalizePricingProps(props);
  const atMax = normalized.plans.length >= MAX_PRICING_PLANS;

  return (
    <div className="grid gap-3" dir="rtl">
      <p className="text-xs leading-5 text-zinc-500">{t.description}</p>

      <Field label={t.columns}>
        <select
          value={String(normalized.columns)}
          onChange={(e) =>
            onChange(
              setPricingOption(normalized, {
                columns: Number(e.target.value) as PricingColumns,
              }),
            )
          }
          className={inputClass}
        >
          {PRICING_COLUMNS.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </Field>

      <div className="grid gap-2">
        <p className="text-[11.5px] font-semibold text-zinc-600">{t.plansLabel}</p>

        {normalized.plans.length === 0 ? (
          <p className="text-[11px] text-zinc-400">{t.emptyPlaceholder}</p>
        ) : null}

        {normalized.plans.map((plan, index) => (
          <div
            key={plan.id}
            className="grid gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-zinc-500">
                {index + 1}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onChange(movePricingPlan(normalized, index, -1))}
                  disabled={index === 0}
                  title={t.moveUp}
                  aria-label={t.moveUp}
                  className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => onChange(movePricingPlan(normalized, index, 1))}
                  disabled={index === normalized.plans.length - 1}
                  title={t.moveDown}
                  aria-label={t.moveDown}
                  className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => onChange(removePricingPlan(normalized, plan.id))}
                  title={t.removePlan}
                  aria-label={t.removePlan}
                  className="rounded border border-red-300 bg-white px-2 py-0.5 text-[11px] text-red-600 hover:bg-red-50"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="grid gap-2 md:grid-cols-2">
              <Field label={t.nameLabel}>
                <input
                  type="text"
                  value={plan.name}
                  onChange={(e) =>
                    onChange(updatePricingPlan(normalized, plan.id, { name: e.target.value }))
                  }
                  className={inputClass}
                />
              </Field>
              <Field label={t.priceLabel}>
                <input
                  type="text"
                  value={plan.price}
                  onChange={(e) =>
                    onChange(updatePricingPlan(normalized, plan.id, { price: e.target.value }))
                  }
                  className={inputClass}
                />
              </Field>
              <Field label={t.periodLabel}>
                <input
                  type="text"
                  value={plan.period ?? ""}
                  onChange={(e) =>
                    onChange(updatePricingPlan(normalized, plan.id, { period: e.target.value }))
                  }
                  className={inputClass}
                />
              </Field>
              <Field label={t.descriptionLabel}>
                <input
                  type="text"
                  value={plan.description ?? ""}
                  onChange={(e) =>
                    onChange(
                      updatePricingPlan(normalized, plan.id, { description: e.target.value }),
                    )
                  }
                  className={inputClass}
                />
              </Field>
            </div>

            {/* Features */}
            <div className="grid gap-1.5">
              <p className="text-[11px] font-semibold text-zinc-500">{t.featuresLabel}</p>
              {plan.features.map((feature, fIdx) => (
                <div key={fIdx} className="flex items-center gap-1">
                  <input
                    type="text"
                    value={feature}
                    onChange={(e) =>
                      onChange(updatePricingFeature(normalized, plan.id, fIdx, e.target.value))
                    }
                    className={inputClass}
                  />
                  <button
                    type="button"
                    onClick={() => onChange(removePricingFeature(normalized, plan.id, fIdx))}
                    title={t.removeFeature}
                    aria-label={t.removeFeature}
                    className="rounded border border-red-300 bg-white px-2 py-1 text-[11px] text-red-600 hover:bg-red-50"
                  >
                    ✕
                  </button>
                </div>
              ))}
              {plan.features.length < MAX_PRICING_FEATURES ? (
                <button
                  type="button"
                  onClick={() => onChange(addPricingFeature(normalized, plan.id))}
                  className="self-start rounded border border-zinc-300 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100"
                >
                  {t.addFeature}
                </button>
              ) : null}
            </div>

            {/* CTA */}
            <div className="grid gap-2 md:grid-cols-2">
              <Field label={t.ctaLabelLabel}>
                <input
                  type="text"
                  value={plan.ctaLabel ?? ""}
                  onChange={(e) =>
                    onChange(updatePricingPlan(normalized, plan.id, { ctaLabel: e.target.value }))
                  }
                  className={inputClass}
                />
              </Field>
              <Field label={t.ctaHrefLabel}>
                <input
                  type="text"
                  value={plan.ctaHref ?? ""}
                  onChange={(e) =>
                    onChange(updatePricingPlan(normalized, plan.id, { ctaHref: e.target.value }))
                  }
                  className={inputClass}
                  dir="ltr"
                  placeholder="/ or #section or https://..."
                />
              </Field>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-[11px] text-zinc-600">
              <input
                type="checkbox"
                checked={plan.featured === true}
                onChange={(e) =>
                  onChange(updatePricingPlan(normalized, plan.id, { featured: e.target.checked }))
                }
              />
              {t.featuredLabel}
            </label>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => onChange(addPricingPlan(normalized))}
        disabled={atMax}
        className="rounded-md border border-indigo-300 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {t.addPlan}
      </button>
      {atMax ? <p className="text-[11px] text-amber-600">{t.maxPlansReached}</p> : null}
    </div>
  );
}
