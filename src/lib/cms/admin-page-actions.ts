import "server-only";

import { getActiveSiteBySlug } from "@/lib/cms/site";
import { createDefaultGridPageLayout } from "@/lib/grid-cms/defaults";
import {
  documentToSections,
  getDocumentFlowMode,
  isMultiCanvas,
  normalizeGridDocument,
} from "@/lib/grid-cms/document-model";
import { createServerClient } from "@/lib/supabase/server";
import { validateCardsGridReferences } from "@/lib/cms/cardsgrid-linked-card-validation";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";
import { getCurrentUser } from "@/lib/cms/ownership";
import { isOwnedBy } from "@/lib/cms/ownership-rules";
import { normalizeOgImage } from "@/lib/site/page-metadata";

/**
 * Owner-gating (M7): a page mutation is permitted only when the page's site is
 * owned by the current user (legacy unowned sites stay editable). Pre-checked
 * before each mutation so a user can only touch pages in their own workspace.
 */
export async function currentUserOwnsPage(pageId: string): Promise<boolean> {
  const user = await getCurrentUser();
  if (!user) return false;
  const supabase = createServerClient();
  const { data: page } = await supabase
    .from("pages")
    .select("site_id")
    .eq("id", pageId)
    .maybeSingle();
  if (!page) return false;
  const { data: site } = await supabase
    .from("sites")
    .select("owner_id")
    .eq("id", page.site_id as string)
    .maybeSingle();
  return isOwnedBy((site?.owner_id as string | null) ?? null, user.id);
}

type UpdatePageLayoutDraftInput = {
  pageId: string;
  layout: unknown;
};

type PublishPageInput = {
  pageId: string;
};

type ArchivePageInput = {
  pageId: string;
};

type DuplicatePageInput = {
  pageId: string;
};

type UpdatePageMetadataInput = {
  pageId: string;
  title: string;
  slug: string;
  description: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  /** #19 — per-page OG image (relative path or http(s) URL). */
  ogImage?: string | null;
};

type CreatePageInput = {
  siteSlug: string;
  title: string;
  slug: string;
};

export type UpdatePageLayoutDraftResult =
  | { ok: true }
  | { ok: false; error: string };

export type PublishPageResult = { ok: true } | { ok: false; error: string };
export type ArchivePageResult = { ok: true } | { ok: false; error: string };
export type DuplicatePageResult =
  | { ok: true; pageId: string }
  | { ok: false; error: string };
export type UpdatePageMetadataResult =
  | { ok: true }
  | { ok: false; error: string };
export type CreatePageResult =
  | { ok: true; pageId: string }
  | { ok: false; error: string };

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isValidPageId(pageId: string) {
  return UUID_PATTERN.test(pageId);
}

