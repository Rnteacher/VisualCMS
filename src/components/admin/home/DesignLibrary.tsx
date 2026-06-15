"use client";

/**
 * DesignLibrary — the Creation Home unit library (Phase E1).
 *
 * Tabs (recent/mine/shared/starred + trash via sidebar), kind filter chips, and
 * an instant text filter. `tab` and `kind` are URL-driven (so they survive
 * refresh and are shareable); the search box is local state for instant
 * filtering. All filtering/counting is delegated to the pure
 * `design-unit-library-filter` module.
 */

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { he } from "@/lib/i18n/he";
import { formatHebrewDateTime } from "@/lib/format/date";
import {
  filterLibraryUnits,
  countLibraryTabs,
  countLibraryKinds,
  type LibraryTab,
  type LibraryKindFilter,
} from "@/lib/cms/design-unit-library-filter";
import type { DesignUnitListItem } from "@/lib/cms/design-unit-mappers";
import { kindStyle } from "./kind-style";
import { TrashIcon } from "./icons";

const t = he.admin.home;
const du = he.admin.designUnits;

const TABS: { id: LibraryTab; label: string }[] = [
  { id: "recent", label: t.tabRecent },
  { id: "mine", label: t.tabMine },
  { id: "shared", label: t.tabShared },
  { id: "starred", label: t.tabStarred },
];

const KIND_CHIPS: { id: LibraryKindFilter; label: string }[] = [
  { id: "all", label: du.filterAll },
  { id: "page", label: du.filterPages },
  { id: "component", label: du.filterComponents },
  { id: "header", label: du.filterHeaders },
  { id: "footer", label: du.filterFooters },
  { id: "hero", label: du.filterHeroes },
  { id: "cta", label: du.filterCtas },
  { id: "card", label: du.filterCards },
];

function buildUrl(tab: LibraryTab, kind: LibraryKindFilter): string {
  const params = new URLSearchParams();
  if (tab !== "recent") params.set("tab", tab);
  if (kind !== "all") params.set("kind", kind);
  const qs = params.toString();
  return qs ? `/admin?${qs}` : "/admin";
}

