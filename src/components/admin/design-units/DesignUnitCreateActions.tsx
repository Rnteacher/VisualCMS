"use client";

/**
 * DesignUnitCreateActions — Phase X7A.1
 *
 * "What do you want to create?" creation surface for the unified design-units
 * library, directionally aligned with the Claude Design / Visual CMS handoff.
 * Active product cards create with sensible defaults and
 * redirect straight into the unified editor. A muted "coming soon" row hints at
 * future unit types — those tiles are non-interactive and create nothing.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { he } from "@/lib/i18n/he";

type Creating =
  | "page"
  | "component"
  | "header"
  | "footer"
  | "hero"
  | "cta"
  | "card"
  | null;

const t = he.admin.designUnits;

const FUTURE_TILES: {
  key: string;
  label: string;
  hint: string;
  glyph: "layout" | "form" | "template" | "project";
}[] = [
  { key: "form", label: t.futureForm, hint: t.futureCanvasHints.form, glyph: "form" },
  { key: "template", label: t.futureTemplate, hint: t.futureCanvasHints.template, glyph: "template" },
  { key: "project", label: t.futureProject, hint: t.futureCanvasHints.project, glyph: "project" },
];

export function DesignUnitCreateActions() {
  const router = useRouter();
  const [creating, setCreating] = useState<Creating>(null);
  const [errored, setErrored] = useState(false);

  async function createPage() {
    setCreating("page");
    setErrored(false);
    try {
      const response = await fetch("/admin/pages/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Empty slug → existing auto page-<N> behavior.
        body: JSON.stringify({ title: t.defaultPageTitle, slug: "" }),
      });
      const result = (await response.json()) as { ok?: boolean; pageId?: string };
      if (!response.ok || !result.ok || !result.pageId) {
        setCreating(null);
        setErrored(true);
        return;
      }
      router.push(`/admin/pages/${result.pageId}/editor`);
    } catch {
      setCreating(null);
      setErrored(true);
    }
  }

  async function createComponent() {
    setCreating("component");
    setErrored(false);
    try {
      const response = await fetch("/admin/components/create", { method: "POST" });
      const result = (await response.json()) as {
        ok?: boolean;
        componentId?: string;
      };
      if (!response.ok || !result.ok || !result.componentId) {
        setCreating(null);
        setErrored(true);
        return;
      }
      router.push(`/admin/components/${result.componentId}`);
    } catch {
      setCreating(null);
      setErrored(true);
    }
  }

  async function createHeader() {
    setCreating("header");
    setErrored(false);
    try {
      const response = await fetch("/admin/components/create?kind=header", {
        method: "POST",
      });
      const result = (await response.json()) as {
        ok?: boolean;
        componentId?: string;
      };
      if (!response.ok || !result.ok || !result.componentId) {
        setCreating(null);
        setErrored(true);
        return;
      }
      router.push(`/admin/components/${result.componentId}`);
    } catch {
      setCreating(null);
      setErrored(true);
    }
  }

  async function createFooter() {
    setCreating("footer");
    setErrored(false);
    try {
      const response = await fetch("/admin/components/create?kind=footer", {
        method: "POST",
      });
      const result = (await response.json()) as {
        ok?: boolean;
        componentId?: string;
      };
      if (!response.ok || !result.ok || !result.componentId) {
        setCreating(null);
        setErrored(true);
        return;
      }
      router.push(`/admin/components/${result.componentId}`);
    } catch {
      setCreating(null);
      setErrored(true);
    }
  }

  async function createHero() {
    setCreating("hero");
    setErrored(false);
    try {
      const response = await fetch("/admin/components/create?kind=hero", {
        method: "POST",
      });
      const result = (await response.json()) as {
        ok?: boolean;
        componentId?: string;
      };
      if (!response.ok || !result.ok || !result.componentId) {
        setCreating(null);
        setErrored(true);
        return;
      }
      router.push(`/admin/components/${result.componentId}`);
    } catch {
      setCreating(null);
      setErrored(true);
    }
  }

  async function createCta() {
    setCreating("cta");
    setErrored(false);
    try {
      const response = await fetch("/admin/components/create?kind=cta", {
        method: "POST",
      });
      const result = (await response.json()) as {
        ok?: boolean;
        componentId?: string;
      };
      if (!response.ok || !result.ok || !result.componentId) {
        setCreating(null);
        setErrored(true);
        return;
      }
      router.push(`/admin/components/${result.componentId}`);
    } catch {
      setCreating(null);
      setErrored(true);
    }
  }

  async function createCard() {
    setCreating("card");
    setErrored(false);
    try {
      const response = await fetch("/admin/components/create?kind=card", {
        method: "POST",
      });
      const result = (await response.json()) as {
        ok?: boolean;
        componentId?: string;
      };
      if (!response.ok || !result.ok || !result.componentId) {
        setCreating(null);
        setErrored(true);
        return;
      }
      router.push(`/admin/components/${result.componentId}`);
    } catch {
      setCreating(null);
      setErrored(true);
    }
  }

  return (
    <section className="space-y-3">
      <h2 className="text-base font-bold text-zinc-900">{t.creationTitle}</h2>

      {/* Active create cards */}
      <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
        <CreateCard
          kind="page"
          title={t.createPage}
          description={t.createPageDescription}
          action={t.createAction}
          busy={creating === "page"}
          busyLabel={t.creating}
          disabled={creating !== null}
          onClick={createPage}
        />
        <CreateCard
          kind="component"
          title={t.createComponent}
          description={t.createComponentDescription}
          action={t.createAction}
          busy={creating === "component"}
          busyLabel={t.creating}
          disabled={creating !== null}
          onClick={createComponent}
        />
        <CreateCard
          kind="header"
          title={t.createHeader}
          description={t.createHeaderDescription}
          helper={t.createHeaderHelper}
          action={t.createAction}
          busy={creating === "header"}
          busyLabel={t.creating}
          disabled={creating !== null}
          onClick={createHeader}
        />
        <CreateCard
          kind="footer"
          title={t.createFooter}
          description={t.createFooterDescription}
          helper={t.createFooterHelper}
          action={t.createAction}
          busy={creating === "footer"}
          busyLabel={t.creating}
          disabled={creating !== null}
          onClick={createFooter}
        />
        <CreateCard
          kind="hero"
          title={t.createHero}
          description={t.createHeroDescription}
          helper={t.createHeroHelper}
          action={t.createAction}
          busy={creating === "hero"}
          busyLabel={t.creating}
          disabled={creating !== null}
          onClick={createHero}
        />
        <CreateCard
          kind="cta"
          title={t.createCta}
          description={t.createCtaDescription}
          helper={t.createCtaHelper}
          action={t.createAction}
          busy={creating === "cta"}
          busyLabel={t.creating}
          disabled={creating !== null}
          onClick={createCta}
        />
        <CreateCard
          kind="card"
          title={t.createCard}
          description={t.createCardDescription}
          helper={t.createCardHelper}
          action={t.createAction}
          busy={creating === "card"}
          busyLabel={t.creating}
          disabled={creating !== null}
          onClick={createCard}
        />
      </div>

      {errored ? (
        <p className="text-sm font-medium text-red-700">{t.createFailed}</p>
      ) : null}

      {/* Future unit types — clearly passive, create nothing */}
      <div className="pt-1">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
          {t.soonRowTitle}
        </p>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {FUTURE_TILES.map((tile) => (
            <li
              key={tile.key}
              aria-disabled
              className="flex items-center gap-2 rounded-lg border border-dashed border-zinc-200 bg-zinc-50/60 px-3 py-2.5 text-zinc-400 select-none"
            >
              <span className="shrink-0 text-zinc-300">
                <FutureGlyph kind={tile.glyph} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="truncate text-xs font-medium text-zinc-500">
                    {tile.label}
                  </span>
                  <span className="shrink-0 rounded-full bg-zinc-200/70 px-1.5 py-px text-[9px] font-semibold text-zinc-500">
                    {t.soonBadge}
                  </span>
                </span>
                <span className="mt-0.5 block truncate text-[10px] text-zinc-400">
                  {tile.hint}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function CreateCard({
  kind,
  title,
  description,
  helper,
  action,
  busy,
  busyLabel,
  disabled,
  onClick,
}: {
  kind: "page" | "component" | "header" | "footer" | "hero" | "cta" | "card";
  title: string;
  description: string;
  helper?: string;
  action: string;
  busy: boolean;
  busyLabel: string;
  disabled: boolean;
  onClick: () => void;
}) {
  const ring =
    kind === "page"
      ? "hover:border-indigo-300 hover:bg-indigo-50/40"
      : kind === "header"
        ? "hover:border-emerald-300 hover:bg-emerald-50/40"
      : kind === "footer"
        ? "hover:border-teal-300 hover:bg-teal-50/40"
      : kind === "hero"
        ? "hover:border-violet-300 hover:bg-violet-50/40"
      : kind === "cta"
        ? "hover:border-rose-300 hover:bg-rose-50/40"
      : kind === "card"
        ? "hover:border-amber-300 hover:bg-amber-50/40"
      : "hover:border-cyan-300 hover:bg-cyan-50/40";
  const iconWrap =
    kind === "page"
      ? "border-indigo-200 bg-indigo-50 text-indigo-600"
      : kind === "header"
        ? "border-emerald-200 bg-emerald-50 text-emerald-600"
      : kind === "footer"
        ? "border-teal-200 bg-teal-50 text-teal-600"
      : kind === "hero"
        ? "border-violet-200 bg-violet-50 text-violet-600"
      : kind === "cta"
        ? "border-rose-200 bg-rose-50 text-rose-600"
      : kind === "card"
        ? "border-amber-200 bg-amber-50 text-amber-600"
      : "border-cyan-200 bg-cyan-50 text-cyan-600";
  const actionColor =
    kind === "page"
      ? "text-indigo-700"
      : kind === "header"
        ? "text-emerald-700"
      : kind === "footer"
        ? "text-teal-700"
      : kind === "hero"
        ? "text-violet-700"
      : kind === "cta"
        ? "text-rose-700"
      : kind === "card"
        ? "text-amber-700"
        : "text-cyan-700";

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`group flex items-start gap-3 rounded-xl border border-zinc-200 bg-white p-4 text-right shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${ring}`}
    >
      <span
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border ${iconWrap}`}
      >
        {kind === "page" ? (
          <PageGlyph />
        ) : kind === "header" ? (
          <HeaderGlyph />
        ) : kind === "footer" ? (
          <FooterGlyph />
        ) : kind === "hero" ? (
          <HeroGlyph />
        ) : kind === "cta" ? (
          <CtaGlyph />
        ) : kind === "card" ? (
          <CardGlyph />
        ) : (
          <ComponentGlyph />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-zinc-900">
          {busy ? busyLabel : title}
        </span>
        <span className="mt-0.5 block text-xs leading-5 text-zinc-500">
          {description}
        </span>
        {helper ? (
          <span className="mt-1 block text-[11px] leading-5 text-zinc-400">
            {helper}
          </span>
        ) : null}
        <span
          className={`mt-2 inline-flex items-center gap-1 text-xs font-semibold ${actionColor}`}
        >
          <span className="text-base leading-none">+</span>
          {action}
        </span>
      </span>
    </button>
  );
}

function PageGlyph() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6M8 13h8M8 17h8M8 9h2" />
    </svg>
  );
}

function HeaderGlyph() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="3" y="4" width="18" height="5" rx="1.5" />
      <path d="M6 15h12M6 19h8" />
    </svg>
  );
}

function ComponentGlyph() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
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

function FutureGlyph({ kind }: { kind: "layout" | "form" | "template" | "project" }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (kind === "layout") {
    return (
      <svg {...common}>
        <rect x="3" y="3" width="18" height="5" rx="1" />
        <rect x="3" y="16" width="18" height="5" rx="1" />
      </svg>
    );
  }
  if (kind === "form") {
    return (
      <svg {...common}>
        <rect x="4" y="4" width="16" height="16" rx="2" />
        <path d="M8 9h8M8 13h8M8 17h4" />
      </svg>
    );
  }
  if (kind === "template") {
    return (
      <svg {...common}>
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <path d="M3 9h18M9 21V9" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    </svg>
  );
}

function FooterGlyph() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M6 5h12M6 9h8" />
      <rect x="3" y="15" width="18" height="5" rx="1.5" />
    </svg>
  );
}

function HeroGlyph() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <path d="M6 8h7M6 11h5" />
      <rect x="6" y="13" width="6" height="2" rx="1" />
      <path d="M8 21h8M12 17v4" />
    </svg>
  );
}

function CtaGlyph() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M3 11l19-9-9 19-2-8-8-2z" />
      <path d="M11 13l4 4" />
    </svg>
  );
}

function CardGlyph() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M8 8h3M8 12h8M8 16h6" />
      <path d="M8 19h4" />
    </svg>
  );
}
