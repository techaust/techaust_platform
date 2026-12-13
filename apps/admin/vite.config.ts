import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import { createLogger, defineConfig } from "vite";
import { freeInspectorPort, portOffset, shiftLocalUrl } from "../../scripts/dev-ports.mjs";
import { siteKeyForApp } from "../../scripts/turnstile-site-key.mjs";
import { portalOriginForApp } from "../../scripts/website-origin.mjs";

// Local D1/R2 state is shared by every app in ../../.wrangler/state, so admin, portal and jobs see one database
// (`pnpm db:migrate:local` applies the migrations there).
//
// The Worker build is minified (M1.5): the plugin leaves it unminified by default, and a smaller script is a
// shorter cold start on the Free plan's 10 ms CPU budget. The environment is named after the Worker.
// __TURNSTILE_SITE_KEY__: the sign-in widget's public key from wrangler.jsonc for CLOUDFLARE_ENV (M2.4b); a staging build with an
// empty key fails here.
// inspectorPort (CLOUD-1, scripts/dev-ports.mjs): the dev server's own inspector port for TECHAUST_PORT_OFFSET, so the apps started
// together never race for one; if it is taken, undefined lets the plugin pick a free one as before. Not used by `vite build`.
// __PORTAL_ORIGIN__ (T6, 07-ZE line 5): the portal of this environment (vars.PORTAL_ORIGIN, scripts/website-origin.mjs), for the staff reply to
// an acceptance by email; a non-zero TECHAUST_PORT_OFFSET moves the local portal origin with the other dev ports.
// admin-10 F3: Vite warns that a classic `<script src>` "can't be bundled without type=module" before it hands the src to the asset sources below; for
// the theme script that is the intent (it must stay a classic, blocking script), so exactly that one warning is dropped and every other passes.
const logger = createLogger();
const warn = logger.warn.bind(logger);
logger.warn = (msg, options) => {
  if (msg.startsWith('<script src="/theme-boot.js"> in "/index.html" can\'t be bundled')) return;
  warn(msg, options);
};

/** Modules the client build may leave out when none of their own names is used (see `environments.client` below). */
export const SIDE_EFFECT_FREE = [/\/src\/lib\/documents\.ts$/];
const noSideEffects = (id: string): boolean | undefined =>
  SIDE_EFFECT_FREE.some((re) => re.test(id)) ? false : undefined;

export default defineConfig(async ({ command }) => ({
  customLogger: logger,
  define: {
    __TURNSTILE_SITE_KEY__: JSON.stringify(siteKeyForApp(new URL("./", import.meta.url))),
    __PORTAL_ORIGIN__: JSON.stringify(
      shiftLocalUrl(portalOriginForApp(new URL("./", import.meta.url)), portOffset()),
    ),
  },
  // M5.0: the API Worker runs next to the front in dev and is built with it (`auxiliaryWorkers`); the front reaches it through ADMIN_API.
  // M6.1 stage A: the finance Worker likewise, reached through ADMIN_FINANCE. The fourth admin Worker (2026-11-03): the invoices Worker likewise, reached
  // through ADMIN_INVOICES (and by the finance Worker's ADMIN_ADVANCE).
  plugins: [
    react(),
    // admin-10 b4 (NFR-3): the client build alone may leave `lib/documents.ts` out where none of its own names is used (`SIDE_EFFECT_FREE`). Set through
    // this hook, for the client environment only, so `environments.client.build` stays `{ assetsInlineLimit: 0 }` (apps/web/test/spa-headers.test.ts).
    {
      name: "admin-client-side-effects",
      configEnvironment(name: string) {
        if (name === "client")
          return { build: { rolldownOptions: { treeshake: { moduleSideEffects: noSideEffects } } } };
      },
    },
    cloudflare({
      persistState: { path: "../../.wrangler/state" },
      auxiliaryWorkers: [
        { configPath: "./wrangler.api.jsonc" },
        { configPath: "./wrangler.finance.jsonc" },
        { configPath: "./wrangler.invoices.jsonc" },
      ],
      inspectorPort: command === "serve" ? await freeInspectorPort("admin", portOffset()) : undefined,
    }),
  ],
  // admin-10 F3 (NFR-3): the blocking theme script (index.html `<script src="/theme-boot.js">`, the source file beside index.html, not in public/) is
  // emitted by the build as a content-hashed asset, `/assets/theme-boot-<hash>.js`, which public/_headers serves immutable for a year: a repeat visit no
  // longer revalidates it before the first paint. It stays a classic, blocking same-origin script (the CSP has no 'unsafe-inline'), so the in-app theme
  // still applies before anything is painted. Vite treats a classic script's src as an asset only when told to; module scripts keep Vite's own handling.
  html: {
    additionalAssetSources: {
      script: { srcAttributes: ["src"], filter: ({ attributes }) => attributes.type !== "module" },
    },
  },
  environments: {
    // Fonts and images stay files, never data: URIs (FX-2): the CSP's font-src is 'self' (public/_headers), so Vite's default
    // inlining of the small rupee-glyph fonts (< 4 KB) was blocked and ₹ fell back to a system font.
    // admin-10 b4 (NFR-3): lib/documents.ts has no side effects (declarations only; its few top-level `X(...)` lines are pure), so the bundler may leave it
    // out of a screen that only takes re-exported names from it (lib/invoice-send.ts takes lib/doc-shared.ts's `dayText`, `formatIstDay` and `moneyText`
    // through it). Without this the invoice screens loaded the proposal editor's code (about 7 KB gzipped). `undefined`: every other module as before.
    // lib/doc-split.test.ts holds the rule and the module's shape.
    client: { build: { assetsInlineLimit: 0 } },
    techaust_platform_admin: { build: { minify: true } },
    techaust_platform_admin_api: { build: { minify: true } },
    techaust_platform_admin_finance: { build: { minify: true } },
    techaust_platform_admin_invoices: { build: { minify: true } },
  },
}));
