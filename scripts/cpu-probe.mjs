// The local first-request probe (CPU warm-up task (b)4, 2026-11-01; docs/runs/cpu-warmup.md). ADVISORY: never part of CI's pass/fail.
//
// Why: the Free plan stops an invocation at 10 ms CPU, and on staging the first request each route gets in a fresh isolate costs most (V8 compiles the
// route's code lazily, its inline caches start cold, the router's regexes compile), inside the metered request. This probe reproduces that locally:
//   1. a seed process loads the REAL minified bundles (the four admin Workers and jobs) into one Node process, with D1 stood in by `node:sqlite` (every
//      migration plus the seed), signs a made-up Owner in through the API (invite, enrol, TOTP), and makes the sample data through the API (the e2e
//      sample set, apps/admin/e2e/sample-data.ts, plus drafts, proformas, payment links and webhook events for the hot routes);
//   2. for each hot route, N fresh processes each copy that database, load ONE Worker bundle, let its start-up finish, then time the route's FIRST call and
//      a few later calls. A time is wall time minus the time spent inside SQLite (D1 runs outside the Worker's CPU) and includes `waitUntil` work (it counts
//      on Workers). Node is not workerd: staging read about x2.3 to x3.4 the local figure (the M6.2 CPU diagnosis), so the target is <= 2.5 ms locally.
// Forwarded rows are timed in the Worker that answers them and, separately, in the front with a target that answers at once (the gate adds the two).
//
//   node scripts/cpu-probe.mjs [--runs 5] [--later 4] [--only <case,...>] [--build] [--json <file>] [--profile <dir>]
// Build first (or pass --build): `pnpm --filter @techaust/admin exec vite build` and `pnpm --filter @techaust/jobs build`. Run it through
// `bash tools/heavy.sh --log cpu-probe node scripts/cpu-probe.mjs` (it spawns about 100 processes). Made-up data only (@example.test, "(sample)").
import { execFileSync, spawnSync } from "node:child_process";
import { argon2Sync, createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { parseJsonc } from "./check-worker-config.mjs";
import {
  d1Over,
  dbClock,
  installWorkersStandIns,
  queueStub,
  r2In,
  rateLimitStub,
  refuseNetwork,
  underGlobalScopeRules,
} from "./cpu-probe-runtime.mjs";
import { createInviteStatements } from "./create-invite-sql.mjs";

const here = fileURLToPath(import.meta.url);
const root = resolve(here, "..", "..");
const at = (p) => join(root, p);

export const BUNDLES = {
  front: "apps/admin/dist/techaust_platform_admin",
  api: "apps/admin/dist/techaust_platform_admin_api",
  finance: "apps/admin/dist/techaust_platform_admin_finance",
  // The fourth admin Worker (2026-11-03, brief D.6): invoices and notes, statements, reports, approvals, the dashboard, `BillingJobs` and `GatewayAdvance`.
  invoices: "apps/admin/dist/techaust_platform_admin_invoices",
  jobs: "apps/jobs/dist",
  // M7.5 L20: the portal Worker (`pnpm --filter @techaust/portal exec vite build`).
  portal: "apps/portal/dist/techaust_platform_portal",
};
/** The portal's own origin (its CSRF check wants it on unsafe requests). */
const PORTAL_ORIGIN = "http://localhost:5174";
const ORIGIN = "http://localhost:5173";
/** M7.3 report cases: an IST day `days` from today (ISO), and this IST day's FY token (`2627`). */
const isoDay = (days) => new Date(Date.now() + 19_800_000 + days * 86_400_000).toISOString().slice(0, 10);
const fyToken = () => {
  const [y, mo] = isoDay(0).split("-").map(Number);
  const s = mo >= 4 ? y : y - 1;
  return `${String(s % 100).padStart(2, "0")}${String((s + 1) % 100).padStart(2, "0")}`;
};
const TEST_KEY = (n) => Buffer.alloc(32, n).toString("base64");
/** Made-up secret values (the admin tests' own), never a real one. */
const madeUp = (...words) => [...words, "made", "up"].join("-");
const SECRETS = {
  PASSWORD_PEPPER: TEST_KEY(1),
  SALT_PEPPER: TEST_KEY(2),
  TOTP_ENC_KEY: TEST_KEY(3),
  SESSION_HMAC_KEY: TEST_KEY(4),
  // Built at run time from words, so no secret-looking literal sits in the source (CI's secret scan reads every commit).
  TURNSTILE_SECRET: madeUp("probe", "turnstile"),
  RAZORPAY_KEY_ID: ["rzp", "test", "PROBE"].join("_"),
  RAZORPAY_KEY_SECRET: madeUp("probe", "razorpay"),
  RAZORPAY_WEBHOOK_SECRET: madeUp("probe", "webhook"),
  SES_ACCESS_KEY_ID: madeUp("probe", "ses", "id"),
  SES_SECRET_ACCESS_KEY: madeUp("probe", "ses"),
  // M6.4: a made-up PayPal webhook id (letters and digits: an identifier, not a credential).
  PAYPAL_WEBHOOK_ID: "PROBEPAYPALWEBHOOK01",
  // M7.5 L20: the portal's key pepper (base64 of 32 bytes, as the real one).
  PORTAL_KEY_PEPPER: TEST_KEY(5),
};
/** M6.4: the local simulator's certificate URL (the hook accepts it while ENVIRONMENT is "local"; the case process answers it in-process). */
const PROBE_CERT_URL = "http://localhost:8799/__paypal-test-cert";
/** The case process's one PayPal test signer (made on the first call of the PayPal hook case). */
let probeSigner = null;

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Inside a child process: the Workers, their env and the timer.

const pending = [];
const ctx = () => ({
  waitUntil(p) {
    pending.push(Promise.resolve(p).catch(() => {}));
  },
  passThroughOnException() {},
  props: {},
});
async function drain() {
  while (pending.length) await pending.shift();
}

function configOf(worker) {
  if (worker === "jobs") return parseJsonc(readFileSync(at("apps/jobs/wrangler.jsonc"), "utf8"));
  return JSON.parse(readFileSync(at(`${BUNDLES[worker]}/wrangler.json`), "utf8"));
}

/** A Worker's env from its own config's top level (the local scope): vars, the stood-in bindings, made-up secrets; `services` fills the service bindings. */
function envOf(worker, shared, services = {}) {
  const c = configOf(worker);
  const env = { ...(c.vars ?? {}) };
  for (const name of c.secrets?.required ?? []) env[name] = SECRETS[name] ?? "probe-secret";
  if (worker === "jobs") env.RAZORPAY_WEBHOOK_SECRET = SECRETS.RAZORPAY_WEBHOOK_SECRET;
  if (worker === "jobs") env.PAYPAL_WEBHOOK_ID = SECRETS.PAYPAL_WEBHOOK_ID;
  for (const d of c.d1_databases ?? []) env[d.binding] = shared.db;
  for (const b of c.r2_buckets ?? []) env[b.binding] = shared.r2(b.binding);
  for (const q of c.queues?.producers ?? []) env[q.binding] = queueStub();
  for (const r of c.ratelimits ?? []) env[r.name] = rateLimitStub();
  for (const s of c.services ?? [])
    env[s.binding] = services[s.binding] ?? { fetch: async () => new Response("no", { status: 502 }) };
  return env;
}

/**
 * Node's OWN lazy start-up, paid before the bundle loads: its fetch classes (Request, Response, Headers and body reading initialise on first use, about 20 ms;
 * see scripts/cold-start.mjs), WebCrypto and the URL parser. workerd has these natively, so they are not the Worker's cost. Nothing of the bundle runs here.
 */
async function warmNode() {
  const req = new Request("http://localhost/x?y=1", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: "a=b" },
    body: JSON.stringify({ a: 1 }),
  });
  await req.clone().json();
  await req.arrayBuffer();
  const res = new Response(JSON.stringify({ ok: true }), {
    status: 201,
    headers: { "Set-Cookie": "a=b; Path=/" },
  });
  res.headers.getSetCookie();
  await res.clone().text();
  await new Response(new Response("x").body).text();
  await new Response(new Uint8Array([1, 2])).arrayBuffer();
  const key = await crypto.subtle.importKey(
    "raw",
    new Uint8Array(32),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
  await crypto.subtle.sign("HMAC", key, new Uint8Array(8));
  await crypto.subtle.digest("SHA-256", new Uint8Array(8));
  const aes = await crypto.subtle.importKey("raw", new Uint8Array(32), "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
  await crypto.subtle.encrypt({ name: "AES-GCM", iv: new Uint8Array(12) }, aes, new Uint8Array(8));
  crypto.getRandomValues(new Uint8Array(8));
  new URL("http://localhost/a/b?c=d").searchParams.get("c");
  new TextDecoder().decode(new TextEncoder().encode("x"));
  // Node's fetch classes are JavaScript (undici), workerd's are native: a throwaway Hono app (its OWN copy from node_modules, so none of the bundle's
  // functions are compiled by it) drives the Headers, Request and Response paths a Hono answer takes, so their first-use cost isn't charged to the Worker.
  const { Hono } = await import(pathToFileURL(adminRequire.resolve("hono/tiny")).href);
  const { secureHeaders } = await import(pathToFileURL(adminRequire.resolve("hono/secure-headers")).href);
  const app = new Hono().basePath("/api");
  app.use(secureHeaders({ strictTransportSecurity: "max-age=1", permissionsPolicy: { camera: [] } }));
  app.use(async (c, next) => {
    c.req.header("cookie");
    c.req.header("origin");
    await next();
    c.header("Cache-Control", "no-store");
  });
  app.get("/a/:id", (c) => c.json({ id: c.req.param("id"), list: [1, 2] }));
  app.post("/a/:id", async (c) => {
    const body = await c.req.json();
    c.header("Set-Cookie", "x=y; Path=/; HttpOnly");
    return c.json({ body }, 201);
  });
  app.notFound((c) => c.json({ error: "nf" }, 404));
  for (let i = 0; i < 3; i++) {
    for (const r of [
      new Request("http://localhost/api/a/1", { headers: { Cookie: "a=b", Origin: "http://localhost" } }),
      new Request("http://localhost/api/a/2", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Content-Length": "7", Origin: "http://localhost" },
        body: '{"a":1}',
      }),
      new Request("http://localhost/api/none"),
    ]) {
      const res = await app.fetch(r, {}, { waitUntil() {}, passThroughOnException() {} });
      res.headers.getSetCookie();
      await res.text();
    }
  }
}
const adminRequire = createRequire(at("apps/admin/package.json"));

