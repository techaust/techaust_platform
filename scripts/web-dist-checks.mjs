// Checks over the built public site (apps/web/dist) and its templates: WEB-G-07, WEB-G-12, WEB-G-18, audit M-3.
// Pure functions (no process.exit) so a Vitest test can prove each check fails on bad input; the CLI is
// scripts/check-web-dist.mjs, run by `pnpm --filter @techaust/web build` right after `astro build`.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { hasTypedAmount, STRAIGHT_APOSTROPHE, UNRENDERED } from "../packages/core/src/public-text.ts";
import { parseCsp, parseHeaders } from "./headers-shared.mjs";
import { lintBuiltPage, lintSource, readAllowList, visibleText } from "./web-content-lint.mjs";
import { checkLinks } from "./web-link-check.mjs";
import { builtHeadersFor, hasRobotsHeader, wantsNoindex } from "./web-noindex.mjs";
import { checkOgImage, readDist } from "./web-og.mjs";
import { checkWebPageDates } from "./web-page-dates.mjs";
import {
  checkSeoTags,
  noindexPages,
  checkSitemap,
  checkStructuredData,
  checkUniqueTitles,
  measureJs,
} from "./web-seo-checks.mjs";
import { readSiteString, walk } from "./web-shared.mjs";

export { parseCsp, parseHeaders };

export function sha256Source(text) {
  return `'sha256-${createHash("sha256").update(text, "utf8").digest("base64")}'`;
}

/**
 * Every `type` a browser runs as JavaScript: empty, `module`, and the HTML standard's JavaScript MIME type essences, legacy ones
 * included (M7.5 section F, M2.1 follow-up: `text/ecmascript` or `application/x-javascript` would otherwise slip past the hash check).
 */
export const JS_TYPES = new Set([
  "",
  "module",
  "application/ecmascript",
  "application/javascript",
  "application/x-ecmascript",
  "application/x-javascript",
  "text/ecmascript",
  "text/javascript",
  "text/javascript1.0",
  "text/javascript1.1",
  "text/javascript1.2",
  "text/javascript1.3",
  "text/javascript1.4",
  "text/javascript1.5",
  "text/jscript",
  "text/livescript",
  "text/x-ecmascript",
  "text/x-javascript",
]);

/** Inline (no `src`) scripts the browser would execute; data blocks such as ld+json are not governed by the CSP. */
export function inlineScripts(html) {
  const found = [];
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attrs = m[1];
    if (/\bsrc\s*=/i.test(attrs)) continue;
    const raw = /\btype\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs);
    // The MIME type's essence: parameters (`; charset=…`) and surrounding spaces don't change what runs.
    const type = (raw?.[1] ?? raw?.[2] ?? raw?.[3] ?? "").split(";")[0].trim().toLowerCase();
    if (!JS_TYPES.has(type)) continue;
    found.push(m[2]);
  }
  return found;
}

/**
 * The hosts the website's CSP may name, and the directives each may appear in (M7.5 section F, M2.1 follow-up). Cloudflare Web
 * Analytics (owner, 2026-10-22: the beacon script and its report endpoint) and Turnstile (M2.4: its script and its frame). A new host
 * (Google Analytics when the GA4 ID is set, say) is added here in the same change as `public/_headers`.
 */
export const CSP_HOSTS = {
  "https://static.cloudflareinsights.com": ["script-src"],
  "https://cloudflareinsights.com": ["connect-src"],
  "https://challenges.cloudflare.com": ["script-src", "frame-src"],
};

/** A source that is a scheme or a wildcard: it allows any host. `data:` is allowed in img-src only. */
const BROAD_SOURCE = /^(\*|https?:|wss?:|blob:|filesystem:|data:)$|\*/;

/** CSP sources outside the host allow list: an unknown host, a known host in another directive, or a scheme or wildcard source. */
export function cspHostProblems(csp) {
  const problems = [];
  for (const [dir, sources] of Object.entries(csp)) {
    for (const s of sources) {
      if (s.startsWith("'")) continue;
      if (BROAD_SOURCE.test(s)) {
        if (!(s === "data:" && dir === "img-src")) problems.push(`CSP: ${dir} allows "${s}" (any host)`);
        continue;
      }
      const allowed = CSP_HOSTS[s.replace(/\/+$/, "")];
      if (!allowed) problems.push(`CSP: ${dir} names ${s}, which is not on the CSP host allow list`);
      else if (!allowed.includes(dir))
        problems.push(`CSP: ${s} is allowed in ${allowed.join(", ")} only, not ${dir}`);
    }
  }
  return problems;
}

