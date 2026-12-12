// P-C1, P-C17: a page's reads answer out of order (a slow first read, a refresh, a poll tick). Each read takes a number from one counter; only the newest
// read's answer may set the page's state, and leaving the page (unmount) ends them all. Replaces the shared `alive` ref, which let an older answer land
// after a newer one.
import { useEffect, useMemo, useRef } from "react";

export type RequestSeq = {
  /** A new read: its number. Every earlier read is now stale. */
  next: () => number;
  /** Whether read `n` is still the newest (and the page still shown). */
  isCurrent: (n: number) => boolean;
};

/** The counter as a plain object (tests, and the hook below). */
export function requestSeq(): RequestSeq & { end: () => void } {
  let at = 0;
  return {
    next: () => ++at,
    isCurrent: (n) => n === at,
    end: () => {
      at++;
    },
  };
}

/** One counter per mounted screen; unmounting makes every read stale. */
export function useRequestSeq(): RequestSeq {
  const ref = useRef<ReturnType<typeof requestSeq> | null>(null);
  if (ref.current === null) ref.current = requestSeq();
  const seq = ref.current;
  useEffect(() => () => seq.end(), [seq]);
  return useMemo(() => ({ next: seq.next, isCurrent: seq.isCurrent }), [seq]);
}
