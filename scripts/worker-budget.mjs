// Worker budget guard (M3.4–M4.5 batch, lead decision 2026-10-25; replaces the raw-byte limits of check-admin-bundle.mjs and
// check-portal-bundle.mjs). Bytes are not what costs metered CPU: a Worker's startup (compile + top-level evaluation) runs
// before the request, and the Free plan's 10 ms meters the request path. So the guard checks three things:
//   - a byte ceiling (our own line: Cloudflare's Worker size limit is 64 MiB uncompressed with no compressed limit, docs read
//     2026-11-07, M7.5 L16; the ceilings below exist for startup time, not for that limit),
//   - a startup budget: the fastest of compile + top-level evaluation + the start-up work an entry hands to the probe, in a fresh `node:vm` context
//     under workerd's global-scope rules (a local proxy, not workerd),
//   - forbidden modules: classic zod (~150 KB), and PDF code that belongs only in the jobs Worker.
// The admin and portal entries also hold their SPA to NFR-3 (code-10 finding 16): the JavaScript a first visit loads (the scripts index.html names,
// its module preloads and everything they import statically; route chunks loaded later by `import()` are not counted) is at most 250 KB gzipped.
// The real gate stays the staging cold reading per milestone (docs/runbooks/cpu-baseline.md). Pure helpers are exported for
// packages/core/test/worker-budget.test.ts; `node scripts/worker-budget.mjs <app>` runs the check after `vite build`.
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

/** NFR-3 (docs/04): a SPA's initial JavaScript, gzipped, in bytes (250 KB, counted as 250,000 so the line never rounds in our favour). */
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
    // NFR-3: measured 2026-12-12 at 119,804 bytes gzipped (theme-boot.js and the entry chunk; every route is its own chunk).
    spa: { dir: "apps/admin/dist/client", maxGzipBytes: SPA_INITIAL_GZIP_MAX },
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
    // NFR-3: measured 2026-12-12 at 143,046 bytes gzipped (the entry chunk, the runtime and the markdown chunk it imports statically).
    spa: { dir: "apps/portal/dist/client", maxGzipBytes: SPA_INITIAL_GZIP_MAX },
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

/**
 * The JavaScript files a first visit to the SPA loads (NFR-3), as site paths ("/assets/index-abc.js"): every `<script src>` and `<link rel="modulepreload">` of
 * `index.html`, then every file those import statically (`import "./x.js"`, `import{a}from"./x.js"`, `export*from"./x.js"`), followed to the end. `import()`
 * chunks are left out: they load when their route opens. `read` gives a file's text by its site path.
 */
export function spaInitialFiles(html, read) {
  const start = [
    ...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g),
    ...html.matchAll(/<link\b[^>]*\brel="modulepreload"[^>]*\bhref="([^"]+)"/g),
  ].map((m) => posix.normalize(m[1]));
  const seen = new Set();
  const queue = [...start];
  while (queue.length > 0) {
    const path = queue.shift();
    if (seen.has(path)) continue;
    seen.add(path);
    if (!path.endsWith(".js")) continue;
    for (const m of read(path).matchAll(/(?:\bimport|\bfrom)\s*["'](\.{1,2}\/[^"']+)["']/g))
      queue.push(posix.join(posix.dirname(path), m[1]));
  }
  return [...seen];
}

/** The gzipped size (zlib's default level, as a server would send it) of a SPA's initial JavaScript; `readBytes` gives a file's bytes by its site path. */
export function spaInitialGzip(html, readBytes) {
  const bytes = new Map();
  const bytesOf = (p) => bytes.get(p) ?? bytes.set(p, readBytes(p)).get(p);
  const files = spaInitialFiles(html, (p) => new TextDecoder().decode(bytesOf(p)));
  const gzipBytes = files.reduce((n, p) => n + gzipSync(bytesOf(p)).length, 0);
  return { files, gzipBytes };
}

/** NFR-3 problems with a SPA's initial JavaScript (empty when it passes). */
export function checkSpa({ gzipBytes, files }, spa) {
  if (files.length === 0)
    return ["index.html names no script: the SPA's initial JavaScript could not be measured"];
  return gzipBytes > spa.maxGzipBytes
    ? [
        `the SPA's initial JavaScript is ${gzipBytes} bytes gzipped (${files.length} files); NFR-3's limit is ${spa.maxGzipBytes}`,
      ]
    : [];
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
  let spaLine = "";
  if (budget.spa) {
    const root = fileURLToPath(new URL(`../${budget.spa.dir}/`, import.meta.url));
    const readBytes = (p) => readFileSync(`${root}${p.replace(/^\/+/, "")}`);
    const spa = spaInitialGzip(readBytes("index.html").toString("utf8"), readBytes);
    problems.push(...checkSpa(spa, budget.spa));
    spaLine = `; SPA initial JS ${spa.gzipBytes} bytes gzipped in ${spa.files.length} files (NFR-3 limit ${budget.spa.maxGzipBytes})`;
  }
  if (problems.length) {
    console.error(`${app} bundle check failed:\n- ${problems.join("\n- ")}`);
    process.exit(1);
  }
  const note = planNote(size, budget);
  if (note) console.warn(`${app} bundle note: ${note}`);
  console.log(
    `${app} bundle ok: ${size} bytes (limit ${budget.maxBytes}), startup ${startupMs.toFixed(1)} ms fastest of 7, start-up work included (limit ${budget.maxStartupMs}), no forbidden modules${spaLine}`,
  );
}
