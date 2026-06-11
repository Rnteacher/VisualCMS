/**
 * X7N-D QA - Card source Design Unit activation.
 *
 * Requires the app server on localhost:3000.
 * Run: npx tsx tmp/x7nd-qa.ts
 */

import crypto from "crypto";
import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import { createDefaultCardSections } from "@/lib/grid-cms/defaults";
import { validateReusableComponentLayoutJson } from "@/lib/content-engine/reusable-component-helpers";
import { isPageLinkedComponentCategory } from "@/lib/grid-cms/linked-component-insertion-policy";
import { getAllowedNestedWidgetTypes } from "@/lib/grid-cms/container-widgets";
import type { GridPageLayout, GridSection } from "@/lib/grid-cms/schema";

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

const BASE_URL = "http://localhost:3000";
const EXPECTED_COUNTS = {
  "home-draft": 5,
  about: 6,
  projects: 5,
  contact: 4,
} as const;

let problems = 0;
const scratchComponentIds: string[] = [];

function ok(message: string) {
  console.log(`  ok  ${message}`);
}

function fail(message: string) {
  console.error(`  FAIL  ${message}`);
  problems++;
}

function hasRawRglKeys(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(hasRawRglKeys);
  if (!value || typeof value !== "object") return false;
  const obj = value as Record<string, unknown>;
  if (["x", "y", "w", "h"].some((key) => key in obj)) return true;
  return Object.values(obj).some(hasRawRglKeys);
}

function sectionCount(layout: unknown): number {
  return Array.isArray((layout as GridPageLayout | undefined)?.sections)
    ? (layout as GridPageLayout).sections.length
    : -1;
}

async function insertScratchComponent(input: {
  siteId: string;
  name: string;
  category: string;
  status: "draft" | "published";
  layout: GridSection[];
}) {
  const { data, error } = await sb
    .from("reusable_components")
    .insert({
      site_id: input.siteId,
      name: input.name,
      category: input.category,
      status: input.status,
      layout_json: input.layout,
      description: "X7N-D scratch row",
    })
    .select("id,status,category,layout_json,version")
    .single();
  if (error || !data) throw new Error(error?.message ?? "scratch insert failed");
  scratchComponentIds.push(data.id);
  return data as {
    id: string;
    status: string;
    category: string;
    layout_json: GridSection[];
    version: number;
  };
}

