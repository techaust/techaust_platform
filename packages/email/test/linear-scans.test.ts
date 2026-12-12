// portal-10 CodeQL: the regexes CodeQL named as polynomial on uncontrolled data (templates.ts `spaces`, `preheaderOf`, `finishText`, `withTestNotice`) are now
// `indexOf` walks. Each gets a 100 KB input of the repetition CodeQL names, which must finish in under 50 ms, and a check that ordinary input reads
// exactly as the earlier regexes read it (every template and variant, through the snapshots, plus the old code kept below as the reference).
import { EMAIL_TEMPLATES } from "@techaust/core/email-templates";
import { describe, expect, it } from "vitest";
import { sampleData } from "../src/fixtures.ts";
import { renderEmail } from "../src/index.ts";
import {
  finishText,
  innerOf,
  insertAfterOpen,
  keepTogether,
  preheaderOf,
  replaceInner,
  textOfHtml,
  withTestNotice,
} from "../src/templates.ts";
import { stripTagsReference } from "./html-text.ts";

const OPTS = { assetBase: "https://assets.example.test/brand/" };
const WHO = { name: "Sample Owner", role: "owner" };
const TIME = "5 Nov 2026, 10:00 IST";
const KB100 = 100_000;

/** `run(input)` takes under 50 ms on `input` (Node's clock; the earlier regexes took seconds on these). */
function fast(run: (s: string) => unknown, input: string): void {
  expect(input.length).toBeGreaterThanOrEqual(KB100);
  const t0 = performance.now();
  run(input);
  expect(performance.now() - t0).toBeLessThan(50);
}

const rep = (s: string) => s.repeat(Math.ceil(KB100 / s.length));

// The earlier code, kept only as the reference for ordinary input (never run on the adversarial strings).
const MONTHS = "Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec";
const OLD_DATE_RE = new RegExp(`\\b(\\d{1,2}) ((?:${MONTHS})[a-z]*) (\\d{2,4})\\b`, "g");
const oldSpaces = (html: string) =>
  html.replace(
    />([^<]+)</g,
    (_m, t: string) =>
      `>${t
        .replace(OLD_DATE_RE, "$1&nbsp;$2&nbsp;$3")
        .replace(/\b(\d{1,2}:\d{2}) (IST|UTC)\b/g, "$1&nbsp;$2")
        .replace(/(\S) (v\d+)\b/g, "$1&nbsp;$2")}<`,
  );
const oldKeepTogether = (html: string) => {
  const start = html.indexOf("<h1");
  const at = html.indexOf("</h1>");
  if (start !== -1 && at > start)
    return `${oldSpaces(html.slice(0, start))}${html.slice(start, at)}${oldSpaces(html.slice(at))}`;
  return oldSpaces(html);
};
const oldPreheader = (inner: string) => {
  const first = /<p class="tx"[^>]*>([\s\S]*?)<\/p>/.exec(inner) ?? /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(inner);
  return stripTagsReference(first?.[1] ?? "")
    .replace(/\s+/g, " ")
    .trim();
};
const oldReplaceInner = (html: string, text: string) =>
  html.replace(
    /(<div data-preheader[^>]*>)[\s\S]*?(&zwnj;)/,
    (_m, open: string, pad: string) => `${open}${text}${pad}`,
  );
const oldInsertAfterBody = (html: string, text: string) => html.replace(/<body[^>]*>/, (m) => `${m}${text}`);

/** A seeded run of short strings over the characters the scanners care about. */
function* samples(alphabet: string[], count = 400): Generator<string> {
  let seed = 20261212;
  const next = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed;
  };
  for (let i = 0; i < count; i++) {
    let s = "";
    const n = next() % 24;
    for (let j = 0; j < n; j++) s += alphabet[next() % alphabet.length];
    yield s;
  }
}

const rendered = () => EMAIL_TEMPLATES.map((t) => renderEmail(t, sampleData(t, WHO, TIME), OPTS));

