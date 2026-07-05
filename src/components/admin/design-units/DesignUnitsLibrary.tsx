"use client";

/**
 * DesignUnitsLibrary — Phase X7A.1
 *
 * Visual library of design units (pages + reusable components) with All / Pages
 * / Components filters. Card/tile layout (not a dense admin table), directionally
 * aligned with the Claude Design / Visual CMS handoff. Pure presentation over a
 * UI-level list — no data mutation, no DB model.
 */

import { useMemo, useState } from "react";
import Link from "next/link";
import { formatHebrewDateTime } from "@/lib/format/date";
import { he } from "@/lib/i18n/he";
import type {
  DesignUnitKind,
  DesignUnitListItem,
} from "@/lib/cms/design-units";

const t = he.admin.designUnits;

type FilterKey =
  | "all"
  | "page"
  | "component"
  | "header"
  | "footer"
  | "hero"
  | "cta"
  | "card";

const STATUS_CHIP: Record<string, string> = {
  published: "border-emerald-200 bg-emerald-50 text-emerald-700",
  draft: "border-amber-200 bg-amber-50 text-amber-700",
  archived: "border-zinc-200 bg-zinc-100 text-zinc-600",
};

function statusLabel(status?: string): string | null {
  if (!status) return null;
  if (status === "draft" || status === "published" || status === "archived") {
    return t.statusLabels[status];
  }
  return status;
}

