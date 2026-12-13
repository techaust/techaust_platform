// The admin SPA's static headers (M3.1; docs/08 section 3.1): the CSP that lets Turnstile, the Argon2id WebAssembly and the
// HIBP check work without 'unsafe-eval' or 'unsafe-inline', and the cache rules (hashed /assets/* immutable for a year,
// the page itself always re-checked). The file is public/_headers, which Cloudflare's static assets read at deploy time.
import { describe, expect, it } from "vitest";
import {
  checkEntryScripts,
  checkSpaHeaders,
  HASHED_ENTRY_APPS,
  REQUIRED_BY_APP,
  // @ts-expect-error plain .mjs without types
} from "../../../scripts/check-spa-headers.mjs";
import indexHtml from "../index.html?raw";
import headersFile from "../public/_headers?raw";
import passwordPolicy from "../src/lib/password-policy.ts?raw";
import themeSource from "../src/lib/theme.ts?raw";
import mainSource from "../src/main.tsx?raw";
import themeBoot from "../theme-boot.js?raw";
import viteConfig from "../vite.config.ts?raw";

type Rule = Record<string, string[]>;
/** The rules of a `_headers` file: a path line, then indented `Name: value` lines (comments and blank lines skipped). */
function parse(text: string): Map<string, Rule> {
  const rules = new Map<string, Rule>();
  let current: Rule | null = null;
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim() || raw.trim().startsWith("#")) continue;
    if (!/^\s/.test(raw)) {
      current = {};
      rules.set(raw.trim(), current);
    } else if (current) {
      const at = raw.indexOf(":");
      const name = raw.slice(0, at).trim().toLowerCase();
      const values = current[name] ?? [];
      values.push(raw.slice(at + 1).trim());
      current[name] = values;
    }
  }
  return rules;
}
const rules = parse(headersFile);
const csp = Object.fromEntries(
  (rules.get("/*")?.["content-security-policy"]?.[0] ?? "")
    .split(";")
    .map((d) => d.trim().split(/\s+/))
    .filter((d) => d[0])
    .map(([name, ...values]) => [name, values]),
) as Record<string, string[]>;