let nodeWarm;
async function loadWorker(worker) {
  installWorkersStandIns();
  nodeWarm ??= warmNode();
  await nodeWarm;
  const file = worker === "jobs" ? at("apps/jobs/dist/index.js") : at(`${BUNDLES[worker]}/index.js`);
  if (!existsSync(file)) throw new Error(`cpu-probe: ${file} is missing; build first (or pass --build)`);
  // The import and the start-up's own async work (key imports, warm-ups) under workerd's global-scope rules, as an isolate runs them before its first request.
  return underGlobalScopeRules(() => import(pathToFileURL(file).href));
}

function sharedOf(dir) {
  const db = d1Over(join(dir, "probe.db"));
  const buckets = new Map();
  return {
    db,
    r2: (name) => {
      if (!buckets.has(name)) buckets.set(name, r2In(join(dir, "r2", name)));
      return buckets.get(name);
    },
  };
}

const quietConsole = () => {
  const keep = { log: console.log, error: console.error };
  console.log = () => {};
  console.warn = () => {};
  console.error = () => {};
  console.info = () => {};
  return keep;
};

function requestOf(path, { method, body, cookie, headers = {}, origin = ORIGIN } = {}) {
  const h = { Origin: origin, ...headers };
  if (cookie) h.Cookie = cookie;
  let payload;
  if (body !== undefined) {
    payload = typeof body === "string" ? body : JSON.stringify(body);
    h["Content-Type"] ??= "application/json";
    h["Content-Length"] = String(Buffer.byteLength(payload));
  }
  return new Request(`${origin}/api/v1${path}`, {
    method: method ?? (body === undefined ? "GET" : "POST"),
    headers: h,
    body: payload,
  });
}

/** One timed call: wall time minus SQLite time, through the answer's body and every waitUntil. */
async function timed(run) {
  dbClock.ms = 0;
  dbClock.statements = 0;
  const t0 = performance.now();
  const out = await run();
  let status = 0;
  let text = "";
  if (out instanceof Response) {
    status = out.status;
    text = await out.text();
  } else {
    status = 200;
    text = JSON.stringify(out ?? null);
  }
  await drain();
  const wall = performance.now() - t0;
  return { ms: wall - dbClock.ms, wall, dbMs: dbClock.ms, statements: dbClock.statements, status, text };
}

// ---- the seed (one process, every Worker) -------------------------------------------------------------------------------------------------------------

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function base32(s) {
  let bits = "";
  for (const c of s.replace(/=+$/, "")) bits += B32.indexOf(c).toString(2).padStart(5, "0");
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => Number.parseInt(b, 2)));
}
export function totpAt(secret, step) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", secret).update(counter).digest();
  const o = h[h.length - 1] & 0x0f;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
const step = () => Math.floor(Date.now() / 30_000);
const clientHash = (password, salt, p) =>
  argon2Sync("argon2id", {
    message: password.normalize("NFKC"),
    nonce: Buffer.from(salt, "base64url"),
    parallelism: p.p,
    passes: p.t,
    memory: p.m,
    tagLength: 32,
  }).toString("base64url");
const cookiePair = (setCookies, name) =>
  setCookies.find((c) => c.startsWith(`${name}=`))?.split(";")[0] ?? null;
const istToday = () => new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);

/** A Razorpay `payment_link.paid` event for a stub link (the simulator's ids carry the amount and our reference; worker/gateway/config.ts). */
export function paidEvent(checkoutId, amount) {
  const ref = checkoutId.replaceAll("-", "");
  return JSON.stringify({
    entity: "event",
    event: "payment_link.paid",
    created_at: Math.floor(Date.now() / 1000),
    payload: {
      payment_link: {
        entity: {
          id: `plink_A${amount}R${ref}`,
          amount,
          currency: "INR",
          status: "paid",
          reference_id: checkoutId,
        },
      },
      payment: {
        entity: { id: `pay_A${amount}R${ref}`, amount, currency: "INR", method: "upi", status: "captured" },
      },
    },
  });
}
const signed = (body) => createHmac("sha256", SECRETS.RAZORPAY_WEBHOOK_SECRET).update(body).digest("hex");