const REQUIRED_HEADERS = [
  "strict-transport-security",
  "x-content-type-options",
  "x-frame-options",
  "referrer-policy",
  "permissions-policy",
  "cross-origin-opener-policy",
  "cross-origin-resource-policy",
  "content-security-policy",
];

/** WEB-G-12: the `_headers` file itself. */
export function checkHeaders(headersText) {
  const problems = [];
  const h = parseHeaders(headersText);
  for (const name of REQUIRED_HEADERS) if (!h[name]) problems.push(`_headers: "/*" has no ${name}`);
  if (h["x-content-type-options"] && h["x-content-type-options"].toLowerCase() !== "nosniff")
    problems.push("_headers: X-Content-Type-Options must be nosniff");
  // security-10 M1: framing refused for browsers and graders that read only this header (the CSP says it too).
  if (h["x-frame-options"] && h["x-frame-options"].toUpperCase() !== "DENY")
    problems.push("_headers: X-Frame-Options must be DENY");
  if (!h["content-security-policy"]) return problems;
  const csp = parseCsp(h["content-security-policy"]);
  if (!csp["frame-ancestors"]?.includes("'none'")) problems.push("CSP: frame-ancestors must be 'none'");
  for (const dir of ["script-src", "script-src-elem", "script-src-attr"]) {
    const src = csp[dir] ?? [];
    if (src.includes("'unsafe-inline'")) problems.push(`CSP: ${dir} must not contain 'unsafe-inline'`);
    if (src.includes("'unsafe-eval'")) problems.push(`CSP: ${dir} must not contain 'unsafe-eval'`);
  }
  if (!csp["script-src"]) problems.push("CSP: no script-src directive");
  problems.push(...cspHostProblems(csp));
  return problems;
}

/**
 * WEB-G-12 on one live response. `get(name)` returns a header value or null (a fetch `Headers#get`).
 * `html` (the body) is passed for HTML responses so its inline scripts are checked against the CSP actually served.
 */
export function checkResponseHeaders(label, get, html) {
  const problems = [];
  const text = [...REQUIRED_HEADERS.map((n) => `  ${n}: ${get(n) ?? ""}`)].join("\n");
  for (const name of REQUIRED_HEADERS) if (!get(name)) problems.push(`${label}: missing ${name}`);
  const asFile = `/*\n${text}\n`;
  for (const p of checkHeaders(asFile))
    if (!p.includes("has no") && !p.includes("no script-src"))
      problems.push(`${label}: ${p.replace(/^_headers: /, "")}`);
  if (html !== undefined) for (const p of checkHtml(label, html, asFile)) problems.push(p);
  return problems;
}

/** WEB-G-12: every inline script is hashed in script-src; no inline `<style>` or `style=` anywhere. */
export function checkHtml(name, html, headersText) {
  const problems = [];
  const csp = parseCsp(parseHeaders(headersText)["content-security-policy"] ?? "");
  const allowed = new Set(csp["script-src"] ?? []);
  for (const body of inlineScripts(html)) {
    if (!allowed.has(sha256Source(body)))
      problems.push(
        `${name}: inline <script> ${sha256Source(body)} is not in the CSP script-src (update public/_headers)`,
      );
  }
  if (/<style\b/i.test(html))
    problems.push(`${name}: inline <style> element (the CSP has no 'unsafe-inline' for styles)`);
  if (/<[a-z][^>]*\sstyle\s*=/i.test(html)) problems.push(`${name}: inline style="" attribute`);
  if (/<[a-z][^>]*\son[a-z]+\s*=/i.test(html))
    problems.push(`${name}: inline event-handler attribute (onclick= …)`);
  return problems;
}

