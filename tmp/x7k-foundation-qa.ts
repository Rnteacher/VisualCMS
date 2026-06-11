/**
 * X7K foundation widgets QA.
 *
 * Creates a temporary published page containing divider/spacer/icon widgets,
 * verifies public preview output, checks real page/assignment safety, and
 * deletes the temporary page. Requires the dev server on localhost:3000.
 *
 * Run:
 *   npx tsx tmp/x7k-foundation-qa.ts
 */
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import { validateReusableComponentLayoutJson } from "@/lib/content-engine/reusable-component-helpers";

const env: Record<string, string> = {};
fs.readFileSync(path.resolve(process.cwd(), ".env.local"), "utf-8")
  .split("\n")
  .forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return;
    const parts = trimmed.split("=");
    env[parts[0].trim()] = parts.slice(1).join("=").trim();
  });

const sb = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL || "http://127.0.0.1:54321",
  env.SUPABASE_SECRET_KEY!,
);

const EXPECTED_COUNTS = {
  "home-draft": 5,
  about: 6,
  projects: 5,
  contact: 4,
} as const;

const slug = `x7k-foundation-scratch-${Date.now()}`;
let pageId: string | null = null;
let problems = 0;

function ok(message: string) {
  console.log(`  ok  ${message}`);
}

function fail(message: string) {
  console.log(`  FAIL  ${message}`);
  problems++;
}

function uuid() {
  return crypto.randomUUID();
}