async function seed(dir, extra) {
  const keep = quietConsole();
  const shared = sharedOf(dir);
  const raw = shared.db.sqlite;
  for (const f of readdirSync(at("packages/db/migrations"))
    .filter((n) => /^\d{4}_.*\.sql$/.test(n))
    .sort())
    raw.exec(readFileSync(at(`packages/db/migrations/${f}`), "utf8"));
  raw.exec(readFileSync(join(dir, "seed.sql"), "utf8"));

  // One at a time: each load swaps the globals for workerd's global-scope rules and puts them back.
  const front = await loadWorker("front");
  const api = await loadWorker("api");
  const finance = await loadWorker("finance");
  const invoices = await loadWorker("invoices");
  const jobs = await loadWorker("jobs");
  const apiEnv = envOf("api", shared);
  const invoicesEnv = envOf("invoices", shared);
  // The fourth admin Worker (brief D.6): finance reaches the invoices Worker's `GatewayAdvance` only for the Owner's "Try again" (ADMIN_ADVANCE), as an RPC.
  const financeEnv = envOf("finance", shared, {
    ADMIN_ADVANCE: {
      issueGatewayAdvance: (args) =>
        new invoices.GatewayAdvance(ctx(), invoicesEnv).issueGatewayAdvance(args),
    },
  });
  const frontEnv = envOf("front", shared, {
    ADMIN_API: { fetch: (r) => api.default.fetch(r, apiEnv, ctx()) },
    ADMIN_FINANCE: { fetch: (r) => finance.default.fetch(r, financeEnv, ctx()) },
    ADMIN_INVOICES: { fetch: (r) => invoices.default.fetch(r, invoicesEnv, ctx()) },
  });
  const jobsEnv = envOf("jobs", shared);
  const via = async (path, init) => {
    const res = await front.default.fetch(requestOf(path, init), frontEnv, ctx());
    await drain();
    const text = await res.text();
    let data = {};
    try {
      data = JSON.parse(text);
    } catch {}
    return { status: res.status, data, cookies: res.headers.getSetCookie() };
  };
  const must = (what, r, ok = [200, 201]) => {
    if (!ok.includes(r.status))
      throw new Error(`cpu-probe seed: ${what} answered ${r.status} ${JSON.stringify(r.data).slice(0, 300)}`);
    return r.data;
  };

  // A made-up Owner, enrolled exactly as the enrolment screen does it.
  const email = `probe-${Date.now().toString(36)}@example.test`;
  const password = randomBytes(18).toString("base64url");
  const token = randomBytes(32).toString("base64url");
  const now = Date.now();
  raw.exec(
    createInviteStatements({
      email,
      role: "owner",
      tokenHash: createHash("sha256").update(token).digest("hex"),
      now,
      expiresAt: now + 3_600_000,
      auditId: randomUUID(),
    }).join("\n"),
  );
  const start = must("invite/start", await via("/auth/invite/start", { body: { token } }));
  const finish = must(
    "invite/finish",
    await via("/auth/invite/finish", {
      body: {
        token,
        clientHash: clientHash(password, start.salt, start.params),
        name: "Probe Owner (sample)",
      },
    }),
  );
  const secret = base32(finish.secret);
  const done = await via("/auth/invite/totp", {
    body: { challenge: finish.challenge, code: totpAt(secret, step()) },
  });
  must("invite/totp", done);
  const session = cookiePair(done.cookies, "__Host-ta_admin");
  const device = cookiePair(done.cookies, "__Host-ta_device");
  const cookie = [session, device].filter(Boolean).join("; ");
  const call = async (path, init = {}) => {
    const r = await via(path, {
      method: init.method,
      cookie,
      ...(init.raw !== undefined
        ? {
            body: Buffer.from(init.raw).toString("latin1"),
            headers: { "Content-Type": "application/octet-stream" },
          }
        : init.body === undefined
          ? {}
          : { body: init.body }),
    });
    return { status: r.status, data: r.data };
  };
  // The raw signature upload needs bytes, not text: send it as a Uint8Array body.
  const callRaw = async (path, init = {}) => {
    if (init.raw === undefined) return call(path, init);
    const req = new Request(`${ORIGIN}/api/v1${path}`, {
      method: init.method ?? "PUT",
      headers: {
        Origin: ORIGIN,
        Cookie: cookie,
        "Content-Type": "application/octet-stream",
        "Content-Length": String(init.raw.byteLength),
      },
      body: init.raw,
    });
    const res = await front.default.fetch(req, frontEnv, ctx());
    await drain();
    return { status: res.status, data: await res.json().catch(() => ({})) };
  };

  // Leads for the list (made up).
  for (let i = 1; i <= 12; i++)
    must(
      "POST /leads",
      await call("/leads", {
        body: {
          name: `Sample Lead ${i} (probe)`,
          email: `sample-lead-${i}@example.test`,
          company: `Sample Company ${i} (probe)`,
          country: "IN",
          message: "A made-up enquiry for the local CPU probe. Not a real lead.",
        },
      }),
    );
  // Two bells for the made-up Owner (one read), so the notifications list has rows to shape (the warm fixture's list must not be empty; early check 2).
  const owner = raw.prepare("SELECT id FROM staff_users WHERE email = ?").get(email).id;
  const bells = raw
    .prepare("SELECT id, contact_name AS name FROM leads ORDER BY created_at, id LIMIT 2")
    .all();
  for (const [i, l] of bells.entries()) {
    raw
      .prepare(
        "INSERT INTO notifications (id, user_id, kind, entity_type, entity_id, title, link, read_at, created_at) VALUES (?, ?, 'lead.new', 'lead', ?, ?, ?, ?, ?)",
      )
      .run(randomUUID(), owner, l.id, `New lead: ${l.name}`, `/leads/${l.id}`, i === 0 ? null : now, now + i);
  }

  // The e2e sample set (settings, signature, bank accounts, two clients, a project, time, a care plan, five invoice-family documents).
  const made = [];
  const { sampleData } = await import(pathToFileURL(at("apps/admin/e2e/sample-data.ts")).href);
  await sampleData({
    d1: (sql) => raw.exec(sql),
    secret,
    email,
    call: async (path, init) => {
      const r = await callRaw(path, init);
      if (path === "/invoices" && init?.body && r.status === 201) made.push(r.data.id);
      return r;
    },
  });
  // One made-up pending discount request on the first sample document, so the approval queue's default list has a row to shape (early check 2).
  const asked = raw.prepare("SELECT id, content_sha256 FROM documents ORDER BY created_at, id LIMIT 1").get();
  raw
    .prepare(
      "INSERT INTO approvals (id, kind, document_id, requested_by, reason, content_sha256, created_at) VALUES (?, 'discount', ?, ?, ?, ?, ?)",
    )
    .run(
      randomUUID(),
      asked.id,
      owner,
      "A made-up request for the local CPU probe.",
      asked.content_sha256,
      Date.now(),
    );
  const inr = raw.prepare("SELECT id FROM clients WHERE code = 'X0001'").get().id;
  raw
    .prepare("UPDATE contacts SET portal_access = 1, can_see_finance = 1, is_billing = 1 WHERE client_id = ?")
    .run(inr);
  const cat = must("GET /catalogue", await call("/catalogue"));
  const services = cat.items
    .filter((i) => i.active !== false && i.priceInrMinor && i.priceUsdMinor)
    .slice(0, 2)
    .map((i) => ({ catalogueItemId: i.id }));
  const draft = async (kind) =>
    must(
      "POST /invoices",
      await call("/invoices", { body: { clientId: inr, services, ...(kind ? { kind } : {}) } }),
    ).id;
  const read = async (id) => must(`GET /invoices/${id}`, await call(`/invoices/${id}`));
  const issueBody = async (id) => {
    const d = await read(id);
    return { expectedUpdatedAt: d.updatedAt, expectedContentSha256: d.contentSha256 };
  };
  const issue = async (id) =>
    must(`issue ${id}`, await call(`/invoices/${id}/issue`, { body: await issueBody(id) }));
  const n = extra + 1;

  const issueDrafts = [];
  for (let i = 0; i < n; i++) {
    const id = await draft();
    issueDrafts.push({ id, body: await issueBody(id) });
  }
  const patchDrafts = [];
  for (let i = 0; i < n; i++) {
    const id = await draft();
    const d = await read(id);
    const lines = (d.lines ?? []).map((l) => {
      const o = {};
      for (const k of [
        "id",
        "catalogueItemId",
        "description",
        "detail",
        "sac",
        "gstRateBp",
        "qtyMilli",
        "unit",
        "rateMinor",
        "discount",
      ])
        if (l[k] !== undefined) o[k] = l[k];
      return o;
    });
    if (lines[0]) lines[0].qtyMilli = 2000;
    const body = { expectedUpdatedAt: d.updatedAt, fields: { serviceCompletedOn: istToday() }, lines };
    patchDrafts.push({ id, body });
  }
  const proformas = [];
  for (let i = 0; i < n; i++) {
    const id = await draft("proforma");
    await issue(id);
    const updatedAt = raw.prepare("SELECT updated_at FROM documents WHERE id = ?").get(id).updated_at;
    proformas.push({
      id,
      body: {
        expectedProformaUpdatedAt: updatedAt,
        amountMinor: 59_000,
        receivedOn: istToday(),
        reference: `UTR PROBE ${i + 1}`,
      },
    });
  }
  // Issued invoices with a staff payment link each, and the webhook event the jobs hook stores for its payment (signed with the made-up secret).
  const events = [];
  let hookTemplate = null;
  for (let i = 0; i < n; i++) {
    const id = await draft();
    await issue(id);
    const doc = raw.prepare("SELECT updated_at, total_minor FROM documents WHERE id = ?").get(id);
    const link = must(
      "payment-link",
      await call(`/invoices/${id}/payment-link`, {
        body: { amountMinor: doc.total_minor, expectedUpdatedAt: doc.updated_at },
      }),
    );
    const body = paidEvent(link.checkoutId, doc.total_minor);
    const eventId = `evt_PROBESEED${String(i).padStart(5, "0")}`;
    const res = await jobs.default.fetch(
      new Request("http://localhost:8787/razorpay", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Razorpay-Signature": signed(body),
          "X-Razorpay-Event-Id": eventId,
        },
        body,
      }),
      jobsEnv,
      ctx(),
    );
    await drain();
    if (res.status !== 200)
      throw new Error(`cpu-probe seed: the hook answered ${res.status} ${await res.text()}`);
    events.push(raw.prepare("SELECT id FROM webhook_events WHERE event_id = ?").get(eventId).id);
    if (i === 0) hookTemplate = { checkoutId: link.checkoutId, amount: doc.total_minor };
  }
  // The fourth admin Worker (brief D.6–D.7): proformas paid online through a staff payment link, each left pending for its automatic tax invoice (the
  // Razorpay event processed by the finance Worker's own `GatewayEvents.processEvent`, which queues `gateway.advance`), for the invoices Worker's
  // `GatewayAdvance.issueGatewayAdvance`; and an open `dead_letter` review item on each (the jobs dead-letter path's row), for the Owner's "Try again". Each
  // proforma is for its own made-up copy of the INR sample client (a client makes at most LINKS_PER_CLIENT_HOUR links an hour).
  const gatewayEvents = new finance.GatewayEvents(ctx(), financeEnv);
  const clientCols = raw
    .prepare("SELECT name FROM pragma_table_info('clients') WHERE name NOT IN ('id', 'code')")
    .all()
    .map((c) => c.name)
    .join(", ");
  const contactCols = raw
    .prepare("SELECT name FROM pragma_table_info('contacts') WHERE name NOT IN ('id', 'client_id', 'email')")
    .all()
    .map((c) => c.name)
    .join(", ");
  const advances = [];
  const reviews = [];
  for (let i = 0; i < n; i++) {
    const clientId = randomUUID();
    raw
      .prepare(
        `INSERT INTO clients (id, code, ${clientCols}) SELECT ?, ?, ${clientCols} FROM clients WHERE id = ?`,
      )
      .run(clientId, `C-PROBEADV${i + 1}`, inr);
    raw
      .prepare(
        `INSERT INTO contacts (id, client_id, email, ${contactCols}) SELECT ?, ?, ?, ${contactCols} FROM contacts WHERE client_id = ? AND is_billing = 1 LIMIT 1`,
      )
      .run(randomUUID(), clientId, `advance${i + 1}@example.test`, inr);
    const id = must(
      "POST /invoices (proforma)",
      await call("/invoices", { body: { clientId, services, kind: "proforma" } }),
    ).id;
    await issue(id);
    const doc = raw.prepare("SELECT updated_at, total_minor FROM documents WHERE id = ?").get(id);
    const link = must(
      "payment-link (proforma)",
      await call(`/invoices/${id}/payment-link`, {
        body: { amountMinor: doc.total_minor, expectedUpdatedAt: doc.updated_at },
      }),
    );
    const body = paidEvent(link.checkoutId, doc.total_minor);
    const eventId = `evt_PROBEADV${String(i).padStart(6, "0")}`;
    const res = await jobs.default.fetch(
      new Request("http://localhost:8787/razorpay", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Razorpay-Signature": signed(body),
          "X-Razorpay-Event-Id": eventId,
        },
        body,
      }),
      jobsEnv,
      ctx(),
    );
    await drain();
    if (res.status !== 200)
      throw new Error(`cpu-probe seed: the hook answered ${res.status} ${await res.text()}`);
    const eventRow = raw.prepare("SELECT id FROM webhook_events WHERE event_id = ?").get(eventId).id;
    const processed = await gatewayEvents.processEvent({ eventId: eventRow });
    await drain();
    if (processed.result !== "processed")
      throw new Error(`cpu-probe seed: the proforma's event answered ${JSON.stringify(processed)}`);
    const payment = raw
      .prepare("SELECT id FROM payments WHERE checkout_id = ? AND status = 'pending_verification'")
      .get(link.checkoutId);
    if (!payment) throw new Error("cpu-probe seed: the proforma's payment is not pending its tax invoice");
    advances.push(payment.id);
    const reviewId = randomUUID();
    raw
      .prepare(
        `INSERT INTO review_items (id, source, provider, kind, status, payment_id, document_id, client_id, amount_minor, currency, created_at)
         SELECT ?, 'dlq', p.provider, 'dead_letter', 'open', p.id, ?, p.client_id, p.amount_minor, p.currency, ? FROM payments p WHERE p.id = ?`,
      )
      .run(reviewId, id, Date.now(), payment.id);
    reviews.push(reviewId);
    // The online-payment bell processEvent rang for this payment is taken out again (a made-up seed row): the notification list's fixture keeps the two lead
    // bells it is written from, never a row with a Razorpay-shaped payment id, which the fixtures' secret-shape scan (warm-fixtures.test.ts) reads as base64.
    raw.prepare("DELETE FROM notifications WHERE entity_type = 'payment' AND entity_id = ?").run(payment.id);
  }
  // M6.4: PayPal orders of issued USD export invoices of an overseas client (made through the finance Worker's own `PortalPayments.createLink`, the stub
  // transport answering), for the return's capture RPC (EMAILED links: the public return answers only for those, early check 2 finding 6), the PayPal
  // event, the sweep's refresh and a new order (L31: the RPC entrypoints' start-up dry run, warm-rpc.ts).
  // One made-up overseas client per order (a client makes at most LINKS_PER_CLIENT_HOUR links an hour).
  let ppNo = 0;
  const ppClientOf = () => {
    ppNo++;
    const clientId = randomUUID();
    const contactId = randomUUID();
    raw
      .prepare(
        `INSERT INTO clients (id, code, legal_name, display_name, type, country, gst_status, currency, updated_at)
         VALUES (?, ?, 'Probe Overseas (sample)', 'Probe Overseas (sample)', 'business', 'US', 'overseas', 'USD', 5000)`,
      )
      .run(clientId, `C-PROBEPP${ppNo}`);
    raw
      .prepare(
        "INSERT INTO contacts (id, client_id, name, email, portal_access, can_see_finance) VALUES (?, ?, 'Probe Payer', ?, 1, 1)",
      )
      .run(contactId, clientId, `payer${ppNo}@example.test`);
    return { clientId, contactId, email: `payer${ppNo}@example.test` };
  };
  const portalPay = new finance.PortalPayments(ctx(), financeEnv);
  const ppDoc = (clientId) => {
    const docId = randomUUID().replace(/^(.{14})./, "$17");
    ppNo++;
    raw
      .prepare(
        `INSERT INTO documents (id, type, status, client_id, currency, series, fy, number, number_display, frozen_at, issue_date, due_date, subtotal_minor, taxable_minor, total_minor, balance_minor, content_sha256, updated_at)
         VALUES (?, 'export_invoice', 'issued', ?, 'USD', 'probe-pp', '9999', ?, ?, 1000, ?, ?, 50000, 50000, 50000, 50000, ?, 7000)`,
      )
      .run(docId, clientId, ppNo, `PP/${ppNo}`, istToday(), istToday(), "h".repeat(64));
    return docId;
  };
  /** A PayPal order of a new document of a new client: through an emailed link's token (`emailed`, the public return's) or the signed-in contact. */
  const ppOrder = async (emailed) => {
    const k = ppClientOf();
    const docId = ppDoc(k.clientId);
    let tokenHash = null;
    if (emailed) {
      tokenHash = createHash("sha256").update(randomBytes(32)).digest("hex");
      raw
        .prepare(
          "INSERT INTO doc_access_tokens (token_hash, document_id, purpose, expires_at, contact_id, client_id, email) VALUES (?, ?, 'view_pay', ?, ?, ?, ?)",
        )
        .run(tokenHash, docId, Date.now() + 86_400_000, k.contactId, k.clientId, k.email);
    }
    const link = await portalPay.createLink({
      provider: "paypal",
      clientId: k.clientId,
      contactId: emailed ? null : k.contactId,
      tokenHash,
      documentId: docId,
      amountMinor: 50_000,
      returnTo: emailed ? "pay_return" : "invoice",
    });
    await drain();
    if (!link.ok) throw new Error(`cpu-probe seed: PayPal createLink answered ${JSON.stringify(link)}`);
    const token = new URL(link.url).searchParams.get("token");
    const row = raw
      .prepare("SELECT id FROM checkout_sessions WHERE provider = 'paypal' AND provider_link_id = ?")
      .get(token);
    return { checkoutId: row.id, token, documentId: docId };
  };
  const paypal = [];
  const paypalEvents = [];
  const paypalRefresh = [];
  const paypalLinks = [];
  for (let i = 0; i < n; i++) {
    const o = await ppOrder(true);
    paypal.push({ checkoutId: o.checkoutId, token: o.token });
    // The stored event the jobs hook would have written for this order's capture (whitelisted facts only, core `payPalEventFacts`).
    const e = await ppOrder(false);
    const eventRow = randomUUID().replace(/^(.{14})./, "$17");
    raw
      .prepare(
        "INSERT INTO webhook_events (id, provider, event_id, event_type, received_at, status, attempts, facts) VALUES (?, 'paypal', ?, 'PAYMENT.CAPTURE.COMPLETED', ?, 'received', 0, ?)",
      )
      .run(
        eventRow,
        `WH-PROBE${String(i).padStart(4, "0")}${Date.now()}`,
        Date.now(),
        JSON.stringify({
          event: "PAYMENT.CAPTURE.COMPLETED",
          linkId: e.token,
          paymentId: `C${e.token}`,
          checkoutId: e.checkoutId,
        }),
      );
    paypalEvents.push(eventRow);
    paypalRefresh.push((await ppOrder(false)).checkoutId);
    const k = ppClientOf();
    paypalLinks.push({
      provider: "paypal",
      clientId: k.clientId,
      contactId: k.contactId,
      tokenHash: null,
      documentId: ppDoc(k.clientId),
      amountMinor: 50_000,
      returnTo: "invoice",
    });
  }
  // M7.5 L20: the portal. Links minted by the `portal:link` SQL: one used here for the session cookie, the rest kept for the link sign-in case (each is
  // single use). M7.5 L39: for a contact of the probe's own INR client (X0001, portal access and finance set above), whose issued invoices, offers and
  // receipts give Home and the invoices list rows to shape (the portal sample clients have none, so B2's first runs read empty lists); the start-up dry
  // run's fixture is captured from the same calls.
  const { linkStatements } = await import("./portal-sql.mjs");
  const portalContact = raw
    .prepare("SELECT id FROM contacts WHERE client_id = ? AND anonymised_at IS NULL ORDER BY id LIMIT 1")
    .get(inr);
  const mintLink = () => {
    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    for (const s of linkStatements({
      contactId: portalContact.id,
      tokenHash,
      now: Date.now(),
      auditId: randomUUID(),
    }))
      raw.exec(s);
    return token;
  };
  const portal = await loadWorker("portal");
  const portalEnv = envOf("portal", shared);
  const verified = await portal.default.fetch(
    requestOf("/auth/magic/verify", { body: { token: mintLink() }, origin: PORTAL_ORIGIN }),
    portalEnv,
    ctx(),
  );
  await drain();
  const portalCookie =
    verified.headers
      .getSetCookie()
      .find((c) => c.startsWith("__Host-ta_portal="))
      ?.split(";")[0] ?? null;
  await verified.text();
  if (!portalCookie)
    throw new Error(`cpu-probe: the portal sign-in answered ${verified.status} with no session`);
  const portalTokens = Array.from({ length: 8 }, mintLink);
  const salted = must("salt", await via("/auth/salt", { body: { email }, cookie: device }));
  const manifest = {
    email,
    password,
    loginHash: clientHash(password, salted.salt, salted.params),
    client: inr,
    secretHex: secret.toString("hex"),
    cookie,
    device,
    detail: made[0], // the tax invoice with its credit note and debit draft
    issueDrafts,
    patchDrafts,
    proformas,
    events,
    hookTemplate,
    paypal,
    paypalEvents,
    paypalRefresh,
    paypalLinks,
    advances,
    reviews,
    portalCookie,
    portalTokens,
  };
  writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifest, null, 2));
  keep.log(
    JSON.stringify({ seeded: true, documents: raw.prepare("SELECT COUNT(*) AS n FROM documents").get().n }),
  );
}