export function DesignUnitsLibrary({ items }: { items: DesignUnitListItem[] }) {
  const [filter, setFilter] = useState<FilterKey>("all");

  const counts = useMemo(
    () => ({
      all: items.length,
      page: items.filter((i) => i.kind === "page").length,
      component: items.filter((i) => i.kind === "component").length,
      header: items.filter((i) => i.kind === "header").length,
      footer: items.filter((i) => i.kind === "footer").length,
      hero: items.filter((i) => i.kind === "hero").length,
      cta: items.filter((i) => i.kind === "cta").length,
      card: items.filter((i) => i.kind === "card").length,
    }),
    [items],
  );

  const visible = useMemo(
    () => (filter === "all" ? items : items.filter((i) => i.kind === filter)),
    [items, filter],
  );

  const filters: { key: FilterKey; label: string; count: number }[] = [
    { key: "all", label: t.filterAll, count: counts.all },
    { key: "page", label: t.filterPages, count: counts.page },
    { key: "component", label: t.filterComponents, count: counts.component },
    { key: "header", label: t.filterHeaders, count: counts.header },
    { key: "footer", label: t.filterFooters, count: counts.footer },
    { key: "hero", label: t.filterHeroes, count: counts.hero },
    { key: "cta", label: t.filterCtas, count: counts.cta },
    { key: "card", label: t.filterCards, count: counts.card },
  ];

  return (
    <div className="space-y-4">
      {/* Library header: title + total + filter chips */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-5">
        <div className="flex items-baseline gap-2">
          <h2 className="text-base font-bold text-zinc-900">{t.libraryTitle}</h2>
          <span className="text-xs text-zinc-400">
            {counts.all} {t.countLabel}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {filters.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                filter === f.key
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:bg-zinc-50"
              }`}
            >
              {f.label}
              <span
                className={`tabular-nums ${filter === f.key ? "text-zinc-300" : "text-zinc-400"}`}
              >
                {f.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      {visible.length === 0 ? (
        <section className="rounded-xl border border-dashed border-zinc-300 bg-white p-10 text-center">
          <h3 className="text-lg font-semibold text-zinc-950">
            {items.length === 0 ? t.emptyTitle : t.emptyFilteredTitle}
          </h3>
          {items.length === 0 ? (
            <p className="mt-2 text-sm leading-6 text-zinc-600">
              {t.emptyDescription}
            </p>
          ) : null}
        </section>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((item) => (
            <DesignUnitCard key={`${item.kind}-${item.id}`} item={item} />
          ))}
        </ul>
      )}
    </div>
  );
}

const KIND_STYLES: Record<
  DesignUnitKind,
  { band: string; badge: string; label: string }
> = {
  page: {
    band: "from-indigo-500 to-indigo-400",
    badge: "border-indigo-200 bg-indigo-50 text-indigo-700",
    label: t.typePage,
  },
  component: {
    band: "from-cyan-500 to-cyan-400",
    badge: "border-cyan-200 bg-cyan-50 text-cyan-700",
    label: t.typeComponent,
  },
  header: {
    band: "from-emerald-500 to-emerald-400",
    badge: "border-emerald-200 bg-emerald-50 text-emerald-700",
    label: t.typeHeader,
  },
  footer: {
    band: "from-teal-500 to-teal-400",
    badge: "border-teal-200 bg-teal-50 text-teal-700",
    label: t.typeFooter,
  },
  hero: {
    band: "from-violet-500 to-violet-400",
    badge: "border-violet-200 bg-violet-50 text-violet-700",
    label: t.typeHero,
  },
  cta: {
    band: "from-rose-500 to-rose-400",
    badge: "border-rose-200 bg-rose-50 text-rose-700",
    label: t.typeCta,
  },
  card: {
    band: "from-amber-500 to-lime-400",
    badge: "border-amber-200 bg-amber-50 text-amber-700",
    label: t.typeCard,
  },
};

function DesignUnitCard({ item }: { item: DesignUnitListItem }) {
  const isPage = item.kind === "page";
  const isHeader = item.kind === "header";
  const isFooter = item.kind === "footer";
  const isHero = item.kind === "hero";
  const isCta = item.kind === "cta";
  const isCard = item.kind === "card";
  const k = KIND_STYLES[item.kind];
  const status = statusLabel(item.status);

  return (
    <li className="group flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
      {/* E4 (#12) — live thumbnail: an <iframe> of the unit rendered by the public
          renderer (cached in unit_snapshots). The gradient + glyph sit BEHIND it
          as the loading / fallback state (shown until the iframe paints, or if it
          can't resolve). The iframe is non-interactive so the Link stays clickable. */}
      <Link
        href={item.href}
        className={`relative block h-24 overflow-hidden bg-gradient-to-br ${k.band}`}
        aria-label={`${k.label}: ${item.title}`}
      >
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-white/90">
          {isPage ? (
            <PageBandGlyph />
          ) : isHeader ? (
            <HeaderBandGlyph />
          ) : isFooter ? (
            <FooterBandGlyph />
          ) : isHero ? (
            <HeroBandGlyph />
          ) : isCta ? (
            <CtaBandGlyph />
          ) : isCard ? (
            <CardBandGlyph />
          ) : (
            <ComponentBandGlyph />
          )}
        </span>
        <iframe
          title={`${k.label}: ${item.title}`}
          src={`/admin/design-units/snapshot/${item.kind}/${item.id}`}
          loading="lazy"
          sandbox=""
          tabIndex={-1}
          aria-hidden
          className="absolute inset-0 bg-white"
          style={{
            width: "333.33%",
            height: "333.33%",
            transform: "scale(0.3)",
            transformOrigin: "top left",
            border: 0,
            pointerEvents: "none",
          }}
        />
        <span
          className={`absolute end-2 top-2 inline-flex rounded-full border bg-white px-2 py-0.5 text-[10.5px] font-semibold ${k.badge}`}
        >
          {k.label}
        </span>
      </Link>

      {/* Body */}
      <div className="flex flex-1 flex-col gap-2.5 p-3.5">
        <div className="min-w-0">
          <Link
            href={item.href}
            className="block truncate text-sm font-bold text-zinc-900 transition-colors hover:text-indigo-700"
          >
            {item.title}
          </Link>
          {item.subtitle ? (
            <p
              dir="ltr"
              className="mt-0.5 truncate text-end font-mono text-[11px] text-zinc-400"
            >
              {item.subtitle}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {status ? (
            <span
              className={`inline-flex rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${
                STATUS_CHIP[item.status ?? ""] ??
                "border-zinc-200 bg-zinc-100 text-zinc-600"
              }`}
            >
              {status}
            </span>
          ) : null}
          {item.updatedAt ? (
            <span className="text-[11px] text-zinc-400">
              {t.updatedLabel} {formatHebrewDateTime(item.updatedAt)}
            </span>
          ) : null}
        </div>

        {/* Actions */}
        <div className="mt-auto flex items-center gap-2 pt-1.5">
          <Link
            href={item.href}
            className="flex-1 rounded-md bg-indigo-600 px-2.5 py-1.5 text-center text-xs font-semibold text-white transition-colors hover:bg-indigo-500"
          >
            {t.openEditor}
          </Link>
          {item.settingsHref ? (
            <Link
              href={item.settingsHref}
              className="rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-600 transition-colors hover:bg-zinc-50"
            >
              {t.settings}
            </Link>
          ) : null}
          {item.assignmentHref ? (
            <Link
              href={item.assignmentHref}
              className="rounded-md border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-50"
            >
              {t.headerAssignmentAction}
            </Link>
          ) : null}
        </div>
      </div>
    </li>
  );
}

/** Page: layered document/rectangles. */
function PageBandGlyph() {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6M8 13h8M8 17h6M8 9h2" />
    </svg>
  );
}

/** Component: building blocks. */
function ComponentBandGlyph() {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="3" y="3" width="8" height="8" rx="1.5" />
      <rect x="13" y="3" width="8" height="8" rx="1.5" />
      <rect x="3" y="13" width="8" height="8" rx="1.5" />
      <rect x="13" y="13" width="8" height="8" rx="1.5" />
    </svg>
  );
}

function HeaderBandGlyph() {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="3" y="4" width="18" height="5" rx="1.5" />
      <path d="M5 14h14M5 18h10" />
    </svg>
  );
}

function FooterBandGlyph() {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M5 6h14M5 10h10" />
      <rect x="3" y="15" width="18" height="5" rx="1.5" />
    </svg>
  );
}

/** Hero: large banner with heading lines and a CTA pill. */
function HeroBandGlyph() {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <path d="M6 8h7M6 11h5" />
      <rect x="6" y="13.5" width="6" height="2" rx="1" />
      <path d="M8 21h8M12 17v4" />
    </svg>
  );
}

/** CTA: compact arrow / action band. */
function CtaBandGlyph() {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M3 11l19-9-9 19-2-8-8-2z" />
      <path d="M6 18h7" />
      <path d="M11 13l4 4" />
    </svg>
  );
}

/** Card: compact tile with icon, text, and action row. */
function CardBandGlyph() {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M8 8h2M8 12h8M8 15h6" />
      <path d="M8 18h5" />
    </svg>
  );
}
