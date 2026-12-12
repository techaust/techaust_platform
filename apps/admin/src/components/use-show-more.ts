// admin-10 C16–C18: the one "Show more" pager every keyset list uses (lib/keyset-pages.ts `morePager` holds the rules): busy while a page is read, a second
// press ignored, an answer for a list that started again dropped, the failure kept for the list's inline line (KeysetFoot) with the cursor kept for Try again,
// rows deduplicated by id, and the empty state only once no next page is left.
import { useCallback, useRef, useState } from "react";
import {
  type KeysetPage,
  keysetFootLine,
  MORE_START,
  type MoreState,
  mergeRows,
  moreCursor,
  morePager,
  showsEmpty,
  stalledAt,
} from "../lib/keyset-pages.ts";

export type ShowMore<T> = {
  /** The first page's rows, then the rows read since, each once. */
  rows: T[];
  /** The next press's cursor (null: the list ended). */
  next: string | null;
  loading: boolean;
  /** The last press's failure in the screen's words; null when none. */
  error: string | null;
  /** The foot's line: the failure, else (bounded lists) "Checking older payments…" or AU50's line, else "". */
  line: string;
  /** The list's empty state shows only when no row is shown and no next page is left. */
  empty: boolean;
  /** Nothing found yet and the bounded reading stopped at its limit (AU50). */
  nothingYet: boolean;
  showMore: () => void;
};

export function useShowMore<T>(o: {
  /** What the list is (its filters, a tick after a change, or the first page itself when every reload starts it again): a new key (`!==`) starts it again. */
  key: unknown;
  /** The first page, once read (useLoad's data). */
  first: KeysetPage<T> | null | undefined;
  /** Reads the page at a cursor, in the shared page shape. */
  load: (cursor: string) => Promise<KeysetPage<T>>;
  idOf: (x: T) => string;
  /** The words of a failed press (the screen's own error mapper). */
  errorText: (e: unknown) => string;
  /** A bounded list whose pages can be empty and still name a next one (AU32). */
  readOn?: boolean | undefined;
  /** Bounded lists: the first read is reading on past empty pages ("Checking older payments…"). */
  firstChecking?: boolean | undefined;
}): ShowMore<T> {
  const [state, setState] = useState<MoreState<T>>(MORE_START);
  const ref = useRef<MoreState<T>>(MORE_START);
  const set = useCallback((s: MoreState<T>) => {
    ref.current = s;
    setState(s);
  }, []);
  const load = useRef(o.load);
  load.current = o.load;
  const [pager] = useState(() =>
    morePager<T>({ get: () => ref.current, set, load: (c) => load.current(c), readOn: o.readOn }),
  );
  const [seen, setSeen] = useState<unknown>(o.key);
  if (seen !== o.key) {
    setSeen(o.key);
    pager.reset();
  }
  const rows = mergeRows(o.first?.items ?? [], state.more, o.idOf);
  const next = moreCursor(state, o.first?.next);
  const stalled = o.readOn ? (state.stalled ?? stalledAt(o.first ?? null)) : false;
  const error = state.error === null ? null : o.errorText(state.error);
  return {
    rows,
    next,
    loading: state.loading,
    error,
    line: error ?? (o.readOn ? keysetFootLine(state.checking || o.firstChecking === true, stalled) : ""),
    empty: showsEmpty(rows.length, next),
    nothingYet:
      o.readOn === true && rows.length === 0 && stalled && o.first !== undefined && o.first !== null,
    showMore: () => void pager.more(next),
  };
}
