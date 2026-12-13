import { join } from "node:path";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";
import { portalOriginForApp } from "../../scripts/website-origin.mjs";

// Worker (API) tests run inside workerd with every D1 migration applied. The SPA's pure modules (password rules,
// API client, user-agent helper: src/**/*.test.ts) run in the same pool; they need no DOM. The secrets below are
// fixed test values, used only here.
const TEST_KEY = (n: number) => btoa(String.fromCharCode(...new Uint8Array(32).fill(n)));

export default defineConfig(async () => ({
  // The SPA's build constant (vite.config.ts) for the pure src modules under test: the local portal origin (T6, 07-ZE line 5).
  define: {
    __PORTAL_ORIGIN__: JSON.stringify(portalOriginForApp(new URL("./", import.meta.url), "")),
  },
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.jsonc" },
      miniflare: {
        // The pool has no API, finance or invoices Worker: each binding is a stub that answers 502. The existing tests call the combined app
        // (worker/test-app.ts) and split.test.ts passes its own stubs through `env`. The finance Worker's ADMIN_ADVANCE (the invoices Worker's
        // `GatewayAdvance`) is in process: worker/test-helpers.ts `withAdvance`.
        serviceBindings: {
          ADMIN_API: () => new Response("no api worker in the test pool", { status: 502 }),
          ADMIN_FINANCE: () => new Response("no finance worker in the test pool", { status: 502 }),
          ADMIN_INVOICES: () => new Response("no invoices worker in the test pool", { status: 502 }),
        },
        // M7.5 (C2, L2): the front's Rate Limiting bindings with limits no test reaches (every test request shares one address and a few sessions); the 429
        // paths are proved with a refusing limiter passed through `env` (worker/rate-limit.test.ts). wrangler.jsonc keeps the real limits.
        ratelimits: {
          RL_SESSION: { namespace_id: "5101", simple: { limit: 1_000_000, period: 60 } },
          RL_SIGNIN: { namespace_id: "5102", simple: { limit: 1_000_000, period: 60 } },
          RL_INVITE: { namespace_id: "5103", simple: { limit: 1_000_000, period: 60 } },
        },
        bindings: {
          TEST_MIGRATIONS: await readD1Migrations(join(import.meta.dirname, "../../packages/db/migrations")),
          PASSWORD_PEPPER: TEST_KEY(1),
          SALT_PEPPER: TEST_KEY(2),
          TOTP_ENC_KEY: TEST_KEY(3),
          SESSION_HMAC_KEY: TEST_KEY(4),
          TURNSTILE_SECRET: "test-turnstile-secret",
          // M7.4 (L23): the API Worker's one secret, a fixed made-up value (the jobs tests use the same, so both reach the same hash).
          ERASURE_HASH_KEY: ["test", "erasure", "hash", "key", "0".repeat(24)].join("-"),
          // M6.2: the finance Worker's Razorpay test values and the local simulator (tests never call Razorpay; worker/gateway/config.ts).
          RAZORPAY_KEY_ID: "rzp_test_TESTKEY0000001",
          RAZORPAY_KEY_SECRET: "test-razorpay-key-secret",
          // M6.3: a made-up restricted test key (tests never call Stripe; the stub transport answers).
          // Built at run time so no secret-looking literal is committed (the repo's secret scan, lead 2026-11-02).
          STRIPE_SECRET_KEY: ["rk", "test", "made0up0for0tests"].join("_"),
          // M6.4: made-up PayPal sandbox values (tests never call PayPal; the stub transport answers).
          PAYPAL_CLIENT_ID: "test-paypal-client-id",
          PAYPAL_CLIENT_SECRET: "test-paypal-client-secret",
          GATEWAY_TRANSPORT: "stub",
          PORTAL_URL: "http://localhost:5174/",
          // Opt-in: run the suite as if it started at this instant (worker/test-setup.ts); empty by default.
          TEST_CLOCK_AT: process.env.TA_TEST_CLOCK ?? "",
        },
      },
    }),
  ],
  test: {
    include: ["worker/**/*.test.ts", "src/**/*.test.ts"],
    setupFiles: ["./worker/test-setup.ts"],
    // admin-10 T6: src/forced-colors.test.ts reads these stylesheets as text (`?raw`), and final-sweep-10's tests read chart.css (W-2), reports.css
    // (W-1, S-L3) and payments.css (W-6); Vitest empties every other stylesheet it is not told to keep.
    css: { include: [/\/src\/(app|shell|payments|reports)\.css/, /\/src\/components\/chart\/chart\.css/] },
  },
}));
