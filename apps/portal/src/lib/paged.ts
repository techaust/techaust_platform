// P-C3, P-C21: one way to read a list page by page (Proposals, Invoices, Receipts, Projects). The rows so far, the next cursor, a failed FIRST read (the
// screen's load problem) kept apart from a failed LATER page (the line under "Show more"), and a request counter so a slow answer never replaces a newer one.
// A later page isn't asked for while one is out.
import { useCallback, useRef, useState } from "react";
import { RequestError } from "../api.ts";
import { problemText } from "./problem.ts";
import { useRequestSeq } from "./request-seq.ts";

export type PageRead<T> = (after?: string) => Promise<{ rows: T[]; next: string | null }>;

/** `read` must be stable (module level or memoised): a new function reads again. */
export function usePaged<T>(read: PageRead<T>) {
  const [rows, setRows] = useState<T[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [moreProblem, setMoreProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const out = useRef(false);
  const seq = useRequestSeq();
  const page = useCallback(
    async (after?: string) => {
      // a later page waits for the one that is out (a double press, a press during the first read)
      if (after && out.current) return;
      const n = seq.next();
      out.current = true;
      setBusy(true);
      setMoreProblem(null);
      try {
        const r = await read(after);
        if (!seq.isCurrent(n)) return;
        setRows((was) => (after && was ? [...was, ...r.rows] : r.rows));
        setNext(r.next);
        setError(null);
      } catch (e) {
        if (!seq.isCurrent(n)) return;
        // a 401 means the session ended: the session provider shows sign-in
        if (e instanceof RequestError && e.status === 401) return;
        if (after) setMoreProblem(problemText(e));
        else setError(e);
      } finally {
        if (seq.isCurrent(n)) {
          out.current = false;
          setBusy(false);
        }
      }
    },
    [read, seq],
  );
  const more = useCallback(() => {
    if (next) void page(next);
  }, [next, page]);
  const retry = useCallback(() => void page(), [page]);
  return { rows, next, error, busy, moreProblem, page, more, retry };
}
