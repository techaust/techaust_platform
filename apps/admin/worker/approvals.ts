// The approval queue and the owner's decision (M4.3, M5.1; ADM-PROP-04, ADM-APR-01, ADM-APR-02). An approval is a RECORD next to a draft, never a
// status (owner, 2026-10-07); it is for one version's exact content (`content_sha256`), and an expired approval never revives. Approving an issue
// request issues the invoice (`decideIssue`), so since M6.1 stage A (ADM-PAY-01) these routes are answered by the finance Worker; the request
// itself (POST /documents/:id/approval-request) and the guard sums are in approval-requests.ts, in the admin API Worker.
// Notifications: the bell (written in the same batch) and, from M4.5, the two 07 §8 emails (`approval.notify` on the email queue, after the answer).

import { ANONYMISED_CLIENT } from "@techaust/core/clients";
import { guardFigures } from "@techaust/core/documents";
import { decide } from "@techaust/core/permissions";
import { paymentProformaSql, paymentWaitsRefundSql } from "@techaust/db/ledger";
import { Hono } from "hono/tiny";
import * as z from "zod/mini";
import { GUARD_SUMS } from "./approval-requests.ts";
import {
  type ApiError,
  type AppEnv,
  actor,
  BAD_REQUEST,
  type Ctx,
  err,
  mutate,
  NOT_FOUND,
} from "./context.ts";
import { notifyApproval } from "./document-events.ts";
import { body, idParam, limitOf, param, query, text } from "./http.ts";
import { decideIssue } from "./invoice-issue.ts";
import { type Direction, decodeCursor, keysetSql, pageOf } from "./keyset.ts";
import { USE_PAYMENT_VERIFY } from "./payment-messages.ts";
import { APPROVAL_EXPIRED } from "./quote-model.ts";

const APPROVAL_DECIDED: ApiError = { code: "approval_decided", message: "That request was already decided" };

/** The bell's words (07-O §4 and §8) when the owner decides. */
export const bellDecidedTitle = (to: "approved" | "rejected", title: string | null, version: number) =>
  `${to === "approved" ? "Approved" : "Rejected"}: ${(title ?? "Untitled").slice(0, 120)} v${version}`;

export const decideBody = z.strictObject({
  decision: z.enum(["approve", "reject"]),
  /** M5.2, Q8 (Researched 2026-10-28, s.2(6) IGST Act, Rule 46 (08-C RA-18)): the approver confirms an export invoice in INR; only `true` is accepted, absent means no. */
  confirmInrExport: z.optional(z.literal(true)),
  note: z.optional(text(500)),
});
const idText = z.string().check(z.minLength(1), z.maxLength(64));
const listQuery = z.object({
  /** M5.1: the list of one kind (default `discount`: what the queue showed before invoices). */
  kind: z.optional(z.enum(["discount", "issue", "payment"])),
  status: z.optional(z.enum(["pending", "approved", "rejected", "expired"])),
  /** M5.1: one request by id (a bell's link can point at an older request than the first page holds); Staff still see only their own. */
  id: z.optional(idText),
  limit: z.optional(z.enum(["25", "50"])),
  after: z.optional(z.string().check(z.maxLength(400))),
});

type ApprovalRow = {
  id: string;
  status: string;
  created_at: number;
  decided_at: number | null;
  reason: string | null;
  note: string | null;
  requested_by: string;
  requester_name: string | null;
  decided_by: string | null;
  decider_name: string | null;
  content_sha256: string;
  document_id: string;
  type: string;
  title: string | null;
  version: number;
  document_status: string;
  document_sha: string | null;
  currency: string;
  total_minor: number;
  reference_minor: number | null;
  taxable_minor: number;
  custom_lines: number;
  client_code: string;
  client_name: string;
};

