// The signed-in contact's invoices (M5.4; POR-06, POR-07, Q49, LD62): the list of invoices, proformas, credit notes and debit notes of the organisation, one document's summary and its PDF. A finance-only area (a
// contact without "can see finance" gets the plain 404, as for a document that is not theirs). Every query goes through `forClient`/`bound` with the organisation of the session (`client_id = ?1`);
// another organisation's invoice is the same 404 as one that does not exist. Nothing here pays or marks anything paid (M6, M7.1).
import { portalPayKey } from "@techaust/auth";
import { gatewayPaymentPendingSql, paymentNetSql, proformaOnlinePendingSql } from "@techaust/db/sql-rules";
import { Hono } from "hono/tiny";
import { type AppEnv, BAD_REQUEST, type Ctx, err, NOT_FOUND, rateLimited } from "./context.ts";
import {
  CREDIT_NOTES_SQL,
  type CreditNoteRow,
  isWithdrawnRow,
  LINES_SQL,
  type LineRow,
  listItemOf,
  ONLINE_SQL,
  type OnlineRow,
  onlineOf,
  openOrWithdrawnSql,
  PDF_WITHDRAWN,
  type PendingCols,
  SUMMARY_COLS,
  SUMMARY_PARENT_JOIN,
  type SummaryRow,
  summaryOf,
  TYPES_SQL,
  VIEW_PDF_SQL,
  VIEW_SQL,
} from "./invoice-summary.ts";
import { pdfResponse, readPdf, streamPdf } from "./offer-core.ts";
import { pdfFileName } from "./offer-sql.ts";
import { createLink, payAnswer, payBody, providerOf, refreshForClient } from "./pay.ts";
import { reservePayReturn } from "./pay-return.ts";
import { bound, scope } from "./scope.ts";
import { json } from "./validate.ts";

/** The list's query string: `limit` (1 to 50) and the cursor from the previous page (`issue date:id`). */
const LIMIT = /^\d{1,2}$/;
const AFTER = /^\d{4}-\d{2}-\d{2}:[A-Za-z0-9-]{1,64}$/;
/** Our checkout id on the signed-in page's PayPal return (`c`, a UUID). */
const CHECKOUT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * ?1 client, ?2 and ?3 the last row's issue date and id (null on the first page), ?4 the page size plus one. Newest first. Q4 A (07-ZX X13): whether money
 * is on its way for the row (a gateway payment being checked, or a proforma paid online waiting for its tax invoice), the same rules as the page's Pay block.
 * Early check 1 (rows read): both flags run only for a row with a balance (and the proforma flag only on a proforma), so a settled history costs no
 * payment-row visits; `invoices-rows-read.test.ts` pins the page's rows read.
 */
export const LIST_SQL = `SELECT d.id, d.type, d.status, d.number_display, d.issue_date, d.due_date, d.currency, d.total_minor, d.balance_minor, d.voided_at,
     CASE WHEN d.balance_minor > 0 THEN ${gatewayPaymentPendingSql("d")} ELSE 0 END AS payment_pending,
     CASE WHEN d.balance_minor > 0 AND d.type = 'proforma' THEN ${proformaOnlinePendingSql("d", "?1")} ELSE 0 END AS proforma_pending
   FROM documents d
   WHERE d.client_id = ?1 AND d.frozen_at IS NOT NULL AND ${openOrWithdrawnSql("d")} AND d.type IN (${TYPES_SQL})
     AND (?2 IS NULL OR d.issue_date < ?2 OR (d.issue_date = ?2 AND d.id < ?3))
   ORDER BY d.issue_date DESC, d.id DESC LIMIT ?4`;

/** One document of this client (?1 client, ?2 id): the summary's columns. */
export const ONE_SQL = `SELECT ${SUMMARY_COLS} FROM documents d ${SUMMARY_PARENT_JOIN}
   WHERE d.client_id = ?1 AND d.id = ?2 AND d.frozen_at IS NOT NULL AND ${openOrWithdrawnSql("d")} AND d.type IN (${TYPES_SQL})`;

