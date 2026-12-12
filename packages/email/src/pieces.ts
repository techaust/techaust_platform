// The small pieces several email files share (portal-10 D-C17): a sentence built from pieces with its values bold in HTML, the greeting, a capital first
// letter, and a typed note made into a sentence. One definition each; presentation only, never new words.
import { escapeHtml } from "./headers.ts";
import type { Para } from "./templates.ts";

/** One piece of a sentence: plain text, or a value set in bold (a number or an amount) in HTML. */
export type Piece = string | { b: string };
export const B = (v: string): Piece => ({ b: v });

/** A sentence from its pieces: the values bold (and kept on one line) in HTML; the text twin says the same words. */
export function line(pieces: Piece[]): Para {
  const text = pieces.map((p) => (typeof p === "string" ? p : p.b)).join("");
  const html = pieces
    .map((p) =>
      typeof p === "string"
        ? escapeHtml(p)
        : `<strong style="font-weight:600;white-space:nowrap;">${escapeHtml(p.b)}</strong>`,
    )
    .join("");
  return { text, html };
}

/** "Hi {first name}, " (a missing first name reads "Hi, ", never "Hi , "; portal-10 D-C20). */
export const hi = (first: string): string => (first.trim() ? `Hi ${first.trim()}, ` : "Hi, ");

/** The first letter as a capital ("invoice" at the start of a subject). */
export const capital = (s: string): string => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;

/** A typed note or reason as a sentence: the full stop is added only when it does not already end in one. */
export const sentence = (text: string): string =>
  /[.!?]$/.test(text.trimEnd()) ? text.trimEnd() : `${text.trimEnd()}.`;