const GSTIN = /\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/;
const GA =
  /googletagmanager\.com|google-analytics\.com|\bgtag\s*\(|\bdataLayer\b|["'`]G-[A-Z0-9]{8,12}["'`]|\b_ga(?:_[A-Z0-9]+)?\b/;

/** Text of a built file that must never appear on the public site. `ga4Id` empty → no Google Analytics at all. */
export function checkText(name, text, { ga4Id = "" } = {}) {
  const problems = [];
  if (GSTIN.test(text)) problems.push(`${name}: a GSTIN-shaped value (never public, WEB-G-12/M-3)`);
  if (/techaustsocial/i.test(text)) problems.push(`${name}: "@techaustsocial" (never public)`);
  // The proprietor's name is kept out of the footer only (WEB-G-04); About and the legal pages must show it (04 §0).
  const footer = (text.match(/<footer[\s\S]*?<\/footer>/gi) ?? []).join("\n");
  if (/rupak\s+sarkar/i.test(footer))
    problems.push(`${name}: the proprietor's name in the footer (WEB-G-04)`);
  if (!ga4Id && GA.test(text))
    problems.push(`${name}: Google Analytics code or cookie name while the GA4 ID is empty`);
  if (/sample content\s*[—-]\s*not final copy/i.test(text)) problems.push(`${name}: a design-preview sample`);
  return problems;
}

// "&" as text: the raw character followed by a space, or any of its escapes (Astro writes text "&" as "&amp;").
const AMP_TEXT = /&(?:amp;|#0*38;|#x0*26;)|&\s/i;
const READ_ATTRS =
  /\s(aria-label|aria-description|aria-roledescription|title|alt|placeholder|value|content)\s*=\s*("([^"]*)"|'([^']*)')/gi;

/**
 * "and", never "&", in what a visitor reads or hears (owner, 2026-10-22; docs/07 §1.1): page text, and the attributes
 * that are read out or shown (aria-label, title, alt, placeholder, a meta content that isn't a URL). Scripts, styles,
 * comments, URLs (href, src, srcset…) and code keep their "&".
 */
export function checkAmpersands(name, html) {
  const problems = [];
  const stripped = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|code|pre)\b[\s\S]*?<\/\1>/gi, "");
  for (const m of stripped.matchAll(READ_ATTRS)) {
    const value = m[3] ?? m[4] ?? "";
    if (m[1].toLowerCase() === "content" && /^(https?:|\/)/i.test(value)) continue;
    if (AMP_TEXT.test(value)) problems.push(`${name}: "&" in ${m[1]}="${value.slice(0, 60)}" (write "and")`);
  }
  const text = stripped.replace(/<[^>]*>/g, " ");
  const hit = AMP_TEXT.exec(text);
  if (hit) {
    const around = text
      .slice(Math.max(0, hit.index - 30), hit.index + 30)
      .replace(/\s+/g, " ")
      .trim();
    problems.push(`${name}: "&" in page text ("…${around}…"; write "and")`);
  }
  return problems;
}

/**
 * Content the renderer should have consumed must not reach a visitor: `{{…}}` price tokens, `**` bold marks and the
 * arrow characters → / ↔ (not in the fonts; CopyText draws icons). Not even hidden: beside each icon CopyText keeps
 * the word a screen reader says, "to" for → and "with" for ↔ (owner, 2026-12-12; audit W-09), never the character,
 * which screen readers read as "right arrow".
 */