// ---- the cases ------------------------------------------------------------------------------------------------------------------------------------------

const answer = () => new Response('{"ok":true}', { headers: { "Content-Type": "application/json" } });
/** The front with targets that answer at once: the front's own share of a forwarded row. */
const FRONT_TARGETS = {
  ADMIN_API: { fetch: async () => answer() },
  ADMIN_FINANCE: { fetch: async () => answer() },
  ADMIN_INVOICES: { fetch: async () => answer() },
};
/**
 * The finance Worker's `ADMIN_ADVANCE` in its own cases: an answer at once (made up, `issued`), so a case times the finance Worker's share of "Try again"; the
 * invoices Worker's share is its own case (`rpc GatewayAdvance.issueGatewayAdvance`). The seed binds the real one.
 */
const FINANCE_TARGETS = {
  ADMIN_ADVANCE: { issueGatewayAdvance: async () => ({ result: "issued", number: "PROBE/1" }) },
};
/** The service-binding targets of a case's Worker (every other binding answers 502). */
const TARGETS = { front: FRONT_TARGETS, finance: FINANCE_TARGETS };

/** Each hot route: the Worker that answers it and the call for attempt `i` (0 = the first, then the later ones). */
export const CASES = {
  // The floor: the lightest route through the whole middleware chain (no session, one row).
  "GET /health": { worker: "front", call: () => ({ path: "/health" }) },
  "GET /auth/me": { worker: "front", call: (m) => ({ path: "/auth/me", cookie: m.cookie }) },
  "POST /auth/salt": {
    worker: "front",
    call: (m) => ({ path: "/auth/salt", body: { email: m.email }, cookie: m.device }),
  },
  "POST /auth/login": {
    worker: "front",
    call: (m) => ({
      path: "/auth/login",
      body: { email: m.email, clientHash: m.loginHash },
      cookie: m.device,
    }),
  },
  // Not in the start-up dry run (`warm: false`, fix round decision 1c): the session it starts needs random values, which global scope refuses, and each refusal
  // cost workerd about 12 ms of start-up (wrangler check startup, 2026-11-02); a wrong code would draw one too (its access row's id).
  "POST /auth/totp": { worker: "front", totp: true, warm: false },
  "fwd GET /invoices/:id": {
    worker: "front",
    call: (m) => ({ path: `/invoices/${m.detail}`, cookie: m.cookie }),
  },
  "fwd POST /invoices/:id/issue": {
    worker: "front",
    call: (m, i) => ({
      path: `/invoices/${m.issueDrafts[i].id}/issue`,
      cookie: m.cookie,
      body: m.issueDrafts[i].body,
    }),
  },
  "fwd GET /notifications": { worker: "front", call: (m) => ({ path: "/notifications", cookie: m.cookie }) },
  "fwd GET /leads": { worker: "front", call: (m) => ({ path: "/leads", cookie: m.cookie }) },
  "fwd GET /dashboard": { worker: "front", call: (m) => ({ path: "/dashboard", cookie: m.cookie }) },
  // The dry run sends a content hash that is not the draft's (`warmBody`, fix round decision 1c): the route reads, recomputes the invoice through the tax engine
  // and answers 409 `content_changed` before its first new id, so no random value is asked for at start-up. Only the reads before its first write are kept.
  "POST /invoices/:id/issue": {
    readsOnly: true,
    warmBody: (body) => ({ ...body, expectedContentSha256: "0".repeat(64) }),
    worker: "invoices",
    call: (m, i) => ({
      path: `/invoices/${m.issueDrafts[i].id}/issue`,
      cookie: m.cookie,
      body: m.issueDrafts[i].body,
    }),
  },
  "GET /invoices/:id": {
    worker: "invoices",
    call: (m) => ({ path: `/invoices/${m.detail}`, cookie: m.cookie }),
  },
  "GET /invoices/:id/payments": {
    worker: "finance",
    call: (m) => ({ path: `/invoices/${m.detail}/payments`, cookie: m.cookie }),
  },
  // In the start-up dry run since admin-10 F5 (NFR-3; first call 6.5 ms locally without it): its new ids (the audit row, the access row) come from the warm
  // request's counter (apps/admin/worker/context.ts `newId`), so it runs to its 200 with no refused operation. The invoices answer book keeps one row per
  // answer (ROWS_KEPT), so the draft it reads has one line: the dry run sends that first line only (a second id would be `line_unknown`).
  "PATCH /invoices/:id": {
    warmBody: (body) => ({ ...body, lines: body.lines.slice(0, 1) }),
    worker: "invoices",
    call: (m, i) => ({
      path: `/invoices/${m.patchDrafts[i].id}`,
      method: "PATCH",
      cookie: m.cookie,
      body: m.patchDrafts[i].body,
    }),
  },
  // In the start-up dry run since admin-10 F5 (first call 7.0 ms locally without it): the new invoice's, its lines', its receipt's, the audit row's and the
  // access row's ids come from the warm request's counter (`newId`), so it runs to its 201 on the made-up rows; the batch's writes are dropped.
  "POST /invoices/:id/advance-invoice": {
    worker: "invoices",
    call: (m, i) => ({
      path: `/invoices/${m.proformas[i].id}/advance-invoice`,
      cookie: m.cookie,
      body: m.proformas[i].body,
    }),
  },
  "GET /dashboard": { worker: "invoices", call: (m) => ({ path: "/dashboard", cookie: m.cookie }) },
  "GET /invoices": { worker: "invoices", call: (m) => ({ path: "/invoices", cookie: m.cookie }) },
  "GET /payments/review": {
    worker: "finance",
    call: (m) => ({ path: "/payments/review", cookie: m.cookie }),
  },
  // The fourth admin Worker (brief D.7): the Owner's "Try again" on an advance's dead letter. The finance Worker's share only: its ADMIN_ADVANCE answers at once
  // (FINANCE_TARGETS); the start-up dry run runs it against the made-up env's stub the same way.
  "POST /payments/review/:id/retry": {
    worker: "finance",
    call: (m, i) => ({ path: `/payments/review/${m.reviews[i]}/retry`, cookie: m.cookie, body: {} }),
  },
  "GET /approvals": { worker: "invoices", call: (m) => ({ path: "/approvals", cookie: m.cookie }) },
  "GET /notifications": { worker: "api", call: (m) => ({ path: "/notifications", cookie: m.cookie }) },
  "GET /settings": { worker: "api", call: (m) => ({ path: "/settings", cookie: m.cookie }) },
  "GET /clients": { worker: "api", call: (m) => ({ path: "/clients", cookie: m.cookie }) },
  "GET /clients/:id": { worker: "api", call: (m) => ({ path: `/clients/${m.client}`, cookie: m.cookie }) },
  "GET /leads": { worker: "api", call: (m) => ({ path: "/leads", cookie: m.cookie }) },
  // M7.3 (run file J): the report routes, the offer search and "All payments", timed for the first-run gate (local <= 2.5 ms). Those marked `warm: false` are
  // not in the start-up dry run (rare routes, under the gate with their schema warm-ups: warmRevenueReports, warmDeliveryReports, warmDocuments, and the router
  // warm-up); "All payments" is, as it was over the gate without.
  "GET /reports/revenue": {
    worker: "invoices",
    warm: false,
    call: (m) => ({ path: `/reports/revenue?fy=${fyToken()}`, cookie: m.cookie }),
  },
  "GET /reports/revenue?by=category": {
    worker: "invoices",
    warm: false,
    call: (m) => ({ path: `/reports/revenue?fy=${fyToken()}&by=category`, cookie: m.cookie }),
  },
  "GET /reports/revenue/clients": {
    worker: "invoices",
    warm: false,
    call: (m) => ({ path: `/reports/revenue/clients?fy=${fyToken()}&currency=INR`, cookie: m.cookie }),
  },
  "GET /reports/ageing": {
    worker: "invoices",
    warm: false,
    call: (m) => ({ path: "/reports/ageing", cookie: m.cookie }),
  },
  "GET /reports/pipeline": {
    worker: "api",
    warm: false,
    call: (m) => ({ path: `/reports/pipeline?from=${isoDay(-30)}&to=${isoDay(0)}`, cookie: m.cookie }),
  },
  // Not in the start-up dry run: workerd's start-up clock reads 0, so every month is after the current one there and C4 refuses it before any read; the care
  // loader's assembly is warmed on a made-up plan instead (warmDeliveryReports).
  "GET /reports/care-hours": {
    worker: "api",
    warm: false,
    call: (m) => ({ path: `/reports/care-hours?month=${isoDay(0).slice(0, 7)}`, cookie: m.cookie }),
  },
  "GET /documents?q=": {
    worker: "api",
    warm: false,
    call: (m) => ({ path: "/documents?q=a", cookie: m.cookie }),
  },
  // "All payments" (C8, a new statement): in the start-up dry run (B2: 3.5 ms first-run locally without it).
  "GET /payments": { worker: "finance", call: (m) => ({ path: "/payments", cookie: m.cookie }) },
  "rpc GatewayEvents.processEvent": { worker: "finance", rpc: true },
  // M7.5 L20: the portal's hot rows: health, the link sign-in (a fresh single-use link per attempt), and the signed-in reads.
  "portal GET /health": { worker: "portal", call: () => ({ path: "/health", origin: PORTAL_ORIGIN }) },
  // M7.5 L39: in the portal's start-up dry run too, with a made-up token of the right shape (the answer book holds the rows the captured use read and wrote).
  "portal POST /auth/magic/verify": {
    worker: "portal",
    warmBody: () => ({ token: "warm-up-link-token-not-a-real-one".padEnd(43, "0") }),
    call: (m, i) => ({
      path: "/auth/magic/verify",
      body: { token: m.portalTokens[i] },
      origin: PORTAL_ORIGIN,
    }),
  },
  "portal GET /me": {
    worker: "portal",
    call: (m) => ({ path: "/me", cookie: m.portalCookie, origin: PORTAL_ORIGIN }),
  },
  "portal GET /home": {
    worker: "portal",
    call: (m) => ({ path: "/home", cookie: m.portalCookie, origin: PORTAL_ORIGIN }),
  },
  "portal GET /invoices": {
    worker: "portal",
    call: (m) => ({ path: "/invoices", cookie: m.portalCookie, origin: PORTAL_ORIGIN }),
  },
  "jobs POST /razorpay": { worker: "jobs", hook: true },
  // M6.4: the PayPal return's capture RPC (the token, the claim, the capture and the confirmed batch) and the PayPal webhook (the certificate's first fetch
  // and import, CRC32, the RSA verify, two D1 statements, the send). L31 (early check 2 finding 4): the finance Worker's RPC entrypoints are dry-run at start-up
  // too (warm-rpc.ts); `warmRpc` names the call each case gives the answer book of apps/admin/worker/warm-fixtures/finance-rpc.ts.
  "rpc PortalPayments.capturePayPalReturn": {
    worker: "finance",
    rpc: "paypal",
    warmRpc: "capturePayPalReturn",
  },
  "rpc GatewayEvents.processEvent (PayPal)": {
    worker: "finance",
    rpc: "paypal-event",
    warmRpc: "processEvent",
  },
  "rpc GatewayEvents.refreshCheckout (PayPal)": {
    worker: "finance",
    rpc: "paypal-refresh",
    warmRpc: "refreshCheckout",
  },
  "rpc PortalPayments.createLink (PayPal)": { worker: "finance", rpc: "paypal-link", warmRpc: "createLink" },
  "jobs POST /paypal": { worker: "jobs", hook: "paypal" },
  // The fourth admin Worker (brief D.6–D.7): the automatic tax invoice of a proforma paid online, now the invoices Worker's `GatewayAdvance` (jobs'
  // `gateway.advance` and finance's "Try again" call it). Dry-run at start-up too (warm-advance.ts, the answer book apps/admin/worker/warm-fixtures/invoices-rpc.ts).
  "rpc GatewayAdvance.issueGatewayAdvance": {
    worker: "invoices",
    rpc: "advance",
    warmRpc: "issueGatewayAdvance",
  },
};

