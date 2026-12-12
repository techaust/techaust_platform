// The date each page's content last changed (YYYY-MM-DD, IST calendar day), for the sitemap's <lastmod> (WEB-G-11).
// A date moves only when the page's content does, never at build time, so two builds of the same commit give the same
// sitemap. Blog posts take `updated ?? date` from their front-matter and the legal pages take `effective` from
// content/legal.ts; every other page is listed here by path. A page that is built, indexable and not in this map
// (or in the blog and legal data) fails the build (lib/site-pages.ts), so a new page cannot ship without a date.
// Case studies (/work/<slug>) are listed here when the first one is published.
// scripts/web-page-dates.mjs holds each date to its page: the build fails when a page's <main> text changes and its
// date doesn't (apps/web/page-text-hashes.json; code-10 finding 5). Dates set on 2026-12-12 from each page's last
// content commit (/work, /pricing, /blog, /get-a-quote) or that day's changes.

export const pageDates: Readonly<Record<string, string>> = {
  "/": "2026-12-12",
  "/services": "2026-12-12",
  "/services/discovery-sprint": "2026-10-23",
  "/services/app-rescue": "2026-10-23",
  "/services/fractional-cto": "2026-10-23",
  "/services/custom-web-apps": "2026-10-23",
  "/services/mvp-saas-development": "2026-10-23",
  "/services/mobile-apps": "2026-10-23",
  "/services/ai-document-automation": "2026-12-12",
  "/services/workflow-automation": "2026-12-12",
  "/services/whatsapp-automation": "2026-12-12",
  "/services/ai-knowledge-assistants": "2026-12-12",
  "/services/ai-features-for-software": "2026-10-23",
  "/services/business-systems-integration": "2026-12-12",
  "/services/care-plans": "2026-12-12",
  "/services/dev-subscription": "2026-10-23",
  "/industries": "2026-10-23",
  "/industries/finance-accounting-legal": "2026-12-12",
  "/industries/retail-ecommerce-logistics": "2026-12-12",
  "/industries/saas-startups": "2026-10-23",
  "/pricing": "2026-10-30",
  "/how-we-work": "2026-12-12",
  "/how-we-build-ai": "2026-10-23",
  "/about": "2026-12-12",
  "/work": "2026-11-01",
  "/blog": "2026-11-01",
  "/contact": "2026-12-12",
  "/get-a-quote": "2026-11-01",
};
