/**
 * pricing-utils.ts — pure helpers for the `pricing` leaf widget (W2).
 *
 * A Pricing widget is a row of pricing plans/tiers. Each plan carries a name,
 * price, optional period/description, a bullet feature list, and an optional
 * CTA button. The public render is **pure HTML + CSS** (no client JS). It is
 * NOT a Design Unit and NOT a Container Widget — it holds no nested layouts and
 * never stores raw RGL.
 *
 * Rules (asserted in pricing.assertions.ts):
 *   - Pure functions only. No React, no DB, no I/O. Never mutate inputs.
 *   - Every plan gets a stable, unique `id`; duplicates/missing ids are repaired.
 *   - Text fields coerced to strings and length-capped; features capped per plan.
 *   - At most MAX_PRICING_PLANS plans.
 *   - At most ONE plan is `featured` (the first featured wins).
 */

import type { PricingColumns, PricingPlan, PricingWidgetProps } from "./schema";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const PRICING_COLUMNS = [2, 3, 4] as const;
export const MAX_PRICING_PLANS = 4;
export const MAX_PRICING_FEATURES = 10;

const MAX_NAME_LENGTH = 60;
const MAX_PRICE_LENGTH = 24;
const MAX_PERIOD_LENGTH = 24;
const MAX_DESCRIPTION_LENGTH = 160;
const MAX_FEATURE_LENGTH = 120;
const MAX_CTA_LABEL_LENGTH = 40;
const MAX_CTA_HREF_LENGTH = 2048;

const DEFAULT_COLUMNS: PricingColumns = 3;

export type NormalizedPricingProps = {
  plans: PricingPlan[];
  columns: PricingColumns;
};

// ---------------------------------------------------------------------------
// ID generation
// ---------------------------------------------------------------------------

let idCounter = 0;
export function genPricingPlanId(): string {
  idCounter = (idCounter + 1) % 1_000_000;
  const rand = Math.random().toString(36).slice(2, 8);
  return `pp-${Date.now().toString(36)}${idCounter.toString(36)}${rand}`;
}

// ---------------------------------------------------------------------------
// Coercion / normalization
// ---------------------------------------------------------------------------

function coerceString(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.length > max ? value.slice(0, max) : value;
}

function normalizeColumns(value: unknown): PricingColumns {
  return PRICING_COLUMNS.includes(value as PricingColumns)
    ? (value as PricingColumns)
    : DEFAULT_COLUMNS;
}

function normalizeFeatures(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  // Keep entries (including empty ones) so the editor can add-then-type a row;
  // the public renderer skips blank features. Only coerce + length/count-cap.
  return value
    .slice(0, MAX_PRICING_FEATURES)
    .map((entry) => coerceString(entry, MAX_FEATURE_LENGTH));
}

function normalizePlan(entry: unknown, id: string, allowFeatured: boolean): PricingPlan {
  const c =
    typeof entry === "object" && entry !== null ? (entry as Partial<PricingPlan>) : {};
  const plan: PricingPlan = {
    id,
    name: coerceString(c.name, MAX_NAME_LENGTH),
    price: coerceString(c.price, MAX_PRICE_LENGTH),
    features: normalizeFeatures(c.features),
  };
  const period = coerceString(c.period, MAX_PERIOD_LENGTH).trim();
  const description = coerceString(c.description, MAX_DESCRIPTION_LENGTH).trim();
  const ctaLabel = coerceString(c.ctaLabel, MAX_CTA_LABEL_LENGTH).trim();
  const ctaHref = coerceString(c.ctaHref, MAX_CTA_HREF_LENGTH).trim();
  if (period) plan.period = period;
  if (description) plan.description = description;
  if (ctaLabel) plan.ctaLabel = ctaLabel;
  if (ctaHref) plan.ctaHref = ctaHref;
  if (allowFeatured && c.featured === true) plan.featured = true;
  return plan;
}

export function normalizePricingProps(props: unknown): NormalizedPricingProps {
  const raw =
    typeof props === "object" && props !== null
      ? (props as Partial<PricingWidgetProps>)
      : {};

  const rawPlans = Array.isArray(raw.plans) ? raw.plans : [];
  const seenIds = new Set<string>();
  const plans: PricingPlan[] = [];
  let featuredUsed = false;

  for (const entry of rawPlans.slice(0, MAX_PRICING_PLANS)) {
    const c =
      typeof entry === "object" && entry !== null ? (entry as Partial<PricingPlan>) : {};
    const rawId = typeof c.id === "string" ? c.id : "";
    const id = rawId && !seenIds.has(rawId) ? rawId : genPricingPlanId();
    seenIds.add(id);
    // Only the FIRST featured plan keeps the flag.
    const plan = normalizePlan(entry, id, !featuredUsed);
    if (plan.featured) featuredUsed = true;
    plans.push(plan);
  }

  return { plans, columns: normalizeColumns(raw.columns) };
}

// ---------------------------------------------------------------------------
// Plan operations (pure; never mutate input)
// ---------------------------------------------------------------------------

export function addPricingPlan(props: PricingWidgetProps): PricingWidgetProps {
  const n = normalizePricingProps(props);
  if (n.plans.length >= MAX_PRICING_PLANS) return n;
  return {
    ...n,
    plans: [...n.plans, { id: genPricingPlanId(), name: "", price: "", features: [] }],
  };
}

