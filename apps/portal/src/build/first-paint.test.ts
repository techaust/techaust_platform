// P-F1 (NFR-3, portal-10): the first-paint check the build runs on index.html (vite.config.ts, "portal-first-paint"). The pages below are the
// built heads before and after the fix (2026-12-12), trimmed to their links.
import { describe, expect, it } from "vitest";
import {
  builtName,
  firstPaintProblems,
  fontPreloadTag,
  preloadFontFile,
  withFontPreload,
} from "./first-paint.ts";

const page = (links: string) => `<!doctype html>
<html lang="en-IN">
  <head>
    <script src="/theme-boot.js"></script>
    <link rel="icon" href="/assets/favicon-mxUjqGXs.svg" type="image/svg+xml" />
    <script type="module" crossorigin src="/assets/index-CJ29-MIL.js"></script>
${links}
  </head>
  <body><div id="root"></div></body>
</html>`;

// Before: the screens' stylesheet render-blocking under the shared chunk's misleading name, the router chunk called "markdown", no font preload.
const BEFORE = page(`    <link rel="modulepreload" crossorigin href="/assets/rolldown-runtime-CbXtAM7H.js">
    <link rel="modulepreload" crossorigin href="/assets/markdown-Qudb78tw.js">
    <link rel="stylesheet" crossorigin href="/assets/markdown-Dpcqwx2n.css">
    <link rel="stylesheet" crossorigin href="/assets/index-BRafnKex.css">`);

const AFTER = page(`    <link rel="modulepreload" crossorigin href="/assets/rolldown-runtime-CbXtAM7H.js">
    <link rel="modulepreload" crossorigin href="/assets/react-BjEd9d8H.js">
    <link rel="modulepreload" crossorigin href="/assets/portal-common-DLBYF3ks.js">
    <link rel="stylesheet" crossorigin href="/assets/index-BRafnKex.css">
    <link rel="preload" as="font" type="font/woff2" crossorigin href="/assets/archivo-latin-Dfr_PBrf.woff2">`);

const ENTRY_CSS = ".card{display:grid}.notice--warning{color:var(--color-warning)}.signin-notice{margin:0}";
const SCREENS_CSS = "body:has(.pshell){display:block}.pshell{--cut:.75rem}.m71-lede{margin:0}";
const css =
  (files: Record<string, string>) =>
  (file: string): string | null =>
    files[file] ?? null;
const built = css({
  "assets/index-BRafnKex.css": ENTRY_CSS,
  "assets/markdown-Dpcqwx2n.css": SCREENS_CSS,
});

describe("P-F1: the portal's first paint", () => {
  it("passes the built page after the fix", () => {
    expect(firstPaintProblems(AFTER, built)).toEqual([]);
  });

  it("refuses the page before the fix: two stylesheets, the screens' one render-blocking, a misnamed chunk, no font preload", () => {
    const problems = firstPaintProblems(BEFORE, built);
    expect(problems).toHaveLength(5);
    expect(problems[0]).toMatch(/one stylesheet, the entry's .* it loads 2/);
    expect(
      problems.filter((p) => p.includes("markdown-Dpcqwx2n.css holds the screens' styles")),
    ).toHaveLength(2);
    expect(problems[3]).toMatch(
      /modulepreloads \/assets\/markdown-Qudb78tw\.js, which is not a named first-paint chunk/,
    );
    expect(problems[4]).toMatch(/preload exactly one font.*none/);
  });

  it("refuses the screens' styles merged into the entry's stylesheet (a static import of portal.css or m71.css)", () => {
    const merged = css({ "assets/index-BRafnKex.css": ENTRY_CSS + SCREENS_CSS });
    const problems = firstPaintProblems(AFTER, merged);
    expect(problems).toEqual([expect.stringContaining("(.pshell)"), expect.stringContaining("(.m71-lede)")]);
  });

  it("refuses a stylesheet the build doesn't have", () => {
    expect(firstPaintProblems(AFTER, css({}))).toEqual(["/assets/index-BRafnKex.css is not in the build"]);
  });

  it("refuses a font preload without crossorigin or type, another font, or two", () => {
    const noCors = AFTER.replace(' type="font/woff2" crossorigin href', ' type="font/woff2" href');
    expect(firstPaintProblems(noCors, built)).toEqual([
      expect.stringMatching(/needs type="font\/woff2" and crossorigin/),
    ]);
    const noType = AFTER.replace(' type="font/woff2"', "");
    expect(firstPaintProblems(noType, built)).toEqual([
      expect.stringMatching(/needs type="font\/woff2" and crossorigin/),
    ]);
    const mono = AFTER.replace("archivo-latin-Dfr_PBrf", "ibm-plex-mono-latin-DCR65Rzz");
    expect(firstPaintProblems(mono, built)).toEqual([expect.stringMatching(/preload exactly one font/)]);
    const twice = withFontPreload(AFTER, "/assets/archivo-latin-Dfr_PBrf.woff2");
    expect(firstPaintProblems(twice, built)).toEqual([expect.stringMatching(/preload exactly one font/)]);
  });

  it("finds the one archivo-latin woff2 among the bundle's files, and fails without exactly one", () => {
    const files = [
      "index.html",
      "assets/archivo-rupee-unGtDL9P.woff2",
      "assets/archivo-latin-Dfr_PBrf.woff2",
      "assets/ibm-plex-mono-latin-DCR65Rzz.woff2",
    ];
    expect(preloadFontFile(files)).toBe("assets/archivo-latin-Dfr_PBrf.woff2");
    expect(() => preloadFontFile(files.filter((f) => !f.includes("archivo-latin")))).toThrow(/found 0/);
    expect(() => preloadFontFile([...files, "assets/archivo-latin-Zz9_Yy8x.woff2"])).toThrow(/found 2/);
  });

  it("places the preload inside the head, once", () => {
    const html = withFontPreload(page(""), "/assets/archivo-latin-Dfr_PBrf.woff2");
    const tag = fontPreloadTag("/assets/archivo-latin-Dfr_PBrf.woff2");
    expect(html.split(tag)).toHaveLength(2);
    expect(html.indexOf(tag)).toBeLessThan(html.indexOf("</head>"));
    expect(() => withFontPreload("<html></html>", "/x.woff2")).toThrow(/no <\/head>/);
  });

  it("reads a built file's name without its hash", () => {
    expect(builtName("/assets/react-BjEd9d8H.js")).toBe("react");
    expect(builtName("/assets/rolldown-runtime-CbXtAM7H.js")).toBe("rolldown-runtime");
    expect(builtName("assets/index-BRafnKex.css")).toBe("index");
    expect(builtName("/theme-boot.js")).toBeNull();
  });
});
