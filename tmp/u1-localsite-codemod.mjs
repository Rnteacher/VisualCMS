// Phase U1 codemod: replace executable `"local-site"` literals with
// getActiveProjectSlug() across server entry points, and ensure the import.
//
// Skips: comment lines, `e.g.` doc lines, and the excluded files (i18n data,
// the assertion that asserts the literal as text, the active-project helper
// itself, the facade/mappers, the pure client-reachable assignment-rules, and
// the design-units page already edited by hand).
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const IMPORT_LINE =
  'import { getActiveProjectSlug } from "@/lib/cms/active-project";';

const EXCLUDES = new Set(
  [
    "src/lib/i18n/he.ts",
    "src/lib/grid-cms/cardsgrid-linked-card-polish.assertions.ts",
    "src/lib/cms/active-project.ts",
    "src/lib/cms/design-unit-mappers.ts",
    "src/lib/cms/design-units.ts",
    "src/lib/grid-cms/header-assignment-rules.ts",
    "src/lib/grid-cms/footer-assignment-rules.ts",
    "src/app/admin/design-units/page.tsx",
  ].map((p) => p.replace(/\//g, "\\")),
);

// Walk src for .ts/.tsx files containing the literal.
function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (/\.tsx?$/.test(entry.name)) out.push(full);
  }
  return out;
}

const files = walk("src")
  .filter((f) => readFileSync(f, "utf8").includes('"local-site"'))
  .filter((f) => !EXCLUDES.has(f) && !EXCLUDES.has(f.replace(/\//g, "\\")));

const isCommentLine = (line) => {
  const t = line.trimStart();
  return t.startsWith("*") || t.startsWith("//") || t.startsWith("/*");
};

// Matches the final line of a top-of-file import statement, including
// `} from "x";`, `import x from "y";`, and side-effect `import "server-only";`.
const isImportEnd = (line) =>
  /from\s+["'][^"']+["'];?\s*$/.test(line) ||
  /^import\s+["'][^"']+["'];?\s*$/.test(line);

let changedCount = 0;
const report = [];

for (const file of files) {
  const original = readFileSync(file, "utf8");
  const lines = original.split("\n");
  let replacements = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.includes('"local-site"')) continue;
    if (isCommentLine(line) || line.includes("e.g.")) continue;
    const replaced = line.split('"local-site"').join("getActiveProjectSlug()");
    if (replaced !== line) {
      lines[i] = replaced;
      replacements += line.split('"local-site"').length - 1;
    }
  }

  if (replacements === 0) continue;

  // Insert the import after the last end-of-import line, if not present.
  if (!original.includes('from "@/lib/cms/active-project"')) {
    let lastImportEnd = -1;
    for (let i = 0; i < lines.length; i++) {
      if (isImportEnd(lines[i])) lastImportEnd = i;
    }
    if (lastImportEnd === -1) {
      report.push(`!! ${file}: NO import anchor found — manual fix needed`);
      continue;
    }
    lines.splice(lastImportEnd + 1, 0, IMPORT_LINE);
  }

  writeFileSync(file, lines.join("\n"));
  changedCount++;
  report.push(`   ${file}  (${replacements} literal${replacements === 1 ? "" : "s"})`);
}

console.log(`Files changed: ${changedCount}\n` + report.join("\n"));
