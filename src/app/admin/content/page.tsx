import { he } from "@/lib/i18n/he";

export default function AdminContentPage() {
  return (
    <div className="max-w-3xl">
      <p className="text-sm font-semibold text-zinc-500">
        {he.admin.placeholders.content.eyebrow}
      </p>
      <h1 className="mt-2 text-3xl font-bold text-zinc-950">
        {he.admin.placeholders.content.title}
      </h1>
      <p className="mt-4 text-sm leading-7 text-zinc-600">
        {he.admin.placeholders.content.description}
      </p>
    </div>
  );
}
