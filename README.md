<p align="center">
  <a href="https://techaust.com">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="packages/ui/brand/logo-primary-dark.svg">
      <img src="packages/ui/brand/logo-primary-color.svg" alt="TecHaust Technologies" width="360">
    </picture>
  </a>
</p>

<p align="center">
  The public website, staff admin and client portal of <a href="https://techaust.com">TecHaust Technologies</a>, built on Cloudflare Workers.
</p>

<p align="center">
  <a href="https://github.com/techaust/techaust_platform/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/techaust/techaust_platform/actions/workflows/ci.yml/badge.svg?branch=main"></a>
  <a href="https://github.com/techaust/techaust_platform/actions/workflows/deploy-staging.yml"><img alt="Deploy staging" src="https://github.com/techaust/techaust_platform/actions/workflows/deploy-staging.yml/badge.svg?branch=main"></a>
  <a href="https://scorecard.dev/viewer/?uri=github.com/techaust/techaust_platform"><img alt="OpenSSF Scorecard" src="https://api.scorecard.dev/projects/github.com/techaust/techaust_platform/badge"></a>
  <a href="LICENSE"><img alt="Licence: all rights reserved" src="https://img.shields.io/badge/licence-all%20rights%20reserved-14231F"></a>
</p>

---

## Contents