// Arrow entities Astro could write instead of the characters (it doesn't today).
const ARROW_ENTITY = /&(?:rarr|harr|#8594|#8596|#x2192|#x2194);/gi;

export function checkLeftovers(name, html) {
  const text = visibleText(html.replace(ARROW_ENTITY, "→"));
  const problems = [];
  // the pattern is shared with the catalogue publish (@techaust/core public-text.ts, FX-2 review finding 1)
  for (const hit of text.matchAll(UNRENDERED)) {
    const around = text
      .slice(Math.max(0, hit.index - 30), hit.index + 30)
      .replace(/\s+/g, " ")
      .trim();
    problems.push(`${name}: unrendered content "${hit[0]}" in visible text ("…${around}…")`);
  }
  return problems;
}

/**
 * Typographic apostrophes and quotes (’ ‘), never the straight ' (audit A2 finding 6; docs/07 writes them curly), in what
 * a visitor reads or hears: page text and the read-out or shown attributes, titles and share text included. Code and
 * preformatted blocks keep theirs.
 */
export function checkApostrophes(name, html) {
  const text = visibleText(html.replace(/<(code|pre)\b[\s\S]*?<\/\1>/gi, " "));
  const problems = [];
  // the pattern is shared with the catalogue publish (@techaust/core public-text.ts, FX-2 review finding 1)
  for (const hit of text.matchAll(STRAIGHT_APOSTROPHE)) {
    const around = text
      .slice(Math.max(0, hit.index - 30), hit.index + 30)
      .replace(/\s+/g, " ")
      .trim();
    problems.push(`${name}: straight ' in visible text ("…${around}…"; write ’ or ‘ ’)`);
  }
  return problems;
}

/** WEB-G-07: no money amount typed into a template (prices come from the catalogue snapshot). */
export function checkAmountLiterals(name, source) {
  const problems = [];
  const lines = source.split(/\r?\n/);
  // Code comments are skipped in code files only: in Markdown/data files a leading "*" is a list item, not a comment.
  const code = /\.(astro|ts|tsx)$/.test(name);
  lines.forEach((line, i) => {
    const t = line.trim();
    if (code && (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*") || t.startsWith("<!--")))
      return;
    // The rule is shared with the admin's catalogue publish (@techaust/core public-text.ts, audit A2 finding 2).
    if (hasTypedAmount(t))
      problems.push(
        `${name}:${i + 1}: a price amount typed into a template (use {{price:Sx}} / formatMoney)`,
      );
  });
  return problems;
}

const TEXT_EXT = /\.(html|css|js|mjs|svg|txt|xml|json|webmanifest|map)$/i;

/** The GA4 measurement ID from site.ts ("" when off). */
export const readGa4Id = (siteTsText) => readSiteString(siteTsText, "ga4Id");

const SECURITY_TXT_FIELDS = ["Contact", "Expires", "Policy", "Canonical"];

/**
 * WEB-SEC, RFC 9116: security.txt has Contact, Expires, Policy and Canonical, and Expires is in the future but no
 * more than 365 days away (RFC 9116 asks for under a year; was 366 until the research round of 2026-10-28, 08-C RB-29; `now` is injectable for tests).
 */
export function checkSecurityTxt(text, now = new Date()) {
  const problems = [];
  const field = (n) => new RegExp(`^${n}:\\s*(\\S.*)$`, "mi").exec(text)?.[1]?.trim();
  for (const f of SECURITY_TXT_FIELDS)
    if (!field(f)) problems.push(`.well-known/security.txt: missing the ${f} field`);
  const expires = field("Expires");
  if (expires) {
    const t = Date.parse(expires);
    if (Number.isNaN(t))
      problems.push(`.well-known/security.txt: Expires "${expires}" is not an ISO 8601 date`);
    else if (t <= now.getTime())
      problems.push(
        `.well-known/security.txt: Expires ${expires} is in the past (renew site.securityTxtExpires)`,
      );
    else if (t - now.getTime() > 365 * 86_400_000)
      problems.push(`.well-known/security.txt: Expires ${expires} is more than 365 days away`);
  }
  return problems;
}

/** The legal pages and /security: each built page must show its version line and a "Changes" section (lib/legal.ts). */
export const LEGAL_PAGE_SLUGS = [
  "privacy",
  "terms",
  "refund-policy",
  "delivery-policy",
  "cookies",
  "accessibility",
  "security",
];

export function checkLegalPage(name, html) {
  const problems = [];
  if (!/Version \d+\.\d+ · Effective \d{1,2} [A-Z][a-z]+ \d{4}/.test(html))
    problems.push(`${name}: no "Version x.y · Effective <date>" line (WEB-LEGAL versioning)`);
  if (!/<h[2-3][^>]*>\s*Changes\b/i.test(html))
    problems.push(`${name}: no "Changes" section (WEB-LEGAL versioning)`);
  return problems;
}

/** Every legal page must be built (a slug missing from dist is a problem) and carry its version line and Changes. */
export function checkLegalPages(dist) {
  const problems = [];
  for (const slug of LEGAL_PAGE_SLUGS) {
    const page = join(dist, `${slug}.html`);
    if (existsSync(page)) problems.push(...checkLegalPage(`${slug}.html`, readFileSync(page, "utf8")));
    else problems.push(`${slug}.html: legal page not built (WEB-LEGAL)`);
  }
  return problems;
}

const META_MAX = 155;

/**
 * WEB-G-09 / 07 §1: every indexable page has a meta description, not empty and at most 155 characters; a noindex page
 * (the 404, /thanks, the blog before its first post) has none, since no search result shows it (owner, 2026-12-12).
 */
export function checkMetaDescription(name, html) {
  const robots = /<meta\b[^>]*\bname="robots"[^>]*>/i.exec(html)?.[0] ?? "";
  if (/\bnoindex\b/i.test(robots))
    return /<meta\b[^>]*\bname="description"/i.test(html)
      ? [`${name}: a noindex page carries no meta description`]
      : [];
  const tag = /<meta\b[^>]*\bname="description"[^>]*>/i.exec(html);
  const raw = tag ? /\bcontent="([^"]*)"/i.exec(tag[0])?.[1] : undefined;
  if (raw === undefined || !raw.trim()) return [`${name}: no meta description (07-F lists the wording)`];
  const text = raw
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(Number.parseInt(h, 16)))
    .replace(/&(?:amp|lt|gt|quot|apos);/g, "x");
  return [...text].length > META_MAX
    ? [`${name}: meta description is ${[...text].length} characters (at most ${META_MAX})`]
    : [];
}

