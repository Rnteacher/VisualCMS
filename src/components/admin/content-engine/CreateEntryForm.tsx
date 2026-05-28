"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { he } from "@/lib/i18n/he";

type Props = {
  contentTypeKey: string;
};

export function CreateEntryForm({ contentTypeKey }: Props) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    const trimmedSlug = slug.trim();

    if (!trimmedTitle) {
      setError(he.admin.contentEngine.titleRequired);
      return;
    }
    if (!trimmedSlug) {
      setError(he.admin.contentEngine.slugRequired);
      return;
    }

    setPending(true);
    try {
      const res = await fetch(
        `/admin/content-engine/types/${encodeURIComponent(contentTypeKey)}/entries/create`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: trimmedTitle, slug: trimmedSlug }),
        },
      );

      const data = (await res.json()) as { ok: boolean; entry?: { id?: string }; error?: string };

      if (!data.ok || !data.entry?.id) {
        setError(he.admin.contentEngine.createFailed);
        return;
      }

      router.push(`/admin/content-engine/entries/${data.entry.id}`);
    } catch {
      setError(he.admin.contentEngine.createFailed);
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-lg border border-zinc-200 bg-white p-6 shadow-sm"
    >
      <h2 className="mb-4 text-base font-semibold text-zinc-900">
        {he.admin.contentEngine.newEntry}
      </h2>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-zinc-700">
            {he.admin.contentEngine.titleLabel}
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={pending}
            className="rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:outline-none disabled:opacity-50"
            placeholder="Solar Lab 2026"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-zinc-700">
            {he.admin.contentEngine.slugLabel}
          </label>
          <input
            type="text"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            disabled={pending}
            className="rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:outline-none disabled:opacity-50"
            placeholder="solar-lab-2026"
          />
        </div>

        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
        >
          {pending ? he.admin.contentEngine.creating : he.admin.contentEngine.newEntry}
        </button>
      </div>

      {error && (
        <p className="mt-3 text-sm text-red-600">{error}</p>
      )}
    </form>
  );
}
