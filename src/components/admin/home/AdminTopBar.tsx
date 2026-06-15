"use client";

/**
 * AdminTopBar — Creation Home top bar (Phase E1).
 * Brand + centered global search (navigates to /admin?q=) + right cluster.
 * RTL: brand at the start (right), actions at the end (left).
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { he } from "@/lib/i18n/he";
import { SearchIcon, RocketIcon, HelpIcon, BellIcon } from "./icons";

const t = he.admin.home;

export function AdminTopBar() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    router.push(q ? `/admin?q=${encodeURIComponent(q)}` : "/admin");
  }

  return (
    <header
      className="sticky top-0 z-20 flex h-16 items-center gap-4 border-b px-5"
      style={{ background: "var(--vc-panel)", borderColor: "var(--vc-border)" }}
    >
      {/* Brand */}
      <a href="/admin" className="flex items-center gap-2.5">
        <span
          className="grid h-9 w-9 place-items-center rounded-[10px] text-white"
          style={{ background: "var(--vc-accent)" }}
        >
          <BrandGlyph />
        </span>
        <span className="hidden sm:block">
          <span className="block text-[15px] font-bold leading-tight" style={{ color: "var(--vc-ink)" }}>
            {t.brandName}
          </span>
          <span className="block text-[11px]" style={{ color: "var(--vc-mute)" }}>
            {t.brandTagline}
          </span>
        </span>
      </a>

      {/* Centered global search */}
      <form onSubmit={onSubmit} className="flex flex-1 justify-center">
        <label
          className="flex h-10 w-full max-w-[520px] items-center gap-2 rounded-full border px-4"
          style={{ background: "var(--vc-panel)", borderColor: "var(--vc-border)", color: "var(--vc-ink)" }}
        >
          <span style={{ color: "var(--vc-mute)" }}>
            <SearchIcon size={16} />
          </span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="min-w-0 flex-1 bg-transparent text-sm outline-none"
            style={{ color: "var(--vc-ink)" }}
          />
        </label>
      </form>

      {/* Right cluster */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          className="hidden items-center gap-1.5 rounded-[10px] border px-3 py-2 text-[13px] font-medium md:inline-flex"
          style={{ background: "var(--vc-panel)", borderColor: "var(--vc-border)", color: "var(--vc-ink)" }}
        >
          <RocketIcon size={14} />
          {t.upgrade}
        </button>
        <IconButton label={t.help}>
          <HelpIcon size={18} />
        </IconButton>
        <IconButton label={t.notifications}>
          <span className="relative inline-grid place-items-center">
            <BellIcon size={18} />
            <span
              className="absolute -end-0.5 -top-0.5 h-2 w-2 rounded-full"
              style={{ background: "#ef4444", boxShadow: "0 0 0 2px var(--vc-panel)" }}
            />
          </span>
        </IconButton>
        <span
          title={t.account}
          className="grid h-8 w-8 place-items-center rounded-full text-xs font-bold text-white"
          style={{ background: "var(--vc-accent)" }}
        >
          {t.accountInitial}
        </span>
      </div>
    </header>
  );
}

function IconButton({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className="grid h-9 w-9 place-items-center rounded-full transition-colors hover:bg-black/5"
      style={{ color: "var(--vc-mute)" }}
    >
      {children}
    </button>
  );
}

function BrandGlyph() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <path d="M3 9h18M9 21V9" />
    </svg>
  );
}
