// The Worker budget guard (scripts/worker-budget.mjs, run by the admin, portal, jobs and web builds): a bundle fails on its byte ceiling,
// its startup budget (compile + top-level evaluation, a local proxy) or a forbidden module (classic zod, PDF code).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { NO_NETWORK, refuseNetwork, underGlobalScopeRules } from "../../../scripts/cpu-probe-runtime.mjs";
import {
  BUDGETS,
  checkBundle,
  checkSpa,
  chunkName,
  measureStartup,
  planNote,
  SETTLE_LIMIT_MS,
  SPA_ALLOW_FILE,
  SPA_ALLOW_MAX_DAYS,
  SPA_INITIAL_GZIP_MAX,
  type SpaAllowEntry,
  STARTUP_PROBE,
  sitePathOf,
  spaAllowProblems,
  spaEntryRefs,
  spaFirstVisits,
  spaReport,
  startupDate,
} from "../../../scripts/worker-budget.mjs";

const admin = BUDGETS.admin;
const adminApi = BUDGETS.adminApi;
const ok = { size: 1000, text: "const a = 1;", startupMs: 5 };

describe("admin front and API budgets (M5.0)", () => {
  it("the front stays small and the API has room for M5 to M7", () => {
    expect(admin.maxBytes).toBe(150_000);
    expect(adminApi.maxBytes).toBe(800_000);
    expect(adminApi.maxStartupMs).toBe(200);
  });

  it.each(["auth_attempts", "totp_secret_enc", "pw_hmac"])(
    "fails sign-in code (%s) in the API bundle only",
    (name) => {
      const text = `db.prepare("${name}")`;
      expect(checkBundle({ ...ok, text }, adminApi)[0]).toMatch(/sign-in code/);
      expect(checkBundle({ ...ok, text }, admin)).toEqual([]);
    },
  );
});

describe("the portal budget (M7.1 L3)", () => {
  const portal = BUDGETS.portal;
  it("one Worker: ceiling 200,000, plan line 180,000 (L47; a note, never a failure), 200 ms startup", () => {
    expect(portal.maxBytes).toBe(200_000);
    expect(portal.planBytes).toBe(180_000); // L47, owner 2026-11-07
    expect(portal.maxStartupMs).toBe(200);
    expect(checkBundle({ ...ok, size: 199_999 }, portal)).toEqual([]);
    expect(checkBundle({ ...ok, size: 200_001 }, portal)).toHaveLength(1);
    expect(planNote(180_000, portal)).toBeNull();
    expect(planNote(180_001, portal)).toMatch(/past its plan line of 180000/);
  });
});