describe("Content-Security-Policy of the admin SPA [ADM-AUTH-01, docs/08 3.1]", () => {
  it("lets Turnstile run (script and frame), the Argon2id WebAssembly compile, and the HIBP range check connect", () => {
    expect(csp["script-src"]).toEqual(["'self'", "'wasm-unsafe-eval'", "https://challenges.cloudflare.com"]);
    expect(csp["frame-src"]).toEqual(["https://challenges.cloudflare.com"]);
    expect(csp["connect-src"]).toEqual(["'self'", "https://api.pwnedpasswords.com"]);
    expect(csp["worker-src"]).toEqual(["'self'"]);
  });

  it("has no 'unsafe-eval' and no 'unsafe-inline' anywhere, and locks down frames, objects, base and forms", () => {
    const all = Object.values(csp).flat();
    expect(all).not.toContain("'unsafe-eval'");
    expect(all).not.toContain("'unsafe-inline'");
    expect(csp["default-src"]).toEqual(["'self'"]);
    expect(csp["object-src"]).toEqual(["'none'"]);
    expect(csp["base-uri"]).toEqual(["'none'"]);
    expect(csp["frame-ancestors"]).toEqual(["'none'"]);
    expect(csp["form-action"]).toEqual(["'self'"]);
  });

  it("every outside host the code talks to is in the policy, and the policy names no host the code doesn't use", () => {
    expect(passwordPolicy).toContain("https://api.pwnedpasswords.com/range/");
    const hosts = Object.values(csp)
      .flat()
      .filter((v) => v.startsWith("https://"));
    expect(new Set(hosts)).toEqual(
      new Set(["https://challenges.cloudflare.com", "https://api.pwnedpasswords.com"]),
    );
  });

  it("index.html needs no inline script (the policy has no hash): the blocking theme script, then the one module", () => {
    // every script tag, whatever its case (CodeQL js/bad-tag-filter): opening tags read case-insensitively, then compared as exact strings
    const scriptTags = [...indexHtml.matchAll(/<script\b[^>]*>/gi)];
    const scripts = scriptTags.map((m) => m[0]);
    expect(scripts).toEqual(['<script src="/theme-boot.js">', '<script type="module" src="/src/main.tsx">']);
    // The theme script sits in <head>, before anything is painted (sweep finding 16: no white flash in the dark in-app theme).
    expect(indexHtml.indexOf('<script src="/theme-boot.js">')).toBeLessThan(indexHtml.indexOf("</head>"));
    expect(themeBoot).toContain('localStorage.getItem("ta-admin-theme")');
    expect(themeSource).toContain('const KEY = "ta-admin-theme";'); // the same key as the app's theme switch
    // no inline script: each script tag is closed at once, with nothing between it and its end tag (checked on the tags found above, not by a filter)
    for (const m of scriptTags)
      expect(
        indexHtml
          .slice((m.index ?? 0) + m[0].length)
          .toLowerCase()
          .startsWith("</script>"),
        m[0],
      ).toBe(true);
    expect(indexHtml).not.toMatch(/\son[a-z]+=/i);
  });

  it("the theme script ships as a hashed, immutable /assets/ file and stays a classic blocking script (admin-10 F3, NFR-3)", () => {
    // The source sits beside index.html, not in public/ (a public file is copied under its own name and revalidated on every visit).
    const publicFiles = Object.keys(import.meta.glob("../public/*", { query: "?raw" }));
    expect(publicFiles.some((f) => f.endsWith("theme-boot.js"))).toBe(false);
    // The build treats a classic script's src as an asset (hashed under /assets/); module scripts keep Vite's own handling.
    expect(viteConfig).toMatch(
      /additionalAssetSources:\s*\{\s*script:\s*\{\s*srcAttributes:\s*\["src"\],\s*filter:\s*\(\{ attributes \}\) => attributes\.type !== "module"/,
    );
    expect(rules.get("/assets/*")?.["cache-control"]).toEqual(["public, max-age=31536000, immutable"]);
    // The build guard (check-spa-headers.mjs, run after every admin build) refuses a built page whose own script is not a hashed /assets/ file.
    const check = checkEntryScripts as (app: string, html: string) => string[];
    expect(
      check(
        "admin",
        '<script src="/assets/theme-boot-AbC123_x.js"></script><script type="module" crossorigin src="/assets/index-x.js"></script>',
      ),
    ).toEqual([]);
    expect(check("admin", '<script src="/theme-boot.js"></script>').join("\n")).toContain(
      '<script src="/theme-boot.js"> is not a hashed /assets/ file',
    );
    expect(check("admin", "<script src=theme-boot.js></script>")).toHaveLength(1);
    expect(
      check("admin", '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js"></script>'),
    ).toEqual([]);
    expect(check("admin", '<script data-src="/x.js"></script>')).toEqual([]);
    // the built-page check holds the admin today (the portal's own theme script joins in portal-10's follow-up)
    expect(HASHED_ENTRY_APPS as readonly string[]).toContain("admin");
    // S-M1, on main's per-app rule (#233): the admin must send X-Frame-Options: DENY
    expect((REQUIRED_BY_APP as Record<string, string[]>).admin).toContain("x-frame-options");
  });

  it("the other security headers are there on every response", () => {
    const all = rules.get("/*") ?? {};
    expect(all["strict-transport-security"]?.[0]).toMatch(/max-age=31536000/);
    expect(all["x-content-type-options"]).toEqual(["nosniff"]);
    expect(all["referrer-policy"]).toEqual(["strict-origin-when-cross-origin"]);
    expect(all["cross-origin-opener-policy"]).toEqual(["same-origin"]);
    expect(all["cross-origin-resource-policy"]).toEqual(["same-site"]); // audit A1 finding 2
    expect(all["x-robots-tag"]?.[0]).toMatch(/noindex/);
    expect(all["x-frame-options"]).toEqual(["DENY"]); // admin-10 S-M1, beside frame-ancestors 'none'
  });

  it("the build guard requires X-Frame-Options: DENY for the admin (and the portal, #233), on /* and nowhere else (admin-10 S-M1)", () => {
    const check = checkSpaHeaders as (app: string, text: string) => string[];
    expect(check("admin", headersFile)).toEqual([]);
    const without = headersFile.replace(/^\s+X-Frame-Options: DENY\r?\n/m, "");
    expect(parse(without).get("/*")?.["x-frame-options"]).toBeUndefined();
    expect(check("admin", without).join("\n")).toContain("X-Frame-Options must be DENY");
    expect(
      check("admin", headersFile.replace("X-Frame-Options: DENY", "X-Frame-Options: SAMEORIGIN")).join("\n"),
    ).toContain("X-Frame-Options must be DENY");
    // set on a narrower path too: refused like every required header
    expect(check("admin", `${headersFile}\n/index.html\n  X-Frame-Options: DENY\n`).join("\n")).toContain(
      "/index.html sets x-frame-options outside the /* block",
    );
    // the portal holds the same rule since #233 (main's REQUIRED_BY_APP, which the admin joined)
    expect(check("portal", without).join("\n")).toContain("X-Frame-Options must be DENY");
  });
});

describe("cache rules [M3.1]", () => {
  it("hashed /assets/* are immutable for a year; nothing else is cached that way", () => {
    expect(rules.get("/assets/*")?.["cache-control"]).toEqual(["public, max-age=31536000, immutable"]);
    for (const [path, rule] of rules) {
      if (path !== "/assets/*")
        expect(rule["cache-control"]?.join() ?? "", path).not.toMatch(/immutable|max-age=3/);
    }
  });

  it("the page (/ and /index.html) is always re-checked; the catch-all rule sets no cache header that would merge into it", () => {
    expect(rules.get("/")?.["cache-control"]).toEqual(["no-cache"]);
    expect(rules.get("/index.html")?.["cache-control"]).toEqual(["no-cache"]);
    expect(rules.get("/*")?.["cache-control"]).toBeUndefined();
  });
});

describe("zod's CSP probe is switched off in the browser [M3.1]", () => {
  it("main.tsx imports the jitless module before anything else", () => {
    const imports = [...mainSource.matchAll(/^import\s+(?:[^"']*from\s+)?["']([^"']+)["']/gm)].map(
      (m) => m[1],
    );
    expect(imports[0]).toBe("./lib/zod-jitless.ts");
  });

  it("the module sets zod's global jitless flag without importing zod", async () => {
    const g = globalThis as { __zod_globalConfig?: { jitless?: boolean } };
    delete g.__zod_globalConfig;
    await import("../src/lib/zod-jitless.ts");
    const flag = () =>
      (globalThis as { __zod_globalConfig?: { jitless?: boolean } }).__zod_globalConfig?.jitless;
    expect(flag()).toBe(true);
    const source = (await import("../src/lib/zod-jitless.ts?raw")).default;
    expect(source).not.toMatch(/^import\b/m);
  });
});
