// admin-10 T7: the signal that a queue of the Approvals page changed, so the navigation's Approvals count reads again (lib/approvals-nav.ts). Its own
// module with no imports, so the API client (api.ts) can say it after a payment check without importing the navigation's module (which imports api.ts).

/** Said when something changed what waits for the Owner's approval outside the Approvals page (that page publishes its own counts). */
export const APPROVALS_CHANGED = "techaust:approvals-changed";

/** Says APPROVALS_CHANGED (in the browser only: the pure modules' tests have no window). */
export function approvalsChanged(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(APPROVALS_CHANGED));
}

/** A request that, once answered, changed a queue: the answer is passed on unchanged after the signal. */
export const changesApprovals = <T>(p: Promise<T>): Promise<T> =>
  p.then((r) => {
    approvalsChanged();
    return r;
  });