describe("the SPAs' first visit [NFR-3: admin and portal ≤ 250 KB gzipped, every route]", () => {
  // A made-up build: an entry with a runtime, a side-effect import and a re-export; a preload; the layout chunk "shell" (it imports the entry back and its own
  // part); two routes, one of them importing the layout's part (counted once) and a heavy library on demand.
  const site: Record<string, string> = {
    "/theme-boot.js": "document.documentElement.dataset.theme = 'light';",
    "/assets/index-aaaaaaaa.js":
      'import{r as x}from"./rt-bbbbbbbb.js";import"./side-cccccccc.js";export*from"./re-eeeeeeee.js";' +
      "const s=()=>import(`./shell-ssssssss.js`),d=()=>import(`./dashboard-dddddddd.js`),c=()=>import('./client-cccccccc.js');",
    "/assets/rt-bbbbbbbb.js": "export const r=1;",
    "/assets/side-cccccccc.js": 'import"./rt-bbbbbbbb.js";',
    "/assets/re-eeeeeeee.js": "export const e=2;",
    "/assets/pre-gggggggg.js": "export const g=3;",
    "/assets/shell-ssssssss.js": `import"./index-aaaaaaaa.js";import"./nav-nnnnnnnn.js";${"const menu='shell';".repeat(40)}`,
    "/assets/nav-nnnnnnnn.js": `export const nav=${JSON.stringify("n".repeat(300))};`,
    "/assets/dashboard-dddddddd.js": `import"./nav-nnnnnnnn.js";export const d=${JSON.stringify("d".repeat(50))};`,
    "/assets/client-cccccccc.js": `import"./tabs-tttttttt.js";const z=()=>import(\`./dict-zzzzzzzz.js\`);${"const tab=1;".repeat(200)}`,
    "/assets/tabs-tttttttt.js": `export const tabs=${JSON.stringify([...Array(400).keys()])};`,
    "/assets/dict-zzzzzzzz.js": `export const words=${JSON.stringify([...Array(5000).keys()].map(String))};`,
  };
  const html =
    '<script src="/theme-boot.js"></script><script type="module" crossorigin src="/assets/index-aaaaaaaa.js"></script>' +
    '<link rel="modulepreload" crossorigin href="/assets/pre-gggggggg.js"><link rel="stylesheet" href="/assets/index.css">' +
    '<div data-src="/assets/never.js"></div><script data-src="/assets/never-either.js"></script>' +
    '<script src="https://challenges.example.test/api.js"></script><script src="//cdn.example.test/x.js"></script>';
  const readBytes = (p: string) => {
    const text = site[p];
    if (text === undefined) throw new Error(`ENOENT ${p}`);
    return Buffer.from(text);
  };
  const gz = (...files: string[]) => files.reduce((n, f) => n + gzipSync(readBytes(f)).length, 0);
  const entry = [
    "/theme-boot.js",
    "/assets/index-aaaaaaaa.js",
    "/assets/rt-bbbbbbbb.js",
    "/assets/side-cccccccc.js",
    "/assets/re-eeeeeeee.js",
    "/assets/pre-gggggggg.js",
  ];
  const layout = ["/assets/shell-ssssssss.js", "/assets/nav-nnnnnnnn.js"];

  it("index.html's scripts and module preloads: attribute names anchored (data-src never counts), references off the site listed, never read", () => {
    expect(spaEntryRefs(html)).toEqual({
      paths: ["/theme-boot.js", "/assets/index-aaaaaaaa.js", "/assets/pre-gggggggg.js"],
      external: ["https://challenges.example.test/api.js", "//cdn.example.test/x.js"],
    });
    // unquoted and single-quoted values (an HTML minifier's output) count too
    expect(
      spaEntryRefs(
        "<script src=/a.js></script><script type=module src='/b.js'></script><link rel=modulepreload href=/c.js>",
      ).paths,
    ).toEqual(["/a.js", "/b.js", "/c.js"]);
    expect(sitePathOf("data:text/javascript,1")).toBeNull();
    expect(sitePathOf("./x.js", "/assets/a.js")).toBe("/assets/x.js");
    expect(sitePathOf("assets/x.js")).toBe("/assets/x.js");
    expect(chunkName("/assets/account-notifications-7bqsa0WC.js")).toBe("account-notifications");
    expect(chunkName("/assets/toast--QPPmd3s.js")).toBe("toast");
  });

  it("a first visit is the entry, plus the layout, plus the route; each file counted once; a route's own import() is on demand, never gated", () => {
    const m = spaFirstVisits(html, readBytes, { layout: "shell", landing: "dashboard" });
    expect(m.problems).toEqual([]);
    expect([...m.entry.files].sort()).toEqual([...entry].sort());
    expect(m.entry.gzipBytes).toBe(gz(...entry));
    expect(m.layout).toEqual({ file: "/assets/shell-ssssssss.js", files: layout, gzipBytes: gz(...layout) });
    const base = gz(...entry) + gz(...layout);
    expect(m.routes.map((r) => [r.name, r.total])).toEqual([
      ["client", base + gz("/assets/client-cccccccc.js", "/assets/tabs-tttttttt.js")],
      ["dashboard", base + gz("/assets/dashboard-dddddddd.js")],
    ]);
    expect(m.landing?.name).toBe("dashboard");
    expect(m.heaviest?.name).toBe("client");
    // a landing route the layout imports (not the entry) is found too
    const viaShell: Record<string, string> = {
      ...site,
      "/assets/shell-ssssssss.js": `${site["/assets/shell-ssssssss.js"]}const h=()=>import("./home-hhhhhhhh.js");`,
      "/assets/home-hhhhhhhh.js": "export const h=4;",
    };
    const readViaShell = (p: string) => {
      const text = viaShell[p];
      if (text === undefined) throw new Error(`ENOENT ${p}`);
      return Buffer.from(text);
    };
    const v = spaFirstVisits(html, readViaShell, { layout: "shell", landing: "home" });
    expect(v.problems).toEqual([]);
    expect(v.landing?.name).toBe("home");
    expect(m.onDemand).toEqual([
      { file: "/assets/dict-zzzzzzzz.js", gzipBytes: gz("/assets/dict-zzzzzzzz.js") },
    ]);
    expect(m.external).toHaveLength(2);
    const lines = spaReport("admin", m, {
      dir: "x",
      maxGzipBytes: 250_000,
      layout: "shell",
      landing: "dashboard",
    });
    expect(lines[0]).toMatch(/entry .* layout shell \+.* landing dashboard .* heaviest client/);
    expect(lines.filter((l) => l.startsWith("  route "))).toHaveLength(2);
    expect(lines.some((l) => l.includes("on demand, not gated: dict-zzzzzzzz.js"))).toBe(true);
    expect(lines.some((l) => l.includes("not measured (off the site)"))).toBe(true);
  });

  it("with the layout in the entry (the portal), a first visit is the entry plus the route", () => {
    const m = spaFirstVisits(html, readBytes, { layout: null, landing: "dashboard" });
    expect(m.layout).toBeNull();
    expect(m.routes.find((r) => r.name === "shell")?.total).toBe(gz(...entry) + gz(...layout));
    expect(m.landing?.total).toBe(
      gz(...entry) + gz("/assets/dashboard-dddddddd.js", "/assets/nav-nnnnnnnn.js"),
    );
  });

  it("a missing file, a missing layout or landing chunk and an index.html with no script are problems, never a crash", () => {
    const gone = (p: string) => {
      if (p === "/assets/rt-bbbbbbbb.js") throw new Error("ENOENT");
      return readBytes(p);
    };
    expect(spaFirstVisits(html, gone, { layout: "shell", landing: "dashboard" }).problems).toEqual([
      "/assets/rt-bbbbbbbb.js could not be read",
    ]);
    expect(spaFirstVisits(html, readBytes, { layout: "frame", landing: "home" }).problems).toEqual([
      'the layout chunk "frame" is not an import() chunk of the build',
      'the landing chunk "home" is not a route chunk of the build',
    ]);
    expect(
      spaFirstVisits("<p>no script</p>", readBytes, { layout: null, landing: "home" }).problems[0],
    ).toMatch(/names no script/);
  });

  const spa = { dir: "x", maxGzipBytes: 1000, layout: "shell", landing: "dashboard" };
  const measured = (total: number) => ({
    ...spaFirstVisits(html, readBytes, spa),
    heaviest: { file: "/assets/client-cccccccc.js", name: "client", files: 2, routeBytes: 1, total },
  });
  const entryFor = (o: Partial<SpaAllowEntry> = {}): SpaAllowEntry => ({
    app: "admin",
    upTo: 1500,
    reason: "admin-10 is code-splitting the dashboard and shell",
    addedBy: "Lead",
    added: "2026-12-12",
    expires: "2027-01-11",
    ...o,
  });
  const today = "2026-12-20";

  it("fails over the limit; a live allow-list entry turns that into a note up to its upTo; an expired or stale entry fails", () => {
    expect(checkSpa(measured(1000), spa, { app: "admin", today })).toEqual({ problems: [], notes: [] });
    expect(checkSpa(measured(1001), spa, { app: "admin", today }).problems[0]).toMatch(
      /heaviest first visit \(client\) is 1001 bytes gzipped; NFR-3's limit is 1000/,
    );
    const allowed = checkSpa(measured(1400), spa, { app: "admin", allow: [entryFor()], today });
    expect(allowed.problems).toEqual([]);
    expect(allowed.notes[0]).toMatch(/allowed until 2027-01-11/);
    expect(checkSpa(measured(1501), spa, { app: "admin", allow: [entryFor()], today }).problems[0]).toMatch(
      /past the allow-list entry's 1500/,
    );
    expect(
      checkSpa(measured(1400), spa, { app: "admin", allow: [entryFor()], today: "2027-01-12" }).problems[0],
    ).toMatch(/expired on 2027-01-11/);
    expect(checkSpa(measured(900), spa, { app: "admin", allow: [entryFor()], today }).problems[0]).toMatch(
      /stale .* delete it/,
    );
    expect(
      checkSpa(measured(1400), spa, { app: "portal", allow: [entryFor()], today }).problems,
    ).toHaveLength(1);
    // an incomplete measurement gives no verdict on the limit or the entry (it under-counts: never "stale")
    const partial = { ...measured(900), problems: ["/assets/client-cccccccc.js could not be read"] };
    expect(checkSpa(partial, spa, { app: "admin", allow: [entryFor()], today })).toEqual({
      problems: ["/assets/client-cccccccc.js could not be read"],
      notes: [],
    });
  });

  it("allow-list entries: an app with a SPA, once; upTo above the limit; a reason, who, and at most 30 days", () => {
    expect(SPA_ALLOW_MAX_DAYS).toBe(30);
    expect(spaAllowProblems([entryFor({ upTo: 260_000 })])).toEqual([]);
    expect(spaAllowProblems({})).toEqual([`${SPA_ALLOW_FILE} must be a JSON array`]);
    const bad = spaAllowProblems([
      entryFor({ app: "jobs", upTo: 260_000 }),
      entryFor({ upTo: 250_000, reason: "short", addedBy: " " }),
      entryFor({ upTo: 260_000, expires: "2027-01-12" }),
      entryFor({ upTo: 260_000, expires: "2026-12-12" }),
      entryFor({ upTo: 260_000, added: "12/12/2026" }),
    ]).join("\n");
    for (const want of [
      'entry 1 (jobs): "app" must name a budget with a SPA',
      'entry 2 (admin): "upTo" must be a whole number of bytes above the limit',
      'entry 2 (admin): "reason" must say why',
      'entry 2 (admin): "addedBy" is required',
      "entry 3 (admin): a second entry for the same app",
      'entry 3 (admin): "expires" is more than 30 days after "added"',
      'entry 4 (admin): "expires" must be after "added"',
      'entry 5 (admin): "added" and "expires" must be YYYY-MM-DD dates',
    ])
      expect(bad).toContain(want);
  });

  it("with the build's day, an entry dated ahead (to stretch its 30 days) fails", () => {
    expect(spaAllowProblems([entryFor({ upTo: 260_000 })], BUDGETS, "2026-12-12")).toEqual([]);
    expect(
      spaAllowProblems(
        [entryFor({ upTo: 260_000, added: "2027-05-01", expires: "2027-05-31" })],
        BUDGETS,
        "2026-12-12",
      ),
    ).toEqual([`${SPA_ALLOW_FILE} entry 1 (admin): "added" is after today (2026-12-12)`]);
  });

  it("the committed allow-list is well formed", () => {
    const file = fileURLToPath(new URL(`../../../${SPA_ALLOW_FILE}`, import.meta.url));
    expect(spaAllowProblems(JSON.parse(readFileSync(file, "utf8")))).toEqual([]);
  });

  it("the admin and portal entries both hold every first visit to 250,000 bytes; no Worker-only entry has a SPA", () => {
    expect(SPA_INITIAL_GZIP_MAX).toBe(250_000);
    expect(BUDGETS.admin.spa).toEqual({
      dir: "apps/admin/dist/client",
      maxGzipBytes: 250_000,
      layout: "shell",
      landing: "dashboard",
    });
    expect(BUDGETS.portal.spa).toEqual({
      dir: "apps/portal/dist/client",
      maxGzipBytes: 250_000,
      layout: null,
      landing: "home",
    });
    for (const name of ["adminApi", "adminFinance", "adminInvoices", "jobs", "web"] as const)
      expect((BUDGETS[name] as { spa?: unknown }).spa, name).toBeUndefined();
  });
});

