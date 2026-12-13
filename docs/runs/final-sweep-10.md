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