/** The queue, newest first. The owner sees everything; Staff and Sales see only the requests they made. */
export const APPROVALS_SQL = (f: { status: boolean; own: boolean; cursor: boolean; id?: boolean }) => {
  const ownAt = 1 + (f.status ? 1 : 0);
  const cursorAt = ownAt + (f.own ? 1 : 0);
  const idAt = cursorAt + (f.cursor ? 2 : 0);
  return `SELECT a.id, a.status, a.created_at, a.decided_at, a.reason, a.note, a.requested_by, ru.name AS requester_name, a.decided_by, du.name AS decider_name, a.content_sha256,
       d.id AS document_id, d.type, d.title, d.version, d.status AS document_status, d.content_sha256 AS document_sha, d.currency, d.total_minor, ${GUARD_SUMS("d")},
       (SELECT count(*) FROM document_lines l WHERE l.document_id = d.id AND l.catalogue_item_id IS NULL) AS custom_lines,
       cl.code AS client_code, cl.display_name AS client_name
     FROM approvals a JOIN documents d ON d.id = a.document_id JOIN clients cl ON cl.id = d.client_id LEFT JOIN staff_users ru ON ru.id = a.requested_by LEFT JOIN staff_users du ON du.id = a.decided_by
     WHERE a.kind = 'discount'${f.status ? " AND a.status = ?1" : ""}${f.own ? ` AND a.requested_by = ?${ownAt}` : ""}${f.cursor ? ` AND ${keysetSql("a.created_at", "a.id", false, "after", cursorAt).where}` : ""}${f.id ? ` AND a.id = ?${idAt}` : ""}
     ORDER BY a.created_at DESC, a.id DESC LIMIT`;
};

type IssueApprovalListRow = {
  id: string;
  status: string;
  created_at: number;
  decided_at: number | null;
  reason: string | null;
  note: string | null;
  requested_by: string;
  requester_name: string | null;
  decided_by: string | null;
  decider_name: string | null;
  content_sha256: string;
  document_id: string;
  type: string;
  document_status: string;
  document_sha: string | null;
  currency: string;
  total_minor: number;
  number_display: string | null;
  client_code: string;
  client_name: string;
  client_gone: number;
};

/** The queue of issue requests (M5.1, ADM-APR-01): the same keyset and filters as the discount queue, over the invoices. */
export const ISSUE_APPROVALS_SQL = (f: { status: boolean; own: boolean; cursor: boolean; id?: boolean }) => {
  const ownAt = 1 + (f.status ? 1 : 0);
  const cursorAt = ownAt + (f.own ? 1 : 0);
  const idAt = cursorAt + (f.cursor ? 2 : 0);
  return `SELECT a.id, a.status, a.created_at, a.decided_at, a.reason, a.note, a.requested_by, ru.name AS requester_name, a.decided_by, du.name AS decider_name, a.content_sha256,
       d.id AS document_id, d.type, d.status AS document_status, d.content_sha256 AS document_sha, d.currency, d.total_minor, d.number_display,
       cl.code AS client_code, cl.display_name AS client_name, (cl.anonymised_at IS NOT NULL) AS client_gone
     FROM approvals a JOIN documents d ON d.id = a.document_id JOIN clients cl ON cl.id = d.client_id LEFT JOIN staff_users ru ON ru.id = a.requested_by LEFT JOIN staff_users du ON du.id = a.decided_by
     WHERE a.kind = 'issue'${f.status ? " AND a.status = ?1" : ""}${f.own ? ` AND a.requested_by = ?${ownAt}` : ""}${f.cursor ? ` AND ${keysetSql("a.created_at", "a.id", false, "after", cursorAt).where}` : ""}${f.id ? ` AND a.id = ?${idAt}` : ""}
     ORDER BY a.created_at DESC, a.id DESC LIMIT`;
};