function normalizeOptionalText(value: string | null) {
  if (value === null) return null;

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function normalizePageSlug(slug: string) {
  return slug
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9\u0590-\u05ff-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function createUniqueCopySlug(sourceSlug: string, existingSlugs: Set<string>) {
  const baseSlug = normalizePageSlug(`${sourceSlug}-copy`);
  let nextSlug = baseSlug;
  let copyIndex = 2;

  while (existingSlugs.has(nextSlug)) {
    nextSlug = `${baseSlug}-${copyIndex}`;
    copyIndex += 1;
  }

  return nextSlug;
}

export async function updatePageLayoutDraft({
  pageId,
  layout,
}: UpdatePageLayoutDraftInput): Promise<UpdatePageLayoutDraftResult> {
  if (!pageId || !isValidPageId(pageId)) {
    return { ok: false, error: "invalid_page_id" };
  }

  const supabase = createServerClient();
  if (!(await currentUserOwnsPage(pageId))) {
    return { ok: false, error: "page_not_found" };
  }

  // M1b: the editor may send a multi-canvas v2 document. Normalise as a document
  // (a v1 layout wraps to a single canvas). A single-canvas + vertical-flow
  // document is STORED as v1 `{version:1,sections}` — byte-identical to the
  // pre-multi-canvas format — so existing pages never change shape; only genuine
  // multi-canvas / non-vertical-flow pages are stored as v2.
  const doc = normalizeGridDocument(layout);
  const flatSections = documentToSections(doc);
  const storedLayout =
    !isMultiCanvas(doc) && getDocumentFlowMode(doc) === "vertical"
      ? { version: 1 as const, sections: doc.canvases[0].sections }
      : doc;

  // X7N-E: graph-aware save boundary for CardsGrid linked Card references.
  // Validated over ALL canvases' sections (flattened).
  const refCheck = await validateCardsGridReferences({
    siteSlug: await getActiveAdminSiteSlug(),
    layout: { version: 1, sections: flatSections },
    hostKind: "page",
  });
  if (!refCheck.ok) {
    return { ok: false, error: refCheck.error };
  }

  const { data, error } = await supabase
    .from("pages")
    .update({
      layout: storedLayout,
      status: "draft",
    })
    .eq("id", pageId)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("[updatePageLayoutDraft]", error.message);
    return { ok: false, error: "update_failed" };
  }

  if (!data) {
    return { ok: false, error: "page_not_found" };
  }

  return { ok: true };
}

export async function updatePageMetadata({
  pageId,
  title,
  slug,
  description,
  seoTitle,
  seoDescription,
  ogImage,
}: UpdatePageMetadataInput): Promise<UpdatePageMetadataResult> {
  if (!pageId || !isValidPageId(pageId)) {
    return { ok: false, error: "invalid_page_id" };
  }

  const normalizedTitle = title.trim();
  if (normalizedTitle.length === 0) {
    return { ok: false, error: "title_required" };
  }

  const normalizedSlug = normalizePageSlug(slug);
  if (normalizedSlug.length === 0) {
    return { ok: false, error: "slug_required" };
  }

  const supabase = createServerClient();
  if (!(await currentUserOwnsPage(pageId))) {
    return { ok: false, error: "page_not_found" };
  }

  const { data, error } = await supabase
    .from("pages")
    .update({
      title: normalizedTitle,
      slug: normalizedSlug,
      description: normalizeOptionalText(description),
      seo_title: normalizeOptionalText(seoTitle),
      seo_description: normalizeOptionalText(seoDescription),
      og_image: normalizeOgImage(ogImage),
      status: "draft",
    })
    .eq("id", pageId)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("[updatePageMetadata]", error.message);

    if (error.code === "23505") {
      return { ok: false, error: "slug_conflict" };
    }

    return { ok: false, error: "metadata_update_failed" };
  }

  if (!data) {
    return { ok: false, error: "page_not_found" };
  }

  return { ok: true };
}

export async function createPage({
  siteSlug,
  title,
  slug,
}: CreatePageInput): Promise<CreatePageResult> {
  const normalizedTitle = title.trim();
  if (normalizedTitle.length === 0) {
    return { ok: false, error: "title_required" };
  }

  const site = await getActiveSiteBySlug(siteSlug);
  if (!site) {
    return { ok: false, error: "site_not_found" };
  }

  const supabase = createServerClient();

  let normalizedSlug = normalizePageSlug(slug);
  if (normalizedSlug.length === 0) {
    const { data: slugRows, error: slugError } = await supabase
      .from("pages")
      .select("slug")
      .eq("site_id", site.id)
      .like("slug", "page-%");

    if (slugError) {
      console.error("[createPage:slugs]", slugError.message);
      return { ok: false, error: "create_page_failed" };
    }

    const existingSlugs = new Set((slugRows ?? []).map((row) => String(row.slug)));
    let index = 1;
    const maxLimit = 1000;
    while (index <= maxLimit) {
      const candidate = `page-${index}`;
      if (!existingSlugs.has(candidate)) {
        normalizedSlug = candidate;
        break;
      }
      index += 1;
    }

    if (normalizedSlug.length === 0) {
      return { ok: false, error: "create_page_failed" };
    }
  }

  const { data, error } = await supabase
    .from("pages")
    .insert({
      site_id: site.id,
      title: normalizedTitle,
      slug: normalizedSlug,
      status: "draft",
      page_kind: "standard",
      layout: createDefaultGridPageLayout(),
      settings: {},
      description: null,
      seo_title: null,
      seo_description: null,
      published_at: null,
    })
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("[createPage]", error.message);

    if (error.code === "23505") {
      return { ok: false, error: "slug_conflict" };
    }

    return { ok: false, error: "create_page_failed" };
  }

  if (!data) {
    return { ok: false, error: "create_page_failed" };
  }

  return { ok: true, pageId: data.id };
}

