import { he } from "@/lib/i18n/he";

export default function AdminSettingsPage() {
  return (
    <div className="max-w-3xl">
      <p className="text-sm font-semibold text-zinc-500">
        {he.admin.placeholders.settings.eyebrow}
      </p>
      <h1 className="mt-2 text-3xl font-bold text-zinc-950">
        {he.admin.placeholders.settings.title}
      </h1>
      <p className="mt-4 text-sm leading-7 text-zinc-600">
        {he.admin.placeholders.settings.description}
      </p>
    </div>
  );
}
