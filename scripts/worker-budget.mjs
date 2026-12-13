// Worker budget guard (M3.4–M4.5 batch, lead decision 2026-10-25; replaces the raw-byte limits of check-admin-bundle.mjs and
// check-portal-bundle.mjs). Bytes are not what costs metered CPU: a Worker's startup (compile + top-level evaluation) runs
// before the request, and the Free plan's 10 ms meters the request path. So the guard checks three things:
//   - a byte ceiling (our own line: Cloudflare's Worker size limit is 64 MiB uncompressed with no compressed limit, docs read
//     2026-11-07, M7.5 L16; the ceilings below exist for startup time, not for that limit),
//   - a startup budget: the fastest of compile + top-level evaluation + the start-up work an entry hands to the probe, in a fresh `node:vm` context
//     under workerd's global-scope rules (a local proxy, not workerd),
//   - forbidden modules: classic zod (~150 KB), and PDF code that belongs only in the jobs Worker.
// The admin and portal entries also hold their SPA to NFR-3 (code-10 finding 16; review fix 2, 2026-12-12): the JavaScript a first visit loads is at most
// 250 KB gzipped, for EVERY route: the entry (index.html's scripts and module preloads with their static imports), plus the layout chunk every signed-in
// page loads with import() (admin's shell), plus that route's chunk with its static imports. Every route is printed; the heaviest is the gate. A reviewed,
// dated exception lives in scripts/spa-budget-allow.json (30 days at most; an expired or stale entry fails).
// The real gate stays the staging cold reading per milestone (docs/runbooks/cpu-baseline.md). Pure helpers are exported for
// packages/core/test/worker-budget.test.ts; `node scripts/worker-budget.mjs <app>` runs the check after `vite build` (admin, portal) or the `wrangler deploy --dry-run` of the jobs and web builds.
import { readFileSync, statSync } from "node:fs";
import { posix } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { gzipSync } from "node:zlib";

