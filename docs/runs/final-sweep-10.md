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
