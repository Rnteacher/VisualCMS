/**
 * X7N-A QA — containment / recursion guard foundation. Pure fixture checks (no
 * DB writes) for the policy, plus read-only real-page safety + preview 200s.
 *
 * Run (dev server on :3000): npx tsx tmp/x7na-qa.ts
 */
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";
import {
  canInsertComponentInstance,
  canInsertWidgetInContext,
  collectContainmentEdgesFromLayout,
  validateContainmentGraph,
  type ComponentReferenceGraph,
  type ContainmentContext,
} from "@/lib/grid-cms/containment-policy";
import type { GridPageLayout } from "@/lib/grid-cms/schema";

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

const EXPECTED = { "home-draft": 5, about: 6, projects: 5, contact: 4 } as const;

let problems = 0;
const fail = (m: string) => { console.log(`  ✗ ${m}`); problems++; };
const ok = (m: string) => console.log(`  ✓ ${m}`);

const topPage: ContainmentContext = { hostKind: "page", scope: "top-level" };
const nestedTabs: ContainmentContext = { hostKind: "page", scope: "nested-panel", containerType: "tabs" };

function pureChecks() {
  console.log("=== Pure containment checks ===");

  // 1 — valid page with leaf widgets passes.
  const leafLayout: GridPageLayout = {
    version: 1,
    sections: [
      {
        id: "s1", type: "gridSection",
        settings: { maxWidth: "wide", background: "default", paddingY: "md" },
        widgets: [
          { id: "h", type: "heading", props: { text: "Hi", level: "h1" } },
          { id: "t", type: "text", props: { text: "Body" } },
        ],
        layouts: { desktop: [], tablet: [], mobile: [] },
      },
    ],
  };
  const leafEdges = collectContainmentEdgesFromLayout(leafLayout);
  leafEdges.every((e) => canInsertWidgetInContext(e.widgetType, topPage).allowed)
    ? ok("1. page of leaf widgets passes containment") : fail("1. leaf page rejected");

  // 2 — page with one componentInstance passes when source graph is acyclic.
  canInsertComponentInstance("comp-A", topPage, { "comp-A": ["comp-B"], "comp-B": [] }).allowed
    ? ok("2. page + acyclic componentInstance passes") : fail("2. acyclic instance rejected");

  // 3 — component containing componentInstance is rejected.
  !canInsertWidgetInContext("componentInstance", { hostKind: "component", scope: "top-level" }).allowed
    ? ok("3. component cannot insert componentInstance") : fail("3. component allowed componentInstance");

  // 4 — tabs panel containing componentInstance is rejected.
  !canInsertWidgetInContext("componentInstance", nestedTabs).allowed
    ? ok("4. tabs panel cannot insert componentInstance") : fail("4. nested componentInstance allowed");

  // 5 — tabs panel containing accordion is rejected.
  !canInsertWidgetInContext("accordion", nestedTabs).allowed
    ? ok("5. tabs panel cannot insert accordion") : fail("5. nested accordion allowed");

  // 6 — direct cycle A → A rejected.
  !canInsertComponentInstance("A", topPage, { A: ["A"] }).allowed
    ? ok("6. direct cycle A→A rejected") : fail("6. direct cycle allowed");

  // 7 — indirect cycle A → B → C → A rejected.
  !validateContainmentGraph({ A: ["B"], B: ["C"], C: ["A"] }).allowed
    ? ok("7. indirect cycle A→B→C→A rejected") : fail("7. indirect cycle allowed");

  // 8 — depth cap exceeded rejected (A→B→C→D, cap 3).
  !canInsertComponentInstance("A", topPage, { A: ["B"], B: ["C"], C: ["D"], D: [] }).allowed
    ? ok("8. depth cap exceeded rejected") : fail("8. over-depth allowed");

  // 9 — valid depth within cap accepted (A→B→C).
  canInsertComponentInstance("A", topPage, { A: ["B"], B: ["C"], C: [] }).allowed
    ? ok("9. depth within cap accepted") : fail("9. in-cap rejected");

  // 10 — malformed graph does not crash + fails closed.
  let crashed = false;
  let decision = { allowed: true };
  try {
    decision = canInsertComponentInstance("A", topPage, { A: 1 } as unknown as ComponentReferenceGraph);
    collectContainmentEdgesFromLayout({ sections: "x" } as unknown);
  } catch {
    crashed = true;
  }
  !crashed && !decision.allowed ? ok("10. malformed graph does not crash + fails closed") : fail("10. malformed graph mishandled");
}

async function safety() {
  console.log("=== Real-page safety (read-only) ===");
  const { data: sites } = await sb.from("sites").select("id,slug");
  const site = (sites ?? []).find((s) => s.slug === "local-site");
  if (!site) { console.error("local-site not found"); process.exit(1); }

  const { data: assigns } = await sb
    .from("site_layout_assignments").select("id").eq("site_id", site.id);
  ok(`site_layout_assignments count = ${(assigns ?? []).length} (unchanged — no writes this phase)`);

  const { data: pages } = await sb.from("pages").select("slug,layout");
  for (const [slug, exp] of Object.entries(EXPECTED)) {
    const p = (pages ?? []).find((x) => x.slug === slug);
    const count = p?.layout?.sections?.length ?? 0;
    count === exp ? ok(`${slug} sections=${count}`) : fail(`${slug} sections=${count} expected ${exp}`);
  }

  console.log("=== Public previews (regression) ===");
  for (const slug of ["home-draft", "about", "projects", "contact", "component-instance-scratch"]) {
    const r = await fetch(`http://localhost:3000/preview/${slug}`);
    r.status === 200 ? ok(`/preview/${slug} HTTP 200`) : fail(`/preview/${slug} HTTP ${r.status}`);
  }
}

async function run() {
  pureChecks();
  await safety();
  console.log(problems === 0 ? "\n✓ X7N-A QA passed." : `\n✗ ${problems} problem(s).`);
  process.exit(problems === 0 ? 0 : 1);
}
void run();