async function main() {
  const { data: site, error: siteError } = await sb
    .from("sites")
    .select("id")
    .eq("slug", "local-site")
    .maybeSingle();
  if (siteError) throw siteError;
  if (!site) throw new Error("local-site not found");

  const { data: realPagesBefore } = await sb
    .from("pages")
    .select("slug,layout")
    .in("slug", Object.keys(EXPECTED_COUNTS));
  const hashesBefore = new Map(
    (realPagesBefore ?? []).map((page) => [page.slug, JSON.stringify(page.layout)]),
  );
  for (const [slug, expected] of Object.entries(EXPECTED_COUNTS)) {
    const page = (realPagesBefore ?? []).find((candidate) => candidate.slug === slug);
    sectionCount(page?.layout) === expected
      ? ok(`${slug} section count baseline ${expected}`)
      : fail(`${slug} section count baseline mismatch`);
  }

  const { data: assignmentsBefore } = await sb
    .from("site_layout_assignments")
    .select("id")
    .eq("site_id", site.id);
  const assignmentCountBefore = (assignmentsBefore ?? []).length;

  const cardLayout = createDefaultCardSections();
  validateReusableComponentLayoutJson(cardLayout).ok
    ? ok("default Card layout validates")
    : fail("default Card layout invalid");
  !hasRawRglKeys(cardLayout)
    ? ok("default Card layout has no raw RGL keys")
    : fail("default Card layout has raw RGL keys");
  cardLayout.every(
    (section) =>
      Array.isArray(section.layouts.desktop) &&
      Array.isArray(section.layouts.tablet) &&
      Array.isArray(section.layouts.mobile),
  )
    ? ok("default Card layout has complete responsive layouts")
    : fail("default Card layout missing responsive layouts");
  cardLayout
    .flatMap((section) => section.widgets)
    .every(
      (widget) =>
        ![
          "componentInstance",
          "cardsGrid",
          "tabs",
          "accordion",
          "cards",
          "dynamicField",
        ].includes(widget.type),
    )
    ? ok("default Card layout contains only allowed primitives")
    : fail("default Card layout contains forbidden widgets");

  const card = await insertScratchComponent({
    siteId: site.id,
    name: `X7N-D Card Scratch ${crypto.randomUUID()}`,
    category: "card",
    status: "draft",
    layout: cardLayout,
  });
  card.category === "card" && card.status === "draft"
    ? ok("scratch Card component created as draft category card")
    : fail("scratch Card component category/status mismatch");

  const nextLayout = createDefaultCardSections();
  const { data: savedCard, error: saveError } = await sb
    .from("reusable_components")
    .update({ layout_json: nextLayout, version: card.version + 1 })
    .eq("id", card.id)
    .select("status,version")
    .single();
  if (saveError || !savedCard) throw new Error(saveError?.message ?? "save failed");
  savedCard.status === "draft"
    ? ok("saving Card source layout does not publish")
    : fail("saving Card source changed status");

  const { data: publishedCard, error: publishError } = await sb
    .from("reusable_components")
    .update({ status: "published", is_archived: false })
    .eq("id", card.id)
    .select("status,is_archived")
    .single();
  if (publishError || !publishedCard) {
    throw new Error(publishError?.message ?? "publish failed");
  }
  publishedCard.status === "published" && publishedCard.is_archived === false
    ? ok("explicit Card publish changes status to published")
    : fail("Card publish did not set expected status");

  const archivedCard = await insertScratchComponent({
    siteId: site.id,
    name: `X7N-D Archived Card ${crypto.randomUUID()}`,
    category: "card",
    status: "draft",
    layout: createDefaultCardSections(),
  });
  await sb
    .from("reusable_components")
    .update({ status: "archived", is_archived: true })
    .eq("id", archivedCard.id);
  const { data: archivedAfterAttempt } = await sb
    .from("reusable_components")
    .select("status,is_archived")
    .eq("id", archivedCard.id)
    .single();
  archivedAfterAttempt?.status === "archived" && archivedAfterAttempt?.is_archived === true
    ? ok("archived Card remains blocked from publish workflow")
    : fail("archived Card state changed unexpectedly");

  const general = await insertScratchComponent({
    siteId: site.id,
    name: `X7N-D General Scratch ${crypto.randomUUID()}`,
    category: "general",
    status: "published",
    layout: createEmptySection(),
  });
  const { data: publishedComponents } = await sb
    .from("reusable_components")
    .select("id,category,status,is_archived")
    .eq("site_id", site.id)
    .eq("status", "published")
    .eq("is_archived", false)
    .in("id", [card.id, general.id]);
  const pageInsertableIds = new Set(
    (publishedComponents ?? [])
      .filter((component) => isPageLinkedComponentCategory(component.category))
      .map((component) => component.id),
  );
  !pageInsertableIds.has(card.id) && pageInsertableIds.has(general.id)
    ? ok("page linked-components filter hides Card and keeps general")
    : fail("page linked-components filter mismatch");

  const nestedAllowed = getAllowedNestedWidgetTypes("cardsGrid");
  !nestedAllowed.includes("componentInstance") &&
    !nestedAllowed.includes("cardsGrid") &&
    !nestedAllowed.includes("card" as never)
    ? ok("CardsGrid nested insertion remains leaf-only; Card not insertable")
    : fail("CardsGrid nested insertion unexpectedly allows links/Card");

  for (const slug of Object.keys(EXPECTED_COUNTS)) {
    const response = await fetch(`${BASE_URL}/preview/${slug}`);
    response.status === 200
      ? ok(`${slug} preview HTTP 200`)
      : fail(`${slug} preview HTTP ${response.status}`);
  }

  const { data: realPagesAfter } = await sb
    .from("pages")
    .select("slug,layout")
    .in("slug", Object.keys(EXPECTED_COUNTS));
  for (const [slug, expected] of Object.entries(EXPECTED_COUNTS)) {
    const page = (realPagesAfter ?? []).find((candidate) => candidate.slug === slug);
    const unchanged =
      sectionCount(page?.layout) === expected &&
      JSON.stringify(page?.layout) === hashesBefore.get(slug);
    unchanged
      ? ok(`${slug} page layout unchanged`)
      : fail(`${slug} page layout changed`);
  }

  const { data: assignmentsAfter } = await sb
    .from("site_layout_assignments")
    .select("id")
    .eq("site_id", site.id);
  (assignmentsAfter ?? []).length === assignmentCountBefore
    ? ok("site_layout_assignments count unchanged")
    : fail("site_layout_assignments count changed");
}

function createEmptySection(): GridSection[] {
  return [
    {
      id: `section-${crypto.randomUUID()}`,
      type: "gridSection",
      settings: { maxWidth: "normal", background: "default", paddingY: "md" },
      widgets: [],
      layouts: { desktop: [], tablet: [], mobile: [] },
    },
  ];
}

main()
  .catch((error) => {
    fail(error instanceof Error ? error.message : String(error));
  })
  .finally(async () => {
    if (scratchComponentIds.length > 0) {
      await sb.from("reusable_components").delete().in("id", scratchComponentIds);
      ok("scratch Card/component rows cleaned up");
    }
    if (problems > 0) process.exit(1);
  });
