# 10: Tooling: skills, plugins and MCP servers (Phase 5, step P5.1)

| | |
|---|---|
| **Phase** | 5, Setup and tooling (**T1–T12 APPROVED** 2026-10-06; Phase 5 complete, see §6) |
| **Date** | 2026-10-06 (last updated 2026-10-07) |
| **Rule** | CLAUDE.md hard rule 11: each tool is explained here and **used only after your approval**. Using a tool never bypasses the other rules. Anything that **changes** Cloudflare, AWS, GitHub, DNS or production still needs your approval **for that specific action**. |

## 1. Your machine (checked 2026-11-04, after the PC was formatted; steps in [runbooks/new-pc.md](runbooks/new-pc.md))

| Tool | Found | Needed | Action |
|---|---|---|---|
| Node.js | 24.22.1 (winget `OpenJS.NodeJS.LTS --version 24.22.1`) | 24.x (`.nvmrc`; engines ≥ 24.19.0 < 27) | OK. Node 26 is the LTS since October 2026; the project hasn't moved |
| pnpm | 12.10.1 (npm global) | 12.10.1 (pinned via `packageManager`) | OK |
| git | 2.56.0 (Git for Windows) | — | OK. Repo-local name and email; global `core.longpaths true`, `init.defaultBranch main`; no SSH or GPG key (HTTPS through the GitHub CLI's sign-in) |
| GitHub CLI | 2.103.3, signed in as `techaust` | — | OK |
| Claude Code command-line copy | 2.1.317 (npm global) | Installs the plugins (`claude plugin install`) and signs in their connections (`/mcp`) | OK |
| wrangler | (not global) | 4.156.2 (#173) | Installed per project as a dev dependency; signed in as `admin@techaust.com` (run `wrangler login` inside an app folder) |
| Playwright Chromium | build 1248 (`@playwright/test` 1.64.1) | The e2e, visual and PDF checks | OK |
| Python | 3.15.2 (installed by the owner; not on PATH, `py` works) | Not needed: only `packages/ui/scripts/measure-cmyk.py` (with Pillow, not installed) after a palette change | Install Pillow the day the colours are re-measured |
| age | not installed | Only for restoring backups (Phase 7) | Install later, on your machine only |

## 2. Recommended: use now (Phases 5–6)

| # | Tool | Type | What it does | Why we need it | Access and limits |
|---|---|---|---|---|---|
| T1 | **Cloudflare plugin** (by Cloudflare: skills `cloudflare`, `workers-best-practices`, `wrangler`, `turnstile-spin`, `web-perf` + the Cloudflare MCP server) | Plugin (to install) | Current, official guidance for Workers, D1, R2, Queues, Browser Run and Turnstile. The MCP server can read your account (list Workers, D1, logs) | Our hardest constraint is the 10 ms free-plan CPU limit. Official best practices and **reading Workers Logs (CPU per request)** make the M1.4 CPU gate and the debugging reliable | Connects to your Cloudflare account through Cloudflare's own sign-in. **I use it read-only** (docs, listing, logs). Creating or changing anything waits for your approval per action, as always |
| T2 | **Context7** | MCP (already installed) | Fetches up-to-date documentation for the libraries we pin (Astro 7, Hono, Drizzle, React Router 8, Vitest) | Several of these released major versions in 2026. Writing code against old docs causes subtle bugs | Read-only public docs; no account access |
| T3 | **GitHub** (plugin MCP + `gh` CLI, already signed in as `techaust`) | MCP + CLI (already installed) | Creates and reviews PRs, reads CI results, checks repo settings | CI checks on every PR and staging deploys from `main` are part of the plan | **The first push and every repo-settings change need your approval.** No auto-deploy connections |
| T4 | **Playwright** plugin + the **built-in browser** pane | MCP (already installed) + built-in | Drives a real browser: E2E checks, keyboard tests, screenshots at 375/768/1280/1920 | Each milestone needs "responsive, accessible, no console errors" verified. Screenshots let you review without running anything | Local dev servers and staging only. I never sign in to your accounts with it |
| T4b | **Playwright MCP server** `@playwright/mcp` 0.0.83, pinned in `.mcp.json` (owner approved, 2026-10-29, CLOUD-1) | MCP (project file; cloud sessions only) | The browser for screenshots and checks in a Claude Code cloud session, which loads no plugins (so T4 isn't there) | A cloud session's designer or reviewer needs a browser; headless Chromium with an isolated profile | Started by `npx` in the cloud only. **Off on this PC** (`disabledMcpjsonServers` in the git-ignored `.claude/settings.local.json`, written by `tools/mcp-local-off.mjs`), where T4 serves. Local dev servers only; no sign-ins ([runbooks/cloud-sessions.md](runbooks/cloud-sessions.md)) |
| T5 | **frontend-design** skill | Skill (built in) | Guidance for distinctive, intentional visual design | The website must look "calm, editorial, premium", not like a template (doc 06) | No external access |
| T6 | **code-review** and **security-review** skills | Skills (built in) | Structured review of each milestone's changes for bugs and security problems (OWASP) | The milestone gates in doc 09 and [08 §3.5](08-security-compliance.md) ask for a security review before each sign-off | Local code only |
| T7 | **simplify** skill | Skill (built in) | A clean-up pass on finished code (duplication, needless complexity) | Keeps the codebase small, which matters for the 10 ms CPU and 50 KB JS budgets | Local code only |
| T8 | **pdf** and **xlsx** skills | Skills (built in) | Read and inspect generated PDFs (text, fonts, ₹ glyph, page count) and Excel files | Checks that invoices and proposals render correctly (M4.4) and that GSTR-1 Excel exports have the right columns (M5.5) | Local files only |
| T9 | **dataviz** skill | Skill (built in) | Rules for clear, accessible charts and KPI tiles | The admin dashboard and reports (M3.5, M7.3) | No external access |
| T10 | **run** skill | Skill (built in) | Starts the project's dev servers and checks a change in the real app | Day-to-day verification during each milestone | Local only |

## 3. Recommended: use later (when the milestone needs it)

| # | Tool | When | What it does / why | Access and limits |
|---|---|---|---|---|
| T11 | **AWS MCP + AWS skills** (`aws-iam`, `aws-storage`, `aws-messaging-and-streaming` → SES, `signing-in-to-aws`) (already installed) | M2.4 (SES email), Phase 7 (S3 backups, GitHub OIDC role) | Exact, least-privilege IAM policies and SES/S3 setup steps; checks that services exist in Mumbai (ap-south-1) | Needs AWS sign-in on your machine (`aws login`). **Every AWS change (identity, IAM user, bucket, role) needs your approval per action.** Read-only checks otherwise |
| T12 | **Sentry** plugin (`sentry@claude-plugins-official`, on since 2026-12-12) | After launch | Set up error tracking for the Workers and SPAs, then read and triage errors | Needs your Sentry account (free plan, 1 seat), signed in through `/mcp` |

## 4. Not recommended for this project

| Tool | Why not |
|---|---|
| Supabase (two connected instances), Upstash, Expo | Not part of our stack (Cloudflare D1/Queues; no mobile app in this project). Leaving them unused avoids accidental access. Consider disconnecting them from this project's session if you prefer. |
| Claude in Chrome | Uses your real, logged-in Chrome. Not needed; the built-in browser is isolated and safer. |
| Axe Accessibility (Deque) MCP | Good, but its MCP workflow is tied to Deque's axe platform, which may be a paid product. We already run the free, open-source **axe-core** in CI via Playwright. Revisit only if needed. |
| "Ship A Cloudflare Worker", "devrunway", "securitymaxxing" (community plugins) | They overlap with the official Cloudflare plugin and the built-in review skills. Several install broad ("privileged") hooks, which is an unnecessary risk. |
| Stark accessibility | A paid platform; not needed at our scale |

## 5. After approval: what happens next (P5.2–P5.8, see [09](09-roadmap.md)): done 2026-10-06, see §6
1. Install the Cloudflare plugin (T1) if approved, and connect it through Cloudflare's sign-in.
2. Scaffold the monorepo and `git init`. I'll ask for your git author name/email.
3. Ask your approval for the **first push** to `techaust/techaust_platform`.
4. Propose the GitHub settings, Cloudflare staging resources and CI workflows, each with its own approval.

## 6. Phase 5 status (2026-10-06)

| Step | Status |
|---|---|
| P5.1 Tools | ✅ T1–T12 approved; Cloudflare plugin installed via `claude plugin install cloudflare@cloudflare` (marketplace `cloudflare/skills`) and its MCP server authorised (read-only use). Cloudflare's agent-setup page reviewed: the beta `cf` CLI and the other-agent steps were skipped as unnecessary. |
| P5.2–P5.3 Scaffold + git | ✅ Monorepo builds, lints, type-checks; 7 tests pass (4 in workerd) |
| P5.4 First push | ✅ Approved; repo `techaust/techaust_platform` (owner made it **public**, see the risk note in [08 §0 U-6](08-security-compliance.md)) |
| P5.5 GitHub settings | ✅ Branch protection on `main`: PR + `checks` required, admins included, linear history, no force-push or deletion. **2026-12-12:** moved to the ruleset `main` (squash only); private vulnerability reporting, Dependabot alerts, CodeQL default setup and the Scorecard workflow on; the Renovate app installed for `techaust_platform` only |
| P5.6 Staging resources | ✅ D1 `techaust-staging` + 8 queues ([runbooks/environments.md](runbooks/environments.md)); R2, Turnstile and Access deferred |
| P5.7 CI token | ✅ Owner created `CF_API_TOKEN_STAGING` (Workers/D1/Queues/Account read; no zone/DNS) + `CLOUDFLARE_ACCOUNT_ID` |
| P5.8 CI/CD | ✅ CI green; staging deploy runs on merge to `main`; production workflow owner-only and disabled until Phase 7 |

## 7. Phase 6 additions (M1.1, 2026-10-06)

| What | Kind | Why | Notes |
|---|---|---|---|
| **frontend-design** skill (T5, approved) | Skill | Three identity concepts and the brand refinement | Used as planned |
| Web search / fetch (built in) | Tool | Checked LinkedIn's official image sizes in its help centre | Read-only |
| Built-in browser pane (T4) | Tool | Rendered and screenshot-checked every concept, logo, social image and print PDF | Local pages only |
| Design build libraries (dev-only, `packages/ui`) | npm | Font subsetting and outlines (subset-font, harfbuzzjs, fontverter, fontkitten), rasters (sharp), print PDFs (`@cantoo/pdf-lib`, already in the approved stack), Tailwind theme test (tailwindcss), fonts (Fontsource Archivo, IBM Plex Mono) | Exact pins, `minimumReleaseAge` respected; none run install scripts or reach a Worker bundle. Versions in [05 §2](05-architecture.md) |
| LittleCMS via Pillow + Windows `RSWOP.icm` | Local, one-off | ICC-accurate print CMYK (`packages/ui/scripts/measure-cmyk.py`) | Results committed in `tokens/print-cmyk.json`, so CI never needs it |

## 8. Phase 6 additions (M1.2, 2026-10-06, owner-approved)

| What | Kind | Why | Notes |
|---|---|---|---|
| **fast-check** 4.10.2 | npm (dev-only, `packages/core`) | Property tests: generates thousands of random amounts, dates and formats to prove the rules (format → parse returns the same paise; instalments add up to the total; every document number fits 16 characters; any single-character GSTIN typo is caught) | Exact pin; never reaches a Worker bundle |
| **@vitest/coverage-v8** 4.1.11 | npm (dev-only, `packages/core`) | Enforces the ≥ 90 % coverage rule for `core` on every `pnpm test` (locally and in CI) | Matches Vitest 4.1.11 exactly |
| Web fetch (built in) | Tool | Checked the GST state-code list against the official e-way bill master, and GSTIN check-character vectors | Read-only |

## 9. Working-rules additions (2026-10-07, owner-approved)
Approved in the 2026-10-07 interview ([13-decisions.md](13-decisions.md)). No new packages, plugins or MCP servers: all of these are built-in Claude Code features or small scripts in this repo.

| Tool | Type | What it does | Access and limits |
|---|---|---|---|
| **builder** agent (`.claude/agents/builder.md`) | Claude Code subagent (Opus 5.6, high) | Writes code and tests for one task from a brief in `docs/runs/` | Its own git worktree; never touches hosted services, never pushes |
| **reviewer** agent (`.claude/agents/reviewer.md`) | Claude Code subagent (Opus, high effort) | Reviews each task before it merges | Read-only |
| Git worktrees | Built in (`isolation: "worktree"`) | A separate copy of the repo per builder or designer, in `.claude/worktrees/` (git-ignored) | Local disk only |
| Monitor tool | Built in | Runs `tools/watch.sh` and wakes the lead only on an event | Local only |
| `tools/heavy.sh` | Repo script (Git Bash) | Runs heavy commands one at a time per PC; pauses under 512 MB free memory | Local only |
| `tools/watch.sh` | Repo script (Git Bash) | Reports a builder or designer stall (20 min, lock free) or low memory | Local only |
| `start-session` / `end-session` skills | Repo skills (`.claude/skills/`) | "start the day" / "end the day" routines | Local; the end-session PR uses `gh` |

## 10. Models-and-usage additions (2026-10-08, owner-approved)
Approved with the models and usage plan ([14-models-and-usage.md](14-models-and-usage.md)). No new packages, plugins or MCP servers: these are Claude Code agent files and a script option in this repo.

| Tool | Type | What it does | Access and limits |
|---|---|---|---|
| **code-finder** agent (`.claude/agents/code-finder.md`) | Claude Code subagent (Opus 5.6, high, skips CLAUDE.md) | Answers "where is X"; replaces the built-in Explore, Plan and general-purpose agents (Opus; the hook now refuses them) | Read-only (Read, Glob, Grep) |
| **test-runner** agent (`.claude/agents/test-runner.md`) | Claude Code subagent (Opus 5.6, high, skips CLAUDE.md) | Runs one suite through `tools/heavy.sh --log` and reports only the failures | Runs commands; changes no files; never staging or production |
| **doc-clerk** agent (`.claude/agents/doc-clerk.md`) | Claude Code subagent (Opus 5.6, high, skips CLAUDE.md) | Drafts CHANGELOG lines, status tables and link fixes | Edits only `CHANGELOG.md`, `docs/12-status.md` and relative links; the lead checks the diff |
| `tools/heavy.sh --log <name>` | Repo script option | Writes the full output to `.logs/<name>.log` and prints only the exit code and last 40 lines | Local only; `*.log` is git-ignored |
| Usage tool (`get_usage`) | Built in (desktop app) | Reads the plan's weekly and 5-hour usage for the budget gate | Read-only |

The **builder** and **reviewer** rows in §9 still apply; their model and effort follow [14 §3](14-models-and-usage.md), and each agent's tools are a fixed list.

## 11. The model plan (2026-10-12; since 2026-10-29: Opus at high for every task, owner; Opus 5.6 since 2026-12-22)
Approved with the replacement of [14-models-and-usage.md](14-models-and-usage.md) on 2026-10-12: only Opus 5.5, Sonnet 5.5 and Haiku 5.5, and Opus designs and builds every screen. **Replaced on 2026-10-29 (owner): Opus 5.5 at high for every task; the Sonnet and Haiku aliases point at Opus; the budget gate is 95 %. Since 2026-12-22 (owner) the model is Opus 5.6.** No new packages, plugins or MCP servers: these are agent files, project settings and scripts in this repo, plus an update of the existing Claude Code command-line copy.

| Tool | Type | What it does | Access and limits |
|---|---|---|---|
| **designer** agent (`.claude/agents/designer.md`) | Claude Code subagent (Opus 5.6, high) | Designs and builds every screen, page, component, PDF layout and email template, and checks its own screenshots | Builder's tools plus the Playwright browser tools (T4); local dev servers only; screenshots in `.logs/shots/` (git-ignored) |
| **analyst** agent (`.claude/agents/analyst.md`) | Claude Code subagent (Opus 5.6, high) | Drafts Tier A briefs, early checks, risky-merge plans, failure diagnoses and phase plans for the lead | Read-only (Read, Grep, Glob, Bash for git reads and tests) |
| **reviewer** agent (updated) | Claude Code subagent (Opus 5.6, high) | Adds a visual review whenever there are screens | Gains the Playwright browser tools; still changes no code |
| `.claude/settings.json` | Project settings (committed) | Points the `opus` / `sonnet` / `haiku` aliases at `claude-opus-5-6`, allows only that model (2026-12-22), sets effort high (2026-10-29), wires the hook | Local; contains no secrets |
| `tools/model-guard.mjs` | Repo script (Claude Code `PreToolUse` hook, Node) | Refuses agents on other models, effort xhigh/max, or the built-in Explore/Plan/general-purpose/`claude` agents; tells the lead its effort level | Local only; reads the hook input, writes one small file per session in the temp folder |
| `tools/model-audit.mjs` | Repo script (Node) | Lists each run's model and effort from its own log and flags anything outside the plan; run at the end of each day | Reads only this project's local Claude Code logs; prints no message content |
| Claude Code command-line copy | Existing tool, updated | 2.1.288 → 2.1.295 (the version the app runs; Haiku 5.5 needs 2.1.293+) | Updated with the owner's approval, 2026-10-12 |

## 12. M2.5 browser checks (2026-10-23, owner-approved)
Three npm packages, exact pins, dev-only in `apps/web`: they run on the developer's PC and in CI, and never reach a Worker bundle. Each was published more than a day before it was added (pnpm's `minimumReleaseAge`). None has an install script, so `allowBuilds` is unchanged. Reports stay on the machine or the CI runner (CI keeps them as workflow artifacts for 7 days); nothing is uploaded to Lighthouse's public storage.

| Package | Version | What it does | Where it runs |
|---|---|---|---|
| **@playwright/test** | 1.64.1 | Drives Chromium against the built site served by `wrangler dev`: keyboard paths, the forms, the currency swap and layout shift (`apps/web/e2e`, `pnpm --filter @techaust/web e2e`) | Local and CI |
| **@axe-core/playwright** | 4.14.0 | Runs the open-source axe-core accessibility rules inside those tests, on every page in light and dark | Local and CI |
| **@lhci/cli** | 0.15.1 | Lighthouse CI: mobile scores per template with thresholds (`apps/web/lighthouserc.json`, `pnpm --filter @techaust/web lhci`), reports to the filesystem only | Local and CI |

**2026-10-26, Team plan:** the account moved from a personal plan to Claude Team. The plugins T2 (Context7), T3 (GitHub), T4 (Playwright) and T5 (frontend-design) were missing on the new account and were reinstalled with `claude plugin install <name>@claude-plugins-official` on the owner's word (docs/13). T1, T11 and the built-in skills were present. T12 (Sentry) is installed in Phase 7. The AWS skills are now named without the `aws-core:` prefix.

**Project configuration (owner, 2026-10-26):**
- `.claude/settings.json` declares the required plugins (`enabledPlugins`: cloudflare, playwright, context7, frontend-design, github) and the Cloudflare marketplace, so they're on for this project whatever the account settings say.
- Turned off **for this project only** (`disabledMcpServers` in the user's `~/.claude.json` project entry; other projects unaffected): the Supabase and Upstash MCP servers (not used here) and the AWS MCP server, which is signed in to another business's AWS account. The AWS skills (T11) still work. Before Phase 7 needs TecHaust's AWS, the lead gives the owner steps to sign the AWS MCP in to the TecHaust account, then turns it back on.
- Checked working on 2026-10-26: GitHub MCP (`techaust`), Cloudflare MCP (`admin@techaust.com`), Context7, Playwright.
- Not used (catalogue search 2026-10-26): Security Guidance (hooks on every edit; overlaps `security-review`), the Design plugin (brings unrelated servers; axe runs in CI), community review plugins, the TypeScript language server (`pnpm typecheck` covers it; global install and memory).

**2026-11-04, the formatted PC ([runbooks/new-pc.md](runbooks/new-pc.md)):** every tool reinstalled on the owner's word; no new tool. The Claude Code command-line copy (2.1.317) installed T1 (`cloudflare@cloudflare`), T2, T3, T4 and T5 again with `claude plugin install`; T11 (`aws-core`, from the account's plugin directory) was installed by the owner from its card; T12 (Sentry) is signed in but stays unused until Phase 7. Turned off for this project only, as before: `supabase`, `upstash`, `aws-mcp` and their `plugin:…` names. Checked working on 2026-11-04: GitHub MCP (`techaust`, through the `GITHUB_PERSONAL_ACCESS_TOKEN` user setting copied from the GitHub CLI's sign-in), Cloudflare MCP (`admin@techaust.com`), Context7, Playwright (opened and closed a browser), the model-guard hook, the project skills and agents.

**2026-11-04, unused tools off for this project (owner: "turn them off for this project"; committed in `.claude/settings.json`, so every clone and PC gets it; checked after two app restarts):**
- **The desktop app loads the account's plugins as session-only plugins**, named `<manifest name>@inline` (not `@synced`, the terminal's name). Off: `security-guidance`, `sentry` (until Phase 7, T12), `supabase`, `upstash`, and `anthropic-skills`: the account's 12 skills come as one plugin and can only go together (docs, docx, pptx, google-workspace, morning, import-memory, skill-creator, consolidate-memory, explain-usage, setup-claude, **pdf and xlsx**, T8; owner, 2026-11-04: off, since PDFs are read with the built-in file reader and the reports are CSV). `aws-core` is declared on (T11) beside T1–T5.
- **Connections blocked** (`deniedMcpServers`): `supabase`, `upstash`, `aws-mcp` by name; `mcp.supabase.com`, `mcp.upstash.com` and `mcp.sentry.dev` by address; the `aws-core` plugin's own AWS connection by its exact command (`uvx mcp-proxy-for-aws-cli==1.7.0 …`; a new version of that plugin needs the entry updated, and it also stays in the local `disabledMcpServers`). The settings schema refuses `:` in a blocked name, so plugin servers are blocked by address, by command or by their plugin being off. `disableClaudeAiConnectors` is on (the connectors Claude Code fetches itself in a terminal; it doesn't reach the app's own).
- **Built-in skills hidden** (`skillOverrides` "off"): `keybindings-help`, `claude-api`, `plugin-authoring`, `init`, `fewer-permission-prompts`, `loop`, `schedule`, `workflow-authoring` (`skillOverrides` doesn't reach plugin skills). Kept: every skill in [14 §9](14-models-and-usage.md) and `update-config`.
- **Can't be switched off per project:** the app's "Claude Docs" connector (app-wide only; the owner kept it), the app's `scheduled-tasks` (a block by name doesn't reach it), the app's built-in browser, terminal and Claude in Chrome tools, and the unused skills inside the plugins we keep (Cloudflare's and AWS's extras come with their plugin).
- Phase 7 turns Sentry and the AWS connection back on: remove `sentry@inline`, the `mcp.sentry.dev` and `aws-mcp` entries and the AWS command, and the local `disabledMcpServers` lines. Sentry is back on since 2026-12-12 (below); the AWS connection waits for the TecHaust sign-in.

**2026-12-12, plugins lost and reinstalled (owner):** every plugin had disappeared from this PC (the plugin list was empty) and wrangler was signed in to another Cloudflare account. On the owner's word: T1–T5 and T11 reinstalled with `claude plugin install … --scope user`; the GitHub plugin's `GITHUB_PERSONAL_ACCESS_TOKEN` user setting copied again from the GitHub CLI's sign-in (runbook [new-pc](runbooks/new-pc.md) step 9); wrangler signed out and back in to TecHaust Technologies; the Cloudflare and Context7 connections authenticated through `/mcp`. Then:
- **Sentry (T12) on:** `sentry@claude-plugins-official` installed and declared on in `.claude/settings.json`; `sentry@inline` and the `mcp.sentry.dev` block removed.
- **AWS connection stays off:** on this PC it is signed in to another business's AWS account (an IAM user of that business, not TecHaust's account). `aws-core` 1.4.0 starts it with a new command (`uvx --from git+https://github.com/aws/mcp-proxy-for-aws@3f655f0 … mcp-proxy-for-aws …`), so the old `mcp-proxy-for-aws-cli==1.7.0` block no longer matched and it had started: the block now names the new command, and `plugin:aws-core:aws-mcp` is back in the local `disabledMcpServers`. A new `aws-core` version needs the command updated again. It comes on once the owner signs it in to the TecHaust account (`aws login` with a TecHaust profile). The AWS skills still work.
- **Skills map:** `artifact-design` removed from [14 §9](14-models-and-usage.md); no such skill exists in this setup (pages for the owner use the app's built-in artifact tools).
- **Cloudflare's GitHub app** ("Cloudflare Workers and Pages") reinstalled on the `techaust` account for `techaust_platform` only; no Worker is linked to Workers Builds, so deploys stay in GitHub Actions. The two unused old-site build tokens were deleted.

## 13. Design tools for the redesign (2027-01-01; approved by the owner with Phases 0 and 1)

Every tool below is already installed. Each has one job, and it applies to the redesign only ([runs/redesign-p0](runs/redesign-p0.md)).

| Tool | Its one job |
|---|---|
| **impeccable** | Leads: the product brief, the written direction, critique, audit, polish |
| **hallmark** | Makes one direction and the website page layouts. Its "looks made, not generated" checks judge only work it didn't make |
| **frontend-design** | Makes the other directions, and guides the building of screens |
| **unslop** | A last look for signs of AI-made design. It reports and changes nothing |
| design-system, design-handoff | Names, versions and states; the written hand-over to the build |
| design-critique, accessibility-review | Method for those two reviewers. The second is written for WCAG 2.1; we hold to 2.2 AA |
| ux-copy, humanizer, marketing:brand-review | Screen wording; natural prose; brand voice and unproven claims |
| user-research, research-synthesis | The questions; turning answers into findings |
| dataviz | Every chart, number tile and meter, with colour checks in both themes |
| web-perf, the SEO and Search Console skills | Speed; the Google checklist |
| astryx | A checklist of states we may have forgotten. Nothing from it is installed or copied |

**When two rules clash,** the order is: the owner's words; then law, accessibility and honesty; then the approved direction; then impeccable; then the rest.

| Clash | Ruling |
|---|---|
| hallmark allows about 80 words a screen | It applies to Home and service openings, not to pricing, legal or work screens |
| unslop accepts 11 px text and 32 px menu rows | No. Text stays at 12 px or more and targets at 44 px |
| hallmark bans arrows on links | The arrow on links that leave the site stays |
| hallmark and impeccable pick a ready-made theme | Off. Each direction is written out in full first |
| Stock photos, paid image tools, credit stamps | Off |
| The tools write files into the project | They write to `.logs/` only |
