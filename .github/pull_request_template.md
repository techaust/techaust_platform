## What and why

<!-- One or two sentences: what changes, and why. -->

## Requirements and record

- Requirement IDs (docs/04): <!-- e.g. ADM-INV-03, or "none" -->
- Run file: <!-- docs/runs/<task>.md, or "none" -->
- [ ] A decision row in `docs/13-decisions.md`, if anything was decided
- [ ] A line in `CHANGELOG.md`

## Checks

- [ ] `pnpm check`
- [ ] `pnpm test`
- [ ] `pnpm build`
- [ ] Screens checked at phone and desktop widths, both themes, with axe (screens only)

## Safety

- [ ] No secrets, personal data or client data in the diff (the repository is public)
- [ ] Migrations: new ones only, none edited, no rebuild of a referenced table
- [ ] Money in integer minor units; tax and legal rules cite 08-C
- [ ] Hosted changes (Cloudflare, AWS, GitHub, DNS) have the owner's yes, or there are none

## Not verified

<!-- What wasn't run or checked, and why. "Nothing" if everything above was run. -->