/** The screen-reader note `ExternalLink.astro` prints (apps/web/src/content/shell.ts `newTab`). */
export const NEW_TAB_TEXT = "(opens in a new tab)";

/**
 * Links off techaust.com open in a new tab and say so (owner, 2026-10-23; WCAG G201): every `<a>` whose href is
 * http(s) to another host needs `target="_blank"`, `rel` with `noopener` and `noreferrer`, and the new-tab note.
 * A same-site link must not open a new tab. `mailto:`/`tel:` and relative links are left alone.
 */
export function checkExternalLinks(name, html) {
  const problems = [];
  for (const m of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const attrs = m[1];
    const href = /\shref\s*=\s*"([^"]*)"/i.exec(attrs)?.[1] ?? "";
    const external =
      /^https?:\/\//i.test(href) && !/^https?:\/\/([a-z0-9-]+\.)*techaust\.com(\/|$)/i.test(href);
    const blank = /\starget\s*=\s*"_blank"/i.test(attrs);
    const rel = /\srel\s*=\s*"([^"]*)"/i.exec(attrs)?.[1] ?? "";
    if (!external) {
      if (blank) problems.push(`${name}: same-site link ${href || "(no href)"} opens a new tab`);
      continue;
    }
    if (!blank)
      problems.push(`${name}: external link ${href} doesn't open a new tab (use ExternalLink.astro)`);
    if (!/\bnoopener\b/.test(rel) || !/\bnoreferrer\b/.test(rel))
      problems.push(`${name}: external link ${href} needs rel="noopener noreferrer"`);
    if (!m[2].includes(NEW_TAB_TEXT))
      problems.push(`${name}: external link ${href} doesn't say "${NEW_TAB_TEXT}"`);
  }
  return problems;
}

/**
 * P7: the built dist/_headers against public/_headers for a build for `env` (CLOUDFLARE_ENV): public/_headers has no X-Robots-Tag, and the
 * built file is public/_headers plus `X-Robots-Tag: noindex` off production, and exactly public/_headers on production (scripts/web-noindex.mjs).
 */
export function checkBuiltHeaders(publicText, builtText, env) {
  if (hasRobotsHeader(publicText))
    return ["public/_headers sets X-Robots-Tag: remove it (the build adds noindex off production only)"];
  if (builtText === null) return ["dist/_headers is missing: the build copies public/_headers there"];
  if (builtText === builtHeadersFor(publicText, env)) return [];
  return wantsNoindex(env)
    ? [
        `dist/_headers is not public/_headers plus X-Robots-Tag: noindex (a ${env || "local"} build must stay out of search; build with the same CLOUDFLARE_ENV the check runs with)`,
      ]
    : [
        "dist/_headers differs from public/_headers on a production build (it must carry no X-Robots-Tag: build with CLOUDFLARE_ENV=production)",
      ];
}