/** Signs in up to the TOTP challenge (salt, then login with the made-up password), untimed. */
async function challengeOf(mod, env, m) {
  const call = async (path, body) => {
    const res = await mod.default.fetch(requestOf(path, { body, cookie: m.device }), env, ctx());
    await drain();
    return { status: res.status, data: await res.json().catch(() => ({})) };
  };
  const salt = await call("/auth/salt", { email: m.email });
  const login = await call("/auth/login", {
    email: m.email,
    clientHash: clientHash(m.password, salt.data.salt, salt.data.params),
  });
  if (login.status !== 200)
    throw new Error(`cpu-probe: login answered ${login.status} ${JSON.stringify(login.data)}`);
  return login.data.challenge;
}

async function runCase(dir, name, later, givenChallenge) {
  const keep = quietConsole();
  const c = CASES[name];
  const m = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));
  const shared = sharedOf(dir);
  const mod = await loadWorker(c.worker);
  const env = envOf(c.worker, shared, TARGETS[c.worker] ?? {});
  const secret = Buffer.from(m.secretHex, "hex");
  const results = [];
  const attempts = c.totp ? Math.min(later, 2) + 1 : later + 1;
  for (let i = 0; i < attempts; i++) {
    let run;
    let a = null;
    if (c.totp) {
      // The first TOTP of the process uses the challenge made by another process (so nothing of the sign-in ran here before it); later ones sign in again.
      const challenge = i === 0 ? givenChallenge : await challengeOf(mod, env, m);
      a = { path: "/auth/totp", body: { challenge, code: totpAt(secret, step() - 1 + i) }, cookie: m.device };
    } else if (c.rpc === "paypal") {
      const entry = new mod.PortalPayments(ctx(), env);
      const p = m.paypal[i];
      run = () => entry.capturePayPalReturn({ checkoutId: p.checkoutId, token: p.token });
    } else if (c.rpc === "paypal-event") {
      const entry = new mod.GatewayEvents(ctx(), env);
      run = () => entry.processEvent({ eventId: m.paypalEvents[i] });
    } else if (c.rpc === "paypal-refresh") {
      const entry = new mod.GatewayEvents(ctx(), env);
      run = () => entry.refreshCheckout({ checkoutId: m.paypalRefresh[i] });
    } else if (c.rpc === "paypal-link") {
      const entry = new mod.PortalPayments(ctx(), env);
      run = () => entry.createLink(m.paypalLinks[i]);
    } else if (c.rpc === "advance") {
      const entry = new mod.GatewayAdvance(ctx(), env);
      run = () => entry.issueGatewayAdvance({ paymentId: m.advances[i] });
    } else if (c.rpc) {
      const entry = new mod.GatewayEvents(ctx(), env);
      run = () => entry.processEvent({ eventId: m.events[i] });
    } else if (c.hook === "paypal") {
      // The certificate is answered in-process (a stub of the global fetch: never a network call); one key pair per process, made outside the timing (the
      // hook caches the first certificate's key, so every later call is signed with the same key, as PayPal's are).
      if (!probeSigner) {
        const { testSigner } = await import("../apps/jobs/test/paypal-cert.ts");
        probeSigner = await testSigner(PROBE_CERT_URL);
        const realFetch = globalThis.fetch;
        const pem = probeSigner.pem;
        globalThis.fetch = async (input, init) =>
          String(input instanceof Request ? input.url : input) === PROBE_CERT_URL
            ? new Response(pem, { status: 200 })
            : realFetch(input, init);
      }
      const signer = probeSigner;
      const checkoutId = randomUUID().replace(/^(.{14})./, "$17");
      const body = JSON.stringify({
        id: `WH-PROBE${String(i).padStart(6, "0")}${Date.now()}`,
        event_type: "CHECKOUT.ORDER.APPROVED",
        create_time: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
        resource: {
          id: `PROBE${String(i).padStart(6, "0")}ORDER`,
          status: "APPROVED",
          purchase_units: [{ custom_id: checkoutId, amount: { currency_code: "USD", value: "500.00" } }],
        },
      });
      const headers = {
        "Content-Type": "application/json",
        ...(await signer.headers(body, SECRETS.PAYPAL_WEBHOOK_ID)),
      };
      run = () =>
        mod.default.fetch(
          new Request("http://localhost:8787/paypal", { method: "POST", headers, body }),
          env,
          ctx(),
        );
    } else if (c.hook) {
      const t = m.hookTemplate;
      const body = paidEvent(t.checkoutId, t.amount);
      const headers = {
        "Content-Type": "application/json",
        "X-Razorpay-Signature": signed(body),
        "X-Razorpay-Event-Id": `evt_PROBERUN${String(i).padStart(6, "0")}`,
      };
      run = () =>
        mod.default.fetch(
          new Request("http://localhost:8787/razorpay", { method: "POST", headers, body }),
          env,
          ctx(),
        );
    } else a = c.call(m, i);
    if (a) run = () => mod.default.fetch(requestOf(a.path, a), env, ctx());
    const profiling = i === 0 && process.env.CPU_PROBE_PROFILE;
    if (profiling) await profiler.start();
    // CPU_PROBE_CAPTURE=<file>: every D1 statement of the first call (SQL, parameters, up to 5 rows), to see what a route reads.
    if (i === 0 && process.env.CPU_PROBE_CAPTURE) dbClock.capture = [];
    // The RPC call's own arguments, for the RPC dry run's fixture (`warmRpc` cases).
    const rpcArgs =
      c.rpc === "paypal"
        ? { checkoutId: m.paypal[i].checkoutId, token: m.paypal[i].token }
        : c.rpc === "paypal-event"
          ? { eventId: m.paypalEvents[i] }
          : c.rpc === "paypal-refresh"
            ? { checkoutId: m.paypalRefresh[i] }
            : c.rpc === "paypal-link"
              ? m.paypalLinks[i]
              : c.rpc === "advance"
                ? { paymentId: m.advances[i] }
                : null;
    const r = await timed(run);
    if (dbClock.capture) {
      const request = a
        ? { method: a.method ?? (a.body === undefined ? "GET" : "POST"), path: a.path, body: a.body }
        : null;
      writeFileSync(
        process.env.CPU_PROBE_CAPTURE,
        JSON.stringify(
          { request, rpcArgs, status: r.status, text: r.text, statements: dbClock.capture },
          null,
          1,
        ),
      );
      dbClock.capture = null;
    }
    if (profiling) await profiler.stop(process.env.CPU_PROBE_PROFILE);
    results.push({
      ms: r.ms,
      wall: r.wall,
      dbMs: r.dbMs,
      statements: r.statements,
      status: r.status,
      text: i === 0 ? r.text.slice(0, 200) : undefined,
    });
  }
  keep.log(JSON.stringify({ case: name, results }));
}

