// `pnpm sample:data` only (scripts/sample-data.mjs; docs/runs/p0c-sample-data.md): runs sample/generate.ts inside workerd on an empty D1 and R2. Never part
// of `pnpm test`. Every key below is made up; the vars are the jobs and portal Workers' own local ones, so the generated rows are what local dev would write.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { type Browser, chromium } from "@playwright/test";
import { defineConfig } from "vitest/config";
import { unstable_readConfig } from "wrangler";

const TEST_KEY = (n: number) => btoa(String.fromCharCode(...new Uint8Array(32).fill(n)));
const root = join(import.meta.dirname, "../..");
const build = join(root, ".wrangler/sample-build");

const config = (app: string) => unstable_readConfig({ config: join(root, `apps/${app}/wrangler.jsonc`) });
const localVars = (app: string) => config(app).vars;
// Unset, so the jobs Worker renders through `BROWSER` (below) instead of its "Local stub" page.
const { PDF_RENDERER: _stub, ...jobsVars } = localVars("jobs");

/** The generator's only way to write to disk: the three names of a build, inside the build folder. */
async function sink(request: Request): Promise<Response> {
  const name = new URL(request.url).pathname.slice(1);
  if (!/^(export\.sql|manifest\.json|r2\/\d+\.bin)$/.test(name))
    return new Response("not a build file", { status: 400 });
  const file = join(build, name);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, new Uint8Array(await request.arrayBuffer()));
  return new Response(null, { status: 204 });
}

let browser: Browser | undefined;
/** Browser Run's `quickAction("pdf")`, answered by the installed Chromium: no JavaScript, no network, one page at a time (the generator awaits each). */
async function render(request: Request): Promise<Response> {
  const { html, pdfOptions } = (await request.json()) as {
    html: string;
    pdfOptions: Parameters<Awaited<ReturnType<Browser["newPage"]>>["pdf"]>[0];
  };
  browser ??= await chromium.launch();
  const page = await browser.newPage({ javaScriptEnabled: false });
  try {
    await page.route("**/*", (route) => route.abort());
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluate("document.fonts.ready.then(() => true)");
    const pdf = await page.pdf(pdfOptions);
    return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf" } });
  } finally {
    await page.close();
  }
}

export default defineConfig(async () => ({
  plugins: [
    cloudflareTest({
      // No `wrangler.configPath`: with it the pool also reads apps/admin/.dev.vars, and nothing of this PC's own may reach the sample. What the code needs from
      // the configs is named here instead.
      miniflare: {
        compatibilityDate: config("admin").compatibility_date as string,
        compatibilityFlags: config("admin").compatibility_flags,
        d1Databases: ["DB", "CHECK_DB", "EMPTY_DB"],
        r2Buckets: ["DOCS", "FILES"],
        // Nothing the Workers do may leave this PC (early check, finding 4); the generator proves it before its first step.
        outboundService: () => new Response("outbound network is blocked", { status: 470 }),
        serviceBindings: {
          // biome-ignore lint/suspicious/noExplicitAny: Miniflare's own Request and Response types differ from Node's
          SINK: sink as any,
          // biome-ignore lint/suspicious/noExplicitAny: as above
          RENDER: render as any,
        },
        ratelimits: Object.fromEntries(
          ["RL_SESSION", "RL_SIGNIN", "RL_INVITE", "RL_LINKS", "RL_SIGNOUT"].map((name, i) => [
            name,
            { namespace_id: String(7101 + i), simple: { limit: 1_000_000, period: 60 as const } },
          ]),
        ),
        bindings: {
          ...localVars("admin"),
          ...localVars("portal"),
          ...jobsVars,
          // After the spreads, so no environment's own values can replace them.
          ENVIRONMENT: "local",
          EMAIL_TRANSPORT: "log",
          GATEWAY_TRANSPORT: "stub",
          PAYMENTS_LIVE_ALLOWED: "false",
          SAMPLE_RUN_DAY: process.env.SAMPLE_RUN_DAY ?? "",
          TEST_MIGRATIONS: await readD1Migrations(join(root, "packages/db/migrations")),
          PASSWORD_PEPPER: TEST_KEY(1),
          SALT_PEPPER: TEST_KEY(2),
          TOTP_ENC_KEY: TEST_KEY(3),
          SESSION_HMAC_KEY: TEST_KEY(4),
          PORTAL_KEY_PEPPER: TEST_KEY(5),
          TURNSTILE_SECRET: "sample-turnstile-secret",
          ERASURE_HASH_KEY: ["sample", "erasure", "hash", "key", "0".repeat(24)].join("-"),
          SES_EVENTS_TOKEN: ["ses", "events", "token", "for", "the", "sample"].join("-"),
          SES_ACCESS_KEY_ID: "sample",
          SES_SECRET_ACCESS_KEY: "sample",
          RAZORPAY_KEY_ID: "rzp_test_SAMPLEKEY00001",
          RAZORPAY_KEY_SECRET: "sample-razorpay-key-secret",
          // Made up, as in vitest.config.ts: built at run time so no secret-looking literal is committed.
          STRIPE_SECRET_KEY: ["rk", "test", "made0up0for0tests"].join("_"),
          PAYPAL_CLIENT_ID: "test-paypal-client-id",
          PAYPAL_CLIENT_SECRET: "test-paypal-client-secret",
        },
      },
    }),
  ],
  test: {
    include: ["sample/generate.ts"],
    testTimeout: 60 * 60_000,
    silent: "passed-only" as const,
    // The browser lives in this (Node) process, so it is closed here, also after a failed or crashed run.
    reporters: ["default", { onTestRunEnd: () => browser?.close() }],
  },
}));
