# Run: final-sweep-10, the project-10 final sweep (step 5)

Status: brief ready (2026-12-13); two reviewers next
Tier: B (a re-check of every gate; any finding at critical or high goes to a fix and a second check)
Usage:

Plan: [project-10](project-10.md) "What 10/10 means" and "Order" step 5. Merged before this sweep:
- #231 (S, Q)
- #232 (W)
- #233 and #235 (P, D)
- #234 (F)
- #236 (A)
- #237 (core-10)

**Where it runs:** on a local build of `origin/main` (the merge of #237). Staging sits behind Cloudflare Access, which agents can't pass. The owner looks at staging themselves before approving the production deploy.

**Read-only on hosted services:** plain GET requests to `https://techaust.com` for headers are allowed. Nothing else touches a hosted service.

## Shared rules for both reviewers
- **Setup:**
  - start from `origin/main` in your own worktree on a branch `fix/final-sweep-10-<w|s>`;
  - run `pnpm install --frozen-lockfile --offline` if the links are missing;
  - run `pnpm dev:secrets`, `pnpm db:migrate:local` and `pnpm db:seed:local`; use the sample data (`pnpm portal:sample`, `E2E_SAMPLE=1` for admin) where a screen needs it.
- **Running commands:** heavy commands go through `bash tools/heavy.sh --log <name> …`, one at a time.
- **Report:** change no code. Append your section to this file: findings with severity, file:line or screenshot, and a suggested fix, then **APPROVE** or **SEND BACK**. Commit and push your branch as each part is written, so a network drop loses nothing.
- **Clean-up:** stop every dev server you start. Screenshots go in `.logs/shots/final-sweep-10/` in your worktree.
- **Scope:** a gate already checked by the stream's own run file with the same code can be sampled rather than re-run in full. Say which.

## Reviewer W (browser): every gate people see
Website, all pages; admin, every area; portal, every screen; the documents:
- **Accessibility:** axe on every page and screen, both themes, at 1440, 768 and 375 px. Manual: keyboard, 200 % zoom, 320 px reflow, forced colours, text spacing, reduced motion.
- **Visual and UX:** 320 to 1920 px, light and dark, the in-app theme against the OS theme; empty, loading, error, offline, success and long-data states.
- **Performance:** Lighthouse mobile on every website template from a production build (`pnpm --filter @techaust/web build`, then `dev:worker`, or a static preview of `dist`). The targets: Performance ≥ 95; Accessibility, Best Practices and SEO 100; CLS < 0.1. Network numbers measured locally are indicative only; say so.
- **Documents:** every PDF kind (`packages/pdf/visual/page-count.spec.ts`, `layout-audit.spec.ts`; local Chrome through `channel: "chrome"` in a temporary config, deleted afterwards). Every email in HTML and text (the email package's tests and the portal's dev previews).

## Reviewer S (no browser): every gate in code
- **Security:**
  - ASVS 5.0.0 L2 and the Top 10:2025 against docs/08 §3.6, with the `security-review` skill on `git diff <the commit before #231>..origin/main`;
  - webhooks, auth, client scoping and the money paths re-checked where project-10 changed them;
  - `scripts/dependency-audit.mjs`;
  - the headers of `https://techaust.com` (read-only GET).
- **Code and tests:**
  - `pnpm check` and `pnpm lint`;
  - `pnpm typecheck`;
  - every package test suite, one at a time, with `core` coverage ≥ 90 %;
  - dead code or duplicated helpers project-10 added;
  - whether docs and code agree (CLAUDE.md and docs/05 against what changed).
- **Content and SEO:** banned phrases, unique titles and descriptions, structured data, sitemap, robots, canonicals, links (`scripts/web-*` guards and a read of `apps/web/dist`).
- **Workers:**
  - `pnpm build`;
  - every Worker's bytes and start-up against its ceiling (`scripts/worker-budget.mjs`);
  - D1 budgets (`reports-stress.test.ts`, the counting env).

## Reviewer S (no browser): APPROVE (copied by the lead; the reviewer had no write tools)
Base `origin/main` f16d1a64; diff range `cb074fea..f16d1a64` (the parent of #231), 818 files. Skills: security-review (by hand, no finding at confidence ≥ 8), code-review (high, on #237), cloudflare:workers-best-practices, cloudflare:wrangler.

**Findings (no critical or high)**
- **M1:** "Send receipt again" (`apps/admin/worker/receipt-send.ts:141-149`) sends `receipt.sent` with no `client_name`, so the 07-ZX X36 "why" line is dropped (jobs' first send has it). Fix: read `k.display_name`; move `clientNameText` to core and share it.
- **M2:** three approved 07-ZW lines in `apps/admin/src/lib/copy-zw.ts` are never used:
  - S35 `HOLD_LIFT_HINT`: `routes/clients/legal-hold.tsx:261` reuses the set hint;
  - S36 `NUMBERED_WHEN_SENT`: `routes/documents/send-dialog.tsx:127,256` show "…";
  - S39 `PRINTED_ON_PROFORMA`: `routes/invoices/editor.tsx:442`, `proforma-parts.tsx:111` have no label.

  Fix: use each line, with a test.
- **L1:** `packages/email/src/fixtures.ts:215` and the other client fixtures have no `client_name`, and the refund fixtures have no `button`, so the test send and the previews never show them.
- **L2:** a ledger-race `changed` refusal (`packages/db/src/receipts.ts:78-85`, `apps/admin/worker/receipt-issue.ts:213-218`) counts toward `RECEIPT_ISSUE_MAX_FAILURES`. Fix: don't count `changed`, or count it apart.
- **L3:** `apps/admin/worker/statements.ts:62` returns `receiptNumber`, but the admin statement screen doesn't show it (the core-10 review's finding 9).
- **L4:** `apps/admin/worker/receipt-send.ts:148` hand-rolls `/\/+$/`. Share jobs' `withoutTrailingSlashes`.
- **L5:** `packages/core/src/receipts.ts:21` `ReceiptLayoutId` is unused.
- **L6:** docs drift:
  - the staff password change (`GET`/`POST /api/v1/auth/password`) is missing from CLAUDE.md "Staff login", docs/05 §6 and docs/08 §3.2/§3.6;
  - CLAUDE.md "Client login" lacks `LinkScope`, `issueLinkScope` and the shared `bound()`;
  - the CLAUDE.md budget lacks the web Worker's 220,000 and NFR-3's 250,000.
- **L7:** CHANGELOG lacks #231–#237 (done by the lead, e3f0b9bf's parent).
- **L8:** `apps/web/src/lib/catalogue.ts:26` has a Biome `useTemplate` info (predates project-10).
- **L9:** start-up times measured under load from reviewer W's browser: jobs 190.1 ms, invoices 186.3 ms (stream runs had 84–93 ms). Re-measure on an idle PC and take the staging cold reading before the production deploy.

**Security:** no vulnerability found. Re-checked:
- the staff password change (order of checks, counter, one guarded batch, sessions ended, alert);
- portal `bound()` scoping;
- portal PDF view-after-read;
- the shared capped reader in every hook and form;
- refund-id shape and encoding;
- the receipt guard.

Dependency audit: 0 critical, 0 high. Production headers (read-only GET, old code) match the merged `_headers`, except `X-Frame-Options`, which the deploy adds.

**Checks**
- `pnpm check` exit 0: lint 2,124 files, 1 info (L8); typecheck clean; 91 migrations.
- `pnpm build` exit 0.
- Tests, 14,274 passed, 0 failed:

  | Package | Passed |
  |---|---|
  | core | 2,775 (statements 98.09 %) |
  | auth | 156 |
  | db | 1,153 |
  | email | 240 |
  | pdf | 468 |
  | testing | 4 |
  | ui | 484 |
  | web | 1,276 |
  | portal | 1,079 |
  | jobs | 856 |
  | admin | 5,783 |

**Worker bytes and start-up (fastest of 7, under load)**

| Worker | Bytes | Start-up |
|---|---|---|
| front | 126,958 | 58.0 ms |
| API | 575,236 | 114.1 ms |
| finance | 441,613 | 156.5 ms |
| invoices | 589,057 | 186.3 ms |
| portal | 169,729 | 53.3 ms |
| jobs | 921,590 | 190.1 ms |
| web | 145,905 | 26.1 ms |

First SPA visit, gzipped: admin 240,048, portal 152,220.

**Content and SEO:** 37 pages; titles and descriptions unique and within length; canonicals; valid JSON-LD; sitemap 34 URLs; redirects right.

**Not checked:** securityheaders.com, the production robots.txt, staging (behind Access), clean start-up timings, CodeQL, gitleaks and e2e locally, browser gates (reviewer W).

## Cloudflare audit (lead, 2026-12-13, read-only through the Cloudflare connector; owner's request)
Zone techaust.com: Free plan, active.

**Holds (no change needed)**
- **TLS:** SSL Full (strict); TLS 1.2 minimum, 1.3 on; HTTP/2 and HTTP/3; Encrypted Client Hello and post-quantum key exchange on; Always Use HTTPS. 0-RTT is off, rightly, since replayed POSTs are a risk.
- **Certificates:** Universal SSL (Google, Let's Encrypt as backup), plus advanced certificates for each Custom Domain. CAA lists Cloudflare's four CAs, with `iodef` to `security@`. DNSSEC is active.
- **Redirects and rate limit:** www → apex and http → https redirects. The free plan's one rate-limit rule: 60 `/api/` requests per address and data centre in 10 s on web, admin and portal, with hooks excluded.
- **Firewall and bots:** the Cloudflare Free managed ruleset, L7 DDoS and normalisation are on. Bot Fight Mode is off by design (the webhooks). The managed robots.txt disallows AI training. Security level medium, browser integrity check on, email obfuscation off.
- **Workers:** the four Custom Domains map to their production Workers. Workers Logs are on for every production Worker at 100 % sampling, with no Logpush or tail Workers.
- **Workers CPU, last 7 days (production):**

  | Worker | Requests | p50 | p99 | p99.9 |
  |---|---|---|---|---|
  | jobs | 1,856 | 1.4 ms | 6.0 ms | 9.5 ms |
  | web | 226 | 1.4 ms | 5.6 ms | 6.4 ms |
  | portal | 50 | 0.5 ms | 1.3 ms | – |
  | admin finance | 14 | 2.9 ms | 5.9 ms | – |
  | admin front | 9 | 0.8 ms | 2.2 ms | – |

  0 errors. **The open "Finding 1 (CPU)" is settled: stay on the Workers Free plan.** Watch jobs' p99.9 (9.5 ms against the 10 ms cap) after the deploy.
- **Web Analytics:** manual snippet, collecting (3–57 page loads a day).

**Speed from real visitors (Web Analytics, 14 days, the code from before project-10):** LCP p75 3.16 s and FCP p75 3.16 s (the target is under 2.5 s); TTFB p75 0.61 s; CLS 0; INP 0 (too few interactions). Perf-10's font and size fixes aren't live yet. Re-measure a week after the production deploy. No zone setting would change this: Early Hints, tiered cache and Polish don't act on Worker-served responses, and Speed Brain is already on.

**Recommended changes (each needs the owner's yes)**
1. DMARC `p=none` → `p=quarantine`. SES signs aligned DKIM (the three `amazonses` CNAMEs) and Zoho signs `zmail`, so no legitimate mail should fail.
2. Turn on DMARC Management reports. It reads as disabled, and the `rua` in DNS differs from the zone's current report address.
3. Remove the redundant "Redirect from HTTP to HTTPS" rule, which Always Use HTTPS already covers.
4. Outside Cloudflare (the owner, in Zoho Mail admin): the Zoho DKIM key is 1024-bit; make a 2048-bit one.

**Applied (owner's yes, 2026-12-13):** 1, 2 and 3 above, through the connector. Checked from outside:
- `http://techaust.com/` → 301 `https://techaust.com/`;
- `http://www.techaust.com/pricing` → 301 https, then 301 `https://techaust.com/pricing` (query kept);
- admin http → 301 https;
- `_dmarc` resolves `p=quarantine`.

Item 4 (the Zoho 2048-bit DKIM key) is the owner's.

## Reviewer W

Branch `fix/final-sweep-10-w` from `origin/main` f16d1a64 (#231 to #237 merged). Opus 5.5, high. Skills loaded: `frontend-design:frontend-design` (the docs/06 floor: visible focus, reduced motion, harmonious palette; it set what counted as a visible defect), `cloudflare:web-perf` (lab vitals and the CLS check; Lighthouse Performance itself can't run on this PC, see below), `dataviz` (ran its palette validator on the admin chart tones: finding W-2), `code-review` (low; the branch diff is empty, so it found nothing, as expected for a sweep of merged code). The Playwright MCP server timed out at start, so every browser check ran from scratch scripts (repo's `@playwright/test` + `axe-core` 4.14, system Chrome 159, `channel: "chrome"`); the scratch scripts live outside the repo. Screenshots: `.logs/shots/final-sweep-10/` in this worktree.

### Part 1: the website (production build, served by `wrangler dev` with the real `_headers` and Worker)

Build: `CLOUDFLARE_ENV=production astro build` + `build-og` + `check-web-dist` (through `tools/heavy.sh`): 37 pages, dist checks ok, no noindex except /blog and the 404 (by design).

- **axe:** 37 pages × 1440/768/375 px × light/dark, the in-app theme set against the opposite OS theme: **222 runs, 0 violations at any impact** (minor and best-practice included, WCAG 2.0–2.2 A/AA tags). In every run: no sideways scroll, no text under 12 px, one h1, the chosen theme applied. Console: only the analytics beacon refused by CORS on localhost and Turnstile's own challenge requests (third party, headless); nothing from our code.
- **Reflow:** every page at 320, 360, 412, 600, 768, 1024, 1280, 1600, 1920 px: no sideways scroll. 200 % zoom (640 CSS px at DPR 2): none. Text spacing (WCAG 1.4.12) at 320 and 1280 px, dark: no sideways scroll, no text cut off (the only boxes that hide overflow are the honeypot, visually hidden table heads and the footer's decorative mark). One small overlap at ≥ 1280 px: finding W-5.
- **Forced colours:** both in-app themes against the opposite OS theme: readable; the OS colours win as they should; the hero's brand bar drops out (decorative). axe's contrast flags under forced-colours emulation are its known false positive (it reads author colours, not the forced ones).
- **Reduced motion:** nothing animates at load with or without `reduce`; `scroll-behavior: auto`.
- **Keyboard:** 8 templates at 1280 light and 375 dark: skip link first, logical order, no trap (a full lap of /get-a-quote returns to the skip link through the body), focus always visible (the service cards ring the whole card through `::after`, `focus-service-card-1280-light.png`; checkboxes and radios ring their label).
- **Performance:** Lighthouse on this PC can't record the trace (Chrome 159 + Lighthouse 13.6.0: `NO_NAVSTART`, as perf-10 and site-10 found); Accessibility 100, Best Practices 100 (with the analytics host blocked; 96 only because of the localhost CORS line), SEO 100 on the home page. **Gate evidence instead: CI run 49083285072** (Renovate's zod PR, 0 commits behind f16d1a64, so main's web code) ran `pnpm --filter @techaust/web lhci` over the 10 templates × 3 runs and passed every assertion (Performance ≥ 95, Accessibility, Best Practices and SEO 100 on the indexable pages). Lab proxy here (412 × 823, DPR 1.75, 150 ms RTT, 1.6 Mbps, 4× CPU, cold): 14 templates × both themes, **CLS 0 everywhere**, FCP = LCP 876–1,188 ms, 76–123 KB per page; long-task time beyond 50 ms is 0–160 ms except /privacy (108–489 ms over 7 runs: one layout of a 1,700-node page under 4× CPU; CI's simulated throttling passes it). Local numbers are indicative only.

### Part 2: the portal (dev server with the sample API, every `/preview` entry)

88 routes: every entry of the portal's `/preview` index (Home in every state, proposals and estimates, every invoice kind and payment state, PayPal and Stripe returns, the `/o` and `/i` link pages, projects, receipts, profile, the 404s), the two email previews and the sign-in screen. The dev-only "Preview — sample data" banner is removed before axe (it puts a link ahead of the skip link; it never ships).

- **axe (every route):** 1440 light and 375 dark, in-app theme over the opposite OS theme: 176 runs, **0 violations at any impact**; 320 dark and 1920 light: 176 runs, 0. No sideways scroll, no text under 12 px, one h1, the chosen theme applied, console only the expected `/me` 401 and Turnstile's own requests. (15 link-page loads first failed in my script, a hash-only navigation; re-run through `about:blank`: 0.)
- **The rest of the matrix on 21 sampled routes** (Home on, empty, failed and no-finance; lists on and empty; invoice, long, export IGST, proforma, PayPal, credit note; projects; receipts; profile and its failure; another client's invoice; the email preview): 768 light and dark, 1440 dark, 375 light: 84 runs, 0.
- **Manual, same 21 routes:** text spacing at 320 and 1280 and 200 % zoom: no sideways scroll; forced colours, both in-app themes against the opposite OS theme (8 screens each): readable, controls bordered; keyboard at 1280 light and 375 dark: skip link first after the dev banner, visible focus, full laps with no trap, the repeated "View" buttons are described by their card's title. Reduced motion: as portal-10 proved (no code change since).
- **#237's one portal change** (a proforma shows its notice as sealed): V2 words on `pro-due`, V1 on `pro-old`, none on `pro-withdrawn` (`invoices_pro_due_sample_on-1440-light.png`).
- **Split figures:** a scan of every route at 320 and 360 px for a money figure that breaks inside the number found two, both the 36 px "Balance due" at 320 px: finding W-1.

Sampled, not re-run in full: the 1440/768/375 × both themes matrix on all 88 routes (portal-10 ran it in 492 runs on code that differs only by #237's notice line).

### Part 3: admin (local dev server, local D1 with the realistic sample data)

- **The admin sweep** (`E2E_SAMPLE=1 … playwright test e2e/sweep.spec.ts` through `tools/heavy.sh`, system Chrome through a temporary config, deleted afterwards): **14 passed (1.7 h)**. Every route (the 63 lists plus the record pages found from them: lead, client, project, care plan, catalogue item, template, payment, six invoices) signed in as an Owner: axe (WCAG 2.2 AA, moderate and up) and no sideways scroll at 375, 768, 1024 and 1440 px in light and dark with the in-app theme set against the opposite OS theme; tab titles; row-link targets; reflow at 320, 1280, 1600 and 1920; long data (100-character email, 58-character bank reference, crore amounts) at 320 and 375 with and without text spacing; 11 sideways-scrolling tables met by the keyboard and moved with the arrows.
- **Not re-run:** the four roles (Accountant, Staff, Sales) and the sign-in, invite and password flows live; admin-10 ran them on code #237 didn't change on screen (#237 touched only `lib/invoice-types.ts` and the invoices Worker).

### Part 4: documents

- **PDFs:** `visual/page-count.spec.ts` + `visual/layout-audit.spec.ts` on the system Chrome (temporary config, deleted afterwards): **150 passed, 16 skipped (11.9 min)**; the skips are the sweeps the spec skips by design. Every kind (proposal, estimate, certificate, tax and export invoices LUT and IGST, proforma including the new notice v2, credit and debit notes, supplier duplicate, invoice for a payment received, receipt, statement, deed), short and long, INR and USD: page counts as pinned, no blank page, no lone closing line, no stranded heading, no split block, no cell overflow, through the push-down sweep. Browser Run's own Chromium and fonts were not seen.
- **Emails:** `pnpm --filter @techaust/email test`: **18 files, 240 passed** (HTML and text snapshots of every template and variant, the mail-client rules, the plain text saying what the HTML says, the Outlook button width, the why line). The 42 HTML snapshots opened in Chrome at 600 and 375 px in light and dark (`prefers-color-scheme`) and 320 px dark: **210 renders**, no sideways scroll, no text under 12 px, one h1, no button under 44 px; axe WCAG 2.0–2.2 A/AA clean; only two best-practice notes on every template (finding W-3). Looked at: receipt, invoice, USD invoice, offer and the reminder stages (`email/`). The portal's `/preview/email` and `/preview/email-billing` pages passed axe in part 2.
- **Manual sample, 11 key screens** (dashboard, invoices list, an invoice with a crore balance and a long bank reference, new invoice, payments list, a payment, clients list, a client, revenue report, Settings › Company, Your account): text spacing at 320 and 1280 px and 200 % zoom (640 CSS px at DPR 2): no sideways scroll except one case at 1280 with text spacing (finding W-6). Forced colours, both in-app themes against the opposite OS theme: every screen readable, the current rail item in Highlight, cards bordered (`admin/forced-*.png`). Keyboard at 1280 light and 375 dark: skip link first, visible focus (the column chart draws its ring as an SVG stroke), full laps with no trap.
- **Charts** (`dataviz`): dashboard, revenue by month, kind and category, ageing, pipeline, care hours at 1440 light and dark, 768 light, 375 dark: 0 axe violations, one keyboard stop per chart, arrows move with the readout showing and a name on every mark, legend for two or more series, thin marks, quiet grid, a table under each chart. The palette validator flags the dark "kinds of work" tones (finding W-2); the sample data has only one kind, so it wasn't seen live.
- **Sign-in:** not re-run here (admin-10 ran sign-in, invite and the password change live on screens #237 didn't touch).

## Reviewer W: findings and verdict

No critical or high finding. Two medium, four low.

1. **W-1 MEDIUM** (portal; `apps/portal/src/portal.css:2448-2455`, `.inv-slip .inv-slip__balance dd`; `portal/W-1-balance-320-light.png`). At 320 px the 36 px "Balance due" breaks inside the number: "₹1,13,280.0" on one line and "0" on the next (`inv-long`, and `pro-race` with ₹1,06,200.00), in both themes. 320 px is also a 1280 px screen at 400 % zoom. It is fine at 360 px and up for six-figure amounts, but a crore balance (15 characters, ₹1,37,15,401.00) has three more characters to fit and will likely split on common phones too. The cause: `overflow-wrap: anywhere` on a display-size figure in a column about 237 px wide. **Fix:** never break inside a money figure (`overflow-wrap: normal; white-space: nowrap`) and fit it with a size that steps down: either a container query (`container-type: inline-size` on `.inv-slip__money`, then `font-size: min(var(--text-display-2), 11cqi)`) or a step down to `--text-h2` below 360 px. Test at 320 and 375 px with a crore balance in the sample data.
2. **W-6 MEDIUM** (admin; `apps/admin/src/routes/payments/panel.tsx:521`, the `.pay-lines` table, `apps/admin/src/payments.css:144`; `admin/W-6-pay-lines-spacing-1280.png`). With WCAG 1.4.12 text spacing at 1280 px, the payments table on an invoice (one with a long bank reference) is 975 px wide in a 950 px panel. It runs past the card, and the page scrolls 8 px sideways, with "Receipt being prepared" cut at the window edge. No content is lost (an 8 px scroll reaches it); 1024, 1440, 1920 and 375 px are fine. The sweep's long-data text-spacing check only covers 320 and 375 px. **Fix:** put the table in the shared scroll region (`useCuedRegion`, a keyboard stop only while it scrolls, as the other wide tables do), or let the last two columns wrap (`overflow-wrap: anywhere` on `.pay-lines td`). Add 1280 px with text spacing to the sweep's long-data case.
3. **W-2 LOW** (admin charts; `apps/admin/src/components/chart/chart.css:30-38` and `44-52`, the dark `--chart-k1..k3`). The dataviz validator on the dark "kinds of work" tones (verdigris-200, 500, 700 on surface #15211d) gives a normal-vision ΔE of 10.1 between Project (500) and Other (700), under the hard floor of 15. Other (700) is also at 2.61:1 against the surface. The share is printed in each block where it fits, and there are the 2 px gaps, the legend and the table, so identity never rests on colour alone. Not seen live, because the sample data has only one kind. **Fix:** dark k1 = verdigris-100, k2 = 300, k3 = 500. The validator passes it: CVD ΔE 14.5, normal 18.0, every tone at least 3:1. The light set passes as it is.
4. **W-3 LOW** (emails; `packages/email/src/templates.ts`, the shell). axe's best-practice rules `landmark-one-main` and `region` flag all 42 templates (the content is `role="article"`, with no `main`). There is no WCAG violation, and mail clients strip landmarks unevenly. **Fix (optional):** keep it, or add `role="main"` on the outer wrapper and re-run the snapshots.
5. **W-4 LOW** (website; `apps/web/src/components/SiteFooter.astro:266-271`; `web/spacing-footer-1280.png`). With text spacing at 1280 px and up, the footer's `contact@techaust.com` link is 22 px wider than its 215 px grid cell. It ends 2 px before the phone icon. It doesn't overlap, and there is no sideways scroll. **Fix:** `min-inline-size: 0` and `overflow-wrap: anywhere` on the link text, or one column for the contact items when the cell is too narrow.
6. **W-5 LOW, one-line** (`apps/admin/src/components/chart/core.tsx:186`). The doc comment says the chart title is an h3; it renders an h2, which is correct in context. **Fix:** change the comment.

**What ran:** see parts 1–4. Heavy runs, one at a time, through `tools/heavy.sh`: install, web production build, email tests, PDF specs, the email, web, portal and admin sweeps, the lab vitals and the admin e2e sweep. Logs are `.logs/w-*.log`. Screenshots and JSON results are in `.logs/shots/final-sweep-10/` (web, portal, admin, email, lh).

**Not checked:** Safari, Firefox, real phones, NVDA or any screen reader, staging (behind Access), production hosts, Browser Run's Chromium and fonts, real mail clients (Outlook, Gmail, Apple Mail dark mode), Lighthouse Performance on this PC (NO_NAVSTART; CI run 49083285072 is the evidence), field Core Web Vitals and INP, the admin roles other than Owner, and live sign-in, invite and step-up flows. Admin text spacing, zoom, forced colours and keyboard were run on the 11-screen sample only. The portal's full 3 × 2 matrix was sampled on 21 routes.

**Verdict: APPROVE.** No critical or high finding. W-1 and W-6 are medium visible defects to fix as follow-ups (or in this sweep's fix step); W-2 to W-5 are low, and W-5 is one line.

## Triage (lead, 2026-12-13 16:40 IST)
Both reviewers APPROVE: no critical or high. Every medium and low finding is fixed in this task (the 10/10 gate allows none open), by two agents in parallel on separate files:
- **Builder** (`fix/final-sweep-10-b`):
  - S-M1 (the "why" line on "Send receipt again"; `clientNameText` shared from core);
  - S-L1 (email fixtures);
  - S-L2 (`changed` is not counted as a receipt failure);
  - S-L4 (the shared trailing-slash helper);
  - S-L5 (unused `ReceiptLayoutId`);
  - S-L8 (the Biome info);
  - S-L6's docs/05 §6 and docs/08 §3.2/§3.6 lines for the staff password change.
- **Designer** (`fix/final-sweep-10-d`):
  - S-M2 (S35, S36, S39 shown);
  - S-L3 (receipt numbers on the admin statement screen);
  - W-1 (no break inside a money figure);
  - W-2 (dark chart tones);
  - W-3 (`role="main"` in emails);
  - W-4 (the footer email link);
  - W-5 (the chart comment);
  - W-6 (the payments table under text spacing).
- **Lead:** L7 (CHANGELOG) and L6's CLAUDE.md lines are done. L9 (start-up near 200 ms under load) is re-measured on an idle PC before the deploy.

## Builder fixes (`fix/final-sweep-10-b` @ 78fdb531, pushed; copied by the lead)
- **S-M1:** `clientNameText` moved to core (`@techaust/core/client-name`; jobs' copy deleted, six senders import it). `receipt-send.ts` reads `k.display_name`, and the pure `resendData()` fills `client_name` (anonymised → `ANONYMISED_CLIENT`). Tests in `m72-routes.test.ts` and core `client-name.test.ts`.
- **S-L1:** `SAMPLE_CLIENT` in all 12 client fixtures. The refund fixtures are the list case ("View invoices"), and the C3 line has its own `refund.sent.invoice` variant. Snapshots: 4 updated, 2 new.
- **S-L2:** `receiptRetryStatement` replaces `refused("changed")`: no failure count, no bell, the reason kept, and `receipt_tried_at` set so the payment goes to the back of the sweep. Tests in admin `receipt-issue.test.ts` and db `refund-statements.test.ts`.
- **S-L4:** `withoutTrailingSlashes` moved to `@techaust/core/url` (jobs' `url.ts` deleted; `receipt-send.ts` uses it). Still hand-written, for the lead: `packages/core/src/offers.ts:138,146` and `apps/web/src/lib/og.ts:8`.
- **S-L5:** `ReceiptLayoutId` removed.
- **S-L8:** template literal in `catalogue.ts`.
- **S-L6:** docs/05 §6.1 gains a "Password change (signed in)" row. docs/08 gains §3.2, §3.6 V6 (with the deviation) and V7, and a change-log row.

**Checks**
- **Tests:**

  | Suite | Passed |
  |---|---|
  | core | 2,778 |
  | email | 241 |
  | db | 1,154 |
  | jobs | 854 (one LD33 timeout under load passed on its own and on the re-run) |
  | admin | 5,785 |

- `pnpm check` and `pnpm lint`: clean, no infos.
- **Builds:** admin and jobs ok.
- **Bytes:**

  | Worker | Bytes | Change |
  |---|---|---|
  | API | 575,774 | +538 |
  | finance | 441,869 | +256 |
  | invoices | 589,508 | +451 |
  | jobs | 921,590 | none |

  The invoices start-up was 198.2 ms under load: re-measure on an idle PC (L9).

**Next (lead):**
1. The designer's report.
2. Merge `-b` and `-d` into `fix/final-sweep-10`; switch the two leftover regexes to the core helper.
3. Run the checks and re-measure start-up on an idle PC.
4. A reviewer re-check.
5. The PR, auto-merge and Auto-fix.
6. Staging, then the owner approves `deploy-prod.yml`.
7. Check the live sites; record 12.

## Designer fixes (`fix/final-sweep-10-d` @ b7714dae, 11 commits, pushed; copied by the lead)
- **W-1:** money figures never break inside the number (`nowrap`). They step down by container query `min(<token>, calc(100cqi / (var(--chars) * 0.66)))`, with `--chars` from the new `figureFit()`. Applied to the portal invoice slip and offer total and the four admin statement balances. The portal preview gains `inv-crore` ("(sample)", dev only). A crore at 320 px is 23.9 px on one line.
- **W-6:** the payments ledger tables are in a cued scroll region (`LinesBox`, `useCuedRegion`). The admin sweep's long-data case also runs at 1280 px (spec changed; checked by hand, not run in full).
- **W-2:** dark chart tones verdigris-100/300/500; the share label is a surface tag (it also fixes light mode's 4.14:1); the `--chart-on-*` tokens are removed; new `tones.test.ts`.
- **W-3:** the email shell wraps the article in `role="main"`; 56 snapshots updated.
- **W-4:** the footer email breaks after the @ (`<wbr>`) and never overflows its cell.
- **W-5:** comment fixed.
- **S-M2:** S35 on the lift dialog, S36 in the send preview (subject and Number fact), S39 as the statutory band's label.
- **S-L3:** receipt numbers on the admin statement screen, with the reference beneath.

**Checks:**

| Check | Result |
|---|---|
| admin tests | 5,801 passed |
| portal tests | 1,082 passed |
| email tests | 240 passed |
| web tests | 1,258 passed |
| `pnpm check` | ok |
| `pnpm lint` | 1 info |
| admin and portal builds | ok |
| axe on every changed screen | 0 |

**Screenshots:** `.logs/shots/final-sweep-10-d/` in the main checkout.

**Open, for the lead:**
1. S36's subject reads "Estimate: Discovery Sprint ((numbered when sent) v1)", with nested brackets. A staff-only line: decide at integration.
2. The email snapshots conflict with the builder's fixtures: re-run `vitest -u` after the merge and check the diff.
3. A reviewer to look at the chart's share tag on the dashboard.

## Integration and re-check (lead, 2026-12-13)
- **Integration:**
  - `fix/final-sweep-10` = `-b` + `-d` (two snapshot conflicts, rebuilt);
  - S36's subject without nested brackets (13);
  - core `offers.ts` uses `withoutTrailingSlashes`; `apps/web/src/lib/og.ts` stays (it trims both ends of a build-time path).
- **Re-check (reviewer, at dc05e558): SEND BACK, 1 high.** All six findings are fixed in bc63f86a:

  | # | Severity | Finding | Fix |
  |---|---|---|---|
  | 1 | high | the S36 source test failed after formatting | regex across line breaks |
  | 2 | medium | every non-full refusal became an uncounted race | `receiptErrorKind`; lasting errors counted; 13 |
  | 3 | low | `role="main"` duplicates webmail's main | removed, check inverted; 13 |
  | 4 | low | the password route comment's order | fixed |
  | 5 | low | S36 not in 13 | row added |
  | 6 | low | no floor on fitted figures | `clamp(var(--text-caption), …)` |

- **Checks at dc05e558, before the fixes:** `pnpm check`, core, db, email and jobs passed. After the fixes, check, jobs, admin, portal, web, lint and build are re-run on bc63f86a. A second re-check of bc63f86a follows, because finding 1 was high.

## Merged (lead, 2026-12-13)
- **#238** merged 19:44 IST as `main` 4d2a180d.
- The second re-check APPROVED. Its two lows are done: the wiring test is in `receipt-issue.test.ts` and fails without the line; the figure comments now name the clamp.
- The `fix/final-sweep-10*` branches and the merge worktree are removed.

## Production (lead, 2026-12-13)
- `main` 4d2a180d was deployed to production at 20:10 IST (run 49122439421, the owner's approval), and every step succeeded.
- **Checked live:** 4 health endpoints 200; 34 of 34 sitemap pages 200; 404 and 301 correct; headers present; Workers 0 errors.
- **Receipts:** none exist in production, so the M1 re-render isn't needed.

Status: done.

## Usage (from `node tools/model-audit.mjs`, 2026-12-13)
Usage: every agent on Opus 5.5 at high, with the skills loaded:

| Agent | Skills |
|---|---|
| reviewer S | `security-review`, `cloudflare:workers-best-practices`, `cloudflare:wrangler`, `code-review` |
| reviewer W | `frontend-design`, `cloudflare:web-perf`, `dataviz`, `code-review` |
| builder | `cloudflare:workers-best-practices`, `cloudflare:wrangler` |
| designer | `frontend-design`, `dataviz` |
| re-check reviewer | `code-review`, `security-review` |
| skill helpers (`general-purpose`) | high, **except one** |

**Flag:** reviewer W invoked `code-review` at `low`, so its helper ran at low effort (agent-a9cc79401c9eb3481, read-only). The re-check reviewer covered the same code at high afterwards. Rule added to CLAUDE.md and docs/14 §9: invoke `code-review` at `high`.

## Handover
The task is done and live on production. Nothing is left in this run. The follow-ups are in docs/12 ("Open follow-ups", 2026-12-13).