/**
 * Everything: `webDir` is apps/web. Returns a list of problems (empty = all good). `env` is the CLOUDFLARE_ENV the site was built with (the
 * build scripts set it on the check too), which decides whether dist/_headers must carry noindex.
 */
export function checkWeb(webDir, { env = process.env.CLOUDFLARE_ENV || undefined } = {}) {
  const problems = [];
  const dist = join(webDir, "dist");
  if (!existsSync(dist)) return [`${dist} does not exist: run the build first`];
  const headersPath = join(webDir, "public", "_headers");
  const headersText = readFileSync(headersPath, "utf8");
  problems.push(...checkHeaders(headersText));
  const ga4Id = readGa4Id(readFileSync(join(webDir, "src", "config", "site.ts"), "utf8"));
  // WEB-G-14 and the heading rule (scripts/web-content-lint.mjs): the source content, then each built page below.
  const allow = readAllowList(webDir);
  problems.push(...lintSource(webDir));
  const pages = [];
  const noindex = noindexPages(
    walk(dist)
      .map((f) => relative(dist, f).split(sep).join("/"))
      .filter((n) => n.endsWith(".html")),
  );
  for (const file of walk(dist)) {
    const name = relative(dist, file).split(sep).join("/");
    if (/^preview(\/|\.|$)/i.test(name)) problems.push(`${name}: preview pages must not be in the build`);
    if (name === "_headers") continue;
    if (!TEXT_EXT.test(name)) continue;
    const text = readFileSync(file, "utf8");
    problems.push(...checkText(name, text, { ga4Id }));
    if (name.endsWith(".html")) {
      pages.push([name, text]);
      problems.push(
        ...checkHtml(name, text, headersText),
        ...checkAmpersands(name, text),
        ...checkLeftovers(name, text),
        ...checkApostrophes(name, text),
        ...checkMetaDescription(name, text),
        ...checkExternalLinks(name, text),
        ...lintBuiltPage(name, text, allow.entries),
        // M2.5: SEO tags, JSON-LD against the page, and the share image (WEB-G-09, WEB-SVC-04, WEB-OG).
        ...checkSeoTags(name, text, noindex),
        ...checkStructuredData(name, text),
        ...checkOgImage(name, text, readDist(dist)),
      );
    }
  }
  const builtHeaders = join(dist, "_headers");
  problems.push(
    ...checkBuiltHeaders(
      headersText,
      existsSync(builtHeaders) ? readFileSync(builtHeaders, "utf8") : null,
      env,
    ),
  );
  problems.push(...checkUniqueTitles(pages));
  for (const f of ["sitemap.xml", "robots.txt", "llms.txt"])
    if (!existsSync(join(dist, f))) problems.push(`${f}: not built (WEB-G-11)`);
  if (existsSync(join(dist, "sitemap.xml")))
    problems.push(
      ...checkSitemap(
        readFileSync(join(dist, "sitemap.xml"), "utf8"),
        pages.map(([n]) => n),
      ),
    );
  problems.push(...measureJs(dist).problems);
  problems.push(...checkLinks(webDir));
  const sec = join(dist, ".well-known", "security.txt");
  if (existsSync(sec)) problems.push(...checkSecurityTxt(readFileSync(sec, "utf8")));
  else problems.push(".well-known/security.txt: not built (WEB-SEC)");
  if (!existsSync(join(dist, "rss.xml"))) problems.push("rss.xml: not built (WEB-BLOG)");
  problems.push(...checkLegalPages(dist));
  // code-10 finding 5: a page's text never changes without its sitemap date.
  problems.push(...checkWebPageDates(webDir));
  for (const file of walk(join(webDir, "src"))) {
    const name = relative(webDir, file).split(sep).join("/");
    if (name.startsWith("src/preview/") || !/\.(astro|ts|tsx|md|mdx|ya?ml|json)$/.test(name)) continue;
    if (name === "src/config/site.ts") continue;
    problems.push(...checkAmountLiterals(name, readFileSync(file, "utf8")));
  }
  return problems;
}
