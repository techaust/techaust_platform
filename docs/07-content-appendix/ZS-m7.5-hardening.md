# 07-ZS: M7.5 hardening (the Cloudflare usage tile and its bell)

Status: **staff lines only, the lead's under the owner's delegation** (run file [m7.5-hardening](../runs/m7.5-hardening.md) section H; M7.5 has no client line). The bell title is approved (L41). The tile's lines ZS1–ZS15 (the designer's drafts) are approved by the lead under the same delegation (L49, 2026-11-07). English (India/UK spelling), "and" never "&", no banned phrases (07 §1.3), sentence case. Numbers in Indian grouping (`toLocaleString("en-IN")`); dates as the admin writes them ("06 Nov 2026"); days are UTC days, as Cloudflare counts them.

**Changed 2027-01-01 (redesign P0-A, Workers Paid):** the figures are measured against a thirtieth of each monthly included amount, and the bell, ZS1, ZS2, ZS6, ZS7, ZS9, ZS11 and ZS13 to ZS16 say so; the lines below are the current ones.

Where they live: the tile's words in `apps/admin/src/lib/usage.ts` (`USAGE_COPY`); the metric names and the bell title in `packages/core/src/usage.ts` (`USAGE_METRIC_LABELS`, `usageBellTitle`).

## The bell (approved by the lead, L41)
- Bell `usage.limit` (Owners, at the 09:00 IST alerts): "Cloudflare: {Worker requests | D1 rows read | D1 rows written | Queue operations} at {50 | 80} % of a day's share of the month's allowance on {UTC date} ({figure} of {limit})", e.g. "Cloudflare: Worker requests at 80 % of a day's share of the month's allowance on 2026-11-06 (2,73,403 of 3,33,333)".
- The metric names (shared by the bell and the tile's rows): "Worker requests", "D1 rows read", "D1 rows written", "Queue operations".

## The dashboard tile (Owner and Accountant; approved by the lead, L49)
- **ZS1** tile title: "Cloudflare usage"
- **ZS2** under the title, when the newest reading is yesterday's: "Use on {date} (UTC) against a day's share of the month's allowance, with the last 30 days."
- **ZS3** under the title, when the newest reading is older (with a clock icon, in the text colour): "No reading since {date} (UTC). The figures are from that day."
- **ZS4** a row's figure: "{figure} of {limit}", e.g. "2,73,403 of 3,33,333"
- **ZS5** a metric that day's reading missed (row figure and table cell): "Not read"
- **ZS6** how much of the day's share was used: "{n} %"; a figure above zero under 1 %: "Under 1 %"
- **ZS7** status words beside the share (status colours with a flag icon): "50 % reached" · "80 % reached" · "Day's share used" (the last in the warning colour too: nothing is refused past a day's share)
- **ZS8** the marks on each 30-day strip: "50 %" · "80 %"
- **ZS9** the line under the rows (invocations Cloudflare stopped for CPU time or memory that day): "Requests stopped at a processing limit"
- **ZS10** empty (before the first reading, or no analytics token): "No readings yet. Figures arrive each morning once the Cloudflare analytics token is set and the first morning reading has run." ("nightly" changed to "first morning" by the lead, L56, since the reading runs at 06:00 IST)
- **ZS11** loading (screen readers): "Loading Cloudflare usage"
- **ZS12** error: "The usage figures didn't load. Try again in a moment." · button "Try again" (the app's existing word)
- **ZS13** each strip's name (screen readers): "{metric} over the last 30 days: highest {figure} on {date} ({share} of the day's share); {n} of 30 days read." · with no day read: "{metric} over the last 30 days: no day read."
- **ZS14** the readout under the day: "{share} of the day's share"
- **ZS15** the table: toggle "Show the 30 days as a table" / "Hide the table"; caption (screen readers) "Cloudflare usage over the last 30 days, newest first"; columns "Day (UTC)", the four metric names, "Stopped at a limit"

## The token bell (drafted by the builder, review 1 L55; approved by the lead, L56)
- **ZS16** (approved by the lead, L56) bell `usage.token` (Owners, once per IST day, from the 06:00 IST usage reading when no analytics token is set outside local, or Cloudflare answers 401 or 403): "Cloudflare usage for {UTC date} (UTC) wasn't read: the Cloudflare analytics token is missing or was refused. Make a new read-only token and set it again.", e.g. "Cloudflare usage for 2026-11-06 (UTC) wasn't read: …". The date is ISO, as the `usage.limit` bell writes it. Link: the dashboard.
