/**
 * /admin/components/create-card-source — App Router route handler (Phase X7N-H).
 *
 * POST — create a NEW `category: "card"` reusable component (a Card source) for
 * use inside a CardsGrid card slot, then publish it so it is immediately
 * linkable/resolvable. Two callers:
 *   - Part F: inline "create new Card source" for an empty CardsGrid slot — no
 *     `layout` in the body, so the standard Card design-unit default layout is
 *     used (`createDefaultCardSections`).
 *   - Part G: "create Card source from this local card" — the body carries the
 *     legacy local card's `layout` (its `GridSection[]`), which becomes the new
 *     Card source's content.
 *
 * Safety / containment:
 *   - Category is forced to "card"; the site is fixed server-side (no
 *     client-supplied site id is trusted).
 *   - A Card source must never contain `componentInstance` or `cardsGrid`; any
 *     provided layout is rejected (fail-closed) before creation via the pure
 *     `findDisallowedCardSourceEdges` check, in addition to the standard layout
 *     validation inside `createReusableComponent`.
 *   - Publish reuses the normal lifecycle (`publishReusableComponent`), which
 *     re-checks Card-source structure. No pages, assignments, migrations, tables,
 *     or packages are touched. No `componentInstance` support is enabled.
 *   - Returns ONLY safe metadata (`componentId`, `name`). The `layout_json` is
 *     never returned here; the editor re-resolves the sealed preview through the
 *     existing card-gated `/admin/components/card-preview-source/[id]` resolver.
 *
 * Protected: `/admin/**` is covered by the proxy middleware, so unauthenticated
 * requests never reach this handler.
 */

import {
  createReusableComponent,
  listReusableComponents,
  publishReusableComponent,
} from "@/lib/cms/reusable-components";
import { createDefaultCardSections } from "@/lib/grid-cms/defaults";
import { findDisallowedCardSourceEdges } from "@/lib/grid-cms/containment-policy";
import { he } from "@/lib/i18n/he";
import type { GridSection } from "@/lib/grid-cms/schema";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

type CreateCardSourceBody = {
  /** Optional layout for Part G conversion; omitted for Part F default create. */
  layout?: GridSection[];
  /** Optional name (e.g. the local card title); falls back to the default name. */
  name?: string;
};

export async function POST(request: Request) {
  const SITE_SLUG = await getActiveAdminSiteSlug();
  let body: CreateCardSourceBody = {};
  if (request.headers.get("content-type")?.includes("application/json")) {
    try {
      body = (await request.json()) as CreateCardSourceBody;
    } catch {
      return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
    }
  }

  // Layout: provided (conversion) or the standard Card default (empty create).
  const providedLayout = Array.isArray(body.layout) ? body.layout : null;
  const layout: GridSection[] = providedLayout ?? createDefaultCardSections();

  // Fail-closed Card-source structural check before any write.
  if (findDisallowedCardSourceEdges(layout).length > 0) {
    return Response.json(
      { ok: false, error: "card_source_disallowed_widget" },
      { status: 422 },
    );
  }

  // Name: trimmed client value, else the default Card name with a numbered
  // fallback so repeated creates don't all collide on one name.
  const baseName =
    typeof body.name === "string" && body.name.trim()
      ? body.name.trim()
      : he.admin.designUnits.defaultCardName;
  let name = baseName;
  const existing = await listReusableComponents({
    siteSlug: SITE_SLUG,
    includeArchived: true,
  });
  if (existing.ok) {
    const names = new Set(existing.components.map((component) => component.name));
    if (names.has(name)) {
      let index = 2;
      while (names.has(`${baseName} ${index}`)) index += 1;
      name = `${baseName} ${index}`;
    }
  }

  const created = await createReusableComponent({
    siteSlug: SITE_SLUG,
    name,
    category: "card",
    layout,
  });
  if (!created.ok) {
    return Response.json(created, { status: 400 });
  }

  // Publish so the new source is immediately linkable and passes the
  // save/publish validation boundary (which requires published Card sources).
  // This reuses the normal lifecycle and does not weaken any validation.
  const published = await publishReusableComponent({
    siteSlug: SITE_SLUG,
    componentId: created.component.id,
  });
  if (!published.ok) {
    // The draft Card source exists and is openable under Design Units; report
    // failure so the caller does NOT switch the grid slot.
    return Response.json(
      { ok: false, error: published.error, componentId: created.component.id },
      { status: 400 },
    );
  }

  return Response.json({ ok: true, componentId: created.component.id, name });
}