type PaymentApprovalListRow = {
  id: string;
  status: string;
  created_at: number;
  decided_at: number | null;
  note: string | null;
  requested_by: string;
  requester_name: string | null;
  decided_by: string | null;
  decider_name: string | null;
  payment_id: string;
  payment_kind: string;
  payment_status: string;
  currency: string;
  amount_minor: number;
  received_on: string;
  client_id: string;
  client_code: string;
  client_name: string;
  client_gone: number;
  /** M6.3 staging fix 2: while pending, the proforma the entry asks for (`paymentProformaSql`), else null. */
  proforma_id: string | null;
  /** M6.3 staging fixes, review M3: 1 while pending and above the balance of the issued proforma it asks for (`paymentWaitsRefundSql`). */
  waits_refund: number;
};

/** M6.1 (ADM-APR-01, L18): the payments Staff recorded, waiting for the Owner; the same keyset and filters. Decided only through POST /payments/:id/verify. */
export const PAYMENT_APPROVALS_SQL = (f: {
  status: boolean;
  own: boolean;
  cursor: boolean;
  id?: boolean;
}) => {
  const ownAt = 1 + (f.status ? 1 : 0);
  const cursorAt = ownAt + (f.own ? 1 : 0);
  const idAt = cursorAt + (f.cursor ? 2 : 0);
  return `SELECT a.id, a.status, a.created_at, a.decided_at, a.note, a.requested_by, ru.name AS requester_name, a.decided_by, du.name AS decider_name,
       p.id AS payment_id, p.kind AS payment_kind, p.status AS payment_status, p.currency, p.amount_minor, p.received_on,
       cl.id AS client_id, cl.code AS client_code, cl.display_name AS client_name, (cl.anonymised_at IS NOT NULL) AS client_gone,
       CASE WHEN p.status = 'pending_verification' THEN ${paymentProformaSql("p")} END AS proforma_id,
       (p.status = 'pending_verification' AND ${paymentWaitsRefundSql("p")}) AS waits_refund
     FROM approvals a JOIN payments p ON p.id = a.payment_id JOIN clients cl ON cl.id = p.client_id LEFT JOIN staff_users ru ON ru.id = a.requested_by LEFT JOIN staff_users du ON du.id = a.decided_by
     WHERE a.kind = 'payment_verify'${f.status ? " AND a.status = ?1" : ""}${f.own ? ` AND a.requested_by = ?${ownAt}` : ""}${f.cursor ? ` AND ${keysetSql("a.created_at", "a.id", false, "after", cursorAt).where}` : ""}${f.id ? ` AND a.id = ?${idAt}` : ""}
     ORDER BY a.created_at DESC, a.id DESC LIMIT`;
};

const paymentApprovalView = (r: PaymentApprovalListRow) => ({
  id: r.id,
  kind: "payment" as const,
  state: r.status,
  createdAt: r.created_at,
  decidedAt: r.decided_at,
  note: r.note,
  requestedBy: r.requested_by,
  requesterName: r.requester_name,
  decidedBy: r.decided_by,
  deciderName: r.decider_name,
  payment: {
    id: r.payment_id,
    kind: r.payment_kind,
    status: r.payment_status,
    currency: r.currency,
    amountMinor: r.amount_minor,
    receivedOn: r.received_on,
    clientId: r.client_id,
    clientCode: r.client_code,
    clientName: r.client_gone === 1 ? ANONYMISED_CLIENT : r.client_name,
    /** M6.3 staging fix 2 (L5): while pending, the proforma it asks for: the queue then offers "Confirm by issuing the tax invoice", never Confirm. */
    proformaId: r.proforma_id,
    /** Review M3: the money is above that proforma's balance: no tax invoice can take it (the queue offers no "Confirm by issuing"). */
    waitsRefund: r.waits_refund === 1,
  },
});

