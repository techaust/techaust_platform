// Display helpers. Times are stored as UTC ms and shown in IST (CLAUDE.md conventions). A date-only moment (a lead's next action, stored as the last
// millisecond of its IST day) prints as the day alone, never "23:59 IST" (FX-3, A3 10: core `formatIstMoment`).
import { daysBetween, formatIstMoment, isIstDayEnd, istDate } from "@techaust/core/dates";
import { type Currency, formatMoney, money } from "@techaust/core/money";
import type { CSSProperties } from "react";

/** An amount in its currency's words (₹1,23,456.00, $1,234.00): integer minor units through core, never floats. admin-10 C24: the one name for it. */
export const moneyText = (minor: number, currency: Currency): string => formatMoney(money(minor, currency));

/**
 * final-sweep-10 W-1: a large money figure never breaks inside the number. Its length in characters goes to CSS as `--chars`, and the figure's rule
 * takes `clamp(var(--text-caption), calc(100cqi / (var(--chars) * 0.66)), <its size>)` inside a size container, never under the caption size: full size wherever it fits, a step down only as far as it must
 * (0.66 em a character is the display face's widest figures with WCAG 1.4.12's extra letter spacing).
 */
export const figureFit = (text: string): CSSProperties =>
  ({ "--chars": String([...text].length) }) as CSSProperties;

export const when = (utcMs: number | null | undefined) => (utcMs ? formatIstMoment(utcMs) : "Never");

const rtf = new Intl.RelativeTimeFormat("en-IN", { numeric: "auto" });
const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["minute", 60],
  ["hour", 3_600],
  ["day", 86_400],
  ["week", 604_800],
  ["month", 2_629_800],
  ["year", 31_557_600],
];

/**
 * "just now", "12 minutes ago", "yesterday", "3 weeks ago" (the absolute IST time is shown next to it). A date-only moment counts whole IST days
 * ("today", "yesterday", "in 3 days"), so an action due yesterday never reads "10 hours ago".
 */
export function relative(utcMs: number, now = Date.now()): string {
  if (isIstDayEnd(utcMs)) {
    const days = daysBetween(istDate(now), istDate(utcMs));
    return Math.abs(days) < 7 ? rtf.format(days, "day") : relativeSpan(utcMs, now);
  }
  return relativeSpan(utcMs, now);
}

function relativeSpan(utcMs: number, now: number): string {
  const s = Math.round((utcMs - now) / 1000);
  const abs = Math.abs(s);
  if (abs < 45) return "just now";
  let unit: Intl.RelativeTimeFormatUnit = "minute";
  let size = 60;
  for (const [u, n] of STEPS) {
    if (abs >= n * 0.9) {
      unit = u;
      size = n;
    }
  }
  return rtf.format(Math.round(s / size), unit);
}

export { ROLE_LABELS } from "@techaust/core/permissions";

export const STATUS_LABELS = {
  active: "Active",
  invited: "Invited",
  deactivated: "Deactivated",
} as const;

/** The invite token travels in the URL fragment (#t=…), which is never sent to servers or kept in logs. */
export const inviteTokenFromHash = (hash: string) => new URLSearchParams(hash.replace(/^#/, "")).get("t");

/**
 * admin-10 L17, review 1 R5: why an invite link didn't open, in the invite page's words. Only a link refused by its shape (400 `invalid`: cut short or mistyped,
 * whose "Check the form" fits a page with no form) gets 07-ZW S14. The server's refusal of an unknown, used, expired or replaced link (`invite_invalid`): its
 * words. Anything else keeps the line `errorText` gives it (`text`): the connection's line with no answer, the rate limit's line on a 429 (`rate_limited`), the
 * server's line on a 5xx, never S14, whose "ask the owner for a new invite" would replace a link that still works.
 */
export function inviteStartFailure(
  e: { code?: string | undefined; message?: string | undefined } | null,
  text: string,
  incomplete: string,
): string {
  if (e?.code === "invite_invalid" && e.message) return e.message;
  if (e?.code === "invalid") return incomplete;
  return text;
}

/**
 * Review 1 R5: whether the link itself was refused (the page then says "This invite link doesn't work" and to ask the owner for a new one). A rate limit, a
 * server failure or no answer is not the link's fault: the page keeps its "Set up your account" card with the line, and a reload later can still open it.
 */
export const inviteLinkRefused = (e: { code?: string | undefined } | null): boolean =>
  e?.code === "invite_invalid" || e?.code === "invalid";

/** Base32 secret in groups of four, for typing into an authenticator app. */
export const groupSecret = (secret: string) => secret.match(/.{1,4}/g)?.join(" ") ?? secret;

/** A server message as a sentence: the API's messages have no full stop ("Check the form and try again"). */
export const sentence = (text: string) => (/[.!?]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`);

/** Keep only digits (people paste "123 456" or "123-456"). */
export const digitsOnly = (value: string) => value.replace(/\D/g, "").slice(0, 6);
