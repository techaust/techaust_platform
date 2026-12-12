// admin-10 (project-10 stream A): the admin's staff lines of 07-ZW (docs/07-content-appendix/ZW-admin-10.md), approved by the main session under the owner's
// delegation on 2026-12-12. Only these words; a line not in 07-ZW is reported, never written here.

/** S2 (C3): a sign-out that didn't reach the server, or that the server didn't finish: the session is still good. */
export const SIGN_OUT_FAILED =
  "Sign-out didn't finish, so you're still signed in. Check your connection and try again.";

/** The line after a sign-out that ended the session (unchanged, kept beside S2 so the two can't drift apart). */
export const SIGNED_OUT = "You've signed out.";

/** S5 (D3): a proforma's online payment that doesn't match it and waits for the Owner's check. */
export const PROFORMA_ONLINE_UNMATCHED = {
  label: "Paid online, waiting for your check",
  line: "It doesn't match this proforma, so its tax invoice isn't issued until you check it under Needs review.",
} as const;

/** A sentence ends with one full stop (S6: `{reason}` always ends with one, never two). */
const sentence = (s: string) => {
  const t = s.trim();
  return /[.!?]$/.test(t) ? t : `${t}.`;
};

/** S6 (D8): the FEMA extension saved, but the bank's letter didn't upload. */
export const extensionLetterFailed = (reason: string) =>
  `Extension saved, but the bank's letter didn't upload: ${sentence(reason)} Attach it again from the extension.`;
