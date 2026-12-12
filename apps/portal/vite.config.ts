import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { freeInspectorPort, portOffset, shiftLocalUrl } from "../../scripts/dev-ports.mjs";
import { siteKeyForApp } from "../../scripts/turnstile-site-key.mjs";
import { websiteOriginForApp } from "../../scripts/website-origin.mjs";
import { firstPaintProblems, preloadFontFile, withFontPreload } from "./src/build/first-paint.ts";

// P-F1 (NFR-3, portal-10): after the client build, index.html preloads the body face (the built archivo-latin woff2) and is checked: one
// render-blocking stylesheet (the entry's, without the screens' styles), only named chunks modulepreloaded, the font preload in place
// (src/build/first-paint.ts). A problem fails the build. The Worker's environment has no index.html and is left alone.
function firstPaint(): Plugin {
  return {
    name: "portal-first-paint",
    apply: "build",
    // React, ReactDOM and React Router (with their two helpers) form the chunk index.html modulepreloads, named for what it holds; left
    // to itself Rolldown named that shared chunk after one of its app modules ("markdown"). Set here for the client environment only (the
    // Worker stays one bundle), so the environments block keeps its plain `client: { build: { assetsInlineLimit: 0 } }` (FX-2's test).
    configEnvironment(name) {
      if (name !== "client") return;
      return {
        build: {
          rolldownOptions: {
            output: {
              codeSplitting: {
                groups: [
                  {
                    name: "react",
                    test: /[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|@remix-run[\\/]route-pattern|cookie-es)[\\/]/,
                  },
                  // The portal's own first-visit modules that the lazy screens use too (api.ts, the shared components, the copy): one chunk
                  // the entry loads, named for that.
                  { name: "portal-common", tags: ["$initial"], minShareCount: 2 },
                ],
              },
            },
          },
        },
      };
    },
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const html = bundle["index.html"];
        if (html === undefined || html.type !== "asset") return;
        const font = preloadFontFile(Object.keys(bundle));
        const text = withFontPreload(String(html.source), `/${font}`);
        html.source = text;
        const cssOf = (file: string) => {
          const css = bundle[file];
          return css?.type === "asset" ? String(css.source) : null;
        };
        const problems = firstPaintProblems(text, cssOf);
        if (problems.length > 0) this.error(`portal first paint (P-F1):\n- ${problems.join("\n- ")}`);
      },
    },
  };
}

// Local D1/R2 state is shared by every app in ../../.wrangler/state, so admin, portal and jobs see one database
// (`pnpm db:migrate:local` applies the migrations there).
//
// The Worker build is minified from the start (M1.6, as the admin's since M1.5): the plugin leaves it unminified by
// default, and a smaller script is a shorter cold start on the Free plan's 10 ms CPU budget. The environment is named
// after the Worker.
// __TURNSTILE_SITE_KEY__: the sign-in widget's public key from wrangler.jsonc for CLOUDFLARE_ENV (M2.4b); a staging build with an
// empty key fails here.
// TECHAUST_PORT_OFFSET (CLOUD-1, scripts/dev-ports.mjs): a non-zero offset moves the local website origin with the other dev ports
// (a staging or production origin never changes). inspectorPort: the dev server's own, so the apps started together never race
// for one; if it is taken, undefined lets the plugin pick a free one as before. Not used by `vite build`.
export default defineConfig(async ({ command }) => ({
  define: {
    __TURNSTILE_SITE_KEY__: JSON.stringify(siteKeyForApp(new URL("./", import.meta.url))),
    // __WEBSITE_ORIGIN__: the website of this environment (vars.WEBSITE_ORIGIN; 07-W 5.5), for the "Privacy notice" link.
    __WEBSITE_ORIGIN__: JSON.stringify(
      shiftLocalUrl(websiteOriginForApp(new URL("./", import.meta.url)), portOffset()),
    ),
  },
  plugins: [
    react(),
    firstPaint(),
    cloudflare({
      persistState: { path: "../../.wrangler/state" },
      inspectorPort: command === "serve" ? await freeInspectorPort("portal", portOffset()) : undefined,
    }),
  ],
  environments: {
    // Fonts and images stay files, never data: URIs (FX-2, audit A1 finding 1): the CSP's font-src is 'self' (public/_headers), so
    // Vite's default inlining of the small rupee-glyph fonts (< 4 KB) would be blocked and ₹ would fall back to a system font.
    client: { build: { assetsInlineLimit: 0 } },
    techaust_platform_portal: { build: { minify: true } },
  },
}));