/**
 * M6.5 (E; POR-07 receipt download only): the issued receipts of the client's payments that hold money on invoice `?2` (`?1` the client), oldest first. The
 * receipt and the invoice are both the client's (each bound to `?1`). Second review, L3: only payments that still hold money there (their allocations less
 * their releases on `?2` above 0): money released off this invoice (to credit, then put on another) is that other invoice's receipt, not this one's.
 */
export const RECEIPTS_OF_DOC_SQL = `SELECT r.id, r.number_display, r.total_minor, json_extract(r.header_extras, '$.receiptOf.receivedOn') AS received_on,
     r.pdf_sha256 IS NOT NULL AS has_pdf
   FROM documents r
   WHERE r.client_id = ?1 AND r.type = 'receipt' AND r.status = 'issued' AND r.frozen_at IS NOT NULL
     AND r.id IN (SELECT 'rct_' || a.payment_id FROM payment_allocations a INDEXED BY payment_allocations_document JOIN documents i ON i.id = a.document_id
       WHERE a.document_id = ?2 AND i.client_id = ?1 AND ${paymentNetSql("a.payment_id", "?2")} > 0)
   ORDER BY r.issue_date, r.id LIMIT 20`;
/** M6.5 (E): the refunds of invoice `?2`'s excess that went out (`?1` the client), oldest first. */
export const REFUNDS_OF_DOC_SQL = `SELECT r.amount_minor, r.settled_on FROM payment_refunds r INDEXED BY payment_refunds_document
   WHERE r.document_id = ?2 AND r.client_id = ?1 AND r.status = 'succeeded' ORDER BY r.settled_on, r.id LIMIT 20`;
/** M6.5 (E): one issued receipt of the client (`?1`), by its id (`?2`). */
export const RECEIPT_PDF_SQL = `SELECT r.number_display, r.pdf_r2_key FROM documents r
   WHERE r.id = ?2 AND r.client_id = ?1 AND r.type = 'receipt' AND r.status = 'issued' AND r.frozen_at IS NOT NULL AND r.number_display IS NOT NULL`;

/** An id the database could not hold is a 404 without a query. */
const idOf = (c: Ctx): string | null => {
  const id = c.req.param("id") ?? "";
  return id.length > 0 && id.length <= 64 ? id : null;
};

