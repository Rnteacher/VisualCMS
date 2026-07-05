/**
 * project-slug.ts — pure helpers for deriving a unique, URL-safe project (site)
 * slug from a display name. No DB. The display name keeps its original text
 * (incl. Hebrew); the slug is ASCII-only and used as the internal `sites.slug`
 * key (globally unique).
 */

/** ASCII-slugify a project name; empty/non-ASCII input falls back to "project". */
export function slugifyProjectName(name: unknown): string {
  const base = (typeof name === "string" ? name : "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return base || "project";
}

/**
 * Return a slug not present in `taken`, appending `-2`, `-3`, … to the slugified
 * base as needed (case-insensitive). `base` may be a raw name or a pre-slug.
 */
export function uniqueProjectSlug(base: string, taken: Iterable<string>): string {
  const set = new Set<string>();
  for (const s of taken) set.add(String(s).toLowerCase());
  const root = slugifyProjectName(base);
  if (!set.has(root)) return root;
  for (let i = 2; i < 100000; i++) {
    const candidate = `${root}-${i}`;
    if (!set.has(candidate)) return candidate;
  }
  return `${root}-${Date.now()}`; // unreachable in practice
}
