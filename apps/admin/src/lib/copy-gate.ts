// The copy gate every `lib/copy-*.ts` page shares (admin-10 D18: it was copied into nine files). A line that waits for approval shows the "[Placeholder] "
// mark before its recommended words; once its page is approved, its switch is true and the mark goes. Every switch in the admin is on today; the gate stays
// for the next page that waits (07-ZW S19–S28).
export const PLACEHOLDER_MARK = "[Placeholder]";

/** A page's marker: its lines as they are when `approved`, else behind the "[Placeholder] " mark. */
export const copyGate =
  (approved: boolean) =>
  (line: string): string =>
    approved ? line : `${PLACEHOLDER_MARK} ${line}`;