export const invoices = new Hono<AppEnv>()
  .get("/", async (c) => {
    const s = scope(c);
    const rawLimit = c.req.query("limit");
    const after = c.req.query("after") ?? null;
    if (rawLimit !== undefined && !LIMIT.test(rawLimit)) return err(c, BAD_REQUEST, 400);
    if (after !== null && !AFTER.test(after)) return err(c, BAD_REQUEST, 400);
    const take = Math.min(Math.max(rawLimit === undefined ? 50 : Number(rawLimit), 1), 50);
    const [date, id] = after ? (after.split(":") as [string, string]) : [null, ""];
    const rows = (await bound(c.env.DB, s, LIST_SQL, [date, id, take + 1]).all<SummaryRow & PendingCols>())
      .results;
    const page = rows.slice(0, take);
    const last = page[page.length - 1];
    return c.json({
      invoices: page.map(listItemOf),
      next: rows.length > take && last?.issue_date ? `${last.issue_date}:${last.id}` : null,
    });
  })
  .get("/:id", async (c) => {
    const s = scope(c);
    const id = idOf(c);
    if (!id) return err(c, NOT_FOUND, 404);
    // FX-5 (08-C RA-10): the first view is written FIRST, in the batch that reads what the answer shows, never after the answer (a void landing
    // between a 200 and a background write would pass, and a failed background write would lose the view). The access row and the session touch stay
    // in the background (index.ts).
    // M6.2 (run file E): `?refresh=1` (the Processing state after 20 s) asks the finance Worker for the link's status first, at most once a minute there.
    // M6.4 (early check 2 finding 3): `&c=<checkout id>` is the signed-in page's return from PayPal (`?pay=paypal&c=…`): THAT checkout is captured (bound to
    // this client and document in the finance Worker) and its state comes back as `online.payPalReturn` (07-ZN lines 4 to 11); `c` implies the refresh. A
    // malformed id is a 400.
    const checkoutId = c.req.query("c");
    if (checkoutId !== undefined && !CHECKOUT_ID.test(checkoutId)) return err(c, BAD_REQUEST, 400);
    if (checkoutId !== undefined) {
      // Review part 1, finding 2 (the limiter shared with the emailed return since review part 2, finding 11): the signed-in page's PayPal returns per CONTACT,
      // under the same `p:pay:` window (20 per 10 minutes, then locked for the window): each one may POST PayPal's capture, and repeated captures of a declined
      // order count toward PayPal's own attempt limit.
      const t = Date.now();
      const payKey = await portalPayKey(c.env.PORTAL_KEY_PEPPER, `contact:${s.contactId}`);
      const allowed = await reservePayReturn(c.env.DB, { payKey, failKey: null, now: t });
      if (allowed !== true) return rateLimited(c, (allowed - t) / 1000);
    }
    const refreshed =
      c.req.query("refresh") === "1" || checkoutId !== undefined
        ? await refreshForClient(c.env, {
            clientId: s.clientId,
            documentId: id,
            ...(checkoutId === undefined ? {} : { checkoutId }),
          })
        : null;
    const payPalReturn = checkoutId !== undefined ? refreshed?.payPalReturn : undefined;
    const now = Date.now();
    const [, doc, lines, credits, online, receipts, refunds] = await c.env.DB.batch([
      bound(c.env.DB, s, VIEW_SQL, [id, now]),
      bound(c.env.DB, s, ONE_SQL, [id]),
      bound(c.env.DB, s, LINES_SQL, [id]),
      bound(c.env.DB, s, CREDIT_NOTES_SQL, [id]),
      bound(c.env.DB, s, ONLINE_SQL, [id, now]),
      // M6.5 (E): the receipts of the payments on this invoice, and its refunds that went out (clients see a refund only once it has gone through: 07-ZO).
      bound(c.env.DB, s, RECEIPTS_OF_DOC_SQL, [id]),
      bound(c.env.DB, s, REFUNDS_OF_DOC_SQL, [id]),
    ]);
    const row = doc?.results[0] as SummaryRow | undefined;
    if (!row) return err(c, NOT_FOUND, 404);
    const o = onlineOf(online?.results[0] as OnlineRow | undefined);
    return c.json({
      document: {
        ...summaryOf(row, (lines?.results ?? []) as LineRow[], (credits?.results ?? []) as CreditNoteRow[]),
        ...o,
        receipts: (
          (receipts?.results ?? []) as {
            id: string;
            number_display: string;
            total_minor: number;
            received_on: string | null;
            has_pdf: number;
          }[]
        ).map((r) => ({
          id: r.id,
          numberDisplay: r.number_display,
          amountMinor: r.total_minor,
          receivedOn: r.received_on,
          hasPdf: r.has_pdf === 1,
        })),
        refunds: ((refunds?.results ?? []) as { amount_minor: number; settled_on: string }[]).map((r) => ({
          amountMinor: r.amount_minor,
          on: r.settled_on,
        })),
        // Only on the answer to the return that named the checkout: `{state, retryUrl?}` (a state only; `retryUrl` only with `declined`, PayPal's own page).
        ...(payPalReturn ? { online: { ...o.online, payPalReturn } } : {}),
      },
    });
  })
  // M6.2 (POR-06): Pay now. CSRF and the finance-only guard ran before this; the client is the session's, and the finance Worker re-checks everything.
  .post("/:id/pay", json(payBody), async (c) => {
    const s = scope(c);
    const id = idOf(c);
    if (!id) return err(c, NOT_FOUND, 404);
    const { amountMinor, provider: asked } = c.req.valid("json");
    // M6.3 ("What B2 must not forget" 7): the gateway the document's currency allows (one bound read), unless the request names one; finance re-checks it.
    const doc = asked
      ? null
      : await bound(c.env.DB, s, "SELECT d.currency FROM documents d WHERE d.client_id = ?1 AND d.id = ?2", [
          id,
        ]).first<{ currency: string }>();
    const provider = providerOf(doc?.currency, asked);
    const r = await createLink(c.env, {
      provider,
      clientId: s.clientId,
      contactId: s.contactId,
      tokenHash: null,
      documentId: id,
      amountMinor,
      returnTo: "invoice",
    });
    return payAnswer(c, r, provider);
  })
  .get("/:id/pdf", async (c) => {
    const s = scope(c);
    const id = idOf(c);
    if (!id) return err(c, NOT_FOUND, 404);

    // FX-5 (08-C RA-10): opening the PDF is a view too, written in the same batch as the read that decides to serve it, once the PDF exists.
    // P-C13 (RA-10): and only once the stored PDF has been read. The row is read first (a batch of one), then R2, then the view's batch; a missing
    // object is the plain 404 with no view, and a document that changed between (void, withdrawn) is answered from the re-read with no view either.
    const db = c.env.DB;
    const [first] = await db.batch([bound(db, s, ONE_SQL, [id])]);
    const row = first?.results[0] as SummaryRow | undefined;
    const refused = pdfRefusal(c, row);
    if (refused || !row?.pdf_r2_key) return refused ?? err(c, NOT_FOUND, 404);
    const object = await readPdf(c, row.pdf_r2_key);
    if (!object) {
      console.error(JSON.stringify({ level: "error", message: "pdf object missing", rid: c.var.rid }));
      return err(c, NOT_FOUND, 404);
    }
    const [, again] = await db.batch([
      bound(db, s, VIEW_PDF_SQL, [id, Date.now()]),
      bound(db, s, ONE_SQL, [id]),
    ]);
    const now = again?.results[0] as SummaryRow | undefined;
    // `pdf_r2_key` is set once after freezing (`SET_ONCE_0001`), so a different key can't happen; if it ever did, the object read is not served.
    if (!now || isWithdrawnRow(now) || now.pdf_r2_key !== row.pdf_r2_key) {
      await object.body.cancel();
      return pdfRefusal(c, now) ?? err(c, NOT_FOUND, 404);
    }
    return pdfResponse(object, pdfFileName(now.number_display, 1));
  });

