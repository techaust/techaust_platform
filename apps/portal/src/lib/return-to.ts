// P-V17 / P-C20 (ADM-PROP-07 "opens the proposal after magic-link sign-in"): the page a signed-out client was on when they asked for a sign-in link, so the
// callback can take them back there instead of Home. The sign-in email opens a NEW tab, so the path is kept in `localStorage` (sessionStorage is per tab),
// for 30 minutes, as `{"p": <path>, "at": <ms>}` under `ta.return-to`. Only a same-origin section path is ever kept or used: never a token, a query, a
// fragment or an encoded character (the link pages `/o`, `/i`, the callback and the pay return are not sections, so they are never a destination).

export const RETURN_KEY = "ta.return-to";
/** How long a remembered path stays usable: a sign-in link lives 15 minutes, plus the time to find the email. */
export const RETURN_TTL_MS = 30 * 60_000;
/** A clock a little ahead on another tab is tolerated; a value further in the future is refused. */
const FUTURE_SKEW_MS = 60_000;

const SECTION = /^\/(proposals|invoices|projects|receipts|profile)$/;
const ITEM = /^\/(proposals|invoices|projects)\/[A-Za-z0-9-]{1,64}$/;

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** The browser's `localStorage`, or null where reading it throws (some privacy modes). */
export function localStore(): Store | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** The path if it is a section or one item of a section, else null (never `/`: Home is the callback's default anyway). */
export function returnPathOf(path: unknown): string | null {
  if (typeof path !== "string") return null;
  return SECTION.test(path) || ITEM.test(path) ? path : null;
}

/** Remembers `path` if it is one the callback may go to. Any other path forgets an older entry (R-P2: a later request from Home lands on Home,
 * never on an earlier deep link); a storage that refuses is ignored. */
export function rememberReturn(store: Store | null, path: string, now: number): void {
  const p = returnPathOf(path);
  if (!store) return;
  if (!p) {
    forgetReturn(store);
    return;
  }
  try {
    store.setItem(RETURN_KEY, JSON.stringify({ p, at: now }));
  } catch {
    // Storage refused (private mode): the client lands on Home, as before.
  }
}

/** Forgets the remembered path (sign-out). */
export function forgetReturn(store: Store | null): void {
  try {
    store?.removeItem(RETURN_KEY);
  } catch {
    // nothing kept
  }
}

/**
 * The remembered path, read ONCE (it is removed whatever it held) and checked again: null for nothing kept, bad JSON, a path that isn't a section, an
 * entry older than 30 minutes or dated more than a minute ahead, or a storage that throws.
 */
export function takeReturn(store: Store | null, now: number): string | null {
  if (!store) return null;
  let raw: string | null;
  try {
    raw = store.getItem(RETURN_KEY);
    store.removeItem(RETURN_KEY);
  } catch {
    return null;
  }
  if (raw === null) return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof v !== "object" || v === null) return null;
  const { p, at } = v as { p?: unknown; at?: unknown };
  if (typeof at !== "number" || !Number.isFinite(at)) return null;
  if (now - at > RETURN_TTL_MS || at > now + FUTURE_SKEW_MS) return null;
  return returnPathOf(p);
}