describe("worker budget", () => {
  it("passes a small, clean bundle", () => {
    expect(checkBundle(ok, admin)).toEqual([]);
  });

  it("fails over the byte ceiling", () => {
    expect(checkBundle({ ...ok, size: admin.maxBytes + 1 }, admin)).toHaveLength(1);
  });

  it("fails over the startup budget", () => {
    expect(checkBundle({ ...ok, startupMs: 250 }, admin)[0]).toMatch(/startup is 250\.0 ms/);
  });

  it("fails on classic zod but not on zod/mini's $-prefixed names", () => {
    expect(checkBundle({ ...ok, text: 'x("ZodNumber")' }, admin)[0]).toMatch(/classic zod/);
    expect(checkBundle({ ...ok, text: 'x("$ZodNumber")' }, admin)).toEqual([]);
  });

  it("fails on PDF code in the admin and portal Workers", () => {
    expect(checkBundle({ ...ok, text: "new PDFDocument()" }, admin)[0]).toMatch(/pdf-lib/);
    expect(checkBundle({ ...ok, text: 'import "@cloudflare/puppeteer"' }, BUDGETS.portal)[0]).toMatch(
      /puppeteer/,
    );
  });

  it("measures a tiny module well under 10 ms", async () => {
    const ms = await measureStartup(
      "const t = new Map(); for (let i = 0; i < 100; i++) t.set(i, String(i)); export { t };",
      3,
    );
    expect(ms).toBeGreaterThanOrEqual(0);
    expect(ms).toBeLessThan(10);
  });

  it("measures a bundle that imports WorkerEntrypoint from cloudflare:workers and subclasses it (the admin API since M5.4)", async () => {
    const ms = await measureStartup(
      'import{WorkerEntrypoint as e}from"cloudflare:workers";class t extends e{ping(){return 1}}var n=new Map;export{t as BillingJobs,n as default};',
      2,
    );
    expect(ms).toBeGreaterThanOrEqual(0);
    const spaced = await measureStartup(
      'import { WorkerEntrypoint } from "cloudflare:workers";\nclass A extends WorkerEntrypoint {}\nexport { A };',
      2,
    );
    expect(spaced).toBeGreaterThanOrEqual(0);
  });

  it("refuses any other import from cloudflare:workers (the probe stands in for WorkerEntrypoint only)", async () => {
    await expect(
      measureStartup(
        'import{env as e,WorkerEntrypoint as w}from"cloudflare:workers";class t extends w{}export{t};',
        1,
      ),
    ).rejects.toThrow(/only stands in for WorkerEntrypoint.*env/);
    await expect(
      measureStartup('import { DurableObject } from "cloudflare:workers";export {};', 1),
    ).rejects.toThrow(/DurableObject/);
  });

  it("measures a bundle whose export list is followed by a license comment (the jobs bundle)", async () => {
    const ms = await measureStartup(
      "const t = 1;\nexport {\n  t as default\n};\n/*! Bundled license information:\n  (** @license MIT *)\n*/\n//# sourceMappingURL=index.js.map",
      2,
    );
    expect(ms).toBeGreaterThanOrEqual(0);
  });

  it.each([
    [
      "on its own line",
      "var t=1,n=2;export{t as GatewayEvents,n as default};\n//# sourceMappingURL=index.js.map\n",
    ],
    ["straight after the list", "var t=1;export{t as default};//# sourceMappingURL=index.js.map"],
  ])(
    "measures a minified bundle with a source-map comment %s after the export list (L9, the jobs Worker)",
    async (_where, code) => {
      expect(await measureStartup(code, 2)).toBeGreaterThanOrEqual(0);
    },
  );

  it("still fails a bundle whose export list is not at the end of a line (nothing is silently dropped)", async () => {
    await expect(measureStartup("var t=1;export{t as default};var after=1;", 1)).rejects.toThrow();
  });
});

