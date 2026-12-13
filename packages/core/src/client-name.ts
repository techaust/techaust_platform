// core-10 (07-ZX X36, R-D2): the client's name every client email carries as `client_name`, for its "why you got this" line (`whyLineFor` in
// `@techaust/email`). Pure: each sender passes the client row its read already joins (no extra D1 read). Shared by jobs' senders and admin's
// "Send receipt again" (final-sweep-10 S-M1), so both name a client by one rule.
import { ANONYMISED_CLIENT } from "./clients.ts";

/** An anonymised client is `ANONYMISED_CLIENT`, never its old name; a row with no name gives "" (the template then leaves the line out, never guessed). */
export const clientNameText = (
  name: string | null | undefined,
  gone: number | boolean | null | undefined,
): string => (gone ? ANONYMISED_CLIENT : (name ?? "").trim());
