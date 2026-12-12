// The Lighthouse CI wrapper (scripts/web-lhci.mjs): only the noindex header and robots.txt differ in the copy it serves,
// the config points at the copy, and the thresholds in lighthouserc.json are the ones the brief sets. Runs in Node.
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs without types
import * as lhci from "../../../scripts/web-lhci.mjs";

const rc = JSON.parse(readFileSync(fileURLToPath(new URL("../lighthouserc.json", import.meta.url)), "utf8"));

describe("web-lhci", () => {
  it("removes the X-Robots-Tag line from _headers and nothing else", () => {
    const headers = "/*\n  X-Content-Type-Options: nosniff\n  X-Robots-Tag: noindex\n  Referrer-Policy: x\n";
    expect(lhci.withoutNoindex(headers)).toBe(
      "/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: x\n",
    );
  });

  it("serves the production robots.txt (allow all)", () => {
    expect(lhci.PRODUCTION_ROBOTS).toContain("Allow: /");
    expect(lhci.PRODUCTION_ROBOTS).not.toContain("Disallow");
  });

  it("points the Worker config's assets at the copy, and refuses a config it does not recognise", () => {
    const cfg = '{ "assets": { "directory": "./dist", "not_found_handling": "404-page" } }';
    expect(lhci.pointAssetsAt(cfg, "./.lhci/site")).toContain('"directory": "./.lhci/site"');
    expect(() => lhci.pointAssetsAt("{}", "./x")).toThrow(/no longer has/);
  });

  it("keeps the full browser when no headless shell sits next to it", () => {
    expect(lhci.headlessShell("/no/such/dir/chromium-1/chrome-linux/chrome")).toBe(
      "/no/such/dir/chromium-1/chrome-linux/chrome",
    );
    expect(lhci.headlessShell("/somewhere/else/chrome")).toBe("/somewhere/else/chrome");
  });
});

describe("lighthouserc.json (WEB-G-13)", () => {
  it("is mobile (no desktop preset), 3 runs, one URL per template, reports to the filesystem only", () => {
    expect(rc.ci.collect.numberOfRuns).toBe(3);
    expect(rc.ci.collect.url.length).toBe(10);
    expect(rc.ci.upload.target).toBe("filesystem");
    expect(JSON.stringify(rc)).not.toMatch(/desktop|temporary-public-storage|"target":"lhci"/);
  });

  it("asserts performance 0.95 and accessibility, best practices and SEO 1 (the 404 and /blog have noindex, so no SEO score)", () => {
    // Two entries only: every page but the 404 and /blog (the form pages included: no lower best-practices floor), then
    // those two. /blog is noindex with no description until its first post (audit W-15), so Lighthouse's SEO score can't
    // be 1 there (0.54 measured, site-10 review finding 1); it keeps the performance, accessibility and best-practices
    // floors. JSON has no comments, so the note lives here: /blog returns to the SEO group with the first post (move it
    // out of both patterns below and this test's /blog lines).
    expect(rc.ci.assert.assertMatrix).toHaveLength(2);
    const [pages, notFound] = rc.ci.assert.assertMatrix;
    const inPages = (path: string) =>
      new RegExp(pages.matchingUrlPattern).test(`http://localhost:8798${path}`);
    const inNoindex = (path: string) =>
      new RegExp(notFound.matchingUrlPattern).test(`http://localhost:8798${path}`);
    // every collected URL is in exactly one group
    for (const url of rc.ci.collect.url as string[]) {
      const path = new URL(url).pathname;
      expect(inPages(path) !== inNoindex(path), path).toBe(true);
    }
    expect(inPages("/contact")).toBe(true);
    expect(inPages("/blog/some-post")).toBe(true);
    expect(inPages("/404")).toBe(false);
    expect(inPages("/blog")).toBe(false);
    expect(inNoindex("/blog")).toBe(true);
    for (const c of ["performance", "accessibility", "best-practices"])
      expect(notFound.assertions[`categories:${c}`], c).toBeDefined();
    expect(pages.assertions["categories:performance"][1].minScore).toBe(0.95);
    for (const c of ["accessibility", "best-practices", "seo"])
      expect(pages.assertions[`categories:${c}`][1].minScore).toBe(1);
    expect(notFound.assertions["categories:seo"]).toBeUndefined();
    expect(notFound.assertions["categories:accessibility"][1].minScore).toBe(1);
  });

  it("puts /blog back in the SEO group once a post is published (it drops noindex then)", () => {
    const dir = new URL("../src/content/blog/", import.meta.url);
    const posts = readdirSync(dir).filter((f) => f.endsWith(".md") && !f.startsWith("_"));
    const published = posts.filter((f) => {
      const front = /^---\r?\n([\s\S]*?)\r?\n---/.exec(readFileSync(new URL(f, dir), "utf8"))?.[1] ?? "";
      return !/^draft:\s*true\s*$/m.test(front);
    });
    const [, notFound] = rc.ci.assert.assertMatrix;
    const blogInNoSeo = new RegExp(notFound.matchingUrlPattern).test("http://localhost:8798/blog");
    // a published post with /blog still in the group without SEO: move /blog back (lighthouserc.json and the test above)
    expect(published.length > 0 && blogInNoSeo, published.join(", ")).toBe(false);
  });
});
