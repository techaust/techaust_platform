// The forms' status line, as pure logic (audit W-16, site-10 review finding 2): which of content/forms.ts' lines a failed
// send shows, and where our address sits in it so the page can make it a mailto link. No DOM here, so the choice is
// unit-tested in Node (test/form-status.test.ts); scripts/forms.ts does the DOM part.

/**
 * The step of a send that failed:
 *   - `token`: no Turnstile token came (the widget failed, or the 20 s wait ran out);
 *   - `fetch`: `fetch()` rejected: no answer at all (offline, DNS, a refused or reset connection);
 *   - `read`: the headers came but reading the body rejected (the connection dropped mid-answer);
 *   - `parse`: the whole body came but isn't JSON (a proxy or platform error page);
 *   - `answer`: a JSON answer that wasn't a success (the server refused or failed).
 */
export type FailedAt = "token" | "fetch" | "read" | "parse" | "answer";

export type StatusLines = { generic: string; network: string; rate: string };

export type Failure = {
  at: FailedAt;
  /** The answer's HTTP status, when headers came. */
  status?: number | undefined;
  /** The JSON answer's `error`, when there was one. */
  error?: string | undefined;
  /** `navigator.onLine` at the time: false means the browser knows it is offline. */
  online?: boolean | undefined;
};

/**
 * The line for a failed send: the rate line for 429 or `rate_limited`; the network line when the request or its answer
 * never fully arrived (`fetch`, `read`), or when no token came while the browser is offline (Turnstile can't refresh
 * a token offline); the generic line otherwise. A missing network line (an older page) falls back to the generic one.
 */
export function statusLineFor(f: Failure, lines: StatusLines): string {
  if (f.status === 429 || f.error === "rate_limited") return lines.rate || lines.generic;
  const network = f.at === "fetch" || f.at === "read" || (f.at === "token" && f.online === false);
  return network && lines.network ? lines.network : lines.generic;
}

/**
 * The line cut around our address, for a mailto link in the middle: `[before, after]`, or null when the address isn't
 * in it (or there is no address). Only the first occurrence becomes a link.
 */
export function splitAtEmail(text: string, email: string): [before: string, after: string] | null {
  const at = email ? text.indexOf(email) : -1;
  return at < 0 ? null : [text.slice(0, at), text.slice(at + email.length)];
}
