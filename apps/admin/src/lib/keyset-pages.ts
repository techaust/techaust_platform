// M6–M7 audit AU32 (early check H1; run file docs/runs/full-audit-m6-m7.md) [ADM-PAY-08, ADM-PAY-10]: the bounded keyset lists (Payments › Credit at period end,
// Reconciliation's unmatched gateway and bank-transfer payments) read a window of payments per page, so a page can hold no row and still name a next one. A
// screen keeps `next` whatever the page size and reads on by itself through empty pages (at most `EMPTY_PAGE_LIMIT` a time, with the "Checking older payments"
// line), and shows its empty state only when `next` is null.

/** The most pages read in a row while each comes back empty (then "Show more" carries on from the cursor). */
export const EMPTY_PAGE_LIMIT = 20;

/** The line shown while empty pages are read on (lead under the owner's delegation, AU32). */
export const CHECKING_OLDER_LINE = "Checking older payments…";

export type KeysetPage<T> = { readonly items: readonly T[]; readonly next: string | null };

/**
 * Reads the page at `cursor` (the first page when undefined), then, while a page comes back with no row and a `next`, the next one: at most `limit` pages in
 * all. Answers the last page read (its rows and its `next`, kept as the server sent it), so the caller's cursor never stops early. `onEmpty` runs before each
 * page read after an empty one (the screen shows its line). A failed read throws as the loader does.
 */
export async function readPastEmptyPages<T, P extends KeysetPage<T>>(
  load: (cursor?: string) => Promise<P>,
  cursor?: string,
  o: { limit?: number; onEmpty?: () => void } = {},
): Promise<P> {
  const limit = Math.max(1, o.limit ?? EMPTY_PAGE_LIMIT);
  let page = await load(cursor);
  for (let read = 1; read < limit && page.items.length === 0 && page.next !== null; read++) {
    o.onEmpty?.();
    page = await load(page.next);
  }
  return page;
}

/** The list's empty state shows only when nothing is shown and there is no next page (AU32: an empty page with `next` is not the end). */
export const showsEmpty = (rows: number, next: string | null | undefined): boolean => rows === 0 && !next;

/** AU50: the line after a read that stopped at `EMPTY_PAGE_LIMIT` with nothing found and pages still left (the lead's staff line). */
export const NO_MORE_FOUND_LINE =
  "No more payments found in these pages. Show more to keep looking further back.";

/** AU50: the last read stopped at the limit: no row in it and a next page left (an empty page with `next` null is the end, the empty state's turn). */
export const stalledAt = (page: KeysetPage<unknown> | null | undefined): boolean =>
  !!page && page.items.length === 0 && page.next !== null;

/** The list foot's one live line: "Checking older payments…" while empty pages are read on, else AU50's line after a read that stopped, else nothing. */
export const keysetFootLine = (checking: boolean, stalled: boolean): string =>
  checking ? CHECKING_OLDER_LINE : stalled ? NO_MORE_FOUND_LINE : "";

/**
 * admin-10 C6: a "Show more" answer belongs to the list it was asked for. The screen takes a ticket when it asks (`ask`) and moves the guard on when the list
 * starts again (`reset`: a new key, such as a tick, an undo or another period); an answer whose ticket is no longer `fresh` is dropped, never appended to the
 * new list (rows of another period, a row shown twice, a cursor from the old list). A pure counter, kept in a ref by the screen.
 */
export type AnswerGuard = {
  readonly ask: () => number;
  readonly reset: () => void;
  readonly fresh: (ticket: number) => boolean;
};
export function answerGuard(): AnswerGuard {
  let generation = 0;
  return {
    ask: () => generation,
    reset: () => {
      generation += 1;
    },
    fresh: (ticket) => ticket === generation,
  };
}

// ---- admin-10 C16–C18: one "Show more" pager for every keyset list ---------------------------------------------------------------------------------------

/** A "Show more" list's own state past its first page: the rows read since, the cursor, and the press in flight or its failure. */
export type MoreState<T> = {
  readonly more: readonly T[];
  /** The server's next cursor after the last page read here; undefined until a page is read (the first page's `next` stands). */
  readonly next: string | null | undefined;
  readonly loading: boolean;
  /** The last press's failure (the cursor stays, so the next press tries the same page again); null when none. */
  readonly error: unknown;
  /** Reading on past empty pages (bounded lists). */
  readonly checking: boolean;
  /** The last press stopped at the empty-page limit (AU50); null when no press yet. */
  readonly stalled: boolean | null;
};

export const MORE_START: MoreState<never> = {
  more: [],
  next: undefined,
  loading: false,
  error: null,
  checking: false,
  stalled: null,
};

/**
 * The pager's rules, without React (tested in keyset-pages.test.ts; the screens use `useShowMore`): one press at a time (a second press while one runs is
 * ignored: C16's double click), an answer for a list that started again is dropped (C6), a failure is kept for the screen's inline line and the cursor stays
 * (C17), and a bounded list reads on past empty pages (AU32).
 */
export function morePager<T>(o: {
  get: () => MoreState<T>;
  set: (s: MoreState<T>) => void;
  load: (cursor: string) => Promise<KeysetPage<T>>;
  readOn?: boolean | undefined;
}) {
  const guard = answerGuard();
  return {
    /** The list starts again (a new key): any press in flight is dropped when it answers. */
    reset() {
      guard.reset();
      o.set(MORE_START);
    },
    async more(cursor: string | null): Promise<void> {
      const s = o.get();
      if (!cursor || s.loading) return;
      const ticket = guard.ask();
      o.set({ ...s, loading: true, error: null });
      try {
        const page = o.readOn
          ? await readPastEmptyPages((c) => o.load(c ?? cursor), cursor, {
              onEmpty: () => {
                if (guard.fresh(ticket)) o.set({ ...o.get(), checking: true });
              },
            })
          : await o.load(cursor);
        if (!guard.fresh(ticket)) return;
        const now = o.get();
        o.set({
          more: [...now.more, ...page.items],
          next: page.next,
          loading: false,
          error: null,
          checking: false,
          stalled: stalledAt(page),
        });
      } catch (e) {
        if (guard.fresh(ticket))
          o.set({ ...o.get(), loading: false, checking: false, error: e ?? new Error("failed") });
      }
    },
  };
}

/** The rows on screen: the first page, then the rows read since, each once (a row can move between pages while the list changes). */
export function mergeRows<T>(first: readonly T[], more: readonly T[], idOf: (x: T) => string): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const x of [...first, ...more]) {
    const id = idOf(x);
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(x);
  }
  return out;
}

/** The cursor of the next press: the last page read here, else the first page's. */
export const moreCursor = (
  s: Pick<MoreState<unknown>, "next">,
  firstNext: string | null | undefined,
): string | null => (s.next === undefined ? (firstNext ?? null) : s.next);