/** CPU_PROBE_PROFILE=<file>: a V8 CPU profile of the FIRST call only (50 µs sampling), written as a .cpuprofile for `--summary` or DevTools. */
const profiler = {
  session: null,
  async start() {
    const { Session } = await import("node:inspector/promises");
    this.session = new Session();
    this.session.connect();
    await this.session.post("Profiler.enable");
    await this.session.post("Profiler.setSamplingInterval", { interval: 50 });
    await this.session.post("Profiler.start");
  },
  async stop(file) {
    const { profile } = await this.session.post("Profiler.stop");
    writeFileSync(file, JSON.stringify(profile));
    this.session.disconnect();
  },
};

async function makeChallenge(dir) {
  const keep = quietConsole();
  const m = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));
  const shared = sharedOf(dir);
  const mod = await loadWorker("front");
  const env = envOf("front", shared, FRONT_TARGETS);
  keep.log(JSON.stringify({ challenge: await challengeOf(mod, env, m) }));
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// The parent: seed once, then fresh processes per case and run.

function child(args, what, env = process.env) {
  const r = spawnSync(process.execPath, ["--disable-warning=ExperimentalWarning", here, ...args], {
    encoding: "utf8",
    maxBuffer: 64 << 20,
    env,
  });
  if (r.status !== 0)
    throw new Error(
      `cpu-probe: ${what} failed (exit ${r.status})\n${(r.stderr || r.stdout).split("\n").slice(0, 30).join("\n")}`,
    );
  const last = r.stdout.trim().split("\n").at(-1);
  return JSON.parse(last);
}

