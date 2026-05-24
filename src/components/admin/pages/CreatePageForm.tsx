"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { he } from "@/lib/i18n/he";

type CreateStatus = "idle" | "creating" | "success" | "error";

const inputClass =
  "w-full rounded border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 " +
  "focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400";

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold text-zinc-500">{label}</span>
      {children}
    </label>
  );
}

export function CreatePageForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [status, setStatus] = useState<CreateStatus>("idle");
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const t = he.admin.pages.createPage;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("creating");
    setErrorKey(null);

    try {
      const response = await fetch("/admin/pages/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, slug }),
      });
      const result = (await response.json()) as {
        ok?: boolean;
        pageId?: string;
        error?: string;
      };

      if (!response.ok || !result.ok || !result.pageId) {
        setErrorKey(result.error ?? null);
        setStatus("error");
        return;
      }

      setStatus("success");
      router.push(`/admin/pages/${result.pageId}/editor`);
    } catch {
      setStatus("error");
      setErrorKey(null);
    }
  }

  const errorMessage =
    errorKey && errorKey in t.errors
      ? t.errors[errorKey as keyof typeof t.errors]
      : t.createFailed;

  return (
    <section className="rounded-lg border border-indigo-200 bg-indigo-50 p-4">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-zinc-950">{t.title}</h2>
        <p className="mt-1 text-sm leading-6 text-zinc-600">{t.note}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid gap-3 md:grid-cols-2">
          <Field label={t.fields.title}>
            <input
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className={inputClass}
            />
          </Field>

          <Field label={t.fields.slug}>
            <input
              dir="ltr"
              type="text"
              value={slug}
              onChange={(event) => setSlug(event.target.value)}
              className={inputClass}
            />
          </Field>
        </div>

        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <button
            type="submit"
            disabled={status === "creating"}
            className="self-start rounded-md border border-indigo-700 bg-indigo-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-600 disabled:cursor-not-allowed disabled:border-zinc-300 disabled:bg-zinc-300"
          >
            {status === "creating" ? t.creating : t.create}
          </button>

          {status === "success" ? (
            <p className="text-sm font-medium text-emerald-700">{t.created}</p>
          ) : null}
          {status === "error" ? (
            <p className="text-sm font-medium text-red-700">{errorMessage}</p>
          ) : null}
        </div>
      </form>
    </section>
  );
}