// CPU warm-up fix round (early check 1a, 2026-11-02): the admin Workers' start-up dry runs go on as microtasks after the module has evaluated, still inside
// workerd's start-up; the probe now waits for the work an entry hands it (`STARTUP_PROBE`), under workerd's global-scope rules.
describe("the start-up probe times the start-up work too", () => {
  /** A bundle whose start-up work spins for `ms` milliseconds after `hops` microtask hops, handed to the probe when `hand` is true. */
  const spinning = (ms: number, hand: boolean, hops = 50) =>
    `const work = (async () => { for (let i = 0; i < ${hops}; i++) await null; const end = performance.now() + ${ms}; while (performance.now() < end) {} return 1; })();
${hand ? `globalThis.${STARTUP_PROBE}?.(work);` : ""}
export { work as default };`;

  it("counts the microtasks of work handed to it", async () => {
    expect(await measureStartup(spinning(40, true), 2)).toBeGreaterThanOrEqual(40);
  });

  it("does not wait for work nobody hands it (the old, synchronous reading)", async () => {
    expect(await measureStartup(spinning(40, false), 2)).toBeLessThan(40);
  });

  it("counts work that ends in a rejection as settled (an entry swallows its own errors)", async () => {
    const code = `const w = (async () => { await null; throw new Error("x"); })(); w.catch(() => {}); globalThis.${STARTUP_PROBE}?.(w); export {};`;
    expect(await measureStartup(code, 1)).toBeGreaterThanOrEqual(0);
  });

  it(
    "fails work that never settles",
    async () => {
      const code = `globalThis.${STARTUP_PROBE}?.(new Promise(() => {})); export {};`;
      await expect(measureStartup(code, 1)).rejects.toThrow(
        new RegExp(`did not settle within ${SETTLE_LIMIT_MS} ms`),
      );
    },
    SETTLE_LIMIT_MS + 5_000,
  );

  it.each([
    ["random values", "crypto.getRandomValues(new Uint8Array(4));"],
    ["a random UUID", "crypto.randomUUID();"],
    ["a timer", "setTimeout(() => {}, 1);"],
    ["fetch", "fetch('https://example.test');"],
    ["a Response with a body", "new Response('x');"],
    ["Response.json", "Response.json({});"],
    ["a Request with a body", "new Request('https://example.test', { method: 'POST', body: 'x' });"],
  ])("applies workerd's global-scope rules: %s at top level fails the bundle", async (_what, line) => {
    await expect(measureStartup(`${line}\nexport {};`, 1)).rejects.toThrow(/Disallowed operation/);
  });

  it("allows what workerd allows at global scope, and its clock reads 0", async () => {
    const code = `new Response(null, { status: 204 }); new Request('https://example.test'); new Headers({ a: '1' });
if (Date.now() !== 0 || new Date().getTime() !== 0) throw new Error("clock");
export {};`;
    expect(await measureStartup(code, 1)).toBeGreaterThanOrEqual(0);
  });

  it("its Date reads like workerd's: Date() without new is a string, new Date(x) unchanged, instanceof and statics kept (review finding 5)", async () => {
    const code = `const s = Date();
if (typeof s !== "string" || s !== new Date(0).toString()) throw new Error("Date() " + s);
if (new Date(86400000).getTime() !== 86400000 || new Date(2026, 0, 1).getFullYear() !== 2026) throw new Error("args");
if (!(new Date() instanceof Date) || Date.UTC(1970, 0, 2) !== 86400000 || Date.parse("1970-01-02T00:00:00Z") !== 86400000) throw new Error("statics");
class Later extends Date {}
if (!(new Later() instanceof Later) || new Later().getTime() !== 0) throw new Error("subclass");
export {};`;
    expect(await measureStartup(code, 1)).toBeGreaterThanOrEqual(0);
  });
});

