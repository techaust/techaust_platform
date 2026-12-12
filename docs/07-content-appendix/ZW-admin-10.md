# 07-ZW: admin-10 (project-10 stream A), admin screen copy

Status: **staff lines S1–S8 approved as written by the main session's lead under the owner's delegation for staff-only lines, 2026-12-12 16:00 IST** (S5 is dropped if an approved 07-ZI or 07-ZM line already says it; S6's `{reason}` always ends with a full stop). **S9–S11 approved as written by the main session's lead under the same delegation, 2026-12-12 16:45 IST** (S9 on the Payments panel's dialogs only; S10 names each gateway as the admin already does: Razorpay, Stripe, PayPal). More lines may follow from the live sweep. Lines appear here as the audit of every admin screen finds wrong or missing wording. Staff-only lines may be approved by the main session under the owner's delegation; client-facing lines go to the owner. Until a line is approved, new wording shows "[Placeholder]" in code. English (India/UK spelling), "and" never "&", no banned phrases (07 §1.3), sentence case.

Run file: [admin-10](../runs/admin-10.md).

## Staff lines

Each line: where it shows, the current text (if any), the proposed text, and the recommendation. Placeholders in braces are filled by the screen.

- **S1** (C2, WCAG 2.1.4: a one-key shortcut must be switchable, so search moves to Ctrl+K, and Cmd+K on a Mac; the "/" shortcut is removed). The search box's screen-reader hint, `components/shell/global-search.tsx`.
  - Current: "Type at least 2 characters. Press slash to come back here from anywhere."
  - Proposed: "Type at least 2 characters. Press Ctrl+K to come back here from anywhere." (on a Mac: "Press Cmd+K …")
  - The key shown in the box changes from "/" to "Ctrl K" (Mac: "Cmd K").
  - Recommendation: approve. Alternative: keep "/" and add a switch to Your account (needs a stored preference and a switch label).
- **S2** (C3) Sign-out that didn't reach the server (the session is still valid, so the screen must not say it ended). A message on the current screen.
  - Current: "You've signed out." (shown even when the request failed)
  - Proposed: "Sign-out didn't finish, so you're still signed in. Check your connection and try again."
  - Recommendation: approve.
- **S3** (C11) Search refused by the server (today the connection is blamed for every failure).
  - Current (kept for a network failure): "Search didn't work just now. Check your connection and type again."
  - Proposed for a server refusal: "Search isn't working just now. Try again in a moment."
  - Recommendation: approve.
- **S4** (C13, D19) Dead lines removed, no new words: the Payments "arrives in milestone M6.1–M6.5" note in the menu, and the dashboard's "Collected figures arrive with payments." / "Payments waiting for checks arrive with payments." / "Collected figures and payments waiting for checks arrive with payments."
  - Recommendation: delete.
- **S5** (D3) A proforma's online payment that doesn't match it and waits for the Owner's check (today it says "Paid online, tax invoice to follow" and "Its tax invoice is being issued automatically.", which is untrue in this case).
  - Proposed: "Paid online, waiting for your check" and "It doesn't match this proforma, so its tax invoice isn't issued until you check it under Needs review."
  - Recommendation: approve, unless an approved line from 07-ZI or 07-ZM already says this (the builder reuses it then and this line is dropped).
- **S6** (D8) The FEMA extension saved but the bank's letter failed to upload (today one green toast says "Extension saved." and the upload error together).
  - Proposed: "Extension saved, but the bank's letter didn't upload: {reason} Attach it again from the extension."
  - Recommendation: approve.
- **S7** (D20) The unsaved-changes warning on Your account › Notifications uses the shared sentence with a name for what would be lost.
  - Proposed name: "your notification settings"
  - Recommendation: approve.
- **S8** (C1) Words read by screen readers only, after a value whose unit or currency is shown as a symbol: units "days", "months", "per cent"; currencies "rupees", "US dollars". For example a field reads "Escalate after, 6, days" and "Amount to use, 500, rupees".
  - Recommendation: approve.
- **S9** (D4) A save refused as stale (409 `stale_version`) in the Payments panel's dialogs. The panel now reloads itself before the line shows, so "Reload and" no longer fits.
  - Current: "Someone else saved this at the same moment. Reload and try again."
  - Proposed (Payments panel dialogs only; other screens keep the current line, since they don't reload by themselves): "Someone else saved this at the same moment. The latest figures are shown now, so check them and try again."
  - Recommendation: approve.
- **S10** (S-L1) A refund id that isn't the gateway's shape, typed when recording a refund made in the gateway (today it borrows "The gateway shows no completed refund with that id for this payment and amount", which isn't what happened).
  - Proposed: "That isn't a {Gateway} refund id. Copy it from the refund in {Gateway}'s dashboard (it starts with {prefix})." For PayPal, which has no prefix: "That isn't a PayPal refund id. Copy it from the refund in PayPal's dashboard."
  - Recommendation: approve.
- **S11** (D10) The client search in "Record payment" tells screen readers how many clients it found (a polite status line, also visible under the box).
  - Proposed: "1 client found" / "{n} clients found" / "No client matches."
  - Recommendation: approve.
- The optional-fields line (C20) reuses the approved "All fields are needed unless marked optional." in one form, with its full stop, on every form that has an optional field. No new words.

## Client-facing lines

(none yet)