export async function publishPage({
  pageId,
}: PublishPageInput): Promise<PublishPageResult> {
  if (!pageId || !isValidPageId(pageId)) {
    return { ok: false, error: "invalid_page_id" };
  }

  const supabase = createServerClient();
  if (!(await currentUserOwnsPage(pageId))) {
    return { ok: false, error: "page_not_found" };
  }
  const publishedAt = new Date().toISOString();

  const { data, error } = await supabase
    .from("pages")
    .update({
      status: "published",
      published_at: publishedAt,
    })
    .eq("id", pageId)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("[publishPage]", error.message);
    return { ok: false, error: "publish_failed" };
  }

  if (!data) {
    return { ok: false, error: "page_not_found" };
  }

  return { ok: true };
}

export async function archivePage({
  pageId,
}: ArchivePageInput): Promise<ArchivePageResult> {
  if (!pageId || !isValidPageId(pageId)) {
    return { ok: false, error: "invalid_page_id" };
  }

  const supabase = createServerClient();
  if (!(await currentUserOwnsPage(pageId))) {
    return { ok: false, error: "page_not_found" };
  }

  const { data, error } = await supabase
    .from("pages")
    .update({
      status: "archived",
    })
    .eq("id", pageId)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("[archivePage]", error.message);
    return { ok: false, error: "archive_failed" };
  }

  if (!data) {
    return { ok: false, error: "page_not_found" };
  }

  return { ok: true };
}

export async function duplicatePage({
  pageId,
}: DuplicatePageInput): Promise<DuplicatePageResult> {
  if (!pageId || !isValidPageId(pageId)) {
    return { ok: false, error: "invalid_page_id" };
  }

  const supabase = createServerClient();
  if (!(await currentUserOwnsPage(pageId))) {
    return { ok: false, error: "not_found" };
  }

  const { data: sourcePage, error: sourceError } = await supabase
    .from("pages")
    .select(
      "id, site_id, title, slug, page_kind, layout, settings, description, seo_title, seo_description, og_image",
    )
    .eq("id", pageId)
    .maybeSingle();

  if (sourceError) {
    console.error("[duplicatePage:source]", sourceError.message);
    return { ok: false, error: "duplicate_failed" };
  }

  if (!sourcePage) {
    return { ok: false, error: "not_found" };
  }

  const baseCopySlug = normalizePageSlug(`${sourcePage.slug}-copy`);

  const { data: slugRows, error: slugError } = await supabase
    .from("pages")
    .select("slug")
    .eq("site_id", sourcePage.site_id)
    .like("slug", `${baseCopySlug}%`);

  if (slugError) {
    console.error("[duplicatePage:slugs]", slugError.message);
    return { ok: false, error: "duplicate_failed" };
  }

  const existingSlugs = new Set(
    (slugRows ?? []).map((row) => String(row.slug)),
  );
  const duplicateSlug = createUniqueCopySlug(sourcePage.slug, existingSlugs);

  const { data: duplicate, error: insertError } = await supabase
    .from("pages")
    .insert({
      site_id: sourcePage.site_id,
      title: `${sourcePage.title} Copy`,
      slug: duplicateSlug,
      status: "draft",
      page_kind: sourcePage.page_kind,
      layout: sourcePage.layout,
      settings: sourcePage.settings,
      description: sourcePage.description,
      seo_title: sourcePage.seo_title,
      seo_description: sourcePage.seo_description,
      og_image: sourcePage.og_image,
      published_at: null,
    })
    .select("id")
    .maybeSingle();

  if (insertError) {
    console.error("[duplicatePage:insert]", insertError.message);

    if (insertError.code === "23505") {
      return { ok: false, error: "slug_conflict" };
    }

    return { ok: false, error: "duplicate_failed" };
  }

  if (!duplicate) {
    return { ok: false, error: "duplicate_failed" };
  }

  return { ok: true, pageId: duplicate.id };
}
