// The sitemap's dates follow the pages' text (code-10 finding 5): scripts/web-page-dates.mjs must fail when a page's
// <main> text changes and its date doesn't, and ignore what isn't the page's own content (navigation, amounts).
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs without types
import * as d from "../../../scripts/web-page-dates.mjs";

const page = (main: string) =>
  `<html><head><title>T</title></head><body><header>Menu</header><main id="main">${main}</main><footer>© 2026</footer></body></html>`;

describe("the text a page's date follows", () => {
  it("is the text of <main>, without navigation, icons, scripts or money amounts", () => {
    const html = page(
      '<nav class="crumbs"><a href="/">Home</a></nav><h1>Care plans</h1><svg><title>x</title></svg><p>From <span>₹40,000</span> + GST · <span>$2,000</span></p><script>var a = 1;</script>',
    );
    expect(d.mainText(html)).toBe("Care plans From ¤ + GST · ¤");
    // A new price, a new breadcrumb or a change outside <main> keeps the hash.
    const same = page(
      '<nav><a href="/">Start</a></nav><h1>Care plans</h1><p>From ₹45,000 + GST · $2,100</p>',
    ).replace("© 2026", "© 2027");
    expect(d.textHash(same)).toBe(d.textHash(html));
    expect(d.textHash(page("<h1>Care plans</h1><p>From ₹40,000 + VAT</p>"))).not.toBe(d.textHash(html));
  });

  it("decodes entities, so the same words always give the same hash", () => {
    expect(d.mainText(page("<p>Tally&#x2019;s &amp; Zoho&nbsp;sync</p>"))).toBe("Tally’s & Zoho sync");
  });
});

describe("checkPageDates", () => {
  const stored = {
    "/": { lastmod: "2026-12-01", hash: "a" },
    "/about": { lastmod: "2026-12-01", hash: "b" },
  };

  it("passes when every page matches its record", () => {
    expect(d.checkPageDates(structuredClone(stored), stored)).toEqual([]);
  });

  it("fails when a page's text changed but its date did not", () => {
    const now = { ...stored, "/about": { lastmod: "2026-12-01", hash: "c" } };
    expect(d.checkPageDates(now, stored).join()).toMatch(
      /text of \/about changed but its date \(2026-12-01\) did not/,
    );
  });

  it("asks for the record when the date moved, or a page is new or gone", () => {
    const moved = { ...stored, "/about": { lastmod: "2026-12-12", hash: "c" } };
    expect(d.checkPageDates(moved, stored).join()).toMatch(
      /\/about is dated 2026-12-12 but recorded as 2026-12-01/,
    );
    const added = { ...stored, "/new": { lastmod: "2026-12-12", hash: "x" } };
    expect(d.checkPageDates(added, stored).join()).toMatch(/\/new has no recorded text hash/);
    const { "/about": _gone, ...fewer } = stored;
    expect(d.checkPageDates(fewer, stored).join()).toMatch(/\/about is recorded but not built/);
  });
});

describe("a build from a catalogue snapshot", () => {
  it("is not checked (its pages differ from the seed's by design)", () => {
    const dir = mkdtempSync(join(tmpdir(), "page-dates-"));
    try {
      expect(d.usesSnapshot(dir, {})).toBe(false);
      writeFileSync(join(dir, "catalogue-snapshot.json"), "{}");
      expect(d.usesSnapshot(dir, {})).toBe(true);
      expect(d.checkWebPageDates(dir)).toEqual([]);
      expect(d.usesSnapshot(tmpdir(), { CATALOGUE_SNAPSHOT: join(dir, "catalogue-snapshot.json") })).toBe(
        true,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
