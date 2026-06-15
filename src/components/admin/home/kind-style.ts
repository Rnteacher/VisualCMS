/**
 * Kind → visual style + label for Creation Home tiles and cards (Phase E1).
 * Labels come from `he.admin.designUnits.typeX` (no new strings).
 */

import { he } from "@/lib/i18n/he";
import type { DesignUnitKind } from "@/lib/cms/design-unit-mappers";

const du = he.admin.designUnits;

export type KindStyle = {
  label: string;
  /** Tailwind gradient classes for the card/tile band. */
  band: string;
  /** Tailwind classes for the small kind badge. */
  badge: string;
  /** Tailwind classes for the create-tile icon chip. */
  chip: string;
};

export const KIND_STYLE: Record<DesignUnitKind, KindStyle> = {
  page: {
    label: du.typePage,
    band: "from-indigo-500 to-indigo-400",
    badge: "border-indigo-200 bg-indigo-50 text-indigo-700",
    chip: "border-indigo-200 bg-indigo-50 text-indigo-600",
  },
  component: {
    label: du.typeComponent,
    band: "from-cyan-500 to-cyan-400",
    badge: "border-cyan-200 bg-cyan-50 text-cyan-700",
    chip: "border-cyan-200 bg-cyan-50 text-cyan-600",
  },
  header: {
    label: du.typeHeader,
    band: "from-emerald-500 to-emerald-400",
    badge: "border-emerald-200 bg-emerald-50 text-emerald-700",
    chip: "border-emerald-200 bg-emerald-50 text-emerald-600",
  },
  footer: {
    label: du.typeFooter,
    band: "from-teal-500 to-teal-400",
    badge: "border-teal-200 bg-teal-50 text-teal-700",
    chip: "border-teal-200 bg-teal-50 text-teal-600",
  },
  hero: {
    label: du.typeHero,
    band: "from-violet-500 to-violet-400",
    badge: "border-violet-200 bg-violet-50 text-violet-700",
    chip: "border-violet-200 bg-violet-50 text-violet-600",
  },
  cta: {
    label: du.typeCta,
    band: "from-rose-500 to-rose-400",
    badge: "border-rose-200 bg-rose-50 text-rose-700",
    chip: "border-rose-200 bg-rose-50 text-rose-600",
  },
  card: {
    label: du.typeCard,
    band: "from-amber-500 to-lime-400",
    badge: "border-amber-200 bg-amber-50 text-amber-700",
    chip: "border-amber-200 bg-amber-50 text-amber-600",
  },
};

export function kindStyle(kind: DesignUnitKind): KindStyle {
  return KIND_STYLE[kind] ?? KIND_STYLE.component;
}
