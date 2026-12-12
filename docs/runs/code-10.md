# Run: code-10, stream Q of project-10 (code, tests, content)

Status: audit done (reviewer, 2026-12-12, on origin/main cb074fea; copied by the lead from the reviewer's reply). Fixes on the PC go to the builder of `fix/pc-10`. Items in admin and portal were sent to admin-10 and portal-10.

**Counts:** 0 critical, 0 high, 7 medium, 21 low.
- **Lint:** exit 0, with 14 warnings and 8 infos.
- **Core coverage:** 98.08 % statements and 96.2 % branches. The gate is 90 %.
- **Web build:** green.
- **Copy:** 1,026 built sentences were checked against docs/07. No unapproved sentence was found.

| # | Sev | Owner | Finding | Fix |
|---|---|---|---|---|
| 1 | medium | PC | CLAUDE.md has drifted from the code | Correct every line from the code (the list follows the table) |
| 2 | medium | PC | docs/05 §2 doesn't match the code: stripe SDK, Sentry, `age`, zod 4.6.5, drizzle-zod, "four Workers". docs/06:298 points to `packages/ui/react` | Correct each row from the package.json files. Mark Sentry as planned |
| 3 | medium | PC (core) then admin-10 and portal-10 | "Today in IST" is written by hand about 25 times, 8 of them with a raw `+19_800_000` offset. `jobs/signin-unfinished.ts:23` has its own IST offset. Core already has `todayIst` (`offers.ts:85`) | Add `istIsoDay(ms)` and `istIsoTime` in `core/dates.ts`. Re-export them from `offers.ts`. Replace the copies (web `lib/blog.ts:54` here; the rest go to the sessions once the helper is on main) |
| 4 | medium | PC | Subprocess and image tests run under Vitest's 5 s default (`web/test/backup-workflow.test.ts:561,580`, `backup-monthly.test.ts:511,519,542`, `ui/test/wallpapers.test.ts:229`) | Set `testTimeout: 30_000` for web's `node` project, and add a new `packages/ui/vitest.config.ts` |
| 5 | medium | PC | Sitemap `lastmod` is stale for `/work`, `/pricing`, `/blog`, `/contact`, `/get-a-quote`, `/services/care-plans` and `/` (`page-dates.ts`) | Bump the dates. Add a guard: a stored hash of each page's `<main>` text, and the build fails when the text changes but the date doesn't |
| 6 | medium | PC | The Organization JSON-LD logo is the 280×39 wordmark (`lib/structured-data.ts:18`). Google needs ≥ 112×112. `streetAddress` repeats the locality | Ship the square 512 px mark and point to it. Use "Pirozpur" alone. `areaServed` "Worldwide" everywhere |
| 7 | medium | PC (core and db), sessions | About 30 dead exports. `deedSchedulesEditable` and `OPEN_REFUND_STATUSES` exist but the same rule is written inline | Core: `deedSchedulesEditable`, `LUTS_MAX`, `PAYPAL_SIGNATURE_HEADERS`, `PAYPAL_INVOICE_ID_MAX`, `PAYPAL_REQUEST_ID_MAX`, `RECEIPT_SERIES`, `REFUND_SWEEP_MAX`. db: `ADVICE_BY_REF_SQL`, `CONSENT_WITHDRAW_ACTIONS_AF2`. Delete the dead ones and keep the two used rules. A test pins the SQL status lists in `packages/db/src/refunds.ts` to `OPEN_REFUND_STATUSES` |
| 8 | low | sessions | Copy-gate boilerplate is repeated 8 times, and every switch is on | Optional: one `copyGate` in core |
| 9 | low | PC (web), portal-10 (jobs) | Hand-written capped body readers (`web/src/forms.ts:72`) | Use `@techaust/core/body` |
| 10 | low | PC | Open Graph and Twitter tags are incomplete (`BaseLayout.astro:70-80`) | Add `og:image:width`/`height` (1200×630), `og:image:alt` and `twitter:image:alt` (the page title), `og:site_name`, and `og:locale` `en_IN` |
| 11 | low | PC | No RSS autodiscovery link | Add `<link rel="alternate" type="application/rss+xml" href="/rss.xml">` |
| 12 | low | PC, sessions | Biome infos: 5 × `noUselessStringRaw` in `core/public-text.ts:22-35`, and `useTemplate` in `web/src/lib/catalogue.ts:26` | Fix them. The portal and pdf warnings went to portal-10 |
| 13 | low | PC | Broken doc links in `runs/orchestrate-skill.md:174` and `runs/rebuild-pdf.md:273,278` | Make them same-folder links |
| 14 | low | PC (end of day) | `docs/12-status.md` is stale, and two of its follow-ups are already done (`RULE9_BLOCK` address, the shared must-be-signed list) | Fix at the end of the day |
| 15 | low | PC | `scripts/ses-event-simulate.mjs` and `scripts/bench-report-page.mjs` aren't documented anywhere | List them in the runbooks |
| 16 | low | PC | 24 PRD IDs are never named in a test. Real gaps: NFR-3 (admin and portal initial JS ≤ 250 KB gzipped has no gate) and ADM-CARE-04 | Name the IDs in the tests that prove them. Add an SPA gzip budget |
| 17 | low | PC | Built-site tests skip silently when `dist` is missing | `if (process.env.CI && !built) throw` |
| 18 | low | PC | `dependency-audit-allow.json:9-10` lists zod 4.6.5, which is no longer in the lockfile | Drop the entry |
| 19 | low | PC (workflow: needs the owner's yes) | `backup.yml` on UTC day 01 can make two monthly copies | Decide by the backup night's start day |
| 20 | low | PC (workflow: needs the owner's yes) | `scorecard.yml:49`: uploads run `if: always()` and hide the real failure | `if: success()` |
| 21 | low | PC | The favicon tile sits exactly on `markPaths`' 10 px minimum, and no test checks the tile ratios | Add a test over every `tileSvg` size and ratio |
| 22–24 | low | when touched | Very large files (`admin/src/api.ts` 2,633 lines, `db/src/triggers.ts` 2,638). 184 D1 result casts. Two SQL-snapshot tests | Split when next touched. Add `firstOf<T>` and `rowsOf<T>` helpers in db. The snapshots stay as drift guards |
| 25 | low | PC | `LICENSES/lucide.txt` vs the root-file rule in CLAUDE.md | Reword the rule |
| 26 | low | PC | The 07-A terms appendix keeps the v0.1 text with notes for later versions | Add a current-text copy, or a pointer to `legal-pages.ts` |
| 27 | low | PC | No automated check holds web copy to docs/07 word for word | Add a build test: sentences in `<main>`, prices removed, must exist in 07 and its appendices, with an allow-list for labels |

**CLAUDE.md lines that have drifted (finding 1):**
- portal ceiling 150,000 (it is 200,000 / 180,000)
- stale sizes "after the fourth admin Worker" (finance 433,812, invoices 564,184, jobs 856,445)
- "production has no D1" and "no `EMAIL_QUEUE`/widget until Phase 7"
- portal files are "local and staging only"
- 07-ZQ, 07-ZR and 07-ZT client lines marked "held" or "await the owner" (all approved and on)
- types are generated from `--env staging` "until production has its bindings"
- the root-file rule vs `LICENSES/`

**Passed:** titles unique (15–60 characters); descriptions 95–154 characters; canonicals; `lang="en-IN"`; sitemap (35 URLs); robots; JSON-LD parses everywhere; OG images 1200×630; RSS valid; `security.txt`; banned phrases, "&" and arrows clean.

**Not verified:** `pnpm typecheck`, `pnpm check`, and every package's tests except core; core coverage per file; Rich Results; live headers.

## Fixes (builder, 2026-12-12)

Branch `fix/pc-10-core` from `origin/main` cb074fea, PC builder, Opus 5.5 high. Tier B, no screens. Each commit cites PRD IDs and ends with the co-author line.

**Skills:** `simplify` (lens over the whole diff at the end, single pass without the Agent tool: the SPA budget now reads each file once; no other cleanup found) and `code-review` (loaded first; its forked run found no branch to review then, so its correctness lens was applied by hand: mutation checks proved the refund-list and receipt-sweep tests fail without their fix). Context7 (pnpm docs) for the `overrides` syntax in `pnpm-workspace.yaml`.

### Items
| Item | Result | Commit |
|---|---|---|
| Finding 3: IST day and time | **Fixed.** `istIsoDay(ms)` (YYYY-MM-DD in IST) and `istIsoTime(ms)` (HH:MM in IST) in `packages/core/src/dates.ts`, tested at 18:29:59.999 and 18:30 UTC, at the year and FY turn, against the hand-written offset form (fast-check) and for non-integer input. `offers.todayIst` re-exports `istIsoDay`. Every `toIsoDate(istDate(x))` copy in `packages/*` (core digest, expiry, export-invoice, invoices, paypal, stats, stripe; db digest, retention) and the raw `19_800_000` in core `refunds.istDayEndMs` use the helpers. App copies are left for admin-10 and portal-10 (brief). The SQL twins (`IST_DAY_START_SQL`, `istDayOfMsSql`, the 0079 text) stay SQL. | a58a4c8b |
| Finding 7 (core and db) | **Fixed.** Deleted after `git grep` showed no caller: `LUTS_MAX`, `PAYPAL_SIGNATURE_HEADERS`, `PAYPAL_INVOICE_ID_MAX`, `PAYPAL_REQUEST_ID_MAX`, `RECEIPT_SERIES`, `REFUND_SWEEP_MAX`, `ADVICE_BY_REF_SQL`, `CONSENT_WITHDRAW_ACTIONS_AF2`. Kept: `deedSchedulesEditable`, `OPEN_REFUND_STATUSES`, `REFUND_STATUSES`. New `packages/db/test/refund-open-statuses.test.ts` holds every open-refund status list in `src/refunds.ts` (5) and the schema's two partial indexes to `OPEN_REFUND_STATUSES`; the one `('requested')` list (the move to processing) is pinned as the only other. Mutation-checked. The inline use of `deedSchedulesEditable`'s rule is in apps (sessions). | c2eb628f |
| portal-10 D-C1 and D-C4 | **Done.** `DOCUMENT_KEYS` gains `"paid"` and `"bank"` after `"attached"`, with the lead's comments; a core test pins the order and the full list. **Expected until portal-10 fills the values:** jobs' exact-key tests (`apps/jobs/test/invoice-send.test.ts`) fail on the two new keys. | 7a26ec2f |
| portal-10 D-C8 | **Done.** `RECEIPT_PDF_PENDING_SQL` requires `f.refused_at IS NULL` (the bell check stays); a db test: a marked receipt with one failed night and no bell is left out, an unmarked one is picked. Mutation-checked. | 4a703c45 |
| portal-10 D-C20 | **Done.** The attachment file-name pattern ends in `\.pdf$`; a test refuses `xpdf`, `…xpdf`, `…_pdf`, `.pdf.exe`, a bare `.pdf` and `.PDF`. Every name jobs builds ends in `.pdf`. | dc45d2f9 |
| Finding 4 | **Fixed.** `testTimeout: 30_000` on web's `node` project; new `packages/ui/vitest.config.ts` with the same timeout and Vitest's default file pattern (the same 6 files run). | 3db08a1e |
| Finding 12 | **Fixed.** The 5 `noUselessStringRaw` in core `public-text.ts` are plain template literals. The web `useTemplate` is in `apps/web/src` (the designer's). | 3db08a1e |
| Finding 18 | **Fixed**, then superseded by M3 (the allow-list is now empty). | 3db08a1e, 82d0a7bd |
| security-10 M3 | **Fixed, needs the owner's yes** (own commit, can be dropped). Table below. `node scripts/dependency-audit.mjs`: **0 critical, 0 high**, 9 moderate, 2 low (was 11 high on the allow-list, 16 moderate, 3 low). `scripts/dependency-audit-allow.json` is `[]`. | 82d0a7bd |
| Finding 21 | **Fixed.** A brand test records every `tileSvg` call of the build (10 tiles: 16, 32, 48, 180, 192, 400, 512 ×3, 800) and checks each against `markPaths`' minimum pixel mark (computed: 10 px), even centring, a 2 px floor for scaled horizontals and the rounded corner. The 16 px favicon tile's 10 px mark sits **exactly on** the minimum (test records it). | 7762e0f8 |
| Finding 16: IDs | **Fixed in packages.** Named where package tests prove them: ADM-CARE-04, JOB-CRON-02 (core care-billing), ADM-SET-10 (core settings flags), NFR-4, WEB-G-05, POR-10 (ui contrast), NFR-5 (auth password, TOTP, sessions, CSRF), NFR-12 (core public-text), NFR-10 (new `packages/core/test/maintainability.test.ts`: strict TS base, core's coverage script and thresholds). **Left for their owners** (no package test proves them; the proving tests live in fenced folders): ADM-AUTH-10 (Access in front of admin: docs only), NFR-8, NFR-11, WEB-404, WEB-AI, WEB-CONTACT, WEB-G-01 to -04, -08, -15, WEB-HOME, WEB-HOW, WEB-PRICING, WEB-QUOTE, WEB-SVC-01/02/03/06, WEB-THANKS (apps/web/test, the designer); NFR-3 now named in core's worker-budget test. My count of IDs named in no test was 31 before (the audit said 24). | fac0d5a2 |
| Finding 16: NFR-3 | **Fixed.** `scripts/worker-budget.mjs` (already run by the admin and portal builds; no app file touched) measures each SPA's initial JavaScript: the scripts and module preloads in `dist/client/index.html` and their static imports, gzipped (zlib default), route `import()` chunks excluded; fails above 250,000 bytes. **Measured 2026-12-12:** admin **119,804** bytes (2 files: theme-boot.js and the entry; all 141 JS files together 1,471,138 at gzip -9), portal **143,046** bytes (3 files: the entry, the runtime and the markdown chunk it imports statically). Core tests cover the closure, the sum and the line; `worker-budget.d.mts` gains the types (and the missing `adminInvoices`). | ef52d5c8, a9f4f7cb |
| Finding 16: ADM-CARE-04 | **Checked.** Built and tested: no proration (core), a paused or cancelled plan not billed for a period it wasn't active on at the start (core), pause/resume/cancel effective today (admin `care.test.ts`). **Added:** a pause or cancel effective mid-period keeps that period billed whole and the next not due. **Gap, not a test gap:** the PRD's "pause/cancel with an effective date" (a chosen date) was never built; status changes take effect today (M3.5 decision 3, follow-up "ADM-CARE-04: effective-dated pause and cancel" still open in the M3.5 run file). That is admin work (admin-10) and, for a backdated cancel, a GST question; for the lead. | fac0d5a2 |
| Finding 2 | **Fixed.** docs/05 §2 read from the package.json files: no TanStack Query, react-hook-form, Radix, drizzle-zod, stripe SDK, `age` or pdf-lib fallback; zod 4.6.6; Playwright 1.64.1, axe 4.14.1, `@lhci/cli` 0.16.1 (**0.15.1 if the M3 commit is dropped**); Hono on every Worker; Sentry **planned, not installed**. Also the §12.3 `backup.yml` row and §13 errors/uptime (they repeated `age`, Object Lock and Sentry). docs/06:298 names each app's `src/components/` and native `<dialog>` (no Radix). The other §12.3 rows (`deploy-staging.yml`, `deploy-prod.yml` "placeholder") are stale too: left for the lead (CLAUDE.md has the current facts). | a5ef0405 |
| Finding 13 | **Fixed.** `runs/orchestrate-skill.md:174`, `runs/rebuild-pdf.md:273,278` are same-folder links. A scan of every tracked `.md` finds no other broken relative link (the remaining hits are site routes like `/privacy` in copy). | a5ef0405 |
| Finding 15 | **Fixed.** `ses-event-simulate.mjs`: runbook `ses-and-turnstile.md` Part 10. `bench-report-page.mjs`: runbook `cpu-baseline.md`, "Local micro-benchmark: one register page". | a5ef0405 |
| Finding 26 | **Fixed.** 07-A's status table has a "Current text" row pointing to `legal-pages.ts`/`legal.ts`. | a5ef0405 |
| security-10 L5, L6, L7 | **Fixed.** L5: V9 (Razorpay's unsigned event-id header; PayPal's CRC32 binding, no time window, no chain check) and V3 (link tokens in `sessionStorage`) with their compensating controls. L6: V12 TLS 1.2 done (HSTS preload deferred, L9), V14 backup encryption done (envelope integrity on IAM, L8), A02 `workers_dev` off, V3 Trusted Types and V16/A09 alerting **not done** (target: the lead's, and the owner's M4 sign-up). L7: one row per secret (below). | 2730fd3e |
| portal-10 D-C1/D-C4, jobs side (lead's added item, fence lifted for it) | **Done.** `apps/jobs/src/invoice-mail.ts` `documentData` fills `paid` ("1" when the balance is 0 or less, or the document is a tax or export invoice for a payment received, `header_extras.advance` an object: the signature trigger's own test; never on a credit note) and `bank` ("1" when the sealed issuer's `bank.inr` or `bank.swift` is a block). The advance mark is one more column in the shared `NOTE_FACTS_SQL`: **no new D1 read**. Note: issue seals whatever account is active whatever the house rule says (`issuerOf`), so `bank` follows the seal: "" only where no account was active (allowed only with the rule off) and on credit notes (sealed with none). Fixtures seal a made-up INR account by default; tests cover balance 0, both advance types, house rule off, a null SWIFT block and a credit note, plus a reminder with no account (mutation-checked). The jobs warm sample carries both keys. No email wording changed. | 890f52a5 |
| Bold "Archivo Fallback" (lead's added item, site-10 designer's measurement) | **Done with other numbers: needs the lead's choice.** `config.ts` fallbacks take `aliases` and a `weight`; the new face is `font-weight: 600 700; src: local("Arial Bold"), local("Arial-BoldMT")`, matched to Archivo at wght 600 by the existing generator (`build:fonts -- --measure-system`, which now measures Arial and Arial Bold from Windows 11's files). Generated: **size-adjust 94.15 %, ascent 93.25 %, descent 22.30 %, line gap 0.00 %**, not the designer's 103.45 % / 84.87 % / 20.3 %. Why: by the fonts' own advance widths Arial Bold (974.93/2048 = 0.476 em) is about 6 % **wider** than Archivo 600 (0.448 em), so it must shrink; at 103.45 % real Arial Bold would be about 10 % wider than Archivo 600. The designer's ascent and descent are exactly 0.878 and 0.210 divided by 1.0345, so only the scale differs; my guess is their browser did not resolve `local("Arial Bold")` (for example Linux without Arial) and the 103.45 % scaled an emboldened regular Arial; not verified (no Chromium on this PC). Hand-writing generated numbers would break the drift tests' rule, so I did not. A ui test pins the two faces, the weight range and both `local()` names. Own commit, droppable. | e10adb7a |
| Finding 1 | **Report only** (CLAUDE.md is the lead's): the exact lines follow. | — |

### Dependency changes (security-10 M3; the owner's yes needed, commit 82d0a7bd)
| Package | From | To | How | Released | Clears |
|---|---|---|---|---|---|
| `@lhci/cli` (apps/web, dev) | 0.15.1 | **0.16.1** (exact pin) | parent update | 2026-11-11 | tmp 0.0.33/0.1.0 (gone), extract-zip 2.0.1 ×2 (gone: `@puppeteer/browsers` 3.3.0 uses modern-tar), basic-ftp 5.3.1 → 6.2.6 (proxy-agent 8.0.3), zod 3.25.76 (gone: chromium-bidi 157 uses zod 4.6.7), ws 7.5.13 (gone) |
| ↳ lighthouse | 12.6.1 | 13.6.0 | with lhci | | |
| ↳ puppeteer-core | 24.43.1 | 25.19.0 | with lhci | 2026-11-25 | |
| `undici` (astro > unifont, build) | 8.11.2 | **8.14.1** | override `"undici@>=8.0.0 <8.12.2"` | 2026-12-04 | 4 undici advisories |
| `ws` (miniflare, `@cloudflare/vite-plugin`, puppeteer-core) | 8.21.0, 8.22.0 | **8.23.1** | override `"ws@8"` | 2026-11-27 | GHSA-37g9-w4hg-h9qr |
| `body-parser` (lhci > express) | 1.20.8 | **1.20.9** | override `"body-parser@>=1.20.0 <1.20.9"` | 2026-10-22 | GHSA-27r3-jxmh-p828 |

- Why overrides for ws and undici rather than parents: the wrangler, miniflare and Cloudflare plugin releases that carry ws 8.23 are under 7 days old (wrangler 4.171+ from 2026-12-07; `@cloudflare/vite-plugin` 2.x is a major), and they move workerd; unifont asks for `undici ^8.0.0`, so no astro update changes it. Each override is commented in `pnpm-workspace.yaml` with when to remove it.
- `minimumReleaseAge` (1 day) was never bypassed. **Not met by every transitive pick:** the lhci update resolved 13 new transitive versions published 1–6 days ago (allowed by pnpm's 1 day, newer than Renovate's 7): `tldts-core`/`tldts-icann` 7.6.6, `@sentry/conventions` 0.38.0, `brace-expansion` 5.1.4, `glob` 14.0.9, `minimatch` 11.0.12, `js-yaml` 5.6.0, `@sentry/{bundler-plugins,core,node,opentelemetry,server-runtime-injection,server-utils}` 11.26.0 (lighthouse 13's own Sentry dependency; dev only). Raising the release age for the install was refused by the permission system, so it was not done; pinning each would need 13 more overrides. For the lead and owner.
- Lighthouse 13 changes scoring; the CI LHCI run on the PR is the check (not run on this PC: no Playwright Chromium installed here). `lighthouserc.json` asserts categories only, so no removed audit id breaks it.

### Secrets register (docs/08 §4) rows added or corrected (L7)
`ERASURE_HASH_KEY`, `UNSUBSCRIBE_KEY`, `CF_ANALYTICS_TOKEN`, `BACKUP_PUBLIC_KEY_PEM` (a `backup` environment variable), `CF_ACCESS_DEPLOY_CLIENT_ID`/`_SECRET`, `TOTP_ENC_KEY_PREVIOUS`, `RAZORPAY_WEBHOOK_SECRET_PREVIOUS`, `STRIPE_WEBHOOK_SECRET_PREVIOUS`, `SES_EVENTS_TOKEN_PREVIOUS`; the age identity row is now the backup private key (`Backup-Keys`, opened only by `scripts/backup-decrypt.ps1`); gateway keys on the finance Worker, webhook secrets on jobs.

### Finding 1: CLAUDE.md lines for the lead (exact before → after)
1. "Worker budget" bullet: `portal 150,000 (raised in M6.4)` → `portal 200,000 with a plan line of 180,000 (M7.1 L3, M7.5 L47)`.
2. Same bullet: `after the fourth admin Worker: finance about 325,000, invoices about 518,000, jobs about 735,000` → `measured 2026-12-12: front 123,612, API 573,916, finance 440,539, invoices 581,359, portal 165,672, jobs 891,969 (jobs about 11 % under its ceiling)`. Add after the forbidden-modules sentence: `The admin and portal entries also hold the SPA's initial JavaScript to 250,000 bytes gzipped (NFR-3; admin 119,804, portal 143,046 on 2026-12-12).`
3. "Four Workers, one per host" bullet: `(bindings such as d1_databases are **not inherited**: staging binds techaust-staging; production has no D1 until Phase 7)` → `(bindings such as d1_databases are **not inherited**: staging binds techaust-staging, production techaust-prod)`.
4. "Sign-in emails and Turnstile on sign-in (M2.4b)" bullet: `production has no EMAIL_QUEUE and no widget until Phase 7` → `production has its own EMAIL_QUEUE and Turnstile widget since Phase 7`.
5. "The full client portal (M7.1)" bullet: `(downloads streamed from the portal's FILES binding, local and staging only)` → `(downloads streamed from the portal's FILES binding)`.
6. "Notifications and digest (M7.2)" bullet: `Refund emails to clients (held behind APPROVED_07ZQ/refundCopyGate until the owner approves 07-ZQ)` → `Refund emails to clients (07-ZQ approved; APPROVED_07ZQ on)`.
7. "Data protection (M7.4)" bullet: `Copy is 07-ZR: staff lines by the lead; client lines C1–C7 and the Rule 9 block await the owner.` → `Copy is 07-ZR (approved; APPROVED_07ZR on).`
8. "M6–M7 audit fixes" bullet: `client lines C1–C3 are gated off until the owner approves.` → `client lines C1–C3 approved (APPROVED_07ZT on).`
9. "Workers" convention: `(admin, portal and jobs generate from --env staging until production has its bindings)` → `(admin, portal and jobs generate from --env staging, whose bindings production mirrors binding for binding)`.
10. "The record" → Naming: `Only README.md, CLAUDE.md, CHANGELOG.md and LICENSE sit in the repo root (tools expect them there)` → `Only README.md, CLAUDE.md, CHANGELOG.md and LICENSE sit in the repo root as files (tools expect them there), plus LICENSES/ for third-party licence texts`.
11. Stack line (only if the M3 commit is kept): nothing to change (Lighthouse CI is not pinned there). Commands: nothing.

**Owner's answer, as relayed by the lead (about 17:05 IST, 2026-12-12):** "Yes, take them now" for 82d0a7bd, the 13 newer transitive picks included. The commit stays.

### Commands and results
- `node scripts/dependency-audit.mjs`: ok, 0 critical, 0 high, 9 moderate, 2 low.
- `bash tools/heavy.sh --log build pnpm build`: exit 0 (every bundle within its budget; numbers above).
- `pnpm --filter @techaust/core test`: 137 files, **2,756 passed**; coverage statements 98.08 %, branches 96.17 %, functions 98.32 %, lines 98.46 %.
- `pnpm --filter @techaust/db test`: 65 files, **1,138 passed**.
- `pnpm --filter @techaust/ui test`: 6 files, **474 passed**, 2 skipped (as before).
- `pnpm --filter @techaust/web test`: 49 files, **1,241 passed**, 1 skipped (after a fresh web build).
- `pnpm typecheck`: exit 0. `pnpm check`: exit 0 (lint 2,007 files: 14 warnings, 3 infos, none in changed files; every guard ok).
- `pnpm --filter @techaust/jobs test`: 54 files, **818 passed, 3 failed**: all three are the expected D-C1/D-C4 key-set checks (`invoice-send.test.ts` ×2, `reminders.test.ts` ×1: expected keys lack `"bank"` and `"paid"`), which pass once portal-10 fills the two values in `apps/jobs/src/invoice-mail.ts`.
- After the lead's added items: `pnpm --filter @techaust/jobs test` 54 files, **823 passed** (the three key-set failures are gone); `pnpm typecheck` exit 0; `pnpm check` ok (every guard; lint 14 warnings, 3 infos, none in changed files); `pnpm --filter @techaust/ui build:fonts -- --measure-system` exit 0; ui tests 6 files, **475 passed**, 2 skipped; web build exit 0 (the bold face is in the built stylesheet); web tests 49 files, **1,241 passed**, 1 skipped.
- Final `pnpm lint` (once, through heavy.sh): exit 0, 2,007 files, 14 warnings and 3 infos, none in a file this branch changed.

### Not verified
- Lighthouse CI with Lighthouse 13 (CI runs it on the PR).
- admin and portal Worker test suites (fenced apps, long; the ws override is exercised by the db, web and jobs suites, which run in workerd through the same miniflare).
- No hosted service touched.

### Open questions
1. The bold fallback's scale: the generated 94.15 % (from the font files) or the designer's 103.45 % (from their browser measurement)? A re-measure of CLS on Windows Chromium with real Arial Bold would settle it.
2. ADM-CARE-04's chosen effective date for pause and cancel: build it (admin-10) or narrow the PRD to "takes effect today"?
3. docs/05 §12.3 `deploy-staging.yml` and `deploy-prod.yml` rows are stale (lead).

## Review fixes (builder, 2026-12-12)

Branch `fix/pc-10-core` from 107e6dde, PC builder, Opus 5.5 high, Tier B, no screens. Reviewer's verdict SEND BACK; the lead's decisions applied as written.

**Skills:** `cloudflare:workers-best-practices` (the jobs Worker change: no new D1 read, values from the frozen row, no buffering or module state added), `cloudflare:web-perf` (the NFR-3 gate: per-file gzip as served, first-visit composition, on-demand chunks listed not gated), `simplify` (single inline pass, no Agent tool: missing files and import() targets as sets, a redundant layout filter dropped; kept: sharing the allow-list date check with `dependency-audit.mjs`, different shape, outside the diff) and `code-review` (medium, over 107e6dde..HEAD, forked helper read-only: 4 findings fixed in 5c1b0b8e, 1 pre-existing noted below). `cloudflare:wrangler` and `workers-profiling` not loaded: no config, binding or CPU change.

| # | Finding | Result | Commit |
|---|---|---|---|
| 1 (high) | `paid` "1" for any advance invoice | **Fixed** (lead's decision). `settled` = balance ≤ 0 and not a credit note; `paid` = settled and the frozen `paid_minor` or `tds_minor` > 0. `NOTE_FACTS_SQL` reads `d.paid_minor, d.tds_minor` (no `is_advance`, no new D1 read). `settled` added to `DOCUMENT_KEYS` after `paid` with its comment; `paid`'s reworded. Tests: advance at 118,000 → `""/""` (the chargeback case), advance at 0 → `1/1`, credited only → settled `1`, paid `""`, part paid → `""/""`, money and TDS, TDS alone, credit note never (even with a paid figure); reminder and send key sets and the warm sample carry `settled`. **Mutation:** the old advance shortcut put back fails exactly the chargeback case. | 48cd1a0b |
| 2 (high) | NFR-3 gate missed the shell | **Fixed.** A first visit = the entry's static graph + the layout chunk (`layout: "shell"` admin, `null` portal) + the route's static graph, each file once; every route printed, the heaviest gated at 250,000; `landing` reported (`dashboard`, `home`). Route chunks are the entry's and layout's `import()` targets; an `import()` a route makes later (zxcvbn dictionaries 605,532 + 221,851 + 11,020, the reports CSV builder 25,836) is printed "on demand, not gated". Allow-list `scripts/spa-budget-allow.json`: admin, `upTo` 350,000, reason as the lead gave it, "Lead", added 2026-12-12, expires 2027-01-11; expired, stale, malformed, over `upTo`, more than 30 days or dated ahead of the build's day all fail. An incomplete measurement gives no verdict. | 6cadeaa4, be48a188, 5c1b0b8e |
| 7 (low) | gate crash on external src, `data-src` | **Fixed** in the same rewrite: `https://…`/`//…`/`data:` listed as "not measured (off the site)", never read; an unreadable file is a problem, never ENOENT; attribute names anchored by a space (`data-src=` never matches); values quoted or not. | 6cadeaa4, 5c1b0b8e |
| 3 (low, finding 4) | `bank` for USD | **Fixed.** INR → the INR block, USD → the SWIFT block, any other currency → "". Tests: USD with only INR → "", USD with both → "1", INR with only SWIFT → "", EUR → "". | 48cd1a0b, 5c1b0b8e |
| 4 (low, finding 5) | anonymise trigger list | **Fixed.** `refund-open-statuses.test.ts` holds `clients_anonymise_no_open_refund`'s list to `OPEN_REFUND_STATUSES` as `refundTriggerStatements()` writes it and as installed (`sqlite_master`). Mutation-checked. The two admin lists: admin-10. | eb606244 |
| 5 (low, finding 6) | `istIsoTime` | **Fixed.** Re-exported from `offers.ts` beside `todayIst`, tested. | eb606244 |
| 6 (low, finding 8) | core test timeouts | **Fixed.** `testTimeout: 30_000` in core's `vitest.config.ts` (one setting; coverage unchanged: 98.08 % statements, 96.17 % branches). | eb606244 |
| 7 (low, finding 9) | docs | **Fixed.** docs/05 §12.3 `deploy-staging.yml` and `deploy-prod.yml` rows rewritten from the workflows and CLAUDE.md (prepare/build/deploy, seven Workers in order, health checks, the `production` environment, Time Travel bookmark, `stage: database`). The link edits in `runs/orchestrate-skill.md:174` and `runs/rebuild-pdf.md:273,278` reverted (quoted or proposed CLAUDE.md and 13 text). | 2175dbd2 |
| A (lead, mid-task) | bold "Archivo Fallback" | **Override.** The generator already measured Archivo at **wght 600** (`instance: { wght: 600 }`, avg 448.21 vs 431.78 at 400), so the weight was not the cause; the computed scale stays 94.15 %. A fallback may now carry a measured `sizeAdjust` (config.ts, with the lead's CLS figures in the comment); ascent, descent and line gap are still computed over it. **Final: size-adjust 103.45 %, ascent 84.87 %, descent 20.30 %, line gap 0.00 %.** The other fallbacks keep their computed scales (a ui test holds that only one override exists). | 9650d72c |
| B (lead, mid-task) | print status colours | **Done.** Palette names `success-700/-300`, `warning-700/-300`, `danger-700/-300`, `info-700/-300`; the semantic status tokens refer to them. **Variables for the website's print block:** `--color-success-700` (#44700e), `--color-warning-700` (#8f5b00), `--color-danger-700` (#b3261e), `--color-info-700` (#2b5797), each declared once in `:root` of `tokens.css` and `theme.css`, never overridden by a theme. E.g. `@media print { :root { --color-info: var(--color-info-700); } }`. No resolved colour changed; contrast tests green. | 6ae50481 |

**NFR-3, measured on a fresh build of this branch (gzip, zlib default, per file):**
- **admin:** entry 119,818 (2 files) + shell 105,248 (31 files); **landing `/` (dashboard) 259,990**; **heaviest `clients/:id` 339,845**; then reports 320,008, project 313,444, invoice 313,191, plan 298,383, payments 291,745, settings 287,684, approvals 282,009, document 270,375, lead 264,208, dashboard 259,990, time 250,797: **12 routes over 250,000**, so the allow-list entry is in place (`upTo` 350,000). The earlier build of this branch read 259,942 / 339,741, matching the reviewer's 259,942.
- **portal:** entry 143,061 (3 files, the layout is in it); **landing `/` (home) 146,330**; **heaviest profile 147,215**.

**Commands (each through `tools/heavy.sh`):**
- jobs: 54 files, **824 passed**. db: 65 files, **1,139 passed**. core: 137 files, **2,763 passed** (98.08 % statements, 96.17 % branches). ui: 6 files, **477 passed**, 2 skipped.
- `pnpm --filter @techaust/admin build` and `… portal build`: exit 0 (numbers above).
- `pnpm typecheck`: exit 0 (first run failed: the worktree lacked links for `packages/payments` and `packages/testing`; `pnpm install --frozen-lockfile --offline` fixed it; tsc's stray `.js` output from the failed run was deleted).
- `pnpm check`: exit 0. Final `pnpm lint`: see the reply.

**Not verified:** the bold fallback's CLS (no Chromium here; the 103.45 % is the lead's measurement); web tests and the web build after the token and font changes (the CSS only gains variables and the bold face's numbers); admin and portal Worker suites (fenced).

**Open (noted, not mine):** packages/email's `documentData` doesn't read `paid`, `settled` or `bank` yet, so the templates still say "due" on a settled invoice: the portal-10 designer's templates.

## Re-check (reviewer, 2026-12-12)

Copied by the lead from the reviewer's reply (the reviewer changes no files). Fix diff `107e6dde..ff9b5d36`, checked out at ff9b5d36; Opus 5.5, high. Skills: `code-review` (high, read-only fork, 6 points, each verified), `cloudflare:workers-best-practices` (the jobs change adds no D1 read, buffering or module state). No screens in this diff.

**Verdict: APPROVE.** Every earlier finding is fixed; one medium and five low findings, all follow-ups.

**Earlier findings, all fixed:**
1. High, `paid`/`settled`: `apps/jobs/src/invoice-mail.ts:98` is the lead's contract (`settled = !credit && balance_minor <= 0`, `paid = settled && (paid_minor > 0 || tds_minor > 0)`); the advance shortcut is gone; `NOTE_FACTS_SQL` carries `paid_minor`, `tds_minor`; `settled` in core `DOCUMENT_KEYS`, the warm sample and the reminder keys. Tests cover owed, paid in full, part paid, money plus TDS, TDS alone, credit notes alone ("1"/""), paid advance, chargeback-reopened advance (""/""), credit note (""/""). Mutations (`paid = settled`; `settled` without `!credit`; `NOTE_FACTS_SQL` without `tds_minor`) each failed exactly the expected case, then restored.
2. High, NFR-3 gate: entry + layout + route, gzipped per file, each counted once; the admin shell's `import()` counted (shell +105,248 in 31 files); a route's own later `import()` listed on demand (zxcvbn loads on first use, `password-policy.ts:28`). Admin passes only through `scripts/spa-budget-allow.json` (`upTo` 350,000, added 2026-12-12, expires 2027-01-11, Lead). Tested failures: expired, stale, malformed (every shape), over `upTo`, incomplete measurement (no verdict). Portal: heaviest profile 147,215, no entry.
3. Fully credited invoice: fixed by 1.
4. USD `bank`: INR block for INR, SWIFT for USD, "" otherwise (`invoice-mail.ts:76-80`), tested.
5. `clients_anonymise_no_open_refund` pinned to `OPEN_REFUND_STATUSES` as written and as installed.
6. `istIsoTime` re-exported and tested.
7. Script `src` parsing: off-site sources listed, never read; an unreadable file a problem, not a crash; `data-src` never matches; unquoted and single-quoted values read.
8. Core `testTimeout: 30_000`; coverage 98.08 % statements, 96.17 % branches.
9. docs/05 §12.3 deploy rows match the workflows (except finding 6); the quoted-text link edits reverted.
- A. Bold fallback: `packages/ui/src/fonts/config.ts:101` `sizeAdjust: 1.0345` with the measurement cited; `generated/fonts.css` 103.45 / 84.87 / 20.30 / 0.00 %; drift test passes; one override allowed.
- B. Status palette: `--color-{success,warning,danger,info}-{700,300}` declared once in `tokens.css` `:root` (and `theme.css` `@theme`), no theme override; semantic tokens refer to them; contrast and drift tests pass.

**Findings (follow-ups):**
1. Medium, `packages/ui/tokens/tokens.json:26-33` with `packages/ui/test/{brand,social,wallpapers}.test.ts`: the status colours are now in `palette`, so the "palette colours only" brand guards would pass a logo, social image or wallpaper painted in a status colour. Fix: leave the status keys out of those guards.
2. Low, pre-existing, `packages/email/src/index.ts:76`: `documentData` drops `paid`, `settled`, `bank` (comment stale); templates still say "due" and "pay by bank transfer" on a settled invoice. Already portal-10's.
3. Low, `apps/jobs/src/invoice-mail.ts:79` vs `packages/pdf/src/layout/invoice.ts:423-427`: a USD document whose seal holds only an INR account gets `bank` "" but the PDF prints the INR account (only with the "Bank details" house rule off). Decide when portal-10 wires the templates.
4. Low, `scripts/worker-budget.mjs:452,492`: the landing chunk is looked up only among the entry's `import()` targets; a landing route moved under the shell would fail every build loudly. Fix: look it up among all routes.
5. Low, `scripts/spa-budget-allow.json:8`: from 2027-01-12 every admin build fails (CI, staging, `deploy-prod.yml`) until admin-10's split lands or the entry is renewed. Record 2027-01-11 as a dated duty in 12.
6. Low, `docs/05-architecture.md:616`: "each followed by `scripts/prod-health.mjs`" overstates the workflow (admin is checked once, after its fourth Worker; the website only with `check_web`).

**Commands (each through `tools/heavy.sh`):** core 2,763 passed (98.08 / 96.17 %); db 1,139; ui 477 (2 skipped); jobs 824; email 205; mutation runs as above; `pnpm typecheck` exit 0; `pnpm check` exit 0; admin build exit 0 (entry 119,818 + shell 105,248; dashboard 259,990; heaviest client 339,845 under `upTo`; 12 routes over 250,000, allowed until 2027-01-11); portal build exit 0 (entry 143,061; home 146,330; heaviest profile 147,215). Not verified: web build and tests after the font and token changes, the fallback's CLS in a browser, the admin and portal Worker suites. Logs copied to `.logs/rc10-core/`.

## Lead's triage of the re-check (2026-12-12)

- **1 fixed** (lead, this branch): the three brand guards leave out `^(success|warning|danger|info)-` keys (`STATUS_KEY`); ui 477 passed, 2 skipped.
- **4 fixed** (lead): the landing chunk is looked up among every route (entry's and layout's); new test with a landing route imported by the layout; `worker-budget.test.ts` 53 passed.
- **6 fixed** (lead): docs/05 §12.3 now says admin is checked once after its fourth Worker, portal and jobs after theirs, the website only with `check_web`.
- **2, 3** stay with portal-10 (sent with the email contract); 3 is decided there when the templates read `bank`.
- **5** goes into `docs/12-status.md` as a dated duty: 2027-01-11, admin's NFR-3 allow-list entry ends.
- The website checks after the font and token changes run in CI on this PR and on `fix/pc-10-web` after it takes `main`.
