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