describe("startupDate, the clock both start-up emulations share (review findings 5 and 6)", () => {
  const D = startupDate(Date);
  it("reads 0 with no argument and is unchanged with one", () => {
    expect(D.now()).toBe(0);
    expect(new D().getTime()).toBe(0);
    expect(new D(5).getTime()).toBe(5);
    expect(new D("1970-01-01T00:00:01Z").getTime()).toBe(1000);
  });
  it("called without new, answers the string of the 0 instant", () => {
    expect((D as unknown as () => string)()).toBe(new Date(0).toString());
  });
  it("keeps instanceof, the statics and subclassing", () => {
    expect(new D()).toBeInstanceOf(Date);
    expect(new Date(1)).toBeInstanceOf(D);
    expect(D.UTC(1970, 0, 1, 0, 0, 1)).toBe(1000);
    class Later extends D {}
    expect(new Later()).toBeInstanceOf(Later);
    expect(new Later().getTime()).toBe(0);
  });
});

describe("the probe's global-scope rules (scripts/cpu-probe-runtime.mjs, review findings 6 and 10)", () => {
  it("new Date() reads 0 under the rules, and the real clock is back afterwards", async () => {
    const seen = await underGlobalScopeRules(async () => [Date.now(), new Date().toISOString()], 0);
    expect(seen).toEqual([0, "1970-01-01T00:00:00.000Z"]);
    expect(Date.now()).toBeGreaterThan(0);
    expect(new Date().toISOString()).not.toBe("1970-01-01T00:00:00.000Z");
  });
  it("refuseNetwork makes fetch refuse for good: during and after the rules", async () => {
    const real = globalThis.fetch;
    try {
      refuseNetwork();
      await expect(fetch("https://example.test")).rejects.toThrow(NO_NETWORK);
      await underGlobalScopeRules(async () => null, 0);
      await expect(fetch("https://example.test")).rejects.toThrow(NO_NETWORK);
    } finally {
      globalThis.fetch = real;
    }
  });
});

