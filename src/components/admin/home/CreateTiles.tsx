"use client";

/**
 * CreateTiles — "what do you want to create?" grid (Phase E1).
 *
 * Data-driven from the creatable design-unit kinds resolved on the server
 * (each carries its profile `createUrl`). Clicking a tile POSTs to that route
 * and opens the new unit in the editor — page kinds land in the page editor,
 * component-backed kinds in the component editor. No create URL is hardcoded
 * here; the profile is the single source of truth.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { he } from "@/lib/i18n/he";
import { kindStyle } from "./kind-style";
import {
  FileIcon,
  GridIcon,
  LayoutIcon,
  ImageIcon,
  RocketIcon,
  PlusIcon,
} from "./icons";
import type { DesignUnitKind } from "@/lib/cms/design-unit-mappers";

const t = he.admin.home;
const du = he.admin.designUnits;

export type CreateTile = {
  kind: DesignUnitKind;
  /** Profile create route, e.g. /admin/pages/create or /admin/components/create?kind=hero */
  createUrl: string;
  title: string;
  description: string;
};

const KIND_ICON: Record<DesignUnitKind, React.ReactNode> = {
  page: <FileIcon size={20} />,
  component: <GridIcon size={20} />,
  header: <LayoutIcon size={20} />,
  footer: <LayoutIcon size={20} />,
  hero: <ImageIcon size={20} />,
  cta: <RocketIcon size={20} />,
  card: <GridIcon size={20} />,
};

export function CreateTiles({ tiles }: { tiles: CreateTile[] }) {
  const router = useRouter();
  const [busyKind, setBusyKind] = useState<DesignUnitKind | null>(null);
  const [errored, setErrored] = useState(false);

  async function create(tile: CreateTile) {
    setBusyKind(tile.kind);
    setErrored(false);
    try {
      const isPage = tile.kind === "page";
      const response = await fetch(tile.createUrl, {
        method: "POST",
        headers: isPage ? { "Content-Type": "application/json" } : {},
        body: isPage
          ? JSON.stringify({ title: du.defaultPageTitle, slug: "" })
          : undefined,
      });
      const result = (await response.json()) as {
        ok?: boolean;
        pageId?: string;
        componentId?: string;
      };
      if (!response.ok || !result.ok) {
        setBusyKind(null);
        setErrored(true);
        return;
      }
      if (isPage && result.pageId) {
        router.push(`/admin/pages/${result.pageId}/editor`);
      } else if (result.componentId) {
        router.push(`/admin/components/${result.componentId}`);
      } else {
        setBusyKind(null);
        setErrored(true);
      }
    } catch {
      setBusyKind(null);
      setErrored(true);
    }
  }

  return (
    <section id="create" className="mt-7">
      <div className="mb-3.5">
        <h2 className="text-lg font-bold" style={{ color: "var(--vc-ink)" }}>
          {t.createTitle}
        </h2>
        <p className="text-sm" style={{ color: "var(--vc-mute)" }}>
          {t.createSubtitle}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {tiles.map((tile) => {
          const k = kindStyle(tile.kind);
          const busy = busyKind === tile.kind;
          return (
            <button
              key={tile.kind}
              type="button"
              onClick={() => create(tile)}
              disabled={busyKind !== null}
              title={tile.description}
              className="group flex flex-col items-start gap-2.5 rounded-[14px] border p-4 text-start transition-all hover:-translate-y-0.5 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60"
              style={{ background: "var(--vc-panel)", borderColor: "var(--vc-border)" }}
            >
              <span className={`grid h-11 w-11 place-items-center rounded-[10px] border ${k.chip}`}>
                {KIND_ICON[tile.kind]}
              </span>
              <span className="block w-full">
                <span className="block truncate text-sm font-bold" style={{ color: "var(--vc-ink)" }}>
                  {busy ? du.creating : tile.title}
                </span>
                <span
                  className="mt-1 inline-flex items-center gap-1 text-xs font-semibold"
                  style={{ color: "var(--vc-accent-text)" }}
                >
                  <PlusIcon size={12} />
                  {du.createAction}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {errored ? (
        <p className="mt-2 text-sm font-medium text-red-700">{du.createFailed}</p>
      ) : null}
    </section>
  );
}