// Names only classic zod registers. zod/mini's shared core registers the same classes with a leading "$" (`$ZodNumber`), so a
// marker counts only when the quoted name has no "$" before it.
const CLASSIC_ZOD = {
  name: 'classic zod (import from "zod/mini")',
  re: /["'`]Zod(?:Number|Array|Union|Boolean)["'`]/,
};
const PDF_LIB = { name: "pdf-lib (PDFs are rendered in the jobs Worker)", re: /PDFDocument|pdf-lib/ };
const PUPPETEER = { name: "@cloudflare/puppeteer (jobs Worker only)", re: /@cloudflare\/puppeteer/ };
// L9 (2026-10-31): the constant's name is renamed by minification (the admin and portal bundles always were minified, jobs is from L9), so
// the inline woff2 data URIs, which survive it, are matched too.
const PDF_FONTS = {
  name: "PDF font data (jobs Worker only)",
  re: /TECHAUST_PDF_FONT_DATA|data:font\/woff2;base64/,
};

// The GST and report core is for the admin SPA only (M5.5a, M5.5b, LD16): its layout ids and column names are string constants that survive minification, so a bundle that
// contains it has imported it. The Workers get the same figures from SQL (`@techaust/db/reports`) and the no-zod readers in `@techaust/core/invoices`.
const GST_CORE = {
  name: "@techaust/core/gst (SPA only, LD16)",
  re: /gstr1-csv-v\d|GSTIN\/UIN of Recipient|sales-register-v\d/,
};

// The API Worker never holds sign-in code or a sign-in secret: these names appear only in auth.ts, account.ts and users.ts (the
// front Worker). Property names survive minification, so a secret read from a package is caught here too.
const SIGN_IN_TABLES = {
  name: "sign-in code or secrets (the front Worker only)",
  re: /auth_attempts|totp_secret_enc|pw_hmac|PASSWORD_PEPPER|SALT_PEPPER|TOTP_ENC_KEY|SESSION_HMAC_KEY|TURNSTILE_SECRET/,
};

// The invoice chain lives in the admin finance Worker only (M6.1 stage A, ADM-PAY-01; docs/runs/m6.1-ledger-payments.md Plan 1). These are error lines
// of apps/admin/worker/invoice-model.ts, which every invoice route imports; string contents survive minification, so an API bundle that holds them has
// imported the invoice code again (an import cut undone: `document-warm.ts` naming approvals.ts, or `settings.ts` naming note-model.ts).
// Since the fourth admin Worker (2026-11-03, ADM-G-02; docs/runs/admin-split-plan.md) the invoice chain lives in the admin invoices Worker only, so the
// finance Worker's bundle must not hold it either (an import cut undone: payment-ledger.ts naming invoice-model.ts again).
export const INVOICE_CODE = {
  name: "the invoice code (the admin invoices Worker only, M6.1; the fourth admin Worker)",
  re: /This kind of invoice can't be issued yet|The owner issues an invoice directly/,
};

// The gateway CLIENT code lives in the admin finance Worker only (the fourth admin Worker, 2026-11-03; L3): the gateways' API hosts (core's origins, read only
// by the clients in apps/admin/worker/gateway/{razorpay,stripe*,paypal*,config}.ts) and the API paths those clients call. String contents survive
// minification; the gateway wording (gateway/messages.ts, reasons.ts), which the invoices Worker carries with the automatic advance, holds none of them.
export const GATEWAY_CODE = {
  name: "the gateway client code (the admin finance Worker only, the fourth admin Worker)",
  re: /api\.razorpay\.com|api\.stripe\.com|api-m(?:\.sandbox)?\.paypal\.com|\/v1\/payment_links|\/v2\/checkout\/orders/,
};

// The automatic tax invoice of a proforma paid online (apps/admin/worker/gateway/advance.ts, the `GatewayAdvance` entrypoint) lives in the admin invoices
// Worker only (the fourth admin Worker, brief B.4): its audit action is a string only that module holds, so a finance bundle that holds it imports the advance again.
export const ADVANCE_CODE = {
  name: "the automatic advance (the admin invoices Worker only, the fourth admin Worker)",
  re: /invoice\.advance_issue_auto/,
};

/** NFR-3 (docs/04): what a first visit to a SPA loads, gzipped, in bytes (250 KB, counted as 250,000 so the line never rounds in our favour). */
export const SPA_INITIAL_GZIP_MAX = 250_000;

export const BUDGETS = {
  // M5.0 (docs/13, 2026-10-27): the admin Worker is split in two. The front serves the SPA, sign-in, the member's account and staff
  // management and forwards every other route; measured 2026-10-27 at about 97 KB (esbuild), ceiling 150,000. The API Worker answers
  // the other routes (about 384 KB); its ceiling 800,000 leaves room for M5 to M7. A third Worker was planned for when it passed 650,000
  // bytes or its cold reading 7 ms; M6.1 crossed that line, so the third Worker (finance) is built in M6.1 stage A (adminFinance below).
  admin: {
    file: "apps/admin/dist/techaust_platform_admin/index.js",
    maxBytes: 150_000,
    maxStartupMs: 200,
    forbidden: [CLASSIC_ZOD, PDF_LIB, PUPPETEER, PDF_FONTS, GST_CORE, GATEWAY_CODE],
    // NFR-3: the first visit is the entry, the shell (loaded with import() after sign-in) and the route; "/" opens the dashboard. Measurements: docs/runs/code-10.md.
    spa: {
      dir: "apps/admin/dist/client",
      maxGzipBytes: SPA_INITIAL_GZIP_MAX,
      layout: "shell",
      landing: "dashboard",
    },
  },
  // M6.1 stage A: the invoice, statement, report, approval-queue and dashboard routes moved to the finance Worker (the invoices Worker since the fourth
  // admin Worker), so the API bundle must not hold the invoice code (INVOICE_CODE), nor the gateway clients (GATEWAY_CODE).
  adminApi: {
    file: "apps/admin/dist/techaust_platform_admin_api/index.js",
    maxBytes: 800_000,
    maxStartupMs: 200,
    forbidden: [
      CLASSIC_ZOD,
      PDF_LIB,
      PUPPETEER,
      PDF_FONTS,
      SIGN_IN_TABLES,
      GST_CORE,
      INVOICE_CODE,
      GATEWAY_CODE,
    ],
  },
  // M6.1 stage A (ADM-PAY-01): the third admin Worker. Since the fourth admin Worker (2026-11-03, L4) the payments side: payments, the ledger, credit,
  // advices, the gateways and their keys, `GatewayEvents` and `PortalPayments`; it must hold neither the invoice chain (INVOICE_CODE) nor the automatic
  // advance (ADVANCE_CODE). Ceiling 800,000 as the API's; plan line 500,000 bytes (lowered from 650,000 by L4; estimated ~380 K at the end of M7):
  // `planBytes` prints a note when passed (another cut is planned then, or when its cold reading passes 7 ms), it does not fail the build.
  adminFinance: {
    file: "apps/admin/dist/techaust_platform_admin_finance/index.js",
    maxBytes: 800_000,
    planBytes: 500_000,
    maxStartupMs: 200,
    forbidden: [
      CLASSIC_ZOD,
      PDF_LIB,
      PUPPETEER,
      PDF_FONTS,
      SIGN_IN_TABLES,
      GST_CORE,
      INVOICE_CODE,
      ADVANCE_CODE,
    ],
  },
  // The fourth admin Worker (2026-11-03, ADM-G-02, L1, L4): the invoice side, split from finance: invoices and notes, a client's invoices and statement,
  // reports, approvals, the dashboard, and the `BillingJobs` and `GatewayAdvance` entrypoints. No sign-in code and no gateway client code. Ceiling 800,000,
  // plan line 650,000 (estimated ~530 K at the end of M7).
  adminInvoices: {
    file: "apps/admin/dist/techaust_platform_admin_invoices/index.js",
    maxBytes: 800_000,
    planBytes: 650_000,
    maxStartupMs: 200,
    forbidden: [CLASSIC_ZOD, PDF_LIB, PUPPETEER, PDF_FONTS, SIGN_IN_TABLES, GST_CORE, GATEWAY_CODE],
  },
  portal: {
    file: "apps/portal/dist/techaust_platform_portal/index.js",
    // M4.5 added ~20–25 KB to ~58 KB; M6.4 (L27, the lead's "before M7.1" decision brought forward): 150,000 (about 120,000 before PayPal).
    // M7.1 L3 (lead, precedent 13 2026-10-25): one Worker, ceiling 200,000 with a 160,000 plan line (measured 125,236 after M6.5, start-up 12.1 ms
    // fastest of 7). Past the plan line, or start-up past 100 ms locally, the split into a front and a portal API Worker goes to the owner.
    // M7.5 L47 (owner, 2026-11-07): at 163,583 bytes (start-up 25–58 ms) the plan line is raised to 180,000 and the portal is not split.
    maxBytes: 200_000,
    planBytes: 180_000,
    maxStartupMs: 200,
    forbidden: [CLASSIC_ZOD, PDF_LIB, PUPPETEER, PDF_FONTS, GST_CORE],
    // NFR-3: the portal's layout is in the entry; "/" opens Home (screens/m71/home.tsx). Measurements: docs/runs/code-10.md.
    spa: {
      dir: "apps/portal/dist/client",
      maxGzipBytes: SPA_INITIAL_GZIP_MAX,
      layout: null,
      landing: "home",
    },
  },
  // M4.4: the jobs Worker is the one that renders PDFs, so it carries the inline fonts (TECHAUST_PDF_FONT_DATA is allowed here and only
  // here). Measured 2026-10-26 after the PDF consumers: 572,455 bytes (the base64 fonts are most of the growth), startup 43 ms in the
  // local probe; the ceiling is the measure + 40 %. The staging cold reading stays the gate (docs/runbooks/cpu-baseline.md).
  // Classic zod is NOT forbidden here: the lead and queue-message schemas of M2.4 (core `schemas/forms.ts`, `messages.ts`) have always
  // brought it into the jobs bundle (zod/classic/schemas.js), long before M4.4. Only the admin and portal Workers must stay without it.
  jobs: {
    file: "apps/jobs/dist/index.js",
    // lead, 2026-10-27: M5.4 measured 788,640; the startup limit and the staging cold reading remain the gates
    maxBytes: 1_000_000,
    maxStartupMs: 200,
    forbidden: [PDF_LIB, PUPPETEER, GST_CORE],
    // L9 (2026-10-31): minification drops the `// node_modules/...` path comments the text markers above matched on, so the
    // bundle's inputs are checked too, from the build's metafile (`wrangler deploy --dry-run --metafile`).
    metafile: "apps/jobs/dist/bundle-meta.json",
    forbiddenInputs: [
      { name: "pdf-lib (PDFs are rendered with Browser Run)", re: /node_modules\/(?:.*\/)?pdf-lib\// },
      { name: "@cloudflare/puppeteer", re: /@cloudflare[+/]puppeteer/ },
      { name: "@techaust/core/gst (SPA only, LD16)", re: /packages\/core\/src\/gst\// },
      // M7.2 early check (measured): the trigger generator brings drizzle and the whole schema (about 92 KB); the SES hook's batch imports the rank from
      // `email-rank.ts` instead.
      {
        name: "packages/db/src/triggers.ts (drizzle and the schema)",
        re: /packages\/db\/src\/triggers\.ts$/,
      },
    ],
  },
  // perf-10 finding 7 (2026-12-12): the website's Worker (`/api/*` only: health, geo, the contact and quote forms). Unminified it was about 306,000 bytes
  // with no budget; minified since perf-10 (apps/web/wrangler.jsonc `minify`), measured 145,905 bytes, startup 27.9 ms fastest of 7 (local probe,
  // 2026-12-12). The ceiling 220,000 is about 1.5 times that. Classic zod is allowed here, as in jobs: the shared form schemas (core `schemas/forms.ts`)
  // always brought it.
  web: {
    file: "apps/web/.wrangler/dry-run/worker.js",
    maxBytes: 220_000,
    maxStartupMs: 200,
    forbidden: [PDF_LIB, PUPPETEER, PDF_FONTS, GST_CORE],
    // Minified, so the inputs are checked from the build's metafile too (`wrangler deploy --dry-run --metafile`, as jobs).
    metafile: "apps/web/.wrangler/dry-run/bundle-meta.json",
    forbiddenInputs: [
      { name: "pdf-lib (PDFs are rendered with Browser Run)", re: /node_modules\/(?:.*\/)?pdf-lib\// },
      { name: "@cloudflare/puppeteer", re: /@cloudflare[+/]puppeteer/ },
      { name: "@techaust/core/gst (SPA only, LD16)", re: /packages\/core\/src\/gst\// },
      {
        name: "@techaust/db (the website has no database, CI guard check-web-bindings)",
        re: /packages\/db\/src\//,
      },
      { name: "@techaust/pdf (jobs Worker only)", re: /packages\/pdf\/src\// },
    ],
  },
};

/**
 * The name of the start-up probe's collector in the sandbox's global scope. An entry hands its start-up work to it (apps/admin/worker/warm-routes.ts
 * `exposeToStartupProbe`, CPU warm-up fix round, early check 1a): workerd has no such global, so there the call does nothing.
 */
export const STARTUP_PROBE = "__techaustStartupProbe";
/** How long the probe waits for an entry's start-up work to settle before it fails the bundle (a dry run that never ends would hang a real start-up). */
export const SETTLE_LIMIT_MS = 5_000;

const REFUSED =
  "Disallowed operation called within global scope (worker-budget: workerd's global-scope rule)";
const refuse = () => {
  throw new Error(REFUSED);
};
/**
 * The sandbox's globals under workerd's global-scope rules (the set scripts/cpu-probe-runtime.mjs `underGlobalScopeRules` emulates, checked in local workerd
 * 1.20261001.1 on 2026-11-02): a Response or Request WITH a body, `Response.json`, random values, timers and `fetch` throw; a bodiless Response or Request,
 * Headers, WebCrypto's `subtle` and microtasks are allowed. So a start-up dry run stops here where it stops in workerd, and its cost is what is timed.
 */
function globalScopeSandbox(collect) {
  const RealResponse = Response;
  const RealRequest = Request;
  return {
    crypto: { subtle: globalThis.crypto.subtle, getRandomValues: refuse, randomUUID: refuse },
    TextEncoder,
    TextDecoder,
    URL,
    URLSearchParams,
    Response: class Response extends RealResponse {
      constructor(body, init) {
        if (body !== null && body !== undefined) refuse();
        super(body, init);
      }
      static json() {
        return refuse();
      }
    },
    Request: class Request extends RealRequest {
      constructor(input, init) {
        if (init?.body !== null && init?.body !== undefined) refuse();
        super(input, init);
      }
    },
    Headers,
    console: { log() {}, error() {}, warn() {} },
    performance,
    setTimeout: refuse,
    setInterval: refuse,
    clearTimeout,
    fetch: refuse,
    Promise,
    structuredClone,
    atob,
    btoa,
    ReadableStream,
    TransformStream,
    WritableStream,
    [STARTUP_PROBE]: collect,
  };
}

/**
 * `Date` as workerd's start-up sees it (its clock reads 0 until the first request): `Date.now()` and `new Date()` read 0, `new Date(x)` is unchanged, and
 * `Date()` called without `new` returns the string of that 0 instant, as workerd's does (review finding 5: a class threw there). The real `Date` stays the
 * prototype and the source of the statics, so `instanceof Date`, `Date.UTC` and `Date.parse` still work. Self-contained (only its argument, `Reflect` and
 * `Object`), so the sandbox runs its source as is; scripts/cpu-probe-runtime.mjs `underGlobalScopeRules` uses the same function (review finding 6).
 */
export function startupDate(RealDate) {
  function StartupDate(...a) {
    if (!new.target) return new RealDate(0).toString();
    return Reflect.construct(
      RealDate,
      a.length ? a : [0],
      new.target === StartupDate ? RealDate : new.target,
    );
  }
  Object.setPrototypeOf(StartupDate, RealDate);
  StartupDate.prototype = RealDate.prototype;
  StartupDate.now = () => 0;
  return StartupDate;
}

/** Workerd's clock at start-up in the sandbox (run before the timed part): `startupDate` over the sandbox's own `Date`. */
const FROZEN_CLOCK = `globalThis.Date = (${startupDate.toString()})(Date);`;

/**
 * The fastest start-up time (ms) of a bundle over fresh `vm` contexts: compile + top-level evaluation, PLUS the start-up work the entry hands to the probe
 * (CPU warm-up fix round, early check 1a: the admin Workers' dry runs run on as microtasks after the module has evaluated, still inside workerd's start-up,
 * and a synchronous timing missed them). The fastest run is the code's own cost; slower runs measure how busy the machine is (a loaded PC read 98 ms for a
 * bundle whose idle runs read 65), so the median made the guard flaky (lead, 2026-10-25). Wall time, so Node's WebCrypto thread pool is counted too: an
 * upper bound of the CPU. Throws when the bundle throws at evaluation or its start-up work does not settle within SETTLE_LIMIT_MS.
 */
export async function measureStartup(code, runs = 7) {
  // The export list ends the code; a trailing license comment (the jobs bundle has one) may follow it, and since L9 (jobs minified with
  // uploaded source maps) a `//# sourceMappingURL=` line, on its own line or straight after the list on the same line.
  // M5.4: the admin API Worker exports the named entrypoint `BillingJobs` (a `WorkerEntrypoint` subclass), so its bundle starts with
  // `import{WorkerEntrypoint as e}from"cloudflare:workers"`. The probe has no such module: the import becomes a stand-in class of the same name (its own cost is the platform's, not the code's).
  const src = code
    .replace(/\bexport\s*\{[^}]*\};?[ ]*(?:\/\/# sourceMappingURL=\S*[ ]*)?$/m, "")
    .replace(/\bimport\s*\{([^}]*)\}\s*from\s*["']cloudflare:workers["'];?/g, (_m, names) => {
      // Only `WorkerEntrypoint` may be stood in for (early check, finding 10): a bundle that starts importing anything else from the runtime (`env`, `DurableObject`,
      // `waitUntil`...) would run in the probe with a class where it needs a value and measure something else, so it fails the probe instead.
      const bound = names
        .split(",")
        .map((n) => n.trim())
        .filter(Boolean)
        .map((n) => {
          const [orig, alias] = n.split(/\s+as\s+/).map((x) => x.trim());
          if (orig !== "WorkerEntrypoint")
            throw new Error(
              `the startup probe only stands in for WorkerEntrypoint; the bundle imports ${orig} from cloudflare:workers`,
            );
          return alias ?? orig;
        });
      return `var ${bound.map((b) => `${b} = class {}`).join(", ")};`;
    });
  const times = [];
  for (let i = 0; i < runs; i++) {
    const pending = [];
    const context = vm.createContext(globalScopeSandbox((p) => pending.push(p)));
    new vm.Script(FROZEN_CLOCK, { filename: `budget-clock-${i}.js` }).runInContext(context);
    const start = process.hrtime.bigint();
    // A unique trailing comment defeats V8's compilation cache, so each run compiles from scratch.
    new vm.Script(`${src}\n//${i}-${start}`, { filename: `budget-${i}.js` }).runInContext(context);
    if (pending.length > 0) await settled(pending);
    times.push(Number(process.hrtime.bigint() - start) / 1e6);
  }
  return Math.min(...times);
}

/** Waits for every promise an entry handed to the probe (a rejection counts as settled: the entry swallows its own); throws past SETTLE_LIMIT_MS. */
async function settled(pending) {
  let timer;
  const limit = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`the start-up work did not settle within ${SETTLE_LIMIT_MS} ms`)),
      SETTLE_LIMIT_MS,
    );
  });
  try {
    await Promise.race([Promise.allSettled(pending), limit]);
  } finally {
    clearTimeout(timer);
  }
}

/** The note a bundle past its plan line gets (a budget with `planBytes`), else null. A note, never a failure: the ceiling is `maxBytes`. */
export function planNote(size, budget) {
  if (budget.planBytes === undefined || size <= budget.planBytes) return null;
  return `the Worker bundle is ${size} bytes, past its plan line of ${budget.planBytes}: plan the next split (docs/runbooks/cpu-baseline.md)`;
}

// ---- NFR-3: what a first visit to a SPA loads ------------------------------------------------------------------------------------------

/** A built file's site path ("/assets/x.js"), or null for anything that isn't a path on the SPA's own site (`https://…`, `//…`, `data:`). */
export function sitePathOf(ref, from = "/") {
  if (/^[a-z][a-z0-9+.-]*:/i.test(ref) || ref.startsWith("//")) return null;
  return posix.normalize(ref.startsWith("/") ? ref : posix.join(posix.dirname(from), ref));
}

/** An attribute's value after its name: double-quoted, single-quoted or unquoted (as an HTML minifier may write it). */
const ATTR_VALUE = `\\s*=\\s*(?:"([^"]+)"|'([^']+)'|([^\\s"'>]+))`;

/**
 * The files `index.html` starts: every `<script src>` and `<link rel="modulepreload" href>`. The attribute name is anchored (a space before it), so
 * `data-src=` never counts; the value may be quoted or not. A reference off the site (`https://…`, `//…`) is not ours to measure: it is listed in `external`, never read.
 */
export function spaEntryRefs(html) {
  const refs = [
    ...[...html.matchAll(new RegExp(`<script\\b[^>]*?\\ssrc${ATTR_VALUE}`, "gi"))],
    ...[
      ...html.matchAll(
        new RegExp(`<link\\b(?=[^>]*\\srel\\s*=\\s*["']?modulepreload\\b)[^>]*?\\shref${ATTR_VALUE}`, "gi"),
      ),
    ],
  ].map((m) => m[1] ?? m[2] ?? m[3]);
  const paths = [];
  const external = [];
  for (const ref of refs) {
    const path = sitePathOf(ref);
    if (path === null) external.push(ref);
    else paths.push(path);
  }
  return { paths, external };
}

const STATIC_IMPORT = /(?:\bimport|\bfrom)\s*["'](\.{1,2}\/[^"']+)["']/g;
const DYNAMIC_IMPORT = /\bimport\(\s*[`"'](\.{1,2}\/[^`"']+)[`"']\s*\)/g;

/**
 * The SPA's module graph from its entry files: each reachable file with its static imports (`import "./x.js"`, `import{a}from"./x.js"`,
 * `export*from"./x.js"`) and its `import()` chunks (Vite writes them with backticks), followed to the end. A file that can't be read is listed in
 * `missing`, never a crash. `read` gives a file's text by its site path.
 */
export function spaGraph(entryPaths, read) {
  const graph = new Map();
  const missing = [];
  const queue = [...entryPaths];
  while (queue.length > 0) {
    const path = queue.shift();
    if (graph.has(path)) continue;
    const node = { static: [], dynamic: [] };
    graph.set(path, node);
    if (!path.endsWith(".js")) continue;
    let text;
    try {
      text = read(path);
    } catch {
      missing.push(path);
      continue;
    }
    for (const m of text.matchAll(STATIC_IMPORT)) node.static.push(sitePathOf(m[1], path));
    for (const m of text.matchAll(DYNAMIC_IMPORT)) node.dynamic.push(sitePathOf(m[1], path));
    queue.push(...node.static, ...node.dynamic);
  }
  return { graph, missing };
}

/** The files `starts` load before they run: themselves and their static imports, followed to the end (never an `import()` chunk). */
export function staticClosure(starts, graph) {
  const seen = new Set();
  const queue = [...starts];
  while (queue.length > 0) {
    const path = queue.shift();
    if (seen.has(path)) continue;
    seen.add(path);
    queue.push(...(graph.get(path)?.static ?? []));
  }
  return seen;
}

/** A chunk's name without its folder and Vite's 8-character hash: "/assets/shell-hoIX8z7L.js" is "shell". */
export const chunkName = (path) => path.replace(/^.*\//, "").replace(/-[A-Za-z0-9_-]{8}\.js$/, "");

/**
 * NFR-3: what a first visit to the SPA loads, gzipped (zlib's default level, as a server sends it; each file once). `entry`: index.html's scripts and
 * module preloads with their static imports. `layout`: the layout chunk every signed-in page loads with `import()` (admin's "shell"; null when the layout is
 * in the entry, as the portal's) with the static imports the entry doesn't already load. `routes`: every other `import()` chunk of the entry or the layout,
 * each with what it adds; its `total` is entry + layout + route (counted with the layout even for a route outside it, such as admin's invite: never in our
 * favour). `onDemand`: the `import()` chunks a route loads later, when the screen asks (listed, not gated). `landing` is the route a first visit to "/"
 * opens; `heaviest` the route with the largest total. `readBytes` gives a file's bytes by its site path.
 */
export function spaFirstVisits(html, readBytes, { layout = null, landing }) {
  const bytes = new Map();
  const bytesOf = (p) => bytes.get(p) ?? bytes.set(p, readBytes(p)).get(p);
  const gz = new Map();
  const gzipOf = (p) => gz.get(p) ?? gz.set(p, gzipSync(bytesOf(p)).length).get(p);
  const sum = (files) => [...files].reduce((n, p) => n + gzipOf(p), 0);
  const { paths, external } = spaEntryRefs(html);
  const { graph, missing } = spaGraph(paths, (p) => new TextDecoder().decode(bytesOf(p)));
  const problems = [];
  if (paths.length === 0)
    problems.push("index.html names no script: the SPA's first visit could not be measured");
  for (const p of missing) problems.push(`${p} could not be read`);
  const missed = new Set(missing);
  const readable = (p) => !missed.has(p);
  const entryFiles = new Set([...staticClosure(paths, graph)].filter(readable));
  // Route chunks are the import() targets of the entry (and, below, of the layout); an import() a route makes later (a password-strength dictionary, a CSV
  // builder) loads when that screen asks for it, not on the visit, so it is listed in `onDemand`, never gated.
  const targetsOf = (files) =>
    [...new Set([...files].flatMap((p) => graph.get(p)?.dynamic ?? []))].filter(
      (p) => readable(p) && !entryFiles.has(p),
    );
  const chunks = targetsOf(entryFiles);
  const named = (name, what) => {
    const hits = chunks.filter((p) => chunkName(p) === name);
    if (hits.length !== 1) {
      problems.push(
        `the ${what} chunk "${name}" is ${hits.length === 0 ? "not an import() chunk of the build" : `${hits.length} chunks`}`,
      );
      return null;
    }
    return hits[0];
  };
  const layoutFile = layout === null ? null : named(layout, "layout");
  const layoutFiles = new Set(
    layoutFile === null
      ? []
      : [...staticClosure([layoutFile], graph)].filter((p) => readable(p) && !entryFiles.has(p)),
  );
  const entryBytes = sum(entryFiles);
  const layoutBytes = sum(layoutFiles);
  const loaded = (p) => entryFiles.has(p) || layoutFiles.has(p);
  const extraOf = (file) => [...staticClosure([file], graph)].filter((p) => readable(p) && !loaded(p));
  // The layout chunk is in layoutFiles, so `loaded` leaves it out of the routes and the on-demand list.
  const routeFiles = [...new Set([...chunks, ...targetsOf(layoutFiles)])].filter((p) => !loaded(p));
  const routes = routeFiles
    .map((file) => {
      const adds = extraOf(file);
      const routeBytes = sum(adds);
      return {
        file,
        name: chunkName(file),
        files: adds.length,
        routeBytes,
        total: entryBytes + layoutBytes + routeBytes,
      };
    })
    .sort((a, b) => b.total - a.total || a.file.localeCompare(b.file));
  const routeSet = new Set(routeFiles);
  const onDemand = targetsOf(graph.keys())
    .filter((p) => !loaded(p) && !routeSet.has(p))
    .map((file) => ({ file, gzipBytes: sum(extraOf(file)) }))
    .sort((a, b) => b.gzipBytes - a.gzipBytes || a.file.localeCompare(b.file));
  // The landing page may be a route of the entry or of the layout, so it is looked up among every route.
  const landingHits = routeFiles.filter((p) => chunkName(p) === landing);
  if (landingHits.length !== 1)
    problems.push(
      `the landing chunk "${landing}" is ${landingHits.length === 0 ? "not a route chunk of the build" : `${landingHits.length} chunks`}`,
    );
  const landingFile = landingHits.length === 1 ? landingHits[0] : null;
  return {
    entry: { files: [...entryFiles], gzipBytes: entryBytes },
    layout:
      layoutFile === null ? null : { file: layoutFile, files: [...layoutFiles], gzipBytes: layoutBytes },
    routes,
    onDemand,
    landing: routes.find((r) => r.file === landingFile) ?? null,
    heaviest: routes[0] ?? null,
    external,
    problems,
  };
}

/** NFR-3 allow-list: the most days an entry may run (lead, 2026-12-12: an over-limit SPA is a short-lived exception while it is split). */
export const SPA_ALLOW_MAX_DAYS = 30;
export const SPA_ALLOW_FILE = "scripts/spa-budget-allow.json";
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Problems with the NFR-3 allow-list's entries themselves: one per app, an app with a SPA budget, `upTo` (the most a first visit may weigh while the entry lives:
 * what was reviewed, so it can't grow unseen) above the limit, a reason, who added it, and `expires` after `added` by at most 30 days; given `today`
 * (YYYY-MM-DD, UTC; the build passes it), `added` no later than today.
 */
export function spaAllowProblems(entries, budgets = BUDGETS, today = null) {
  if (!Array.isArray(entries)) return [`${SPA_ALLOW_FILE} must be a JSON array`];
  const problems = [];
  const seen = new Set();
  for (const [i, e] of entries.entries()) {
    const at = `${SPA_ALLOW_FILE} entry ${i + 1}${typeof e?.app === "string" ? ` (${e.app})` : ""}`;
    if (!e || typeof e !== "object") {
      problems.push(`${at}: not an object`);
      continue;
    }
    const spa = budgets[e.app]?.spa;
    if (!spa) problems.push(`${at}: "app" must name a budget with a SPA`);
    else if (seen.has(e.app)) problems.push(`${at}: a second entry for the same app`);
    seen.add(e.app);
    if (!Number.isInteger(e.upTo) || (spa && e.upTo <= spa.maxGzipBytes))
      problems.push(`${at}: "upTo" must be a whole number of bytes above the limit`);
    if (typeof e.reason !== "string" || e.reason.trim().length < 20)
      problems.push(`${at}: "reason" must say why (at least 20 characters)`);
    if (typeof e.addedBy !== "string" || e.addedBy.trim().length === 0)
      problems.push(`${at}: "addedBy" is required`);
    if (![e.added, e.expires].every((d) => typeof d === "string" && ISO_DAY.test(d)))
      problems.push(`${at}: "added" and "expires" must be YYYY-MM-DD dates`);
    else {
      const days = (Date.parse(e.expires) - Date.parse(e.added)) / 86_400_000;
      if (!(days > 0)) problems.push(`${at}: "expires" must be after "added"`);
      if (days > SPA_ALLOW_MAX_DAYS)
        problems.push(`${at}: "expires" is more than ${SPA_ALLOW_MAX_DAYS} days after "added"`);
      // With the build's day: an entry can't be dated ahead to stretch its 30 days.
      if (today !== null && e.added > today) problems.push(`${at}: "added" is after today (${today})`);
    }
  }
  return problems;
}

/**
 * NFR-3's verdict for one SPA (`today` YYYY-MM-DD, UTC): fails when the heaviest first visit is over the limit, unless the app has a live allow-list entry
 * whose `upTo` covers it (then a note). An expired entry fails, and so does a STALE one (the SPA is back under the limit: delete the entry).
 */
export function checkSpa(measured, spa, { app, allow = [], today }) {
  const problems = [...measured.problems];
  const notes = [];
  // An incomplete measurement (a file unread, a chunk not found) under-counts: no verdict on the limit or the entry until it is whole.
  if (problems.length > 0) return { problems, notes };
  const worst = measured.heaviest?.total ?? measured.entry.gzipBytes + (measured.layout?.gzipBytes ?? 0);
  const entry = Array.isArray(allow) ? allow.find((e) => e?.app === app) : undefined;
  const over = worst > spa.maxGzipBytes;
  const what = `the heaviest first visit (${measured.heaviest?.name ?? "the entry"}) is ${worst} bytes gzipped; NFR-3's limit is ${spa.maxGzipBytes}`;
  if (entry === undefined) {
    if (over) problems.push(what);
  } else if (entry.expires < today) {
    problems.push(
      `${SPA_ALLOW_FILE}: the entry for ${app} expired on ${entry.expires}; ${over ? what : "delete it"}`,
    );
  } else if (!over) {
    problems.push(
      `${SPA_ALLOW_FILE}: the entry for ${app} is stale (${worst} bytes is within the limit): delete it`,
    );
  } else if (worst > entry.upTo) {
    problems.push(`${what}, past the allow-list entry's ${entry.upTo}`);
  } else {
    notes.push(`${what}: allowed until ${entry.expires} (${SPA_ALLOW_FILE}: ${entry.reason})`);
  }
  return { problems, notes };
}

/** The lines the build prints: the entry, the layout, the landing and heaviest first visits, then every route's first visit (largest first) and the on-demand chunks. */
export function spaReport(app, m, spa) {
  const n = (x) => x.toLocaleString("en-US");
  const lines = [
    `${app} SPA first visit (NFR-3, gzipped, limit ${n(spa.maxGzipBytes)}): entry ${n(m.entry.gzipBytes)} in ${m.entry.files.length} files` +
      (m.layout
        ? `; layout ${chunkName(m.layout.file)} +${n(m.layout.gzipBytes)} in ${m.layout.files.length} files`
        : "") +
      (m.landing ? `; landing ${m.landing.name} ${n(m.landing.total)}` : "") +
      (m.heaviest ? `; heaviest ${m.heaviest.name} ${n(m.heaviest.total)}` : ""),
  ];
  const base = (p) => p.replace(/^.*\//, "");
  for (const r of m.routes)
    lines.push(`  route ${base(r.file)}: ${n(r.total)} (+${n(r.routeBytes)} in ${r.files} files)`);
  for (const d of m.onDemand)
    lines.push(`  on demand, not gated: ${base(d.file)} +${n(d.gzipBytes)} when its screen asks`);
  if (m.external.length > 0) lines.push(`  not measured (off the site): ${m.external.join(", ")}`);
  return lines;
}

/** Problems with a measured bundle against its budget (empty when it passes). */
export function checkBundle({ size, text, startupMs, inputs = [] }, budget) {
  const problems = [];
  if (size > budget.maxBytes)
    problems.push(`the Worker bundle is ${size} bytes; the limit is ${budget.maxBytes}`);
  if (startupMs > budget.maxStartupMs)
    problems.push(
      `startup is ${startupMs.toFixed(1)} ms (fastest of 7, local, start-up work included); the limit is ${budget.maxStartupMs} ms`,
    );
  for (const f of budget.forbidden) {
    const m = f.re.exec(text);
    if (m) problems.push(`${f.name} is in the Worker bundle (${m[0]})`);
  }
  for (const f of budget.forbiddenInputs ?? []) {
    const hit = inputs.find((i) => f.re.test(i.replaceAll("\\", "/")));
    if (hit) problems.push(`${f.name} is an input of the Worker bundle (${hit})`);
  }
  return problems;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const app = process.argv[2];
  const budget = BUDGETS[app];
  if (!budget) {
    console.error(`usage: node scripts/worker-budget.mjs <${Object.keys(BUDGETS).join("|")}>`);
    process.exit(2);
  }
  const file = fileURLToPath(new URL(`../${budget.file}`, import.meta.url));
  const size = statSync(file).size;
  const text = readFileSync(file, "utf8");
  let startupMs;
  try {
    startupMs = await measureStartup(text);
  } catch (e) {
    console.error(
      `${app} bundle check failed:\n- the bundle did not evaluate in the startup probe: ${e.message}`,
    );
    process.exit(1);
  }
  let inputs = [];
  if (budget.metafile) {
    try {
      const meta = JSON.parse(
        readFileSync(fileURLToPath(new URL(`../${budget.metafile}`, import.meta.url)), "utf8"),
      );
      inputs = Object.keys(meta.inputs ?? {});
    } catch (e) {
      console.error(`${app} bundle check failed:
- the build's metafile ${budget.metafile} could not be read (build with --metafile): ${e.message}`);
      process.exit(1);
    }
    if (inputs.length === 0) {
      console.error(`${app} bundle check failed:
- the build's metafile ${budget.metafile} lists no inputs`);
      process.exit(1);
    }
  }
  const problems = checkBundle({ size, text, startupMs, inputs }, budget);
  const spaLines = [];
  if (budget.spa) {
    const root = fileURLToPath(new URL(`../${budget.spa.dir}/`, import.meta.url));
    const readBytes = (p) => readFileSync(`${root}${p.replace(/^\/+/, "")}`);
    let allow = [];
    try {
      allow = JSON.parse(
        readFileSync(fileURLToPath(new URL(`../${SPA_ALLOW_FILE}`, import.meta.url)), "utf8"),
      );
    } catch (e) {
      problems.push(`${SPA_ALLOW_FILE} could not be read: ${e.message}`);
    }
    const today = new Date().toISOString().slice(0, 10);
    problems.push(...spaAllowProblems(allow, BUDGETS, today));
    let html = "";
    try {
      html = readBytes("index.html").toString("utf8");
    } catch (e) {
      problems.push(`the SPA's index.html could not be read: ${e.message}`);
    }
    const measured = spaFirstVisits(html, readBytes, budget.spa);
    const verdict = checkSpa(measured, budget.spa, { app, allow, today });
    problems.push(...verdict.problems);
    spaLines.push(...spaReport(app, measured, budget.spa));
    for (const note of verdict.notes) console.warn(`${app} SPA note: ${note}`);
  }
  if (problems.length) {
    if (spaLines.length > 0) console.error(spaLines.join("\n"));
    console.error(`${app} bundle check failed:\n- ${problems.join("\n- ")}`);
    process.exit(1);
  }
  const note = planNote(size, budget);
  if (note) console.warn(`${app} bundle note: ${note}`);
  console.log(
    `${app} bundle ok: ${size} bytes (limit ${budget.maxBytes}), startup ${startupMs.toFixed(1)} ms fastest of 7, start-up work included (limit ${budget.maxStartupMs}), no forbidden modules`,
  );
  if (spaLines.length > 0) console.log(spaLines.join("\n"));
}