/** A fresh copy of the seeded database for one process, with the session's step-up open and the sign-in counters cleared (made-up rows only). */
function freshCopy(seedDir, runDir) {
  rmSync(runDir, { recursive: true, force: true });
  mkdirSync(runDir, { recursive: true });
  copyFileSync(join(seedDir, "probe.db"), join(runDir, "probe.db"));
  copyFileSync(join(seedDir, "manifest.json"), join(runDir, "manifest.json"));
  if (existsSync(join(seedDir, "r2"))) cpSync(join(seedDir, "r2"), join(runDir, "r2"), { recursive: true });
  const db = new DatabaseSync(join(runDir, "probe.db"));
  const now = Date.now();
  db.prepare(
    "UPDATE staff_sessions SET step_up_until = ?, idle_expires_at = ?, last_seen_at = ? WHERE revoked_at IS NULL",
  ).run(now + 30 * 60_000, now + 60 * 60_000, now);
  db.exec("UPDATE staff_users SET totp_last_step = 0; DELETE FROM auth_attempts;");
  db.close();
}

/** FNV-1a (32 bits, hex) of a SQL text: the same key as `sqlKey` in apps/admin/worker/warm-routes.ts (the warm D1 looks rows up by it). */
export function sqlKey(sql) {
  let h = 0x811c9dc5;
  for (let i = 0; i < sql.length; i++) {
    h ^= sql.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/**
 * How many recorded rows an answer keeps, per Worker. Finance keeps ONE (lead decision 9, 2026-11-02: its bundle's headroom under the 650,000 plan line is
 * for M6.3; a second row of the same shape runs the same code), and so does the invoices Worker, which took finance's invoice routes with their fixture (the
 * fourth admin Worker, 2026-11-03); the front and the API keep two.
 */
const ROWS_KEPT = { front: 2, api: 2, finance: 1, invoices: 1, portal: 1 };

const FIXTURE_NAMES = {
  front: "FRONT_WARM",
  api: "API_WARM",
  finance: "FINANCE_WARM",
  invoices: "INVOICES_WARM",
  "finance-rpc": "FINANCE_RPC_WARM",
  "invoices-rpc": "INVOICES_RPC_WARM",
  portal: "PORTAL_WARM",
};
/** The type and its module of each RPC fixture (the HTTP ones are `WarmFixture` of warm-routes.ts). */
const RPC_FIXTURE_TYPES = {
  "finance-rpc": ["WarmRpcFixture", "../warm-rpc.ts"],
  "invoices-rpc": ["WarmAdvanceFixture", "../warm-advance.ts"],
};
/**
 * Review finding 2: the expiry columns the fixtures hold (a session's idle and absolute expiry, its step-up window, any `*_expires_at`) are written as this
 * far-future instant (2100-01-01T00:00:00Z), never as the capture time plus an offset, so the dry run's signed-in calls answer whatever the clock reads (0 in
 * workerd's start-up today) and the fixtures never go stale with time. apps/admin/worker/warm-routes.test.ts holds the same value.
 */
export const WARM_FAR_FUTURE_MS = Date.UTC(2100, 0, 1);
const EXPIRY_COLUMN = /(?:^|_)expires_at$|^step_up_until$/;
/** A captured row with its expiry columns moved to WARM_FAR_FUTURE_MS (a number only: a null expiry stays null). */
export function farFutureExpiries(row) {
  if (!row || Array.isArray(row) || typeof row !== "object") return row;
  const out = { ...row };
  for (const [k, v] of Object.entries(out))
    if (EXPIRY_COLUMN.test(k) && typeof v === "number") out[k] = WARM_FAR_FUTURE_MS;
  return out;
}
/**
 * The local simulator's Razorpay ids (`pay_A<amount>R<checkout hex>`, `plink_…`; worker/gateway/config.ts) mix capitals, small letters and digits, which the
 * fixtures' secret-shape scan (apps/admin/worker/warm-fixtures.test.ts, "a long base64 run") rightly refuses outside the sign-in values it checks. Since the
 * fourth admin Worker (brief D.6–D.7) the finance and invoices fixtures hold such ids (the advance's payment, its review item), so each one is replaced by a
 * made-up `pay_warm<n>` / `plink_warm<n>` everywhere in ONE fixture (calls, parameters and rows alike): the dry run's reads still find their rows, and the
 * `rzp_` row id keeps its prefix. The dry run parses no id's shape (only the simulator does, and it is never called there).
 */
export function madeUpGatewayIds(data) {
  const seen = new Map();
  const text = JSON.stringify(data).replace(/(pay|plink)_A\d+R[0-9a-f]{32}/g, (id, kind) => {
    if (!seen.has(id)) seen.set(id, `${kind}_warm${String(seen.size + 1).padStart(4, "0")}`);
    return seen.get(id);
  });
  return JSON.parse(text);
}

/**
 * `--write-fixtures` (CPU warm-up (b)1): each admin Worker's start-up dry run replays its hot routes on made-up rows. This captures, for every HTTP case of the
 * front, API, finance and invoices Workers, the request and every D1 statement of its first call on the probe's sample set (made-up: "(sample)" names, @example.test
 * addresses, the e2e sample values), and writes apps/admin/worker/warm-fixtures/<worker>.ts: the calls in case order and the answer book (SQL key -> parameters,
 * up to ROWS_KEPT rows, rows changed). Re-run it after a hot route's SQL or columns change (the warm-up tests then pin the new counts).
 */
function writeFixtures(work, seedDir) {
  const out = {
    front: { calls: [], rows: {} },
    api: { calls: [], rows: {} },
    finance: { calls: [], rows: {} },
    // The fourth admin Worker (brief D.6): the invoice routes' fixture, written apart from finance's.
    invoices: { calls: [], rows: {} },
    // L31 (early check 2 finding 4): the finance Worker's RPC dry run (apps/admin/worker/warm-rpc.ts): the calls and the statements of the `warmRpc` cases.
    "finance-rpc": { calls: [], rows: {} },
    // Brief D.7: the invoices Worker's `GatewayAdvance` dry run (apps/admin/worker/warm-advance.ts).
    "invoices-rpc": { calls: [], rows: {} },
    // M7.5 L39: the portal's start-up dry run (apps/portal/worker/warm-routes.ts), one row per answer (its bundle's plan line, 180,000 bytes since L47, owner 2026-11-07).
    portal: { calls: [], rows: {} },
  };
  for (const [name, c] of Object.entries(CASES)) {
    if (c.warmRpc) {
      const runDir = join(work, "run");
      freshCopy(seedDir, runDir);
      const file = join(work, "capture.json");
      child(["--case", runDir, name, "0"], name, { ...process.env, CPU_PROBE_CAPTURE: file });
      const cap = JSON.parse(readFileSync(file, "utf8"));
      console.log(`  ${name}: ${cap.text.slice(0, 60)}, ${cap.statements.length} statements`);
      const target = out[`${c.worker}-rpc`];
      target.calls.push({ m: c.warmRpc, args: cap.rpcArgs });
      // The capture once more with a payer in India (RA-38's `not_export_receipt`: the pending batch), on the same answer book.
      if (c.warmRpc === "capturePayPalReturn")
        target.calls.push({ m: c.warmRpc, args: cap.rpcArgs, country: "IN" });
      for (const st of cap.statements) {
        const key = sqlKey(st.sql);
        target.rows[key] ??= [];
        const list = target.rows[key];
        if (list.some((e) => JSON.stringify(e.p) === JSON.stringify(st.params))) continue;
        // A write is answered by its rows changed only (its parameters never pick an answer): one entry per statement keeps the bundle small.
        if (!/^\s*(SELECT|WITH)\s/i.test(st.sql)) {
          if (list.length === 0) list.push({ r: [], c: st.changes });
          continue;
        }
        list.push({
          p: st.params,
          r: st.rows.slice(0, ROWS_KEPT[c.worker]).map(farFutureExpiries),
          c: st.changes,
        });
      }
      continue;
    }
    if (!out[c.worker] || c.rpc || c.hook || c.warm === false) continue;
    const runDir = join(work, "run");
    freshCopy(seedDir, runDir);
    const args = ["--case", runDir, name, "0"];
    if (c.totp) args.push(child(["--challenge", runDir], "the sign-in challenge").challenge);
    const file = join(work, "capture.json");
    child(args, name, { ...process.env, CPU_PROBE_CAPTURE: file });
    const cap = JSON.parse(readFileSync(file, "utf8"));
    console.log(`  ${name}: ${cap.status}, ${cap.statements.length} statements`);
    const call = { method: cap.request.method, path: cap.request.path };
    if (cap.request.body !== undefined)
      call.body = c.warmBody ? c.warmBody(cap.request.body) : cap.request.body;
    out[c.worker].calls.push(call);
    // A call marked `readsOnly` answers in the dry run before its first write (its `warmBody` makes it refuse): only the reads before its first write
    // statement are ever consulted, so the rest are left out (the bundle stays small). Every other call keeps all its statements.
    const reads = /^\s*(SELECT|WITH)\s/i;
    const firstWrite = c.readsOnly ? cap.statements.findIndex((st) => !reads.test(st.sql)) : -1;
    const kept = firstWrite === -1 ? cap.statements : cap.statements.slice(0, firstWrite);
    for (const st of kept) {
      // The access-log row is never written by a warm app; the rest are the route's own statements.
      if (/^\s*INSERT INTO access_log /i.test(st.sql)) continue;
      // A draft's stored tax result is never read (bundleOf parses `computed` only for a frozen document): left out to keep the bundle small.
      const rowsOf = st.rows
        .slice(0, ROWS_KEPT[c.worker])
        .map((r) =>
          r && !Array.isArray(r) && r.frozen_at === null && "computed" in r ? { ...r, computed: null } : r,
        )
        .map(farFutureExpiries);
      const key = sqlKey(st.sql);
      out[c.worker].rows[key] ??= [];
      const list = out[c.worker].rows[key];
      const p = st.params;
      if (list.some((e) => JSON.stringify(e.p) === JSON.stringify(p))) continue;
      list.push({ p, r: rowsOf, c: st.changes });
    }
  }
  // The parameters an entry was recorded for matter only when one statement has several entries (warm-routes.ts `warmDb`): dropped otherwise.
  for (const data of Object.values(out))
    for (const list of Object.values(data.rows)) if (list.length === 1) delete list[0].p;
  const files = [];
  for (const [worker, raw] of Object.entries(out)) {
    const data = madeUpGatewayIds(raw);
    const name = FIXTURE_NAMES[worker];
    const portal = worker === "portal";
    const [type, from] = RPC_FIXTURE_TYPES[worker] ?? [
      "WarmFixture",
      portal ? "@techaust/db/warm" : "../warm-routes.ts",
    ];
    // M7.5 L39: the portal's fixture sits beside its own dry run (apps/portal/worker/warm-fixtures/), the second path .gitleaks.toml allows.
    const dir = portal ? "apps/portal/worker/warm-fixtures" : "apps/admin/worker/warm-fixtures";
    const file = at(`${dir}/${worker}.ts`);
    mkdirSync(at(dir), { recursive: true });
    const made = portal
      ? `// "(sample)" names, @example.test addresses; the link token and the session cookie are made-up words, the key pepper the probe's made-up test value). No
// real or personal data. The token hashes and HMAC'd counter keys were made under that made-up pepper only; this folder is one of the two paths
// .gitleaks.toml allows.`
      : `// "(sample)" names, @example.test addresses, SAMPLE bank values; secrets and keys are the admin tests' made-up test values). No real or personal data.
// Credential-shaped values (the front's sign-in rows) were made under the admin tests' TEST_KEY values only (warm-fixtures.test.ts); this folder is the one
// path .gitleaks.toml allows.`;
    writeFileSync(
      file,
      `// GENERATED by \`node scripts/cpu-probe.mjs --write-fixtures\` (CPU warm-up (b)1, docs/runs/cpu-warmup.md): do not edit by hand. The ${worker} Worker's
// start-up dry run (warm-routes.ts): its hot routes' requests and the rows they read, captured from the probe's MADE-UP sample set (the e2e sample values:
${made}
import type { ${type} } from "${from}";

export const ${name}: ${type} = ${JSON.stringify(data)};
`,
    );
    files.push(file);
  }
  execFileSync(
    process.execPath,
    [at("node_modules/@biomejs/biome/bin/biome"), "format", "--write", ...files],
    {
      cwd: root,
      stdio: "inherit",
    },
  );
  console.log(`wrote ${files.length} fixture files`);
}

const median = (xs) => {
  const s = xs.slice().sort((a, b) => a - b);
  return s.length ? s[Math.floor((s.length - 1) / 2)] : Number.NaN;
};
const f1 = (x) => (Number.isFinite(x) ? x.toFixed(1) : "-");

async function main() {
  const { values } = parseArgs({
    options: {
      runs: { type: "string", default: "5" },
      later: { type: "string", default: "4" },
      only: { type: "string" },
      build: { type: "boolean", default: false },
      json: { type: "string" },
      keep: { type: "boolean", default: false },
      verbose: { type: "boolean", default: false },
      profile: { type: "string" },
      "profile-runs": { type: "string", default: "1" },
      capture: { type: "string" },
      "write-fixtures": { type: "boolean", default: false },
    },
  });
  const runs = Number(values.runs);
  const later = Number(values.later);
  if (values.build) {
    const pnpm = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
    execFileSync(pnpm, ["--filter", "@techaust/admin", "exec", "vite", "build"], {
      cwd: root,
      stdio: "inherit",
      shell: process.platform === "win32",
    });
    execFileSync(pnpm, ["--filter", "@techaust/jobs", "build"], {
      cwd: root,
      stdio: "inherit",
      shell: process.platform === "win32",
    });
    // M7.5 L20: the portal.
    execFileSync(pnpm, ["--filter", "@techaust/portal", "exec", "vite", "build"], {
      cwd: root,
      stdio: "inherit",
      shell: process.platform === "win32",
    });
  }
  const names = values.only ? values.only.split(",").map((s) => s.trim()) : Object.keys(CASES);
  for (const nm of names) if (!CASES[nm]) throw new Error(`cpu-probe: no case "${nm}"`);
  const work = mkdtempSync(join(tmpdir(), "cpu-probe-"));
  try {
    const seedDir = join(work, "seed");
    mkdirSync(seedDir, { recursive: true });
    execFileSync(process.execPath, [at("packages/db/scripts/seed-sql.ts"), join(seedDir, "seed.sql")], {
      cwd: at("packages/db"),
    });
    const seeded = child(["--seed", seedDir, String(later)], "the seed");
    console.log(`seeded: ${seeded.documents} documents`);
    if (values["write-fixtures"]) {
      writeFixtures(work, seedDir);
      return;
    }
    const rows = [];
    for (const name of names) {
      const firsts = [];
      const laters = [];
      let status = "";
      let stmts = 0;
      for (let r = 0; r < runs; r++) {
        const runDir = join(work, "run");
        freshCopy(seedDir, runDir);
        const args = ["--case", runDir, name, String(later)];
        if (CASES[name].totp) args.push(child(["--challenge", runDir], "the sign-in challenge").challenge);
        const out = child(args, name);
        const [first, ...rest] = out.results;
        firsts.push(first.ms);
        laters.push(...rest.map((x) => x.ms));
        status = [...new Set(out.results.map((x) => x.status))].join("/");
        stmts = first.statements;
        if (r === 0 && (first.status >= 400 || values.verbose))
          console.log(`  ${name}: first answered ${first.status} ${first.text}`);
      }
      if (values.capture) {
        const runDir = join(work, "run");
        freshCopy(seedDir, runDir);
        const args = ["--case", runDir, name, "0"];
        if (CASES[name].totp) args.push(child(["--challenge", runDir], "the sign-in challenge").challenge);
        mkdirSync(values.capture, { recursive: true });
        const file = join(values.capture, `${name.replace(/[^A-Za-z0-9]+/g, "-")}.json`);
        child(args, name, { ...process.env, CPU_PROBE_CAPTURE: file });
      }
      // More processes with the V8 profiler around their first call (the profiler's own cost inflates that call; read the shares, not the total).
      for (let k = 0; values.profile && k < Number(values["profile-runs"]); k++) {
        const runDir = join(work, "run");
        freshCopy(seedDir, runDir);
        const args = ["--case", runDir, name, "0"];
        if (CASES[name].totp) args.push(child(["--challenge", runDir], "the sign-in challenge").challenge);
        mkdirSync(values.profile, { recursive: true });
        const file = join(values.profile, `${name.replace(/[^A-Za-z0-9]+/g, "-")}-${k}.cpuprofile`);
        child(args, name, { ...process.env, CPU_PROBE_PROFILE: file });
      }
      rows.push({
        name,
        worker: CASES[name].worker,
        first: median(firsts),
        firstMin: Math.min(...firsts),
        firstMax: Math.max(...firsts),
        later: median(laters),
        status,
        stmts,
      });
      console.log(
        `${name}: first ${f1(median(firsts))} ms (${f1(Math.min(...firsts))}-${f1(Math.max(...firsts))}), later ${f1(median(laters))} ms`,
      );
    }
    console.log(
      "\n| Case | Worker | First (median of " +
        runs +
        ") | First min-max | Later (median) | Status | D1 statements (first) |",
    );
    console.log("|---|---|---|---|---|---|---|");
    for (const r of rows)
      console.log(
        `| ${r.name} | ${r.worker} | ${f1(r.first)} | ${f1(r.firstMin)}-${f1(r.firstMax)} | ${f1(r.later)} | ${r.status} | ${r.stmts} |`,
      );
    if (values.json)
      writeFileSync(
        values.json,
        `${JSON.stringify({ at: new Date().toISOString(), node: process.version, runs, rows }, null, 2)}\n`,
      );
  } finally {
    if (!values.keep) rmSync(work, { recursive: true, force: true });
    else console.log(`kept ${work}`);
  }
}

const argv = process.argv.slice(2);
if (process.argv[1] && resolve(process.argv[1]) === here) {
  // Review finding 10: a child process (seed, case, challenge) loads Worker bundles; `fetch` refuses for its whole run, not only during a bundle's start-up.
  if (["--seed", "--case", "--challenge"].includes(argv[0])) refuseNetwork();
  if (argv[0] === "--seed") await seed(argv[1], Number(argv[2]));
  else if (argv[0] === "--case") await runCase(argv[1], argv[2], Number(argv[3]), argv[4]);
  else if (argv[0] === "--challenge") await makeChallenge(argv[1]);
  else await main();
}
