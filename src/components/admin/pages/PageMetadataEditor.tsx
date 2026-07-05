"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { he } from "@/lib/i18n/he";

type SaveStatus = "idle" | "saving" | "success" | "error";

type Props = {
  pageId: string;
  initialTitle: string;
  initialSlug: string;
  initialDescription: string | null;
  initialSeoTitle: string | null;
  initialSeoDescription: string | null;
  initialOgImage: string | null;
};

const inputClass =
  "w-full rounded border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 " +
  "focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400";

const textareaClass = inputClass + " min-h-[5.5rem] resize-y";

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

function toNullableText(value: string) {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function PageMetadataEditor({
  pageId,
  initialTitle,
  initialSlug,
  initialDescription,
  initialSeoTitle,
  initialSeoDescription,
  initialOgImage,
}: Props) {
  const router = useRouter();
  const [title, setTitle] = useState(initialTitle);
  const [slug, setSlug] = useState(initialSlug);
  const [description, setDescription] = useState(initialDescription ?? "");
  const [seoTitle, setSeoTitle] = useState(initialSeoTitle ?? "");
  const [seoDescription, setSeoDescription] = useState(
    initialSeoDescription ?? "",
  );
  const [ogImage, setOgImage] = useState(initialOgImage ?? "");
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const t = he.admin.pages.detail.metadataEditor;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("saving");
    setErrorKey(null);

    try {
      const response = await fetch(`/admin/pages/${pageId}/metadata`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          slug,
          description: toNullableText(description),
          seoTitle: toNullableText(seoTitle),
          seoDescription: toNullableText(seoDescription),
          ogImage: toNullableText(ogImage),
        }),
      });
      const result = (await response.json()) as {
        ok?: boolean;
        error?: string;
      };

      if (!response.ok || !result.ok) {
        setErrorKey(result.error ?? null);
        setStatus("error");
        return;
      }

      setStatus("success");
      router.refresh();
    } catch {
      setStatus("error");
      setErrorKey(null);
    }
  }

  const errorMessage =
    errorKey && errorKey in t.errors
      ? t.errors[errorKey as keyof typeof t.errors]
      : t.saveFailed;

  return (
    <section
      dir="rtl"
      className="rounded-lg border border-sky-200 bg-sky-50 p-5"
    >
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-zinc-950">{t.title}</h2>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-zinc-600">
          {t.note}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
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

        <Field label={t.fields.description}>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className={textareaClass}
          />
        </Field>

        <div className="grid gap-4 md:grid-cols-2">
          <Field label={t.fields.seoTitle}>
            <input
              type="text"
              value={seoTitle}
              onChange={(event) => setSeoTitle(event.target.value)}
              className={inputClass}
            />
          </Field>

          <Field label={t.fields.seoDescription}>
            <textarea
              value={seoDescription}
              onChange={(event) => setSeoDescription(event.target.value)}
              className={textareaClass}
            />
          </Field>

          <Field label={t.fields.ogImage}>
            <input
              type="text"
              dir="ltr"
              value={ogImage}
              onChange={(event) => setOgImage(event.target.value)}
              placeholder="/media/… or https://…"
              className={inputClass}
            />
          </Field>
        </div>

        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <button
            type="submit"
            disabled={status === "saving"}
            className="self-start rounded-md border border-sky-700 bg-sky-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-sky-600 disabled:cursor-not-allowed disabled:border-zinc-300 disabled:bg-zinc-300"
          >
            {status === "saving" ? t.saving : t.save}
          </button>

          {status === "success" ? (
            <p className="text-sm font-medium text-emerald-700">{t.saved}</p>
          ) : null}
          {status === "error" ? (
            <p className="text-sm font-medium text-red-700">{errorMessage}</p>
          ) : null}
        </div>
      </form>
    </section>
  );
}
