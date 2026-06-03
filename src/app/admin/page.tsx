import { AdminCard } from "@/components/admin/AdminCard";
import { he } from "@/lib/i18n/he";

const cards = [
  he.admin.dashboard.cards.designUnits,
  he.admin.dashboard.cards.pages,
  he.admin.dashboard.cards.contentTypes,
  he.admin.dashboard.cards.themes,
  he.admin.dashboard.cards.siteLayout,
  he.admin.dashboard.cards.media,
];

const statuses = [
  {
    label: he.admin.status.supabaseLocalConnected,
    markerClassName: "bg-emerald-500",
  },
  { label: he.admin.status.cmsSchemaExists, markerClassName: "bg-emerald-500" },
  {
    label: he.admin.status.visualEditorNotImplemented,
    markerClassName: "bg-amber-500",
  },
];

export default function AdminDashboardPage() {
  return (
    <div className="space-y-8">
      <header>
        <p className="text-sm font-semibold text-zinc-500">
          {he.admin.dashboard.eyebrow}
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-normal text-zinc-950">
          {he.admin.dashboard.title}
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-600">
          {he.admin.dashboard.description}
        </p>
      </header>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        {cards.map((card) => (
          <AdminCard key={card.title} {...card} />
        ))}
      </section>

      <section className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-zinc-950">
          {he.admin.status.title}
        </h2>
        <ul className="mt-4 space-y-2 text-sm text-zinc-700">
          {statuses.map((status) => (
            <li key={status.label} className="flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${status.markerClassName}`}
              />
              <span>{status.label}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