const issueApprovalView = (r: IssueApprovalListRow) => {
  // A request for content that is no longer the draft's is shown as expired (the save that changed it also writes it, in the same batch).
  const stale =
    (r.status === "pending" || r.status === "approved") &&
    r.document_status === "draft" &&
    r.content_sha256 !== r.document_sha;
  return {
    id: r.id,
    kind: "issue" as const,
    state: stale ? "expired" : r.status,
    createdAt: r.created_at,
    decidedAt: r.decided_at,
    reason: r.reason,
    note: r.note,
    requestedBy: r.requested_by,
    requesterName: r.requester_name,
    decidedBy: r.decided_by,
    deciderName: r.decider_name,
    document: {
      id: r.document_id,
      type: r.type,
      status: r.document_status,
      number: r.number_display,
      currency: r.currency,
      clientCode: r.client_code,
      clientName: r.client_gone === 1 ? ANONYMISED_CLIENT : r.client_name,
    },
    totalMinor: r.total_minor,
  };
};

const approvalView = (r: ApprovalRow) => {
  const figures = guardFigures(r.reference_minor ?? 0, r.taxable_minor);
  // A request for content that is no longer the draft's is shown as expired (the save that changed it also writes it, in the same batch).
  const stale =
    (r.status === "pending" || r.status === "approved") &&
    r.document_status === "draft" &&
    r.content_sha256 !== r.document_sha;
  return {
    id: r.id,
    state: stale ? "expired" : r.status,
    createdAt: r.created_at,
    decidedAt: r.decided_at,
    reason: r.reason,
    note: r.note,
    requestedBy: r.requested_by,
    requesterName: r.requester_name,
    decidedBy: r.decided_by,
    deciderName: r.decider_name,
    document: {
      id: r.document_id,
      type: r.type,
      title: r.title,
      version: r.version,
      status: r.document_status,
      currency: r.currency,
      clientCode: r.client_code,
      clientName: r.client_name,
    },
    discountBp: figures.discountBp,
    discountMinor: figures.discountMinor,
    referenceMinor: figures.referenceMinor,
    customLineCount: r.custom_lines,
    // The draft's total as last saved (the owner's queue shows it, 07-O §4).
    totalMinor: r.total_minor,
  };
};

/** admin-10 T7: the page the queues' counts stand for (the Approvals tabs and the navigation show "50+" past it). */
export const APPROVALS_COUNT_PAGE = 50;

const DOC_QUEUE_FROM =
  "approvals a JOIN documents d ON d.id = a.document_id JOIN clients cl ON cl.id = d.client_id";
const PAYMENT_QUEUE_FROM =
  "approvals a JOIN payments p ON p.id = a.payment_id JOIN clients cl ON cl.id = p.client_id";

/** One queue's pending requests, counted no further than one past the page (`LIMIT 51`): the same rows, joins and filters as its list's first page. */
const pendingCapped = (from: string, kind: string, own: boolean) =>
  `(SELECT count(*) FROM (SELECT 1 FROM ${from} WHERE a.kind = '${kind}' AND a.status = 'pending'${own ? " AND a.requested_by = ?1" : ""} LIMIT ${APPROVALS_COUNT_PAGE + 1}))`;

/**
 * admin-10 T7 (NFR-2, ADM-APR-01): what waits in each queue, in ONE statement (the navigation's Approvals count and the page's tabs read this instead of
 * three list pages). A queue the role doesn't see is NULL; Staff and Sales count only their own requests (`?1`), as the list shows them.
 */
export const APPROVALS_COUNT_SQL = (f: { own: boolean; issue: boolean; payments: boolean }) =>
  `SELECT ${pendingCapped(DOC_QUEUE_FROM, "discount", f.own)} AS discount, ${f.issue ? pendingCapped(DOC_QUEUE_FROM, "issue", f.own) : "NULL"} AS issue, ${f.payments ? pendingCapped(PAYMENT_QUEUE_FROM, "payment_verify", f.own) : "NULL"} AS payment`;

/** A queue's capped count as the tabs show it: how many in the first page, and whether more follow. */
export const waitingOfCount = (n: number | null) =>
  n === null ? null : { n: Math.min(n, APPROVALS_COUNT_PAGE), more: n > APPROVALS_COUNT_PAGE };

