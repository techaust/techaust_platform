// Site configuration: the single place for contact details and switches (WEB-G-18, audit M-13). An empty value
// hides what depends on it. The values marked OWNER are pending owner inputs (docs/07 §9); they stay empty until the
// owner gives them, and the preview pages show labelled placeholders in their place, never invented values.
// Phase 2 of M2.1 (builder) finalises this file; the shell only reads it.
// With its extension: astro.config.mjs loads this file through Node itself (lib/quotable-build.ts).
import { POSTAL_ADDRESS } from "@techaust/core/company";
import { type IstWindow, istText } from "../scripts/call-time.ts";

/**
 * The working hours (07 §2.4, owner Phase 4): Mon–Sat, 10:00–19:00 IST, the one source for every rendering. The server
 * writes them in IST (`site.hours`); the page shows them in the visitor's own clock (components/Hours.astro,
 * scripts/local-time.ts; owner, 2026-11-01).
 */
export const HOURS: IstWindow = { from: 600, to: 1140, days: [1, 6] };

export const site = {
  name: "TecHaust Technologies",
  email: "contact@techaust.com",
  locality: "Balurghat, West Bengal, India",
  /** "Mon–Sat, 10:00–19:00 IST", from HOURS. */
  hours: istText(HOURS),
  /** WhatsApp business number in international form without "+" (owner, 2026-11-01). Empty = hidden (WEB-G-18). */
  whatsapp: "919883023931",
  /**
   * The company phone (owner, 2026-11-01; the same number as WhatsApp): `display` as it is written everywhere
   * ("+91 98830 23931"), `dial` for the `tel:` link (E.164, no spaces). An empty `display` hides the line (WEB-G-18).
   */
  phone: { display: "+91 98830 23931", dial: "+919883023931" } as { display: string; dial: string },
  /** OWNER: LinkedIn company page URL. Empty = hidden. */
  linkedinCompany: "https://www.linkedin.com/company/techaust-technologies" as string,
  /** OWNER: founder's LinkedIn URL. Empty = hidden. */
  linkedinFounder: "https://www.linkedin.com/in/r4rupak1997",
  /** OWNER: Cal.com booking URL. When set, "Book a Discovery Sprint" goes there (owner, 2026-10-22). */
  calUrl: "" as string,
  /**
   * Where "Book a Discovery Sprint" goes while there is no Cal.com link (owner, 2026-10-22): the quote form with the
   * Discovery Sprint chosen, `/get-a-quote?service=S1` (07 §2.3; the contact form until M2.4 built the quote form).
   */
  discoveryFallback: "/get-a-quote?service=S1",
  /** Owner decision 2026-10-22: no GA4 at launch. Empty = no consent banner, preferences show necessary only. */
  ga4Id: "",
  /**
   * Cloudflare Web Analytics (cookieless; the privacy notice names it; decision 2026-10-22). The site id (Cloudflare calls it a token) is public by design (it is in every
   * page). Added by hand because Cloudflare's automatic setup does not reach pages a Worker serves (launch, 2026-11-08; automatic setup is off
   * so it never lands on admin or portal). Production builds only (BaseLayout), so staging never counts.
   */
  cfAnalyticsSite: "dc951d0582994bbbb96f7ceae27106de" as string,
  /**
   * OWNER: postal address for the legal pages (07-A `{{postal_address}}`). Empty = a labelled placeholder (never invented). The value lives
   * once in `@techaust/core/company` (`POSTAL_ADDRESS`), which the jobs Worker's Rule 9 email block reads too (P7-C); change it there.
   */
  postalAddress: POSTAL_ADDRESS,
  /**
   * The offices, headquarters first (owner, 2026-12-25). Every address has the same four parts, "premises, street or town, city or
   * district, state PIN", without the country, so each prints on the same three lines (`addressLines`).
   */
  offices: [
    { label: "Headquarters", place: "Balurghat, West Bengal", address: POSTAL_ADDRESS },
    {
      label: "Branch office",
      place: "Jaipur, Rajasthan",
      address: "108 Navjeevan Complex, Station Road, Jaipur, Rajasthan 302006",
    },
  ],
  /**
   * OWNER: founder's headshot: the file name of an image put in apps/web/src/assets/founder/ (e.g. "founder.jpg", at least
   * 1200 px tall, 4:5). The build makes AVIF and WebP copies through astro:assets (WEB-G-13); a name with no file fails the
   * build. Empty = the About page shows a placeholder.
   */
  founderPhoto: "founder.jpg" as string,
  /** OWNER: founder's short bio (About, 07 §5.7). Empty = placeholder. */
  // Approved word for word by the owner, 2026-11-07, its second sentence 2026-12-25 (two paragraphs, split on the blank line by about.astro).
  founderBio:
    "I started TecHaust Technologies in Balurghat, West Bengal, on 29 June 2019, a year after finishing my BCA at MAKAUT. I’ve built software for a living ever since, and I still review every client project myself, with our senior team alongside.\n\nThe work covers custom web applications and SaaS products, Android and iOS apps, AI features and automation, and the integrations that make a business’s systems work together, for clients in India and abroad. Every project starts with a written proposal you can hold us to, and once it’s paid for, the code is yours." as string,
  /**
   * Owner confirms the Zoho aliases security@ and privacy@ deliver (U-5). `false` blocks the production deploy
   * (scripts/check-prod-readiness.mjs). Set to `true` only on the owner's word: confirmed by the owner, 2026-11-07 (security@, privacy@, hello@ and no-reply@ added and tested; billing@ and contact@ already delivered).
   */
  aliasesConfirmed: true as boolean,
  /**
   * OWNER: the launch day, ISO date (YYYY-MM-DD). Every legal page's effective date is the launch day (owner,
   * 2026-10-22), except a page changed after launch, which takes the day of that change (never earlier than this;
   * Lead, 2026-12-12). Empty blocks the production deploy; scripts/check-prod-readiness.mjs checks both rules.
   */
  launchDate: "2026-11-08" as string,
  /**
   * `Expires` of /.well-known/security.txt (RFC 9116), ISO 8601, set to one year after it was written. The dist check
   * fails when it is in the past or more than 365 days away: renew it before it lapses.
   */
  securityTxtExpires: "2027-10-22T00:00:00.000Z",
} as const;

/**
 * Content feature flags (WEB-G-17). A flagged-off page isn't built, isn't in the sitemap, hub or nav, and its direct URL
 * returns 404 (nothing in `dist`, so the static host answers 404). The service pages and the services hub read these
 * through `isServiceOnSite()` in lib/prices.ts, never directly.
 */
export const flags = {
  /** DPDP Readiness for Apps (S3): off until a legal partner exists (Q-B12). */
  S3_DPDP_PAGE: false,
} as const;

/** An office address on three lines: premises and street; city or district, state and PIN; country. */
export const addressLines = (address: string): string[] => {
  const parts = address.split(", ");
  return [parts.slice(0, 2).join(", "), parts.slice(2).join(", "), "India"];
};

/** The target of every "Book a Discovery Sprint" in the shell (header, mobile menu). */
export const discoveryHref: string = site.calUrl || site.discoveryFallback;