describe("the GST core is SPA only (M5.5b, LD16)", () => {
  it.each(["gstr1-csv-v1", "GSTIN/UIN of Recipient", "sales-register-v1"])(
    "fails a bundle that contains %s, in every Worker",
    (marker) => {
      const text = `const x = { "${marker}": 1 };`;
      for (const budget of [BUDGETS.admin, BUDGETS.adminApi, BUDGETS.portal, BUDGETS.jobs, BUDGETS.web]) {
        expect(checkBundle({ ...ok, text }, budget)[0], marker).toMatch(/@techaust\/core\/gst/);
      }
    },
  );

  it("does not fire on the Workers' own SQL and readers", () => {
    const text = "SELECT d.id FROM documents d; const reader = realisationParamsFromStoredTax;";
    for (const budget of [BUDGETS.admin, BUDGETS.adminApi, BUDGETS.portal, BUDGETS.jobs, BUDGETS.web]) {
      expect(checkBundle({ ...ok, text }, budget)).toEqual([]);
    }
  });
});

describe("the website Worker's budget (perf-10 finding 7)", () => {
  const web = BUDGETS.web;

  it("is the minified dry-run bundle, at about 1.5 times its measured size, with the 200 ms startup check", () => {
    expect(web.file).toBe("apps/web/.wrangler/dry-run/worker.js");
    expect(web.metafile).toBe("apps/web/.wrangler/dry-run/bundle-meta.json");
    expect(web.maxBytes).toBe(220_000);
    expect(web.maxStartupMs).toBe(200);
    expect(checkBundle({ ...ok, size: web.maxBytes }, web)).toEqual([]);
    expect(checkBundle({ ...ok, size: web.maxBytes + 1 }, web)).toHaveLength(1);
    expect(checkBundle({ ...ok, startupMs: 201 }, web)).toHaveLength(1);
  });

  it("allows the form schemas' classic zod, and forbids PDF code and the database from its inputs", () => {
    expect(checkBundle({ ...ok, text: '{"ZodNumber":1}' }, web)).toEqual([]);
    expect(checkBundle({ ...ok, text: "new PDFDocument()" }, web)[0]).toMatch(/pdf-lib/);
    expect(
      checkBundle(
        { ...ok, text: "", inputs: ["src/worker.ts", "../../packages/core/src/schemas/forms.ts"] },
        web,
      ),
    ).toEqual([]);
    for (const [input, name] of [
      ["../../packages/db/src/schema/index.ts", /no database/],
      ["..\\..\\packages\\pdf\\src\\index.ts", /@techaust\/pdf/],
      ["../../packages/core/src/gst/index.ts", /gst/],
    ] as const) {
      expect(checkBundle({ ...ok, text: "", inputs: [input] }, web)[0]).toMatch(name);
    }
  });
});

