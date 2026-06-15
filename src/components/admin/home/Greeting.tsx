/**
 * Greeting — the Creation Home welcome stripe (Phase E1).
 * Static, server-renderable. Primary CTA scrolls to the create tiles;
 * secondary opens the (existing) unit library.
 */

import Link from "next/link";
import { he } from "@/lib/i18n/he";
import { PlusIcon } from "./icons";

const t = he.admin.home;

export function Greeting() {
  return (
    <div
      className="relative overflow-hidden rounded-[18px] px-8 py-7 text-white"
      style={{
        background:
          "linear-gradient(135deg, #6366f1 0%, #8b5cf6 45%, #ec4899 100%)",
      }}
    >
      <span className="pointer-events-none absolute -top-10 start-[-40px] h-52 w-52 rounded-full bg-white/10" />
      <span className="pointer-events-none absolute bottom-[-60px] start-20 h-36 w-36 rounded-full bg-white/[0.07]" />

      <div className="relative">
        <p className="mb-1.5 text-xs font-semibold uppercase tracking-[0.08em] opacity-85">
          {t.greetingEyebrow}
        </p>
        <h1 className="mb-1.5 text-[28px] font-extrabold leading-tight">
          {t.greetingTitle}
        </h1>
        <p className="max-w-xl text-sm leading-6 opacity-90">{t.greetingBody}</p>

        <div className="mt-5 flex flex-wrap gap-2.5">
          <a
            href="#create"
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-white px-3.5 py-2 text-[13px] font-semibold"
            style={{ color: "var(--vc-ink)" }}
          >
            <PlusIcon size={14} />
            {he.admin.designUnits.creationTitle}
          </a>
          <Link
            href="/admin/design-units"
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-white/40 bg-white/15 px-3.5 py-2 text-[13px] font-semibold text-white"
          >
            {he.admin.designUnits.libraryTitle}
          </Link>
        </div>
      </div>
    </div>
  );
}