/**
 * The signed-in PDF's refusals, as the row is: gone 404; a withdrawn proforma 409 `withdrawn` (ADM-INV-10 (Q3): its stored PDF still carries the bank
 * details, so R2 is not read); no PDF yet 409 `pdf_pending`. Null: the PDF may be read.
 */
function pdfRefusal(c: Ctx, row: SummaryRow | undefined): Response | null {
  if (!row) return err(c, NOT_FOUND, 404);
  if (isWithdrawnRow(row)) return err(c, PDF_WITHDRAWN, 409);
  if (!row.pdf_r2_key)
    return c.json(
      {
        error: { code: "pdf_pending", message: "The document is still being prepared" },
        request_id: c.var.rid,
      },
      409,
    );
  return null;
}

/**
 * M6.5 (E; POR-07 receipt download only): `GET /receipts/:id/pdf`, a payment receipt's PDF, bound to the session's client (finance-only at the guard): another
 * client's receipt, a void one or one that doesn't exist is the plain 404; one whose PDF is still being made is 409 `pdf_pending`.
 */
export const receipts = new Hono<AppEnv>().get("/:id/pdf", async (c) => {
  const s = scope(c);
  const id = idOf(c);
  if (!id) return err(c, NOT_FOUND, 404);
  const r = await bound(c.env.DB, s, RECEIPT_PDF_SQL, [id]).first<{
    number_display: string;
    pdf_r2_key: string | null;
  }>();
  if (!r) return err(c, NOT_FOUND, 404);
  if (!r.pdf_r2_key)
    return c.json(
      {
        error: { code: "pdf_pending", message: "The document is still being prepared" },
        request_id: c.var.rid,
      },
      409,
    );
  return streamPdf(c, r.pdf_r2_key, pdfFileName(r.number_display, 1));
});
