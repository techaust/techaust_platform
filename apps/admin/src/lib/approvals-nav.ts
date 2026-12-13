// admin-10 L16/R11: what waits for the Owner's approval, counted for the navigation's Approvals item as the Approvals page counts its tabs (the first page
// of 50 of each queue, "50+" past it). Its own small module, so the shell's chunk carries neither the documents nor the invoices API. The words are the
// tabs' own ("3 pending").
// admin-10 T7 (NFR-2): one read, `GET /approvals/count` (worker/approvals.ts: one statement, each queue counted to 51 at most), for both the navigation and the
// page's tabs, in place of three list pages; the navigation reads it on its poll and on APPROVALS_CHANGED only, and the Approvals page publishes the counts
// it read (APPROVALS_COUNTED), so the navigation never reads them again beside it.
import { request } from "../api.ts";
import { APPROVALS_CHANGED } from "./approvals-signal.ts";
import type { ApprovalState } from "./documents-api.ts";

export { APPROVALS_CHANGED };

export const APPROVAL_LABELS: Record<Exclude<ApprovalState, "none">, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  expired: "Expired",
};

/** How many wait in one queue's first page, and whether more follow. */
export type Waiting = { n: number; more: boolean };

/** A tab's count of the requests waiting in it ("3", or "50+" past the first page), read out as "3 pending"; nothing when none wait. */
export function pendingBadge(w: Waiting | null): { text: string; label: string } | null {
  if (!w || w.n === 0) return null;
  const text = `${w.n}${w.more ? "+" : ""}`;
  return { text, label: `${text} ${APPROVAL_LABELS.pending.toLowerCase()}` };
}

/** The queues together: the sum of what was read, "+" when any queue has more than its first page. */
export function sumWaiting(ws: readonly (Waiting | null)[]): Waiting {
  return ws.reduce<Waiting>((t, w) => (w ? { n: t.n + w.n, more: t.more || w.more } : t), {
    n: 0,
    more: false,
  });
}

/** What waits in each queue the member sees (null: a queue their role doesn't see), as `GET /approvals/count` answers. */
export type ApprovalCounts = { discount: Waiting | null; issue: Waiting | null; payment: Waiting | null };

/** The queues' pending counts, in one request. */
export const readApprovalCounts = () => request<ApprovalCounts>("/approvals/count");

/** The navigation's one number: the queues together. */
export const totalWaiting = (c: ApprovalCounts): Waiting => sumWaiting([c.discount, c.issue, c.payment]);

/** Said by the Approvals page with the counts it has just read (`detail`: the queues together), so the navigation shows them without reading again. */
export const APPROVALS_COUNTED = "techaust:approvals-counted";

export function publishApprovalsWaiting(w: Waiting): void {
  window.dispatchEvent(new CustomEvent<Waiting>(APPROVALS_COUNTED, { detail: w }));
}

/** The counts a published event carries, or null when it carries none that can be shown. */
export function publishedWaiting(e: Event): Waiting | null {
  const d = (e as CustomEvent<unknown>).detail as Partial<Waiting> | null | undefined;
  return d && typeof d.n === "number" && Number.isInteger(d.n) && d.n >= 0 && typeof d.more === "boolean"
    ? { n: d.n, more: d.more }
    : null;
}
