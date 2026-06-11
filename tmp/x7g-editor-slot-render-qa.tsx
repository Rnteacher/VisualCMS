/**
 * X7G-Editor-Slot-Responsive-Fix — render proof. Renders the editor-only
 * LockedSlotPreview for the live candidate Header/Footer at desktop/tablet/mobile
 * and asserts the output actually reflows (different grid column count) — i.e.
 * the locked slot follows the active breakpoint instead of being constant
 * desktop. No DB writes. Run: npx tsx tmp/x7g-editor-slot-render-qa.tsx
 */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";
import { LockedSlotPreview } from "@/components/admin/pages/visual-editor/LockedSlotPreview";

const env: Record<string, string> = {};
fs.readFileSync(path.resolve(process.cwd(), ".env.local"), "utf-8")
  .split("\n")
  .forEach((l) => {
    l = l.trim();
    if (l && !l.startsWith("#")) {
      const p = l.split("=");
      env[p[0].trim()] = p.slice(1).join("=").trim();
    }
  });
const sb = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL || "http://127.0.0.1:54321",
  env.SUPABASE_SECRET_KEY!,
);

const CAND_HEADER = "7154728c-7e20-4e57-8dbf-df673b19ddae";
const CAND_FOOTER = "fa4305dd-9fea-4e6f-96d4-1be0f45888a5";

let problems = 0;
const fail = (m: string) => {
  console.log(`  ✗ ${m}`);
  problems++;
};
const ok = (m: string) => console.log(`  ✓ ${m}`);

async function main() {
const { data: comps } = await sb
  .from("reusable_components")
  .select("id,name,layout_json")
  .in("id", [CAND_HEADER, CAND_FOOTER]);
const byId = new Map((comps ?? []).map((c) => [c.id, c]));

function renderAt(sections: unknown, bp: "desktop" | "tablet" | "mobile") {
  return renderToStaticMarkup(
    React.createElement(LockedSlotPreview, {
      sections: sections as never,
      activeBreakpoint: bp,
      mediaAssets: {},
    }),
  );
}

for (const [label, id] of [["Header", CAND_HEADER], ["Footer", CAND_FOOTER]] as const) {
  const c = byId.get(id);
  if (!c) {
    fail(`${label} candidate ${id} not found`);
    continue;
  }
  const d = renderAt(c.layout_json, "desktop");
  const t = renderAt(c.layout_json, "tablet");
  const m = renderAt(c.layout_json, "mobile");

  // The single-breakpoint grid uses an explicit fixed column count.
  d.includes("repeat(12, minmax(0, 1fr))")
    ? ok(`${label} desktop renders 12-column grid`)
    : fail(`${label} desktop column count wrong`);
  t.includes("repeat(8, minmax(0, 1fr))")
    ? ok(`${label} tablet renders 8-column grid`)
    : fail(`${label} tablet column count wrong`);
  m.includes("repeat(4, minmax(0, 1fr))")
    ? ok(`${label} mobile renders 4-column grid`)
    : fail(`${label} mobile column count wrong`);

  // The desktop / tablet / mobile markup must differ (proves reflow, not constant).
  d !== t && t !== m && d !== m
    ? ok(`${label} markup differs across desktop/tablet/mobile (reflows)`)
    : fail(`${label} markup identical across breakpoints (NOT reflowing)`);

  // The data attribute records the rendered breakpoint.
  d.includes('data-editor-slot-breakpoint="desktop"') &&
  m.includes('data-editor-slot-breakpoint="mobile"')
    ? ok(`${label} data-editor-slot-breakpoint reflects active breakpoint`)
    : fail(`${label} data-editor-slot-breakpoint wrong`);

  // RGL never appears in the editor slot output.
  /react-grid-layout|react-resizable|data-grid=/.test(d + t + m)
    ? fail(`${label} RGL marker leaked into slot output`)
    : ok(`${label} slot output is RGL-free`);
}

console.log(
  problems === 0
    ? "\n✓ editor slot render QA passed — locked slots reflow with the active breakpoint."
    : `\n✗ ${problems} problem(s).`,
);
process.exit(problems === 0 ? 0 : 1);
}

void main();