- [What this is](#what-this-is)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Repository layout](#repository-layout)
- [Getting started](#getting-started)
- [Everyday commands](#everyday-commands)
- [Testing](#testing)
- [Continuous integration and deployment](#continuous-integration-and-deployment)
- [Security](#security)
- [Documentation](#documentation)
- [Contributing](#contributing)
- [Licence](#licence)

## What this is

TecHaust Technologies is a GST-registered software and automation business in Balurghat, West Bengal, India. This monorepo holds everything it runs online, live in production since 8 November 2026.

| Site | Who uses it | What it does |
|---|---|---|
| [techaust.com](https://techaust.com) | Visitors | Static website: services with prices from the published catalogue, blog, legal pages, contact and quote forms |
| `admin.techaust.com` | Staff | Leads, clients, projects, proposals and estimates, GST invoices and notes, payments, refunds, reports, data protection |
| `portal.techaust.com` | Clients | Accept offers, view and pay invoices, receipts, shared files, requests, profile |
| `hooks.techaust.com` | Services | Payment and email webhooks, queue consumers, scheduled jobs, PDF rendering |

Rules the code enforces:

- **Invoices are built to Indian GST rules.** Numbers are gap-free per series and financial year and assigned only at issue. Database triggers freeze issued documents; corrections go through credit and debit notes. Each tax and legal rule is a setting whose default is researched in the [research register](docs/08-research-appendix/C-research-register.md), which also lists the questions still open.
- **Money is never a float.** Amounts are integer minor units with their currency and rates are basis points; a test fails any floating-point operation in the money modules.
- **Nothing is marked paid on a redirect.** Razorpay, Stripe and PayPal webhooks are verified on the raw body and recorded once, and the payment is fetched again from the gateway before any ledger write.
- **Clients see only their own records.** Every portal query is scoped to the client of the signed-in session; another client's record answers 404.
- **Sign-in is built in-house.** Staff passwords are hashed with Argon2id in the browser and confirmed with a TOTP code; clients sign in with single-use links.
- **It is built for Cloudflare's free plan.** The target is at most 7 ms of CPU per request at the 99th percentile, measured on staging, and tests cap the database statements of each request they run.
- **It is built to be accessible.** The target is WCAG 2.2 AA: colour contrast is tested, and the website is checked with axe and Lighthouse in CI.

## Architecture

```mermaid
flowchart LR
  visitor([Visitor]) --> web
  staff([Staff]) --> front
  client([Client]) --> portal
  services([Razorpay · Stripe · PayPal · Amazon SES]) -- webhooks --> jobs

  subgraph workers [Cloudflare Workers]
    web["web<br/>techaust.com"]
    front["admin front<br/>admin.techaust.com"]
    api[admin API]
    invoices[admin invoices]
    finance[admin finance]
    portal["portal<br/>portal.techaust.com"]
    jobs["jobs<br/>hooks.techaust.com"]
  end

  front -- service bindings --> api & invoices & finance
  portal -- payments --> finance
  finance -- advance invoice --> invoices
  jobs -- billing and gateway events --> invoices & finance
  web & front & api & invoices & finance & portal -- queues --> jobs

  data[("D1 database<br/>R2 files and PDFs")]
  front & api & invoices & finance & portal & jobs --> data
  jobs --> external[Browser Run PDFs<br/>Amazon SES email]
```

- **Website (`apps/web`):** Astro builds static pages, served as Workers static assets. Only `/api/*` runs the Worker, which checks the contact and quote forms and puts them on a queue. The website has no database binding, and CI enforces that.
- **Admin (`apps/admin`):** a React single-page app with a Hono API, split over four Workers to keep each bundle small. The front serves the app and sign-in and forwards every other route to the API, invoices or finance Worker over service bindings; those three have no public address.
- **Portal (`apps/portal`):** a React single-page app with a Hono API for clients.
- **Jobs (`apps/jobs`):** receives webhooks, consumes the email, lead and PDF queues, renders PDFs and runs the scheduled work. A cron only puts work on a queue, and each queue message is one unit of work.
- **Packages (`packages/*`):** source-only TypeScript bundled into each app. `core` is pure domain logic with no I/O.

The full design is in [docs/05-architecture.md](docs/05-architecture.md), with the decision records in [docs/adr/](docs/adr/).

## Tech stack

Versions are pinned exactly; [docs/05 §2](docs/05-architecture.md) lists each one.

| Area | Choice |
|---|---|
| Platform | Cloudflare Workers (free plan), D1, R2, Queues, Browser Run, Rate Limiting |
| Language and tools | TypeScript 6.0, Node.js 24, pnpm 12.9 workspaces, Biome 2.5 |
| Website | Astro 7.4, static, with a hand-written `/api` Worker |
| Admin and portal | React 19.3, React Router 8.5 (data mode), Vite 8, Hono, `@cloudflare/vite-plugin` |
| Database | D1 (SQLite) with Drizzle ORM 0.45; migrations and integrity triggers in SQL |
| Email | Amazon SES (Mumbai region) through `aws4fetch` |
| Payments | Razorpay for clients in India; Stripe and PayPal for clients abroad |
| Testing | Vitest 4.1 in the Workers runtime, fast-check, Playwright, axe, Lighthouse CI |
| Design system | Tailwind v4 theme from one token file; Archivo and IBM Plex Mono, self-hosted |

## Repository layout

```text
apps/
  web/        techaust.com: Astro pages and the /api Worker
  admin/      admin.techaust.com: React app and four Hono Workers
  portal/     portal.techaust.com: React app and Hono Worker
  jobs/       hooks.techaust.com: webhooks, queues and crons
packages/
  core/       pure domain logic: money, GST engine, numbering, dates, permissions, schemas
  db/         Drizzle schema, migrations, triggers and seed data
  auth/       staff and client sign-in, sessions, TOTP, sign-in links
  payments/   placeholder; the gateway code lives in apps/admin/worker/gateway
  email/      email templates and the SES client
  pdf/        document layouts (HTML and print CSS)
  ui/         design tokens, fonts and every brand asset
  testing/    the D1 budget counter and PDF and PNG test helpers
  config/     shared TypeScript configuration
scripts/      build guards, checks, database and deployment helpers
tools/        local tooling: the heavy-command queue, deploy tools
docs/         requirements, architecture, design, security, runbooks, ADRs
```

## Getting started

### Prerequisites

- **Node.js 24** (24.19 or later; [`.nvmrc`](.nvmrc) and `engines`)
- **pnpm 12** (any 12.x switches itself to the pinned 12.10.1)
- **Git**

Development happens on Windows; every script also runs on Linux in CI.

### First run

```bash
git clone https://github.com/techaust/techaust_platform.git
cd techaust_platform
pnpm install --frozen-lockfile
pnpm dev:secrets          # local-only secrets and Turnstile test keys in each app's .dev.vars (git-ignored)
pnpm db:migrate:local     # every migration, on the local D1 database
pnpm db:seed:local        # the service catalogue and settings defaults
pnpm dev                  # all four apps
```

| App | Local address |
|---|---|
| Website | http://localhost:4321 |
| Admin | http://localhost:5173 |
| Portal | http://localhost:5174 |
| Jobs | http://localhost:8787 |

`TECHAUST_PORT_OFFSET=100` moves every port by 100, to run a second copy beside the first.

To sign in to the local admin, create an owner invite, open the link it prints, then set a password and an authenticator code:

```bash
pnpm invite --email you@example.com --role owner
```

For the portal, `pnpm portal:sample` adds two sample clients with `@example.test` contacts, and `pnpm portal:link --email …` prints a sign-in link for one of them.

Locally, emails are written to the log instead of being sent, and payments go to a stub gateway.

## Everyday commands

| Command | What it does |
|---|---|
| `pnpm dev` | All apps locally |
| `pnpm --filter @techaust/<app> dev` | One app, for example `@techaust/admin` |
| `pnpm --filter @techaust/web dev:worker` | The website with its `/api` Worker (`astro dev` serves pages only) |
| `pnpm lint` / `pnpm format` | Biome check / Biome format |
| `pnpm typecheck` | Generates the Worker types with `wrangler types`, then type-checks every package |
| `pnpm check` | Lint, type-check and every repository guard (bindings, content, Worker configs, headers, migrations, stylesheets) |
| `pnpm test` | Every test suite |
| `pnpm build` | Builds every app; the website and jobs also dry-run their Worker bundles |
| `pnpm db:generate` | Writes a new migration from a schema change (CI fails if one is missing) |

The full list, including the brand and design-token builds and the production tools, is in [CLAUDE.md](CLAUDE.md#commands).

## Testing

- **Unit and integration tests** run with Vitest inside `workerd`, the same runtime as production, through `@cloudflare/vitest-plugin`. Database tests apply every migration first.
- **Property tests** (fast-check) cover the money, tax and numbering logic, and `packages/core` keeps at least 90 % line coverage.
- **Budget tests** fail any request that would exceed the free plan's per-request database and subrequest limits, and a query-plan sweep fails an unindexed table scan.
- **Browser tests** (Playwright with axe) check the website's pages and accessibility. Lighthouse CI holds mobile performance at 95 and accessibility, best practices and SEO at 100.
- **PDF tests** pin the page count of every document layout.

```bash
pnpm test                                                         # everything
pnpm --filter @techaust/core test                                 # one package
pnpm --filter @techaust/core exec vitest run test/money.test.ts   # one file
```

## Continuous integration and deployment

```mermaid
flowchart LR
  pr[Pull request] --> ci["CI: secret scan, dependency audit,<br/>lint, types, guards, build, tests,<br/>browser tests, Lighthouse"]
  ci -- green --> merge[Squash merge to main]
  merge --> staging["Staging deploy<br/>(automatic)"]
  staging --> prod["Production deploy<br/>(started and approved by the owner)"]
```

- **`main` is protected:** every change arrives through a pull request whose `checks` job passed, with linear history and no force-push, admins included.
- **CI** ([ci.yml](.github/workflows/ci.yml)) holds no secrets, so pull requests from forks are safe. It scans the full history for secrets with gitleaks, and a dependency audit fails on any high or critical advisory outside a reviewed, expiring allow-list.
- **Staging** ([deploy-staging.yml](.github/workflows/deploy-staging.yml)) builds without a Cloudflare token, then deploys the seven Workers in a fixed order, each followed by a health check. Staging is behind Cloudflare Access.
- **Production** ([deploy-prod.yml](.github/workflows/deploy-prod.yml)) runs only when the owner starts it with a typed confirmation and approves the `production` environment. It bookmarks the database, applies migrations, then deploys and health-checks each Worker.
- **Backups** ([backup.yml](.github/workflows/backup.yml)) export the production database every night, encrypt it to the owner's public key and store it in Amazon S3 with short-lived OIDC credentials. The restore procedure is in [docs/runbooks/restore.md](docs/runbooks/restore.md).
- **Supply chain:** dependencies are pinned exactly, GitHub Actions are pinned by commit SHA, and pnpm refuses a package published less than a day ago. [Renovate](renovate.json) proposes grouped updates a week after release; none merges by itself.

## Security

Please report a vulnerability privately, as [SECURITY.md](.github/SECURITY.md) explains; don't open a public issue.

The controls, the OWASP ASVS 5.0 level 2 mapping and the incident procedure are in [docs/08-security-compliance.md](docs/08-security-compliance.md). In short: a permission declared on every route and everything else denied, each change written in one database batch with its audit row, rate limits before any database work, strict security headers, and no personal data in logs.

## Documentation

| Document | What it covers |
|---|---|
| [04 Requirements](docs/04-prd.md) | Every requirement, with the IDs used in tests and commits (for example `ADM-INV-03`) |
| [05 Architecture](docs/05-architecture.md) | Workers, data model, stack versions and limits |
| [06 Design system](docs/06-design-system.md) | Tokens, components and brand rules |
| [07 Content](docs/07-content.md) | Approved copy for every page, email and document |
| [08 Security and compliance](docs/08-security-compliance.md) | Threat model, controls, GST, data protection and payments regulation |
| [09 Roadmap](docs/09-roadmap.md) | Phases and milestones |
| [12 Status](docs/12-status.md) | Where things stand today |
| [13 Decisions](docs/13-decisions.md) | Every decision, who made it and where it is applied |
| [Runbooks](docs/runbooks/) | Environments, restore, incidents, payment gateways, email |
| [ADRs](docs/adr/) | Architecture decision records |
| [CHANGELOG](CHANGELOG.md) | One line per merged pull request |
| [CLAUDE.md](CLAUDE.md) | Working rules for the maintainer and the AI assistants that build with them |

## Contributing

This is one company's own business system, maintained by its owner, so outside pull requests aren't accepted. [CONTRIBUTING.md](.github/CONTRIBUTING.md) explains how changes are made and what each one must pass, and everyone taking part follows the [code of conduct](.github/CODE_OF_CONDUCT.md). For anything else, see [SUPPORT.md](.github/SUPPORT.md).

## Licence

Copyright © 2026 TecHaust Technologies. All rights reserved.

The code is published to be read. Using, copying, changing or redistributing it needs TecHaust's written permission. Third-party components (fonts, icon outlines, packages) keep their own licences. See [LICENSE](LICENSE).
