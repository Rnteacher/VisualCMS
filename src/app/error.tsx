"use client";

/**
 * error.tsx (Phase P1) — public error boundary. Catches render/runtime errors in
 * the route segment and shows a branded RTL fallback with a retry. Client
 * component per the Next.js error-boundary convention.
 */

import { useEffect } from "react";
import { he } from "@/lib/i18n/he";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Surface for server/client logs; the digest correlates with server logs.
    console.error("[public error boundary]", error);
  }, [error]);

  const t = he.site;
  return (
    <main
      dir="rtl"
      className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center"
    >
      <h1 className="text-2xl font-semibold text-zinc-900">{t.errorTitle}</h1>
      <p className="max-w-md text-sm leading-6 text-zinc-500">{t.errorDescription}</p>
      <button
        type="button"
        onClick={reset}
        className="mt-2 inline-flex items-center rounded-md bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-700"
      >
        {t.errorRetry}
      </button>
    </main>
  );
}
