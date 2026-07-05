/**
 * /admin/section-patterns — App Router route handler.
 *
 * POST  — create a section pattern from a selected section.
 * GET   — list section patterns (optional ?category=... query).
 *
 * Protected: the `/admin/**` path is covered by the Next.js proxy middleware
 * (`src/proxy.ts`), so unauthenticated requests never reach this handler.
 *
 * Phase 6AC: POST requires exactly one section in the `sections` array.
 *            Pattern insertion UI is deferred to Phase 6AD.
 *
 * No Supabase internals, no raw stack traces in responses.
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  createSectionPattern,
  listSectionPatterns,
} from "@/lib/cms/section-patterns";
import type { GridSection } from "@/lib/grid-cms/schema";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

// ---------------------------------------------------------------------------
// POST /admin/section-patterns
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest) {
  const SITE_SLUG = await getActiveAdminSiteSlug();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "invalid_body" },
      { status: 400 },
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { ok: false, error: "invalid_body" },
      { status: 400 },
    );
  }

  const {
    name,
    description,
    category,
    sections,
  } = body as Record<string, unknown>;

  // Validate sections array — Phase 6AC accepts exactly one section.
  if (!Array.isArray(sections) || sections.length === 0) {
    return NextResponse.json(
      { ok: false, error: "invalid_sections" },
      { status: 400 },
    );
  }
  if (sections.length > 1) {
    return NextResponse.json(
      { ok: false, error: "only_one_section_allowed" },
      { status: 400 },
    );
  }

  const result = await createSectionPattern({
    siteSlug: SITE_SLUG,
    name: typeof name === "string" ? name : "",
    description: typeof description === "string" && description.trim() ? description.trim() : undefined,
    category: typeof category === "string" && category.trim() ? category.trim() : undefined,
    sections: sections as GridSection[],
  });

  if (!result.ok) {
    const isClientError =
      result.error === "invalid_name" ||
      result.error === "invalid_category" ||
      result.error === "invalid_sections";
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: isClientError ? 400 : 500 },
    );
  }

  return NextResponse.json({ ok: true, pattern: result.pattern }, { status: 201 });
}

// ---------------------------------------------------------------------------
// GET /admin/section-patterns
// ---------------------------------------------------------------------------

export async function GET(request: NextRequest) {
  const SITE_SLUG = await getActiveAdminSiteSlug();
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category") ?? undefined;

  const result = await listSectionPatterns({
    siteSlug: SITE_SLUG,
    category,
  });

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, patterns: result.patterns });
}