export const approvals = new Hono<AppEnv>()
  // admin-10 T7: the pending counts of the queues the member sees (the same permission as the list; issue requests for the roles that read invoices, as the
  // page's tabs; payments only for the roles that read payments).
  .get("/count", async (c) => {
    const u = actor(c);
    const own = decide(u.role, "approvals.decide") === "deny";
    const issue = decide(u.role, "invoices.read") !== "deny";
    const payments = decide(u.role, "payments.read") !== "deny";
    const row = await c.env.DB.prepare(APPROVALS_COUNT_SQL({ own, issue, payments }))
      .bind(...(own ? [u.id] : []))
      .first<{ discount: number; issue: number | null; payment: number | null }>();
    return c.json({
      discount: waitingOfCount(row?.discount ?? 0),
      issue: waitingOfCount(row?.issue ?? null),
      payment: waitingOfCount(row?.payment ?? null),
    });
  })
  .get("/", query(listQuery), async (c) => {
    const q = c.req.valid("query");
    const u = actor(c);
    const limit = limitOf(q.limit);
    const dir: Direction = "after";
    const cur = q.after === undefined ? null : decodeCursor(q.after);
    if (q.after !== undefined && (!cur || typeof cur.k !== "number")) return err(c, BAD_REQUEST, 400);
    const own = decide(u.role, "approvals.decide") === "deny";
    if (q.kind === "payment") {
      const found = await c.env.DB.prepare(
        `${PAYMENT_APPROVALS_SQL({ status: q.status !== undefined, own, cursor: cur !== null, id: q.id !== undefined })} ${limit + 1}`,
      )
        .bind(
          ...(q.status !== undefined ? [q.status] : []),
          ...(own ? [u.id] : []),
          ...(cur ? [cur.k, cur.id] : []),
          ...(q.id !== undefined ? [q.id] : []),
        )
        .all<PaymentApprovalListRow>();
      const paymentPage = pageOf(found.results, limit, dir, cur !== null, (r) => ({
        k: r.created_at,
        id: r.id,
      }));
      return c.json({ approvals: paymentPage.items.map(paymentApprovalView), next: paymentPage.next });
    }
    if (q.kind === "issue") {
      const issueSql = `${ISSUE_APPROVALS_SQL({ status: q.status !== undefined, own, cursor: cur !== null, id: q.id !== undefined })} ${limit + 1}`;
      const found = await c.env.DB.prepare(issueSql)
        .bind(
          ...(q.status !== undefined ? [q.status] : []),
          ...(own ? [u.id] : []),
          ...(cur ? [cur.k, cur.id] : []),
          ...(q.id !== undefined ? [q.id] : []),
        )
        .all<IssueApprovalListRow>();
      const issuePage = pageOf(found.results, limit, dir, cur !== null, (r) => ({
        k: r.created_at,
        id: r.id,
      }));
      return c.json({ approvals: issuePage.items.map(issueApprovalView), next: issuePage.next });
    }
    const sql = `${APPROVALS_SQL({ status: q.status !== undefined, own, cursor: cur !== null, id: q.id !== undefined })} ${limit + 1}`;
    const { results } = await c.env.DB.prepare(sql)
      .bind(
        ...(q.status !== undefined ? [q.status] : []),
        ...(own ? [u.id] : []),
        ...(cur ? [cur.k, cur.id] : []),
        ...(q.id !== undefined ? [q.id] : []),
      )
      .all<ApprovalRow>();
    const page = pageOf(results, limit, dir, cur !== null, (r) => ({ k: r.created_at, id: r.id }));
    return c.json({ approvals: page.items.map(approvalView), next: page.next });
  })

  // ---- decide (owner only): approve or reject ONE request for ONE content ----
  .post("/:id/decide", param(idParam), body(decideBody), async (c) => {
    const { id } = c.req.valid("param");
    const f = c.req.valid("json");
    const u = actor(c);
    const db = c.env.DB;
    const row = await db
      .prepare(
        `SELECT a.kind, a.status, a.content_sha256, a.requested_by, a.document_id, d.status AS document_status, d.frozen_at, d.content_sha256 AS document_sha, d.title, d.version
         FROM approvals a LEFT JOIN documents d ON d.id = a.document_id WHERE a.id = ?1`,
      )
      .bind(id)
      .first<{
        kind: string;
        status: string;
        content_sha256: string;
        requested_by: string;
        document_id: string;
        document_status: string;
        frozen_at: number | null;
        document_sha: string | null;
        title: string | null;
        version: number;
      }>();
    if (!row) return err(c, NOT_FOUND, 404);
    // M6.1 (L18): a payment is confirmed or rejected only through POST /payments/:id/verify (its allocations and the ledger move in that batch).
    if (row.kind === "payment_verify") return err(c, USE_PAYMENT_VERIFY, 409);
    // An approval a save already expired (the content changed after the request) answers as expired, not as "decided".
    if (row.status === "expired") return err(c, APPROVAL_EXPIRED, 409);
    if (row.status !== "pending") return err(c, APPROVAL_DECIDED, 409);
    // M5.1: a request to issue an invoice. Approving it issues the invoice (with the approver's fresh code); rejecting leaves the draft as it was.
    if (row.kind === "issue") return decideIssue(c, id, f, row);
    const to = f.decision === "approve" ? "approved" : "rejected";
    const now = Date.now();
    const done = await mutate(c, {
      main: db
        .prepare(
          `UPDATE approvals SET status = ?2, decided_by = ?3, decided_at = ?4, note = ?5
           WHERE id = ?1 AND status = 'pending' AND kind = 'discount'
             AND EXISTS (SELECT 1 FROM documents d WHERE d.id = approvals.document_id AND d.status = 'draft' AND d.frozen_at IS NULL AND d.content_sha256 = approvals.content_sha256)`,
        )
        .bind(id, to, u.id, now, f.note ?? null),
      action: "approval.decide",
      entityType: "approval",
      entityId: id,
      summary: { approvalId: id, documentId: row.document_id, version: row.version, decision: f.decision },
      side: (g) => [
        db
          .prepare(
            `INSERT OR IGNORE INTO notifications (id, user_id, kind, entity_type, entity_id, title, link)
             SELECT 'n_' || lower(hex(randomblob(16))), u.id, 'approval.decided', 'approval', ?1, ?2, ?3 FROM staff_users u
             WHERE u.id = ?4 AND u.status = 'active' AND ${g.sql(5)}`,
          )
          .bind(
            id,
            bellDecidedTitle(to, row.title, row.version),
            `/documents/${row.document_id}`,
            row.requested_by,
            ...g.params,
          ),
      ],
    });
    if (done) {
      notifyApproval(c, id, "decided");
      return c.json({ ok: true, status: to });
    }
    // Nothing changed: it was decided meanwhile, or the document changed (or was sent) after the request: then the request ends here.
    const again = await db
      .prepare("SELECT status FROM approvals WHERE id = ?1")
      .bind(id)
      .first<{ status: string }>();
    if (!again) return err(c, NOT_FOUND, 404);
    if (again.status !== "pending") return err(c, APPROVAL_DECIDED, 409);
    await expire(c, id, row.document_id);
    return err(c, APPROVAL_EXPIRED, 409);
  });

/** The request outlived its content: it is set to expired (audited) so it can never be approved later. */
async function expire(c: Ctx, id: string, documentId: string) {
  await mutate(c, {
    main: c.env.DB.prepare(
      "UPDATE approvals SET status = 'expired' WHERE id = ?1 AND status = 'pending' AND kind <> 'payment_verify'",
    ).bind(id),
    action: "approval.expire",
    entityType: "approval",
    entityId: id,
    summary: { approvalId: id, documentId },
    status: 409,
  });
}