export function removePricingPlan(
  props: PricingWidgetProps,
  planId: string,
): PricingWidgetProps {
  const n = normalizePricingProps(props);
  return { ...n, plans: n.plans.filter((p) => p.id !== planId) };
}

export function movePricingPlan(
  props: PricingWidgetProps,
  index: number,
  delta: number,
): PricingWidgetProps {
  const n = normalizePricingProps(props);
  const plans = [...n.plans];
  const target = index + delta;
  if (index < 0 || index >= plans.length || target < 0 || target >= plans.length) {
    return n;
  }
  const [moved] = plans.splice(index, 1);
  plans.splice(target, 0, moved);
  return { ...n, plans };
}

type PlanFieldPatch = Partial<
  Pick<PricingPlan, "name" | "price" | "period" | "description" | "ctaLabel" | "ctaHref" | "featured">
>;

export function updatePricingPlan(
  props: PricingWidgetProps,
  planId: string,
  patch: PlanFieldPatch,
): PricingWidgetProps {
  const n = normalizePricingProps(props);
  // `featured` is exclusive: setting it true clears it on every other plan.
  const settingFeatured = patch.featured === true;
  return {
    ...n,
    plans: n.plans.map((plan) => {
      if (plan.id !== planId) {
        return settingFeatured && plan.featured ? { ...plan, featured: undefined } : plan;
      }
      const next: PricingPlan = { ...plan };
      if (patch.name !== undefined) next.name = coerceString(patch.name, MAX_NAME_LENGTH);
      if (patch.price !== undefined) next.price = coerceString(patch.price, MAX_PRICE_LENGTH);
      if (patch.period !== undefined)
        next.period = coerceString(patch.period, MAX_PERIOD_LENGTH) || undefined;
      if (patch.description !== undefined)
        next.description = coerceString(patch.description, MAX_DESCRIPTION_LENGTH) || undefined;
      if (patch.ctaLabel !== undefined)
        next.ctaLabel = coerceString(patch.ctaLabel, MAX_CTA_LABEL_LENGTH) || undefined;
      if (patch.ctaHref !== undefined)
        next.ctaHref = coerceString(patch.ctaHref, MAX_CTA_HREF_LENGTH) || undefined;
      if (patch.featured !== undefined) next.featured = patch.featured === true ? true : undefined;
      return next;
    }),
  };
}

// ---------------------------------------------------------------------------
// Feature operations (pure)
// ---------------------------------------------------------------------------

export function addPricingFeature(
  props: PricingWidgetProps,
  planId: string,
): PricingWidgetProps {
  const n = normalizePricingProps(props);
  return {
    ...n,
    plans: n.plans.map((p) =>
      p.id === planId && p.features.length < MAX_PRICING_FEATURES
        ? { ...p, features: [...p.features, ""] }
        : p,
    ),
  };
}

export function updatePricingFeature(
  props: PricingWidgetProps,
  planId: string,
  index: number,
  value: string,
): PricingWidgetProps {
  const n = normalizePricingProps(props);
  return {
    ...n,
    plans: n.plans.map((p) =>
      p.id === planId
        ? {
            ...p,
            features: p.features.map((f, i) =>
              i === index ? coerceString(value, MAX_FEATURE_LENGTH) : f,
            ),
          }
        : p,
    ),
  };
}

export function removePricingFeature(
  props: PricingWidgetProps,
  planId: string,
  index: number,
): PricingWidgetProps {
  const n = normalizePricingProps(props);
  return {
    ...n,
    plans: n.plans.map((p) =>
      p.id === planId ? { ...p, features: p.features.filter((_, i) => i !== index) } : p,
    ),
  };
}

export function setPricingOption(
  props: PricingWidgetProps,
  patch: Partial<Pick<PricingWidgetProps, "columns">>,
): PricingWidgetProps {
  const n = normalizePricingProps(props);
  return {
    ...n,
    ...(patch.columns !== undefined ? { columns: normalizeColumns(patch.columns) } : {}),
  };
}

// ---------------------------------------------------------------------------
// Deep clone (duplicate widget / pattern insert): regenerate ids.
// ---------------------------------------------------------------------------

export function deepClonePricingProps(props: unknown): PricingWidgetProps {
  const n = normalizePricingProps(props);
  return {
    ...n,
    plans: n.plans.map((p) => ({ ...p, id: genPricingPlanId(), features: [...p.features] })),
  };
}

// ---------------------------------------------------------------------------
// Factory (used by createDefaultWidget so each instance gets fresh ids)
// ---------------------------------------------------------------------------

export function createDefaultPricingProps(): PricingWidgetProps {
  return {
    columns: 3,
    plans: [
      { id: genPricingPlanId(), name: "", price: "", features: ["", "", ""] },
      { id: genPricingPlanId(), name: "", price: "", features: ["", "", ""], featured: true },
      { id: genPricingPlanId(), name: "", price: "", features: ["", "", ""] },
    ],
  };
}

// ---------------------------------------------------------------------------
// Allowlisted Tailwind class helper (static literals only).
// ---------------------------------------------------------------------------

export function getPricingColumnsClass(columns: PricingColumns): string {
  switch (columns) {
    case 2:
      return "grid-cols-1 sm:grid-cols-2";
    case 4:
      return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4";
    case 3:
    default:
      return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";
  }
}
