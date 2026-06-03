import { connection } from "next/server";
import { getDesignUnitsForSite } from "@/lib/cms/design-units";
import { DesignUnitCreateActions } from "@/components/admin/design-units/DesignUnitCreateActions";
import { DesignUnitsLibrary } from "@/components/admin/design-units/DesignUnitsLibrary";
import { he } from "@/lib/i18n/he";

/**
 * /admin/design-units — Phase X7A
 *
 * Unified design-unit library MVP. Lists existing pages + reusable components as
 * one visual library; create actions open new units directly in the unified
 * editor. Protected by the existing /admin/* proxy auth. No DB consolidation.
 */
export default async function AdminDesignUnitsPage() {
  await connection();

  const t = he.admin.designUnits;
  const items = await getDesignUnitsForSite("local-site");

  return (
    <div dir="rtl" className="space-y-6">
      <header>
        <p className="text-sm font-semibold text-zinc-500">{t.eyebrow}</p>
        <h1 className="mt-2 text-3xl font-bold text-zinc-950">{t.title}</h1>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-zinc-600">
          {t.description}
        </p>
        <p className="mt-2 max-w-2xl rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs leading-6 text-zinc-500">
          {t.helperText}
        </p>
      </header>

      <DesignUnitCreateActions />

      {/* Passive future-vision hint — non-interactive, not a feature. */}
      <p className="flex items-center gap-2 text-[11px] text-zinc-400">
        <span aria-hidden className="inline-block h-1.5 w-1.5 rounded-full bg-zinc-300" />
        {t.futureNote}
      </p>

      <DesignUnitsLibrary items={items} />
    </div>
  );
}
