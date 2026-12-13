# Run: parallel cloud sessions, 2026-12-12 (project-10)

Status: running. The plan is [project-10](project-10.md), approved by the owner on 2026-12-12: the PC plus 2 cloud sessions, with one production deploy after the final sweep. Usage at the start was 23 % (the 5-hour window resets at 16:40 IST).

## Plan

| # | Session name | Task | Tier | Branch | Run file | Copy file | Migrations | Merges |
|---|---|---|---|---|---|---|---|---|
| 1 | `admin-10` | stream A: every admin screen at 10/10 | B (A per item) | `design/admin-10` | `docs/runs/admin-10.md` | 07-ZW | none in this run | after the PC's S and Q |
| 2 | `portal-10` | streams P then D: portal, then PDFs and emails | B (A per item) | `design/portal-10` | `docs/runs/portal-10.md` | 07-ZX | none in this run | after admin-10 |

The PC runs stream W (website; the saved footer-compact work joins it), then S (security), F (performance) and Q (code and content). These use at most 2 agents and 1 browser. The PC owns `apps/web` and the shared packages; the cloud sessions don't edit them.

## Prompts (exactly as sent)

### Task 1: `admin-10`

```text
You are the TASK LEAD for ONE task of the TecHaust rebuild, running as a cloud session. A MAIN SESSION on the owner's PC controls 2 parallel cloud sessions (and runs the website stream (W) and the security, performance and code streams (S, F, Q) of project-10 on the PC itself): it relays the owner's answers, posts usage readings, turns on auto-merge and Auto-fix, and alone keeps the record. You do the whole task inside this session with your own agents.

START
1. The SessionStart hook's note must not say "MODEL IS …, NOT Opus 5.5". If it does, stop and say so in one line.
2. Run `bash scripts/cloud-check.sh`. Any FAIL: stop and report the whole output.
3. Read CLAUDE.md (all rules apply, including "In a cloud session"), docs/12-status.md, docs/13-decisions.md (never re-ask a decided question), docs/14-models-and-usage.md §2–§5 and §9, docs/runs/README.md, docs/runbooks/cloud-sessions.md ("What runs where" and Part 4), and the files named in YOUR TASK below.
4. Load every skill that fits (docs/14 §9). Every agent you start loads its own fitting skills too.
5. Create your branch (named in YOUR TASK) from origin/main and push it. Create your run file docs/runs/<name>.md (docs/runs/README.md format) with a "Status:" line at the top that you keep current (e.g. "Status: builder running", "Status: WAITING ON OWNER (Q1, Q2)", "Status: BLOCKED (<why>)", "Status: PR READY <url>"). Commit and push it now. The main session's watcher reads only that line, from your pushed branch: push every change to it, and start it with the keyword when one applies (PR READY, WAITING ON OWNER, BLOCKED, FAILING, SENT BACK, merged, abandoned): a keyword later in the line is not seen.

AGENTS AND USAGE
- Order inside the task (CLAUDE.md): Tier A: analyst drafts the brief, you write the final brief in the run file; builder (Tier A: stops after schema, migrations, core logic and API for the analyst's early check) → Tiers A and B: analyst early check (GO/CHANGE) → designer (screens, its own screenshots) → reviewer (code + visual) → fixes → re-check (a second review after any critical or high finding).
- At most 2 agents at once in this session, at most 1 using a browser (TECHAUST_PORT_OFFSET=0). Every agent on Opus 5.5 at high; never Sonnet, Haiku, Fable, Explore, Plan, general-purpose or claude agents.
- Before EVERY agent start run `node tools/agent-slots.mjs --cloud --running <n> --browsers <n> [--browser] --reading <pct> --reading-at <ISO time>` with the newest "USAGE <pct> at <ISO time>" message from the main session (first reading: USAGE 23 at 2026-12-12T15:17+05:30). Start no new agent while the latest reading is over 85 %, whatever agent-slots says (the lead's pacing rule, 2026-11-01). Never edit or commit docs/runs/usage-reading.md. "start: no" means wait; running agents keep going and commit as they go.
- Each builder or designer works in its own worktree on a sub-branch named `fix/<session name>-<step>` (e.g. fix/<name>-r1), made from origin/<your branch>, and pushes only that; you merge it into your branch. The watcher counts pushes to `fix/<session name>-*` as activity, so other names look like silence.
- Record each agent's model and effort from `node tools/model-audit.mjs` in the run file's "Usage:" line; check it before every review.
- Heavy commands only through `bash tools/heavy.sh --log <name> <command>`.

LIMITS
- Never deploy, never touch staging, production, Cloudflare, AWS, DNS, GitHub settings or secrets. Never push to main, never merge a PR, never turn on auto-merge.
- Never edit docs/12-status.md, docs/13-decisions.md, CHANGELOG.md, CLAUDE.md, `.claude/settings.json`, `.claude/agents/*` or memory. Put your decisions in the run file under "Lead decisions (for 13)", the CLAUDE.md lines you propose under "Proposed CLAUDE.md text", and leftovers under "Follow-ups (for 12)"; the main session copies them.
- Workflow files (.github/workflows/*) need the owner's yes: ask, don't change.
- No database migrations in this run. If your task turns out to need one, stop that item, record it under "Follow-ups (for 12)" and carry on with the rest.
- Worker budgets on main: ceilings admin front 150,000, admin API 800,000, admin finance 800,000 (plan line 500,000), admin invoices 800,000 (plan line 650,000), portal 150,000, jobs 1,000,000 (jobs was about 871 K at the last record: watch it); read the current numbers on main with the build's `scripts/worker-budget.mjs` output first. Write your branch's numbers in the run file. If your task would cross a ceiling or a plan line, stop that item and ask.
- Commit identity: TecHaust Technologies <admin@techaust.com> (repo-local). Conventional commits with PRD IDs. End every commit message with: Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>. Commit and push at least every 20 minutes and at each finished layer.

QUESTIONS FOR THE OWNER
- Do NOT use AskUserQuestion here. Write each question in the run file under "Questions for the owner" as multiple choice, the recommended option first and marked "(Recommended)", with plain-English context. New user-facing wording goes word for word into the copy file named in YOUR TASK as numbered lines with your recommendation; it counts as a question. Until approved, a new line shows "[Placeholder]" in code.
- Set "Status: WAITING ON OWNER (…)", commit, push, and KEEP WORKING on everything the question doesn't block. Only when nothing else can move, end your turn with the first line "WAITING ON OWNER: <session name>".
- The owner's answers arrive as messages from the main session; record each answer in the run file with the date.

FINISH
- Done = review APPROVE, every critical/high/medium/low finding fixed or kept with a reason, re-check passed, then `bash tools/heavy.sh --log check pnpm check` and `bash tools/heavy.sh --log test pnpm test` green on your branch tip (state the exact numbers). (A docs-only task: the reviewer's APPROVE and `pnpm check` are enough.)
- Before opening the PR, merge origin/main into your branch and re-run the checks.
- Open the PR: `bash tools/cloud-pr.sh --title "<conventional title with PRD IDs>" --body-file <file>`; the body says what changed, what ran and passed, what wasn't verified, the migrations and the Worker bytes, and ends with: 🤖 Generated with [Claude Code](https://claude.com/claude-code)
- Set "Status: PR READY <url>", push, and end your turn with the first line "PR READY: <url>" and a five-line summary. Stay open: the main session may send merge, renumbering or CI fixes, which you do on the same branch (set the Status line back to what you are doing, and to PR READY again when done).
- Stop every dev server you started before you end a turn.

THE BAR (owner, 2026-12-12, docs/13 rows of that date; plan docs/runs/project-10.md, read it whole): "make the whole project 10/10 on every aspects ... the bar is very high as per the industry standards." The owner approved project-10's seven streams, PC plus 2 cloud sessions, and one production deploy after the final sweep (you never deploy). Your stream must pass project-10's gates ("What 10/10 means"): WCAG 2.2 AA (axe 0 violations at 1440/768/375 px in both themes; keyboard, 200 % zoom, 320 px reflow, forced colours, text spacing 1.4.12, reduced motion; NVDA on Chrome for the main flows where possible), every state designed (empty, loading, error, offline, success, long data, many rows), docs/06 rules (tokens only, DateField/FormField/DataTable, 44 px targets, the in-app theme over the OS theme), no defect 320-1920 px, plus code quality, tests for every rule you touch, and the Free-plan budgets. Finish only when no finding is open at critical, high, medium or low, except copy waiting on the owner.
ORDER: (1) audit: one reviewer agent (browser) sweeps every screen live and writes numbered findings (severity, screen, width/theme, screenshot path, suggested fix) into your run file; a second agent (reviewer, no browser) reads the code of the same area for logic, state and accessibility-markup defects; (2) copy questions as one numbered page in your copy file, Status WAITING ON OWNER, keep working; (3) fixes: designer for screens, builder for logic (a fix touching money, tax, payments, client scoping, staff auth or deleting data is Tier A: analyst early check first); shared components first; (4) reviewer re-check of every gate, a second review after any critical or high finding.
SHARED CODE FENCE: packages/ui, packages/core, packages/db, packages/auth, apps/web and .github are edited by nobody in your session; if a fix needs them, record it under "Follow-ups (for 12)" with the exact change and carry on. The PC's security stream may send you findings in your area by message: treat them as audit findings.
Local data: `pnpm dev:secrets`, `pnpm db:migrate:local`, `pnpm db:seed:local`, `pnpm invite --email owner@example.test --role owner` (local only), `pnpm portal:sample`, and the admin sample data in apps/admin/e2e/sample-data.ts (E2E_SAMPLE=1) so lists, long names and many rows are exercised. Never use real personal data.

YOUR TASK: stream A of project-10: every admin screen at 10/10 (docs/13 rows of 2026-12-12).
- Session name: admin-10. Branch: design/admin-10. Run file: docs/runs/admin-10.md. Copy file: docs/07-content-appendix/ZW-admin-10.md (new; staff-only lines may be approved by the main session under the owner's delegation, client-facing lines go to the owner).
- Scope: apps/admin (the SPA in apps/admin/src and, only for defects the screens expose, apps/admin/worker). Every route under apps/admin/src/routes (about 45 areas: sign-in, invite, account and notifications, dashboard with finance and usage tiles, leads, clients and tabs, projects, documents, invoices and notes, payments, advices, reconciliation, approvals, requests, care plans, time, catalogue, reports, emails, audit, users, settings) in every role that sees it (owner, accountant, staff) and every state.
- Read first: CLAUDE.md "Admin API pattern" and "UI", docs/06-design-system.md §5.4, docs/runs/project-10.md, docs/runs/full-audit-m6-m7.md and docs/runs/final-sweep.md (what was already fixed).
- Tier B overall; any item touching money, tax, payments, scoping, staff auth or deletion is Tier A.
- Agents: audit (reviewer with browser + reviewer without), then designer and builder (one at a time if both need the same files), then reviewer re-check.
- Other work nearby: the cloud session portal-10 owns apps/portal, packages/pdf, packages/email and apps/jobs; the PC owns apps/web and the shared packages. Avoid all of those.
- Merge order: after the PC's security (S) and code (Q) PRs; the main session tells you when to take origin/main in.
```

### Task 2: `portal-10`

```text
You are the TASK LEAD for ONE task of the TecHaust rebuild, running as a cloud session. A MAIN SESSION on the owner's PC controls 2 parallel cloud sessions (and runs the website stream (W) and the security, performance and code streams (S, F, Q) of project-10 on the PC itself): it relays the owner's answers, posts usage readings, turns on auto-merge and Auto-fix, and alone keeps the record. You do the whole task inside this session with your own agents.

START
1. The SessionStart hook's note must not say "MODEL IS …, NOT Opus 5.5". If it does, stop and say so in one line.
2. Run `bash scripts/cloud-check.sh`. Any FAIL: stop and report the whole output.
3. Read CLAUDE.md (all rules apply, including "In a cloud session"), docs/12-status.md, docs/13-decisions.md (never re-ask a decided question), docs/14-models-and-usage.md §2–§5 and §9, docs/runs/README.md, docs/runbooks/cloud-sessions.md ("What runs where" and Part 4), and the files named in YOUR TASK below.
4. Load every skill that fits (docs/14 §9). Every agent you start loads its own fitting skills too.
5. Create your branch (named in YOUR TASK) from origin/main and push it. Create your run file docs/runs/<name>.md (docs/runs/README.md format) with a "Status:" line at the top that you keep current (e.g. "Status: builder running", "Status: WAITING ON OWNER (Q1, Q2)", "Status: BLOCKED (<why>)", "Status: PR READY <url>"). Commit and push it now. The main session's watcher reads only that line, from your pushed branch: push every change to it, and start it with the keyword when one applies (PR READY, WAITING ON OWNER, BLOCKED, FAILING, SENT BACK, merged, abandoned): a keyword later in the line is not seen.

AGENTS AND USAGE
- Order inside the task (CLAUDE.md): Tier A: analyst drafts the brief, you write the final brief in the run file; builder (Tier A: stops after schema, migrations, core logic and API for the analyst's early check) → Tiers A and B: analyst early check (GO/CHANGE) → designer (screens, its own screenshots) → reviewer (code + visual) → fixes → re-check (a second review after any critical or high finding).
- At most 2 agents at once in this session, at most 1 using a browser (TECHAUST_PORT_OFFSET=0). Every agent on Opus 5.5 at high; never Sonnet, Haiku, Fable, Explore, Plan, general-purpose or claude agents.
- Before EVERY agent start run `node tools/agent-slots.mjs --cloud --running <n> --browsers <n> [--browser] --reading <pct> --reading-at <ISO time>` with the newest "USAGE <pct> at <ISO time>" message from the main session (first reading: USAGE 23 at 2026-12-12T15:17+05:30). Start no new agent while the latest reading is over 85 %, whatever agent-slots says (the lead's pacing rule, 2026-11-01). Never edit or commit docs/runs/usage-reading.md. "start: no" means wait; running agents keep going and commit as they go.
- Each builder or designer works in its own worktree on a sub-branch named `fix/<session name>-<step>` (e.g. fix/<name>-r1), made from origin/<your branch>, and pushes only that; you merge it into your branch. The watcher counts pushes to `fix/<session name>-*` as activity, so other names look like silence.
- Record each agent's model and effort from `node tools/model-audit.mjs` in the run file's "Usage:" line; check it before every review.
- Heavy commands only through `bash tools/heavy.sh --log <name> <command>`.

LIMITS
- Never deploy, never touch staging, production, Cloudflare, AWS, DNS, GitHub settings or secrets. Never push to main, never merge a PR, never turn on auto-merge.
- Never edit docs/12-status.md, docs/13-decisions.md, CHANGELOG.md, CLAUDE.md, `.claude/settings.json`, `.claude/agents/*` or memory. Put your decisions in the run file under "Lead decisions (for 13)", the CLAUDE.md lines you propose under "Proposed CLAUDE.md text", and leftovers under "Follow-ups (for 12)"; the main session copies them.
- Workflow files (.github/workflows/*) need the owner's yes: ask, don't change.
- No database migrations in this run. If your task turns out to need one, stop that item, record it under "Follow-ups (for 12)" and carry on with the rest.
- Worker budgets on main: ceilings admin front 150,000, admin API 800,000, admin finance 800,000 (plan line 500,000), admin invoices 800,000 (plan line 650,000), portal 150,000, jobs 1,000,000 (jobs was about 871 K at the last record: watch it); read the current numbers on main with the build's `scripts/worker-budget.mjs` output first. Write your branch's numbers in the run file. If your task would cross a ceiling or a plan line, stop that item and ask.
- Commit identity: TecHaust Technologies <admin@techaust.com> (repo-local). Conventional commits with PRD IDs. End every commit message with: Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>. Commit and push at least every 20 minutes and at each finished layer.

QUESTIONS FOR THE OWNER
- Do NOT use AskUserQuestion here. Write each question in the run file under "Questions for the owner" as multiple choice, the recommended option first and marked "(Recommended)", with plain-English context. New user-facing wording goes word for word into the copy file named in YOUR TASK as numbered lines with your recommendation; it counts as a question. Until approved, a new line shows "[Placeholder]" in code.
- Set "Status: WAITING ON OWNER (…)", commit, push, and KEEP WORKING on everything the question doesn't block. Only when nothing else can move, end your turn with the first line "WAITING ON OWNER: <session name>".
- The owner's answers arrive as messages from the main session; record each answer in the run file with the date.

FINISH
- Done = review APPROVE, every critical/high/medium/low finding fixed or kept with a reason, re-check passed, then `bash tools/heavy.sh --log check pnpm check` and `bash tools/heavy.sh --log test pnpm test` green on your branch tip (state the exact numbers). (A docs-only task: the reviewer's APPROVE and `pnpm check` are enough.)
- Before opening the PR, merge origin/main into your branch and re-run the checks.
- Open the PR: `bash tools/cloud-pr.sh --title "<conventional title with PRD IDs>" --body-file <file>`; the body says what changed, what ran and passed, what wasn't verified, the migrations and the Worker bytes, and ends with: 🤖 Generated with [Claude Code](https://claude.com/claude-code)
- Set "Status: PR READY <url>", push, and end your turn with the first line "PR READY: <url>" and a five-line summary. Stay open: the main session may send merge, renumbering or CI fixes, which you do on the same branch (set the Status line back to what you are doing, and to PR READY again when done).
- Stop every dev server you started before you end a turn.

THE BAR (owner, 2026-12-12, docs/13 rows of that date; plan docs/runs/project-10.md, read it whole): "make the whole project 10/10 on every aspects ... the bar is very high as per the industry standards." The owner approved project-10's seven streams, PC plus 2 cloud sessions, and one production deploy after the final sweep (you never deploy). Your stream must pass project-10's gates ("What 10/10 means"): WCAG 2.2 AA (axe 0 violations at 1440/768/375 px in both themes; keyboard, 200 % zoom, 320 px reflow, forced colours, text spacing 1.4.12, reduced motion; NVDA on Chrome for the main flows where possible), every state designed (empty, loading, error, offline, success, long data, many rows), docs/06 rules (tokens only, DateField/FormField/DataTable, 44 px targets, the in-app theme over the OS theme), no defect 320-1920 px, plus code quality, tests for every rule you touch, and the Free-plan budgets. Finish only when no finding is open at critical, high, medium or low, except copy waiting on the owner.
ORDER: (1) audit: one reviewer agent (browser) sweeps every screen live and writes numbered findings (severity, screen, width/theme, screenshot path, suggested fix) into your run file; a second agent (reviewer, no browser) reads the code of the same area for logic, state and accessibility-markup defects; (2) copy questions as one numbered page in your copy file, Status WAITING ON OWNER, keep working; (3) fixes: designer for screens, builder for logic (a fix touching money, tax, payments, client scoping, staff auth or deleting data is Tier A: analyst early check first); shared components first; (4) reviewer re-check of every gate, a second review after any critical or high finding.
SHARED CODE FENCE: packages/ui, packages/core, packages/db, packages/auth, apps/web and .github are edited by nobody in your session; if a fix needs them, record it under "Follow-ups (for 12)" with the exact change and carry on. The PC's security stream may send you findings in your area by message: treat them as audit findings.
Local data: `pnpm dev:secrets`, `pnpm db:migrate:local`, `pnpm db:seed:local`, `pnpm invite --email owner@example.test --role owner` (local only), `pnpm portal:sample`, and the admin sample data in apps/admin/e2e/sample-data.ts (E2E_SAMPLE=1) so lists, long names and many rows are exercised. Never use real personal data.

YOUR TASK: streams P and D of project-10: every client-portal screen, then every PDF layout and email, at 10/10 (docs/13 rows of 2026-12-12).
- Session name: portal-10. Branch: design/portal-10. Run file: docs/runs/portal-10.md. Copy file: docs/07-content-appendix/ZX-portal-10.md (new; every client-facing line goes to the owner).
- Scope P: apps/portal (SPA and, only for defects the screens expose, apps/portal/worker): sign-in and callback, home, projects, shared files, invoices and pay (Razorpay, Stripe, PayPal in GATEWAY_TRANSPORT=stub), pay-return, receipts, offers and the emailed offer link /o, "I've paid", profile, requests, not-found; signed-in and emailed-link paths; every state.
- Scope D (after P's audit is written): packages/pdf (every layout: proposal, estimate, certificate, tax/export invoice, proforma, credit and debit notes, advance invoice, supplier duplicate, receipt, statement, deed; long data, both currencies, page breaks per visual/layout-audit.spec.ts) and packages/email plus apps/jobs email templates (HTML and plain text, dark-mode clients, 07 copy). Rendering is local only (Browser Run locally or the pdf visual specs); never touch hosted services.
- Read first: CLAUDE.md "Client login", "Send and accept", "PDFs", "Receipts, refunds", "The full client portal"; docs/runs/project-10.md; docs/runs/m7.1-portal.md; docs/runs/full-audit-m6-m7.md.
- Tier B overall; anything in money, payments, scoping (forClient) or auth is Tier A. Frozen documents and PDF envelopes are sealed: never change what an issued document's seal covers; a layout fix that changes a sealed layout id needs a new layout version, as the code already does (ask if unsure).
- Agents: audit (reviewer with browser + reviewer without), then designer and builder, then reviewer re-check; P first, then D.
- Other work nearby: the cloud session admin-10 owns apps/admin; the PC owns apps/web and the shared packages. Avoid those.
- Merge order: after admin-10; the main session tells you when to take origin/main in.
```

## Orchestrator log (main session)

| Time (IST) | Session | Event | Action | Basis |
|---|---|---|---|---|
| 15:17 | all | started from the desktop app | watcher armed, heartbeat every 30 minutes | SKILL.md step 4 |
| 15:55–16:50 | both | security and code findings routed; owner's answers (Q1–Q4, X1–X26) and staff lines (ZW S1–S18, ZX-S1–S3) relayed | logged in 13 | SKILL.md steps 5, 7 |
| 16:22 | all | usage 96 %, reset 16:40 IST | no new agents anywhere until the reset; running agents commit as they go. On resume: `/orchestrate resume` (re-arm watcher, send the new reading, resume PC agents by message) | SKILL.md step 6 |
| 16:45 | all | window reset; PC agents resumed by message, sessions sent USAGE 0 | resumed | SKILL.md resume |
| 17:20–18:15 | PC | W and core reviews: both SEND BACK (W: /blog Lighthouse SEO; core: `paid` on a reopened advance invoice, NFR-3 gate false pass); both fix rounds done (web 985562ce, core ff9b5d36); re-checks wait for the reset | owner answers X45–X51, Q8 relayed; ZW batch 4 approved | SKILL.md steps 7, 8 |
| 18:15 | all | usage 83 %, reset 21:40 IST | no new agents anywhere; re-checks after the reset | SKILL.md step 6 |
| 18:21–21:21 | all | usage 85 → 99 %; everything paused; owner answered X52, X53; lead answered portal-10 Q9 (A: portal-10 edits four admin preview mirror lines, 13 row) | no new agents | SKILL.md steps 6, 7 |
| 21:44 | all | window reset (0 %); sessions sent USAGE 0 and "continue"; PC re-check of `fix/pc-10-core` (ff9b5d36) started; web re-check follows it | resumed | SKILL.md resume |
| 22:15 | PC | core re-check APPROVE (1 medium, 5 low follow-ups); lead fixed the medium and lows 4 and 6 (60e2c31d); [#231](https://github.com/techaust/techaust_platform/pull/231) opened, auto-merge squash, Auto-fix on; web re-check running | portal-10 sent items 2 and 3 | SKILL.md step 8 |
| 22:45 | PC | [#231](https://github.com/techaust/techaust_platform/pull/231) merged (b1389bd3); web re-check APPROVE (1 medium, 3 low; lead fixed all after taking main in, 3b4c3ecc); [#232](https://github.com/techaust/techaust_platform/pull/232) opened, auto-merge squash, Auto-fix on | admin-10 and portal-10 told to take main in | SKILL.md step 8 |
| 22:51 | PC | [#232](https://github.com/techaust/techaust_platform/pull/232) merged; stream F audit (reviewer) running ([perf-10](perf-10.md)); portal-10 Q10 answered A (13 row) | sessions told; usage 46 % | SKILL.md step 8 |
| 23:22 | PC | perf-10 audit SEND BACK (2 high): findings sent to admin-10 (NFR-3 shell import, signed-out loads, theme-boot, zxcvbn, warm routes) and portal-10 (sign-in CSS, chunk name, font preload); PC builder on findings 4 and 7 (`fix/perf-10`); portal-10 X54–X56 approved by the owner (13 row); stream D review APPROVE (2 medium, 7 low) | usage 64 %, the 85 % stop expected ~23:55, reset 02:40 IST | SKILL.md steps 5–7 |
| 23:50 | PC | perf-10 builder done (findings 4, 7; `fix/perf-10` @ 2dffa5ec): the EXPLAIN sweep sees aliased and unconstrained index scans; web Worker minified, 145,905 bytes, budgeted; 6 reads allow-listed "index pending, lead's decision" | no new PC agent at 76 %: the designer (finding 5), the analyst (the 6 reads) and the re-check start after the 02:40 reset | SKILL.md step 6 |
| 00:21 (13 Dec) | PC | usage 90 %: no new agents anywhere until the 02:40 IST reset; admin-10 batch 5 (S24 rev, S42–S44) approved by the lead (13 row); admin-10 d1 and b4w merged; portal-10 D3 merged, final re-check next | after 02:40: PC designer (perf-10 finding 5), analyst (the 6 reads), perf-10 re-check; both sessions resume | SKILL.md step 6 |
| 02:46 (13 Dec) | PC | resume after the 02:40 reset (usage 2 %); both sessions told to continue; PC: designer (perf-10 finding 5, fallback font metrics) and analyst (plan for the 6 reads) started | next reset 07:40 IST | SKILL.md resume |

## PR reviews (main session)

| PR | Session | Verdicts in the run file | CI | Migrations | Workflows | Worker bytes | OPEN tags | Copy approved | Result |
|---|---|---|---|---|---|---|---|---|---|

## Lessons

## Handover (main session)
| 2026-12-13 03:45 | PC lost DNS for a few minutes (watcher "git failing"); both PC agents stopped and were resumed by message from their last commits. admin-10 WAITING on 07-ZW batch 6 (S45, S46, staff-only): approved by the lead under delegation (13). Analyst's six-reads plan finalised in perf-10.md; builder `fix/perf-10-indexes` started. |
| 2026-12-13 03:55 | portal-10 PR READY #233. Review: verdicts, fence, migrations (none), workflows (none), copy hold; **SEND BACK**: CodeQL fails with 17 high alerts, 15 on lines the PR adds (ReDoS trims and HTML extraction in `packages/email/src/templates.ts`, `apps/jobs` admin URL trims; incomplete sanitisation in tests). 2 on main's lines (`packages/pdf/src/format.ts:37` to portal-10; `scripts/check-spa-headers.mjs:140` to the PC). perf-10 indexes part 1 done (rows read now independent of history: stage counts 7,081→95, next five 7,137→104, ageing 29,185→259); analyst's early check running. |
| 2026-12-13 04:00 | admin-10 WAITING on 07-ZW batch 7 (S47, staff-only): approved by the lead (13); its review 1 sent b4 back, fixes d2 and b5 running. |
| 2026-12-13 04:15 | perf-10 early check SEND BACK: F1 high (remittance-advised card/PayPal payments stay in `payments_proof_awaited`; `proofMissingSql` scanned the whole index per row, about 2·A²), fix by driving it from the document's allocations and dropping advised payments from arm 2; F2 medium (migration meta not formatted). The builder's four plan changes accepted. Designer F5: home 412 CLS 0.0801 → 0.0001; `ch` container tokens to `em` next; three text-wrap cases kept (≤ 0.0233). |
| 2026-12-13 04:55 | perf-10: designer and index builder merged into `fix/perf-10` (d0a3fd0b; `pnpm check` ok); early check F1/F2 fixed (advised card payments: counts 997,380 → 1,330 rows at 600); re-check (reviewer) running. portal-10 BLOCKED: the only CodeQL alert left is main's `scripts/check-spa-headers.mjs:140`, fixed by the PC in 8c62f140 + 3c9fb541; portal-10 told to cherry-pick them. Lead decision: P and F merge in whichever order they are ready; the second takes main in and regenerates the portal warm fixture. |
| 2026-12-13 05:05 | portal-10 PR READY #233 again (spa-headers fix cherry-picked). Review: verdicts (three reviews APPROVE, re-check FIXED incl. R-D1/R-D4), models Opus 5.5 high, contains main, no migration or workflow, fence (the three agreed admin mirror lines only), bytes (portal 167,944; jobs 913,559 < 1,000,000), tags, copy (X1–X56 approved; ZX-S lines by the lead), no new `[Placeholder` outside the copy switch, `PAYMENTS_LIVE_ALLOWED` untouched: **pass**. Auto-merge (squash) and Auto-fix on; merges when CodeQL and `checks` are green. Requests 4–8 plus R-D2, R-D5, R-D6 go to the PC's core/db follow-up task. |
| 2026-12-13 05:45 | #233 (portal-10) **merged** (CodeQL and checks green). perf-10 re-check APPROVE; the lead fixed lows 2–4 (run file status, Capsize licence listed, web source maps), kept 1 and 5 as follow-ups; took main (#233) in, regenerated the warm fixtures, `pnpm check` ok; **PR #234** opened, auto-merge (squash) and Auto-fix on. `portal-styles.test.ts` fails on this Windows PC on main too (CI passes): sent to portal-10 as a test-only fix PR. admin-10 told to take main in after #234 and number any migration from 0091. |
| 2026-12-13 05:30 | **#234 (perf-10, stream F) merged.** admin-10 WAITING on 07-ZW batch 8: S48 approved, S49 approved as "The file is empty. Choose another file." (13); admin-10 told to take main in (0090), regenerate the warm fixtures, and number from 0091. Usage 76 % at 05:21; reset 07:40. |
| 2026-12-13 05:51 | Usage 82 %: no new agents anywhere until the reset at 07:40 IST (lead, ahead of the 85 % line); admin-10's live review (second review phase 2) and portal-10's styles-test fix start after it. |
| 2026-12-13 06:52 | Usage 84 %; still paused until 07:40 IST. (Times corrected: the 05:30 and 05:51 rows were first logged 30 minutes late, and the readings sent to the sessions carried the same 30-minute error.) |
| 2026-12-13 07:51 | Window reset (usage 0 %, weekly 73 %). admin-10 told to start second review phase 2 (live); portal-10 to open the styles-test PR. PC: core-10 brief (`docs/runs/core-10.md` on `fix/core-10`, portal-10 requests 4–10, Tier A) and its builder started. |
| 2026-12-13 08:25 | Usage 7 %. **#235 (portal-10 styles test) SENT BACK:** on Windows the loaded case still fails: SSR "Cannot read properties of null (reading 'use')", two React instances (`react` through vitest's encoded path with spaces vs `react-dom/server.edge`); fix the module identity in the portal vitest config, take main in. core-10 builder at the early check (items 3 and 6; head a7b7372f): analyst started; builder continues with item 6's admin worker and portal wiring and items 1, 2, 4, 5; `apps/admin/src` (admin-10's) and the `PROFORMA_NOTICE` flip wait until admin-10 merges. Merge order: admin-10, then core-10. |
| 2026-12-13 08:55 | **#235 (portal-10 styles test) reviewed, auto-merge on.** Fix 70d87204: the portal vitest config pre-bundles react, react/jsx-runtime and react-dom server/static for SSR (one React whatever the checkout path). Re-run here on Windows on 8e708449: portal 60 files, 1,078 tests passed. Test and config only: no migration, workflow, copy or Worker change. core-10 early check (analyst): CHANGES (small), decisions in 13; builder folding them in. |
| 2026-12-13 08:51 | **#235 merged.** portal-10 done (owner to archive the session). Usage 20 %, weekly 76 %. admin-10: second review APPROVE, T5, T6 (medium) and T7 (low) being fixed by builder b7, then the re-check and PR. |
| 2026-12-13 09:45 | core-10 builder done (head 2a125f43): all six items and the early-check changes; core 2,775, db 1,152, pdf 468, email 238, jobs 855, admin 5,491 passed; `pnpm check` ok; bytes under every ceiling (jobs 921,477). Merged with main as c0d7f678 on `fix/core-10`; reviewer (code and live) started. Follow-ups for 12 after the merge: admin statement screen prints `receiptNumber` (admin's `StatementEntry`), a designer's statement audit case with receipt numbers, the portal's dev-only email preview lacks `client_name`. |
| 2026-12-13 11:15 | DNS outage on the PC about 09:45–11:10: the core-10 reviewer stopped (resumed by message) and heartbeats lapsed. admin-10 PR READY: **#236** (301 files). |
| 2026-12-13 11:30 | **#236 SENT BACK:** CodeQL 3 new high alerts in tests (`apps/admin/src/lib/lazy-boundaries.test.ts:16` incomplete escaping; `apps/admin/worker/headers.test.ts:79,85` bad HTML filtering regexp). Every other review item holds (APPROVEs, Opus 5.5 high, contains main, no migration/workflow/wrangler, front 126,900 bytes, copy switches on). S24 revision approved (13). |