describe("the jobs budget (M4.4)", () => {
  const jobs = BUDGETS.jobs;

  it("allows the PDF fonts, which admin and portal must never carry", () => {
    const text = 'const TECHAUST_PDF_FONT_DATA = "@font-face{}";';
    expect(checkBundle({ ...ok, text }, jobs)).toEqual([]);
    expect(checkBundle({ ...ok, text }, BUDGETS.admin)[0]).toMatch(/PDF font data/);
    expect(checkBundle({ ...ok, text }, BUDGETS.portal)[0]).toMatch(/PDF font data/);
  });

  it("checks the bundle's inputs from the metafile, which survive minification (L9)", () => {
    expect(
      checkBundle({ ...ok, text: "", inputs: ["src/index.ts", "../../packages/core/src/money.ts"] }, jobs),
    ).toEqual([]);
    for (const [input, name] of [
      ["../../node_modules/.pnpm/pdf-lib@1.17.1/node_modules/pdf-lib/es/index.js", /pdf-lib/],
      [
        "../../node_modules/.pnpm/@cloudflare+puppeteer@1.0.0/node_modules/@cloudflare/puppeteer/lib/esm/index.js",
        /puppeteer/,
      ],
      ["..\\..\\packages\\core\\src\\gst\\index.ts", /gst/],
    ] as const) {
      expect(checkBundle({ ...ok, text: "", inputs: [input] }, jobs)[0]).toMatch(name);
    }
  });

  it("still finds the PDF fonts in a minified bundle, where the constant's name is gone (L9)", () => {
    const text = 'const a="@font-face{src:url(data:font/woff2;base64,d09GMgAB)}";';
    expect(checkBundle({ ...ok, text }, jobs)).toEqual([]);
    expect(checkBundle({ ...ok, text }, BUDGETS.admin)[0]).toMatch(/PDF font data/);
    expect(checkBundle({ ...ok, text }, BUDGETS.adminFinance)[0]).toMatch(/PDF font data/);
    expect(checkBundle({ ...ok, text }, BUDGETS.portal)[0]).toMatch(/PDF font data/);
  });

  it("forbids pdf-lib and puppeteer, and has the same startup ceiling", () => {
    expect(checkBundle({ ...ok, text: "new PDFDocument()" }, jobs)[0]).toMatch(/pdf-lib/);
    expect(checkBundle({ ...ok, text: 'import "@cloudflare/puppeteer"' }, jobs)[0]).toMatch(/puppeteer/);
    expect(jobs.maxStartupMs).toBe(200);
  });

  it("fails over its byte ceiling and its startup budget", () => {
    expect(checkBundle({ ...ok, size: jobs.maxBytes + 1 }, jobs)).toHaveLength(1);
    expect(checkBundle({ ...ok, startupMs: 201 }, jobs)).toHaveLength(1);
  });
});
