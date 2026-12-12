// P-F1 (NFR-3, portal-10): what the portal's index.html asks for before its first paint, checked after every build (vite.config.ts, the
// "portal-first-paint" plugin). The sign-in page is the first visit of every signed-out client, so:
// - its only render-blocking stylesheet is the entry's (fonts, tokens, app.css); the screens' styles (portal.css, m71.css) load with import()
//   (src/portal-styles.ts), never from index.html;
// - the body face is found at once: index.html preloads the built archivo-latin woff2 (same origin, so the CSP's font-src 'self' allows it);
// - every chunk it modulepreloads has an honest name, given in vite.config.ts (`codeSplitting.groups`) and listed in FIRST_PAINT_CHUNKS.
// Pure (string in, problems out), so the build and the tests share it. Vite's file names are `assets/<name>-<8-character hash>.<ext>`.

/**
 * The chunks index.html may modulepreload, by name: Rolldown's runtime, the `react` group (React, ReactDOM, React Router) and the
 * `portal-common` group (the portal's first-visit modules that the lazy screens use too).
 */
export const FIRST_PAINT_CHUNKS: readonly string[] = ["rolldown-runtime", "react", "portal-common"];

/** Text that only the screens' stylesheets contain (portal.css's shell, m71.css's lede), so a static import of either into the entry is caught. */
export const SCREEN_CSS_MARKERS: readonly string[] = [".pshell", ".m71-lede"];

/** The body face's latin subset as Vite emits it. */
export const PRELOAD_FONT = /^assets\/archivo-latin-[A-Za-z0-9_-]{8}\.woff2$/;

const HASHED = /^\/?assets\/(.+)-[A-Za-z0-9_-]{8}\.(js|css|woff2)$/;

/** A built file's name without its folder, hash and extension ("/assets/react-AbCd1234.js" is "react"), or null for any other path. */
export function builtName(path: string): string | null {
  return HASHED.exec(path)?.[1] ?? null;
}

/** The one built archivo-latin woff2 among the bundle's file names; throws when there isn't exactly one (a renamed font must not drop the preload). */
export function preloadFontFile(fileNames: readonly string[]): string {
  const hits = fileNames.filter((f) => PRELOAD_FONT.test(f));
  if (hits.length !== 1)
    throw new Error(
      `portal-first-paint: expected one archivo-latin woff2 in the build, found ${hits.length} (${hits.join(", ")})`,
    );
  return hits[0] as string;
}

/** The preload tag for the font (`crossorigin` is required for a font preload, even same-origin, or the browser fetches it twice). */
export function fontPreloadTag(href: string): string {
  return `<link rel="preload" as="font" type="font/woff2" crossorigin href="${href}">`;
}

/** index.html with the font preload placed just before `</head>` (after the entry's script and stylesheet links). */
export function withFontPreload(html: string, href: string): string {
  if (!html.includes("</head>")) throw new Error("portal-first-paint: index.html has no </head>");
  return html.replace("</head>", `  ${fontPreloadTag(href)}\n  </head>`);
}

type Link = { rel: string; href: string; attrs: string };

/** Every `<link>` in the page with its rel, href and raw attributes (Vite writes them double-quoted). */
export function linksOf(html: string): Link[] {
  return [...html.matchAll(/<link\b([^>]*)>/gi)].map((m) => {
    const attrs = m[1] ?? "";
    return {
      rel: /\srel="([^"]*)"/i.exec(attrs)?.[1]?.toLowerCase() ?? "",
      href: /\shref="([^"]*)"/i.exec(attrs)?.[1] ?? "",
      attrs,
    };
  });
}

/**
 * What is wrong with the built index.html's first paint (an empty list when nothing is). `cssOf` gives a stylesheet's text by its path in the
 * bundle ("assets/index-….css"), or null when the bundle has no such file.
 */
export function firstPaintProblems(html: string, cssOf: (file: string) => string | null): string[] {
  const problems: string[] = [];
  const links = linksOf(html);
  const sheets = links.filter((l) => l.rel === "stylesheet");
  if (sheets.length !== 1 || builtName(sheets[0]?.href ?? "") !== "index")
    problems.push(
      `index.html must load one stylesheet, the entry's (assets/index-….css); it loads ${sheets.length}: ${sheets.map((s) => s.href).join(", ") || "none"}`,
    );
  for (const sheet of sheets) {
    const css = cssOf(sheet.href.replace(/^\//, ""));
    if (css === null) {
      problems.push(`${sheet.href} is not in the build`);
      continue;
    }
    for (const marker of SCREEN_CSS_MARKERS)
      if (css.includes(marker))
        problems.push(
          `${sheet.href} holds the screens' styles (${marker}): portal.css and m71.css load only through src/portal-styles.ts, never by a static import`,
        );
  }
  for (const l of links.filter((l) => l.rel === "modulepreload")) {
    const name = builtName(l.href);
    if (name === null || !FIRST_PAINT_CHUNKS.includes(name))
      problems.push(
        `index.html modulepreloads ${l.href}, which is not a named first-paint chunk (${FIRST_PAINT_CHUNKS.join(", ")}): name it in vite.config.ts (codeSplitting.groups) and list it in FIRST_PAINT_CHUNKS`,
      );
  }
  const fonts = links.filter((l) => l.rel === "preload" && /\sas="font"/i.test(` ${l.attrs}`));
  const font = fonts[0];
  if (fonts.length !== 1 || font === undefined || !PRELOAD_FONT.test(font.href.replace(/^\//, "")))
    problems.push(
      `index.html must preload exactly one font, the archivo-latin woff2; it preloads ${fonts.map((f) => f.href).join(", ") || "none"}`,
    );
  else if (!/\stype="font\/woff2"/i.test(font.attrs) || !/\scrossorigin(?=[\s>=]|$)/i.test(font.attrs))
    problems.push(`the font preload needs type="font/woff2" and crossorigin: ${font.attrs.trim()}`);
  return problems;
}
