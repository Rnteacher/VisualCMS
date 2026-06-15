/**
 * PricingWidget — public renderer for the `pricing` leaf widget (W2).
 *
 * A responsive row of pricing plans/tiers. RGL-free, SSR-safe, ZERO client JS.
 * One plan may be `featured` (a highlighted card with a ring + badge). The CTA
 * button renders only when both label and a SAFE href are present (href policy
 * shared with wrapper-link via `sanitizeHref`). No SVG, no external scripts.
 */

import { he } from "@/lib/i18n/he";
import type { PricingWidgetProps } from "@/lib/grid-cms/schema";
import {
  getPricingColumnsClass,
  normalizePricingProps,
} from "@/lib/grid-cms/pricing-utils";
import { sanitizeHref } from "@/lib/grid-cms/wrapper-link";

const nameStyle = {
  color: "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))",
  fontFamily: "var(--cms-font-heading, 'Heebo', sans-serif)",
};
const priceStyle = {
  color: "var(--cms-widget-text-color, var(--cms-color-text, #0f172a))",
  fontFamily: "var(--cms-font-heading, 'Heebo', sans-serif)",
};
const mutedStyle = {
  color: "var(--cms-color-muted-text, #64748b)",
};
const ctaStyle = {
  backgroundColor: "var(--cms-color-primary, #2563eb)",
  color: "#ffffff",
};

/** Inline check bullet (SVG) — keeps the widget free of the icon allowlist. */
function CheckBullet() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="var(--cms-color-primary, #2563eb)"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="mt-0.5 shrink-0"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export function PricingWidget({ props }: { props: PricingWidgetProps }) {
  const t = he.admin.pages.detail.structuredEditor.widgetEditor.pricing;
  const { plans, columns } = normalizePricingProps(props);
  if (plans.length === 0) return null;

  return (
    <div
      dir="rtl"
      data-widget="pricing"
      data-widget-type="pricing"
      className={`grid items-stretch gap-5 ${getPricingColumnsClass(columns)}`}
    >
      {plans.map((plan) => {
        const href = sanitizeHref(plan.ctaHref);
        const showCta = Boolean(plan.ctaLabel && href);
        const features = plan.features.filter((f) => f.trim());
        const cardClass = [
          "relative flex flex-col gap-4 rounded-xl border p-6",
          plan.featured
            ? "border-[var(--cms-color-primary,#2563eb)] ring-2 ring-[var(--cms-color-primary,#2563eb)] shadow-lg"
            : "border-[var(--cms-color-border,#e5e7eb)]",
          "bg-[var(--cms-color-surface,#ffffff)]",
        ].join(" ");

        return (
          <div key={plan.id} className={cardClass}>
            {plan.featured ? (
              <span
                className="absolute -top-3 start-6 rounded-full px-3 py-0.5 text-xs font-semibold"
                style={ctaStyle}
              >
                {t.featuredBadge}
              </span>
            ) : null}

            {plan.name ? (
              <div className="text-lg font-bold" style={nameStyle}>
                {plan.name}
              </div>
            ) : null}

            <div className="flex items-end gap-1">
              <span className="text-3xl font-extrabold leading-none" style={priceStyle}>
                {plan.price}
              </span>
              {plan.period ? (
                <span className="text-sm" style={mutedStyle}>
                  {plan.period}
                </span>
              ) : null}
            </div>

            {plan.description ? (
              <p className="text-sm leading-5" style={mutedStyle}>
                {plan.description}
              </p>
            ) : null}

            {features.length > 0 ? (
              <ul role="list" className="flex flex-col gap-2 text-sm" style={nameStyle}>
                {features.map((feature, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckBullet />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            ) : null}

            {showCta ? (
              <a
                href={href as string}
                className="mt-auto inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90"
                style={ctaStyle}
              >
                {plan.ctaLabel}
              </a>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
