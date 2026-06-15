/**
 * not-found.tsx (Phase P1) — branded RTL 404 for the public site, replacing the
 * framework default. Pure HTML/CSS, zero client JS.
 */

import Link from "next/link";
import type { Metadata } from "next";
import { he } from "@/lib/i18n/he";

export const metadata: Metadata = {
  title: he.site.notFoundTitle,
  robots: { index: false, follow: false },
};

export default function NotFound() {
  const t = he.site;
  return (
    <main
      dir="rtl"
      className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center"
    >
      <p className="text-6xl font-bold tracking-tight text-zinc-300">404</p>
      <h1 className="text-2xl font-semibold text-zinc-900">{t.notFoundTitle}</h1>
      <p className="max-w-md text-sm leading-6 text-zinc-500">{t.notFoundDescription}</p>
      <Link
        href="/"
        className="mt-2 inline-flex items-center rounded-md bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-700"
      >
        {t.notFoundHome}
      </Link>
    </main>
  );
}