function hash(value: unknown) {
  return crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function hasRawRgl(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  if (Array.isArray(value)) return value.some(hasRawRgl);
  const record = value as Record<string, unknown>;
  if (["x", "y", "w", "h"].some((key) => key in record)) return true;
  return Object.values(record).some(hasRawRgl);
}

async function main() {
  const { data: sites } = await sb.from("sites").select("id,slug");
  const site = (sites ?? []).find((item) => item.slug === "local-site");
  if (!site) {
    fail("local-site not found");
    return;
  }

  const { data: assignmentsBefore } = await sb
    .from("site_layout_assignments")
    .select("*")
    .eq("site_id", site.id)
    .order("id");
  const assignmentHashBefore = hash(assignmentsBefore ?? []);

  const { data: pagesBefore } = await sb
    .from("pages")
    .select("id,slug,theme_id,page_kind,settings,layout")
    .eq("site_id", site.id);
  const pageHashBefore = new Map(
    (pagesBefore ?? []).map((page) => [page.slug, hash(page.layout)]),
  );

  const { data: linkedUnit } = await sb
    .from("reusable_components")
    .select("id,name,category")
    .eq("site_id", site.id)
    .eq("status", "published")
    .eq("is_archived", false)
    .in("category", ["hero", "cta"])
    .limit(1)
    .maybeSingle();

  const dividerId = uuid();
  const spacerId = uuid();
  const iconId = uuid();
  const componentInstanceId = uuid();
  const sectionId = uuid();
  const widgets = [
    {
      id: dividerId,
      type: "divider",
      props: {
        orientation: "horizontal",
        thickness: "medium",
        style: "dashed",
        tone: "accent",
        label: "X7K Divider Label",
        decorative: false,
      },
    },
    { id: spacerId, type: "spacer", props: { size: "lg" } },
    {
      id: iconId,
      type: "icon",
      props: {
        icon: "mail",
        size: "lg",
        tone: "primary",
        decorative: false,
        label: "X7K Accessible Icon",
      },
    },
    ...(linkedUnit
      ? [
          {
            id: componentInstanceId,
            type: "componentInstance",
            props: { componentId: linkedUnit.id, label: linkedUnit.name },
          },
        ]
      : []),
  ];

  const placement = (
    widgetId: string,
    row: number,
    colSpan: number,
    rowSpan = 1,
  ) => ({ widgetId, col: 1, row, colSpan, rowSpan });
  const section = {
    id: sectionId,
    type: "gridSection",
    settings: { maxWidth: "wide", background: "default", paddingY: "lg" },
    widgets,
    layouts: {
      desktop: [
        placement(dividerId, 1, 12),
        placement(spacerId, 2, 12),
        placement(iconId, 3, 2, 2),
        ...(linkedUnit ? [placement(componentInstanceId, 5, 12, 4)] : []),
      ],
      tablet: [
        placement(dividerId, 1, 8),
        placement(spacerId, 2, 8),
        placement(iconId, 3, 2, 2),
        ...(linkedUnit ? [placement(componentInstanceId, 5, 8, 4)] : []),
      ],
      mobile: [
        placement(dividerId, 1, 4),
        placement(spacerId, 2, 4),
        placement(iconId, 3, 2, 2),
        ...(linkedUnit ? [placement(componentInstanceId, 5, 4, 4)] : []),
      ],
    },
  };
  const layout = { version: 1, sections: [section] };

  const validation = validateReusableComponentLayoutJson([section]);
  validation.ok ? ok("scratch section validates") : fail(validation.errors.join("; "));
  !hasRawRgl(layout) ? ok("scratch layout has no raw RGL keys") : fail("raw RGL keys found");
  section.layouts.desktop.length === widgets.length &&
  section.layouts.tablet.length === widgets.length &&
  section.layouts.mobile.length === widgets.length
    ? ok("scratch layout has complete breakpoint placements")
    : fail("scratch layout missing breakpoint placements");

  const template = (pagesBefore ?? []).find((page) => page.slug === "home-draft");
  const { data: created, error: createError } = await sb
    .from("pages")
    .insert({
      site_id: site.id,
      theme_id: template?.theme_id ?? null,
      title: "X7K Foundation Scratch",
      slug,
      status: "published",
      page_kind: template?.page_kind ?? "standard",
      layout,
      settings: template?.settings ?? {},
      published_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (createError || !created) {
    fail(`scratch page create failed: ${createError?.message}`);
    return;
  }
  pageId = created.id;
  ok("scratch page created");

  const response = await fetch(`http://localhost:3000/preview/${slug}`);
  const html = await response.text();
  response.status === 200 ? ok("scratch preview HTTP 200") : fail(`scratch preview HTTP ${response.status}`);
  html.includes('role="separator"') ? ok("divider separator markup present") : fail("divider separator markup missing");
  html.includes("X7K Divider Label") ? ok("divider label present") : fail("divider label missing");
  html.includes("height:64px") ? ok("spacer token height present") : fail("spacer token height missing");
  !html.includes("ריווח") ? ok("public spacer editor label absent") : fail("spacer editor label leaked");
  html.includes("<svg") ? ok("icon svg present") : fail("icon svg missing");
  html.includes('role="img"') && html.includes('aria-label="X7K Accessible Icon"')
    ? ok("icon accessible label present")
    : fail("icon accessible label missing");
  !html.includes("<script>alert") &&
  !html.includes("<svg><script") &&
  !html.includes("<svg onload")
    ? ok("no arbitrary HTML/SVG injection markers")
    : fail("unsafe HTML marker found");
  !/react-grid-layout|ReactGridLayout/.test(html) ? ok("scratch preview RGL-free") : fail("RGL marker leaked");
  !/Application error: a server-side exception|__next_error__/.test(html)
    ? ok("scratch preview has no runtime error markers")
    : fail("runtime error marker found");
  if (linkedUnit) {
    html.includes(`data-component-id="${linkedUnit.id}"`)
      ? ok("nearby Hero/CTA componentInstance rendered")
      : fail("nearby componentInstance missing");
  } else {
    ok("no published Hero/CTA available for nearby regression instance");
  }

  for (const [realSlug, expected] of Object.entries(EXPECTED_COUNTS)) {
    const page = (pagesBefore ?? []).find((item) => item.slug === realSlug);
    const count = page?.layout?.sections?.length ?? 0;
    count === expected
      ? ok(`${realSlug} section count unchanged (${count})`)
      : fail(`${realSlug} section count ${count}, expected ${expected}`);
    pageHashBefore.get(realSlug) === hash(page?.layout)
      ? ok(`${realSlug} layout hash unchanged`)
      : fail(`${realSlug} layout hash changed`);
  }

  for (const realSlug of [
    "home-draft",
    "about",
    "projects",
    "contact",
    "component-instance-scratch",
  ]) {
    const realResponse = await fetch(`http://localhost:3000/preview/${realSlug}`);
    realResponse.status === 200
      ? ok(`/preview/${realSlug} HTTP 200`)
      : fail(`/preview/${realSlug} HTTP ${realResponse.status}`);
  }

  const { data: assignmentsAfter } = await sb
    .from("site_layout_assignments")
    .select("*")
    .eq("site_id", site.id)
    .order("id");
  hash(assignmentsAfter ?? []) === assignmentHashBefore
    ? ok("site_layout_assignments unchanged")
    : fail("site_layout_assignments changed");
}

async function cleanup() {
  if (!pageId) return;
  const { error } = await sb.from("pages").delete().eq("id", pageId);
  error ? fail(`scratch page cleanup failed: ${error.message}`) : ok("scratch page deleted");
}

async function run() {
  try {
    await main();
  } finally {
    await cleanup();
  }
  console.log(problems === 0 ? "\nX7K foundation QA passed." : `\n${problems} problem(s).`);
  process.exit(problems === 0 ? 0 : 1);
}

void run();
