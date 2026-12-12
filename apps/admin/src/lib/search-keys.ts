// admin-10 C2 and C11 (07-ZW S1, S3): the global search's keyboard shortcut and its spoken lines. WCAG 2.1.4: a one-key shortcut must be switchable, so the
// search opens with Ctrl+K (Cmd+K on a Mac) and the bare "/" is gone. Pure, so the shell's search tests it without a DOM. Its own tiny module: the shell
// loads it on every page.

/** A Mac (Cmd, not Ctrl): from the User-Agent Client Hints platform when the browser gives it, else the older `platform` and the user agent. */
export function isMacPlatform(nav: {
  platform?: string | undefined;
  userAgent?: string | undefined;
  userAgentData?: { platform?: string | undefined } | undefined;
}): boolean {
  const p = nav.userAgentData?.platform ?? nav.platform ?? nav.userAgent ?? "";
  return /mac|iphone|ipad|ipod/i.test(p);
}

/** Ctrl+K, or Cmd+K on a Mac, with no other modifier: the search's shortcut, from anywhere (a field included, as other apps do). */
export const isSearchShortcut = (
  e: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean },
  mac: boolean,
): boolean =>
  e.key.toLowerCase() === "k" &&
  !e.altKey &&
  !e.shiftKey &&
  (mac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey);

/** S1: the search box's screen-reader hint. */
export const searchHint = (mac: boolean) =>
  `Type at least 2 characters. Press ${mac ? "Cmd" : "Ctrl"}+K to come back here from anywhere.`;

/** S1: the key shown in the box. */
export const searchKeyLabel = (mac: boolean) => (mac ? "Cmd K" : "Ctrl K");

/** The failure lines: the connection (kept) and S3, a server's refusal (C11: a 5xx or a 429 is not the connection). */
export const SEARCH_OFFLINE = "Search didn't work just now. Check your connection and type again.";
export const SEARCH_REFUSED = "Search isn't working just now. Try again in a moment.";

/**
 * C11: the one status line every search message goes through (a screen reader hears "Searching…", nothing found, the failure and the count, never only the
 * count). Empty while nothing is typed or the list is closed.
 */
export function searchStatusLine(s: {
  open: boolean;
  term: string;
  pending: boolean;
  failure: string | null;
  count: number | null;
}): string {
  if (!s.open || s.term.length < 2) return "";
  if (s.failure) return s.failure;
  if (s.pending || s.count === null) return "Searching…";
  if (s.count === 0) return `Nothing matches “${s.term}”.`;
  return s.count === 1 ? "1 result" : `${s.count} results`;
}