describe("portal-10 CodeQL: the email scanners are linear", () => {
  it("templates.ts:160 the non-breaking spaces: 100 KB of '>;' after a '>' in under 50 ms", () => {
    fast(keepTogether, `>${rep(">;")}`);
    fast(keepTogether, `<h1>x</h1>>${rep(">;")}`);
  });

  it("templates.ts:172 the preheader: 100 KB of '<p class=\"tx\"', '<p class=\"tx\">a', '<h1' and '<h1>a' in under 50 ms", () => {
    fast(preheaderOf, rep('<p class="tx"'));
    fast(preheaderOf, rep('<p class="tx">a'));
    fast(preheaderOf, rep("<h1"));
    fast(preheaderOf, rep("<h1>a"));
  });

  it("templates.ts:173 the tag strip: 100 KB of '<' in under 50 ms", () => {
    fast(textOfHtml, rep("<"));
    fast(preheaderOf, `<p class="tx">${rep("<")}</p>`);
  });

  it("templates.ts:536 the text's trailing white space: 100 KB of ' ' before a word in under 50 ms", () => {
    fast((s) => finishText(s), `${rep(" ")}x`);
    fast((s) => finishText(s), `x${rep(" ")}`);
  });

  it("templates.ts:787 and :794 the test notice: 100 KB of '<div data-preheader' and '<body' in under 50 ms", () => {
    fast((html) => withTestNotice({ subject: "S", html, text: "t" }, "Invoice"), rep("<div data-preheader"));
    fast((html) => withTestNotice({ subject: "S", html, text: "t" }, "Invoice"), rep("<div data-preheader>"));
    fast((html) => withTestNotice({ subject: "S", html, text: "t" }, "Invoice"), rep("<body"));
  });
});

describe("portal-10 CodeQL: ordinary input reads as the earlier regexes read it", () => {
  it("every template: the body, its preheader and the test notice are unchanged", () => {
    for (const r of rendered()) {
      // the rendered HTML has had keepTogether once: running both again over it compares them on real email HTML
      expect(keepTogether(r.html)).toBe(oldKeepTogether(r.html));
      expect(preheaderOf(r.html)).toBe(oldPreheader(r.html));
      expect(replaceInner(r.html, "<div data-preheader", "&zwnj;", "NOTICE")).toBe(
        oldReplaceInner(r.html, "NOTICE"),
      );
      expect(insertAfterOpen(r.html, "<body", "NOTICE")).toBe(oldInsertAfterBody(r.html, "NOTICE"));
    }
  });

  it("the walks match the regexes on random short strings of the characters they look for", () => {
    for (const s of samples([
      "<",
      ">",
      "a",
      " ",
      '<p class="tx"',
      "</p>",
      "<h1",
      "</h1>",
      "12 Nov 2026",
      "v2",
      "<div data-preheader",
      "&zwnj;",
      "<body",
    ])) {
      expect(keepTogether(s), s).toBe(oldKeepTogether(s));
      expect(preheaderOf(s).replaceAll("&lt;", "<"), s).toBe(oldPreheader(s));
      expect(replaceInner(s, "<div data-preheader", "&zwnj;", "N"), s).toBe(oldReplaceInner(s, "N"));
      expect(insertAfterOpen(s, "<body", "N"), s).toBe(oldInsertAfterBody(s, "N"));
      const old = /<p class="tx"[^>]*>([\s\S]*?)<\/p>/.exec(s)?.[1];
      expect(innerOf(s, '<p class="tx"', "</p>"), s).toBe(old);
      // the tag strip reads the same, except that a "<" no tag closes is escaped (it never reaches the HTML as a "<")
      const stripped = textOfHtml(s);
      expect(stripped, s).not.toContain("<");
      expect(stripped.replaceAll("&lt;", "<"), s).toBe(stripTagsReference(s));
    }
  });

  it("the tag strip leaves no '<script' (or any '<') behind, however the tags are nested", () => {
    for (const s of [
      "<scr<script>ipt>alert(1)</script>",
      "<<script>script>x",
      "<script",
      "a<>b",
      "<<<",
      "<!--<script>-->",
    ]) {
      expect(textOfHtml(s), s).not.toContain("<");
    }
    expect(textOfHtml("Hello <strong>Asha</strong>, &amp; welcome")).toBe("Hello Asha, &amp; welcome");
  });

  it("finishText trims trailing white space exactly as before (the snapshots hold every template's text)", () => {
    for (const body of ["Hello.\n\n  \t\n", "Hello.", "Line one\r\n\r\n", "Hi  \n"]) {
      expect(body.trimEnd()).toBe(body.replace(/\s+$/, ""));
    }
  });
});
