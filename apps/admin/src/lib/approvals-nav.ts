// admin-10 L16/R11: what waits for the Owner's approval, counted for the navigation's Approvals item as the Approvals page counts its tabs (the first page
// of 50 of each queue, "50+" past it). Its own small module, so the shell's chunk carries neither the documents nor the invoices API: the three reads are
// the same addresses `documentsApi.approvals`, `invoicesApi.issueApprovals` and `paymentsApi.approvals` call. The words are the tabs' own ("3 pending").
import { qs, request } from "../api.ts";
import type { ApprovalState } from "./documents-api.ts";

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

/** One queue's first page as a count. */
export const waitingOf = (
  r: { approvals: unknown[]; next: string | null } | null | undefined,
): Waiting | null => (r ? { n: r.approvals.length, more: r.next !== null } : null);

/** The queues together: the sum of what was read, "+" when any queue has more than its first page. */
export function sumWaiting(ws: readonly (Waiting | null)[]): Waiting {
  return ws.reduce<Waiting>((t, w) => (w ? { n: t.n + w.n, more: t.more || w.more } : t), {
    n: 0,
    more: false,
  });
}

/** Said by the Approvals page when a decision changed a queue, so the navigation's count follows at once. */
export const APPROVALS_CHANGED = "techaust:approvals-changed";

type Page = { approvals: unknown[]; next: string | null };

/** The Owner's waiting requests across the queues (discounts, issue requests and, for a role that reads payments, payments). */
export async function readApprovalsWaiting(payments: boolean): Promise<Waiting> {
  const pages = await Promise.all([
    request<Page>(`/approvals${qs({ status: "pending", limit: "50" })}`),
    request<Page>(`/approvals${qs({ kind: "issue", status: "pending", limit: "50" })}`),
    payments
      ? request<Page>(`/approvals${qs({ kind: "payment", status: "pending" })}`)
      : Promise.resolve(null),
  ]);
  return sumWaiting(pages.map(waitingOf));
}