export function DesignLibrary({
  items,
  tab,
  kind,
  initialQuery,
}: {
  items: DesignUnitListItem[];
  tab: LibraryTab;
  kind: LibraryKindFilter;
  initialQuery: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);

  const tabCounts = countLibraryTabs(items);
  const kindCounts = countLibraryKinds(items);
  const visible = filterLibraryUnits(items, { tab, kind, query });
  const isTrash = tab === "trash";

  return (
    <section className="mt-9">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold" style={{ color: "var(--vc-ink)" }}>
            {isTrash ? t.tabTrash : t.libraryTitle}
          </h2>
          <p className="text-sm" style={{ color: "var(--vc-mute)" }}>
            {t.librarySubtitle}
          </p>
        </div>
        <label
          className="flex h-9 w-full max-w-[280px] items-center gap-2 rounded-full border px-3.5"
          style={{ background: "var(--vc-panel)", borderColor: "var(--vc-border)" }}
        >
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchLibraryPlaceholder}
            className="min-w-0 flex-1 bg-transparent text-sm outline-none"
            style={{ color: "var(--vc-ink)" }}
          />
        </label>
      </div>

      {/* Tabs */}
      <div
        className="flex flex-wrap items-center gap-5 border-b"
        style={{ borderColor: "var(--vc-border)" }}
      >
        {TABS.map((tabItem) => {
          const active = tab === tabItem.id;
          return (
            <Link
              key={tabItem.id}
              href={buildUrl(tabItem.id, kind)}
              className="-mb-px border-b-2 py-2.5 text-[15px] font-semibold transition-colors"
              style={{
                borderColor: active ? "var(--vc-ink)" : "transparent",
                color: active ? "var(--vc-ink)" : "var(--vc-mute)",
              }}
            >
              {tabItem.label}
              <span className="ms-1.5 text-[11px]" style={{ color: "var(--vc-dim)" }}>
                {tabCounts[tabItem.id]}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Kind chips */}
      <div className="mt-3.5 flex flex-wrap gap-2">
        {KIND_CHIPS.map((chip) => {
          const active = kind === chip.id;
          return (
            <Link
              key={chip.id}
              href={buildUrl(tab, chip.id)}
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors"
              style={
                active
                  ? { background: "var(--vc-ink)", color: "#fff", borderColor: "var(--vc-ink)" }
                  : { background: "var(--vc-panel)", color: "var(--vc-ink)", borderColor: "var(--vc-border)" }
              }
            >
              {chip.label}
              <span style={{ color: active ? "rgba(255,255,255,.6)" : "var(--vc-dim)" }}>
                {kindCounts[chip.id] ?? 0}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Grid */}
      {visible.length === 0 ? (
        <EmptyState tab={tab} hasItems={items.length > 0} />
      ) : (
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visible.map((item) => (
            <DesignUnitCard key={`${item.source}-${item.id}`} item={item} />
          ))}
        </ul>
      )}
    </section>
  );
}

function EmptyState({ tab, hasItems }: { tab: LibraryTab; hasItems: boolean }) {
  const message =
    tab === "trash"
      ? t.emptyTrash
      : tab === "shared"
        ? t.emptyShared
        : tab === "starred"
          ? t.emptyStarred
          : hasItems
            ? t.emptyFiltered
            : t.emptyBody;
  return (
    <div
      className="mt-6 rounded-[14px] border border-dashed p-12 text-center"
      style={{ borderColor: "var(--vc-border-hi)", color: "var(--vc-mute)" }}
    >
      {!hasItems && tab !== "trash" ? (
        <p className="mb-1 text-base font-semibold" style={{ color: "var(--vc-ink)" }}>
          {t.emptyTitle}
        </p>
      ) : null}
      <p className="text-sm">{message}</p>
    </div>
  );
}

function DesignUnitCard({ item }: { item: DesignUnitListItem }) {
  const router = useRouter();
  const [archiving, setArchiving] = useState(false);
  const k = kindStyle(item.kind);
  const archived = item.status === "archived";
  // Archive action is available only for active pages (existing archive route).
  const canArchive = item.source === "page" && !archived;

  async function archive() {
    setArchiving(true);
    try {
      const res = await fetch(`/admin/pages/${item.id}/archive`, { method: "POST" });
      if (res.ok) router.refresh();
      else setArchiving(false);
    } catch {
      setArchiving(false);
    }
  }

  return (
    <li
      className="group flex flex-col overflow-hidden rounded-[14px] border transition-all hover:-translate-y-0.5 hover:shadow-md"
      style={{ background: "var(--vc-panel)", borderColor: "var(--vc-border)" }}
    >
      <Link
        href={item.href}
        className={`relative flex h-24 items-center justify-center bg-gradient-to-br ${k.band}`}
        aria-label={`${k.label}: ${item.title}`}
      >
        <span
          className={`absolute end-2 top-2 inline-flex rounded-full border bg-white px-2 py-0.5 text-[10.5px] font-semibold ${k.badge}`}
        >
          {k.label}
        </span>
        {item.insertionMode !== "none" ? (
          <span
            className="absolute start-2 top-2 inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold"
            style={{ background: "rgba(255,255,255,.92)", borderColor: "var(--vc-border)", color: "var(--vc-mute)" }}
          >
            {item.insertionMode === "link" ? t.insertionLink : t.insertionCopy}
          </span>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col gap-2 p-3.5">
        <Link
          href={item.href}
          className="block truncate text-sm font-bold transition-colors hover:opacity-80"
          style={{ color: "var(--vc-ink)" }}
        >
          {item.title}
        </Link>
        {item.subtitle ? (
          <p dir="ltr" className="truncate text-end font-mono text-[11px]" style={{ color: "var(--vc-dim)" }}>
            {item.subtitle}
          </p>
        ) : null}

        <div className="flex items-center gap-2 text-[11px]" style={{ color: "var(--vc-mute)" }}>
          <span>{t.ownerSelf}</span>
          {item.updatedAt ? (
            <>
              <span>·</span>
              <span>
                {du.updatedLabel} {formatHebrewDateTime(item.updatedAt)}
              </span>
            </>
          ) : null}
        </div>

        <div className="mt-auto flex items-center gap-2 pt-1.5">
          <Link
            href={item.href}
            className="flex-1 rounded-md px-2.5 py-1.5 text-center text-xs font-semibold text-white"
            style={{ background: "var(--vc-accent)" }}
          >
            {t.openAction}
          </Link>
          {canArchive ? (
            <button
              type="button"
              onClick={archive}
              disabled={archiving}
              title={t.archiveAction}
              aria-label={t.archiveAction}
              className="grid h-8 w-8 place-items-center rounded-md border disabled:opacity-50"
              style={{ borderColor: "var(--vc-border)", color: "var(--vc-mute)" }}
            >
              <TrashIcon size={15} />
            </button>
          ) : null}
        </div>
      </div>
    </li>
  );
}
