// The sitemap's <lastmod> must move when a page's content does (code-10 finding 5): apps/web/page-text-hashes.json
// stores, for every page dated in apps/web/src/content/page-dates.ts, that date and a hash of the page's <main> text as
// built. The web build (scripts/web-dist-checks.mjs) fails when a page's text no longer matches its stored hash while its
// date is still the stored one ("the text changed: move its date"), and when the date moved but the record didn't
// ("record it"). After changing a page's content: set its date in page-dates.ts to the day (IST), build, then
//
//   node scripts/web-page-dates.mjs --write
//
// Navigation inside <main> (breadcrumbs) and money amounts don't count: prices come from the published catalogue, which
// changes without a page edit and differs between builds (the seed locally and in CI, a snapshot on staging). A build
// from a catalogue snapshot skips the check for the same reason (see `usesSnapshot`).
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { pageDates } from "../apps/web/src/content/page-dates.ts";

const HASH_FILE = "page-text-hashes.json";

/** The page's file in dist for a path ("/" → index.html, "/services/x" → services/x.html). */
export const fileOf = (path) => (path === "/" ? "index.html" : `${path.slice(1)}.html`);

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

/** The text of `<main>` as a reader gets it: no markup, scripts, styles, icons, navigation or amounts; spaces collapsed. */
export function mainText(html) {
  const main = /<main\b[^>]*>([\s\S]*)<\/main>/i.exec(html)?.[1] ?? "";
  return main
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|svg|nav)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) =>
      e[0] === "#"
        ? String.fromCodePoint(
            e[1] === "x" || e[1] === "X" ? Number.parseInt(e.slice(2), 16) : Number(e.slice(1)),
          )
        : (ENTITIES[e.toLowerCase()] ?? m),
    )
    .replace(/[₹$]\s?\d[\d,]*(\.\d+)?/g, "¤")
    .replace(/\s+/g, " ")
    .trim();
}

export const textHash = (html) => createHash("sha256").update(mainText(html)).digest("hex").slice(0, 16);

/** True when the site was built from a published catalogue snapshot (apps/web/src/lib/catalogue.ts picks the same way). */
export function usesSnapshot(webDir, env = process.env) {
  return existsSync(env.CATALOGUE_SNAPSHOT ?? join(webDir, "catalogue-snapshot.json"));
}

/** The current record: every dated page that is built, with its date and text hash. */
export function currentRecord(dist, dates = pageDates) {
  const out = {};
  for (const [path, lastmod] of Object.entries(dates)) {
    const file = join(dist, fileOf(path));
    if (existsSync(file)) out[path] = { lastmod, hash: textHash(readFileSync(file, "utf8")) };
  }
  return out;
}

/** Problems: pages whose text changed without their date, or whose date or text isn't recorded. */
export function checkPageDates(current, stored) {
  const problems = [];
  const fix = `then run \`node scripts/web-page-dates.mjs --write\``;
  for (const [path, now] of Object.entries(current)) {
    const was = stored[path];
    if (!was) {
      problems.push(`page dates: ${path} has no recorded text hash (${fix})`);
      continue;
    }
    if (was.hash === now.hash && was.lastmod === now.lastmod) continue;
    if (was.lastmod === now.lastmod)
      problems.push(
        `page dates: the text of ${path} changed but its date (${now.lastmod}) did not: set today's date (IST) in apps/web/src/content/page-dates.ts, build, ${fix}`,
      );
    else problems.push(`page dates: ${path} is dated ${now.lastmod} but recorded as ${was.lastmod} (${fix})`);
  }
  for (const path of Object.keys(stored))
    if (!current[path]) problems.push(`page dates: ${path} is recorded but not built or not dated (${fix})`);
  return problems;
}

/** The check the web build runs (`webDir` is apps/web). */
export function checkWebPageDates(webDir) {
  if (usesSnapshot(webDir)) return [];
  const file = join(webDir, HASH_FILE);
  const stored = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  return checkPageDates(currentRecord(join(webDir, "dist")), stored);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const webDir = fileURLToPath(new URL("../apps/web", import.meta.url));
  if (usesSnapshot(webDir)) {
    console.error("web-page-dates: this dist was built from a catalogue snapshot; build from the seed first");
    process.exit(1);
  }
  const record = currentRecord(join(webDir, "dist"));
  if (process.argv.includes("--write")) {
    writeFileSync(join(webDir, HASH_FILE), `${JSON.stringify(record, null, 2)}\n`);
    console.log(`web-page-dates: recorded ${Object.keys(record).length} pages in apps/web/${HASH_FILE}`);
  } else {
    const problems = checkWebPageDates(webDir);
    for (const p of problems) console.error(`  - ${p}`);
    console.log(problems.length ? `web-page-dates: ${problems.length} problem(s)` : "web-page-dates: ok");
    process.exit(problems.length ? 1 : 0);
  }
}
