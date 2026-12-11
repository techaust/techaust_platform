# Contributing

This repository is the business system of TecHaust Technologies, maintained by its owner. It is public so the code can be read, but it isn't an open-source project.

- **Pull requests from outside TecHaust aren't accepted.** They are closed without review, however good, because the code isn't licensed for outside contributions (see [LICENSE](../LICENSE)).
- **Found a security problem?** Report it privately, as [SECURITY.md](SECURITY.md) explains.
- **Anything else?** See [SUPPORT.md](SUPPORT.md).

The rest of this guide is how the maintainer, and the AI assistants who build with them, make changes. The complete working rules are in [CLAUDE.md](../CLAUDE.md).

## How a change is made

1. **Branch** from `main`, named for the work: `feat/…`, `fix/…`, `docs/…` or `chore/…`.
2. **Build** the change with its tests. Requirements have IDs in [docs/04-prd.md](../docs/04-prd.md); name the ones you implement.
3. **Check** locally:

   ```bash
   pnpm check    # lint, type-check and every repository guard
   pnpm test     # every test suite
   pnpm build    # every app, with the Worker size and start-up budgets
   ```

4. **Open a pull request** using the template. Every change is reviewed before it merges.
5. **CI must pass.** `main` is protected: the `checks` job is required, history stays linear and nothing is force-pushed. A green pull request is squash-merged and deploys to staging by itself.
6. **Production** is deployed only by the owner, through `deploy-prod.yml` with their approval.

## Commit messages

[Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) with the requirement IDs in square brackets:

```text
feat(invoices): gap-free numbering [ADM-INV-03]
fix(portal): scope every query to the session's client [POR-03]
docs: record for 2026-12-12
```

Types: `feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `perf` and `ci`.

## Rules every change follows

- **Nothing secret or personal is committed.** The repository is public: no keys, tokens, client data or personal data. Secret names go in `.env.example` or `.dev.vars.example` only. CI scans the full history with gitleaks, and GitHub push protection is on.
- **Money is integer minor units** with a currency, never a float. Rates are basis points, quantities milli-units.
- **Time is stored in UTC milliseconds** and shown in IST; the financial year runs 1 April to 31 March.
- **A migration that has been applied is never edited**; a change is a new migration. A table that other tables reference is never rebuilt.
- **Every admin route declares its permission**; anything undeclared is denied. Portal queries take the client from the session only.
- **The free plan's limits hold:** at most 10 ms of CPU per request, keyset pages of at most 50 rows, an index for every filter, and one unit of work per queue message.
- **Dependencies are pinned exactly**, GitHub Actions by commit SHA. New packages, plugins or services need the owner's approval.
- **Copy comes from [docs/07](../docs/07-content.md)**, word for word; prices come only from the catalogue.
- **The record stays current:** a decision gets a row in [docs/13](../docs/13-decisions.md), and every merged pull request a line in [CHANGELOG.md](../CHANGELOG.md).

## Style

[Biome](https://biomejs.dev/) formats and lints everything (`pnpm format`, `pnpm lint`); `.editorconfig` sets the basics. TypeScript runs in strict mode. Writing follows India and UK English.
