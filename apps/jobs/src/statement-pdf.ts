// The PDF of a client's statement of account (M5.5b stage B, LD79; JOB-PDF-01, ADM-CLI-04; Q19, Q57; Researched 2026-10-28, s.31 CGST Act, Rule 46 (08-C RA-28) for what a statement lists, Q58). One `pdf.statement` message on `PDF_QUEUE`
// per `statement_pdfs` row (the admin API inserts the row and awaits the send). The row is a CACHE, not a record: nothing here freezes or seals anything.
//   (1) read the row, its client and the Settings "email" row; a row that is done, failed or gone is acknowledged; a client anonymised since the request makes the row failed (`client_anonymised`), no PDF, no bell;
//   (2) read the lines in ONE batch: the balance before `from`, the entries (`LIMIT 201`: more than 200 is `statement_too_long`), the range totals, and (portal-10,
//       owner's Q8 C) the open documents' balances by due date for the ageing summary (`STATEMENT_AGEING_SQL`, `statementAgeing`);
//   (3) `statementEntries` (bigint sums) gives the running balances; `statementView` formats them; the CONTENT HASH is the canonical view WITH `generatedOn` (the IST day) and the layout id, so the same data made
//       on one IST day is the same object and a later day renders afresh: `statements/<clientId>/<hash>.pdf`;
//   (4) the object already there is ADOPTED; otherwise the HTML is rendered through the paced Browser Run client with the M4.4 error table (`failed`: rate and quota delay and re-send with `hop`, cap 30; anything
//       else throws and the queue retries, then the dead letter marks the row failed);
//   (5) put once, then ONE batch: the row's `view_sha256`, `pdf_r2_key`, `pdf_sha256`, `rendered_at` (only `WHERE pdf_r2_key IS NULL AND failed_at IS NULL`), the render counted, and the bell `statement.ready` for
//       the person who asked, only when that row now holds this key (portal-10 D-C9: a row failed in between rings nothing). A failure the row cannot recover from sets `failed_at` and rings `statement.failed` once.
// Bells name the client by its code (the name is personal data, and a bell outlives an anonymised client). No personal data in a log line: ids, counts, codes.

import { todayIst } from "@techaust/core/offers";
import { isPdfMessage, type PdfStatementMessage } from "@techaust/core/pdf-jobs";
import { AGEING_BUCKETS, type AgeingBucket, ageingBucket } from "@techaust/core/reports";
import { STATEMENT_PDF_MAX_ENTRIES, type StatementKind, statementEntries } from "@techaust/core/statement";
import {
  STATEMENT_BALANCE_BEFORE_SQL,
  STATEMENT_ENTRIES_SQL,
  STATEMENT_TOTALS_SQL,
  statementBalanceBeforeBinds,
  statementTotalsBinds,
} from "@techaust/db/reports";
import {
  pdfOptionsFor,
  renderStatementHtml,
  type StatementViewInput,
  statementView,
  statementViewSha256,
} from "@techaust/pdf";
import { type RenderEnv, renderPaced } from "./browser.ts";
import { logEvent } from "./log.ts";
import { type Clock, realClock } from "./pacer.ts";
import { dayOf, failed, putPdfOnce, STAT_ADD_SQL, sha256Bytes } from "./pdf.ts";

/** The address a statement's footer sends questions to when Settings has none (07-V §6.1: a fixed word, the billing address of docs/13 2026-10-07). */
export const DEFAULT_BILLING_EMAIL = "billing@techaust.com";

/** 07-V §9, word for word with the client's CODE as `{client}` (approved by the lead 2026-10-28). */
export const STATEMENT_BELL_COPY = {
  ready: (client: string) => `Statement PDF for ${client} is ready`,
  failed: (client: string) => `Statement PDF for ${client} couldn't be made`,
} as const;

/** Where a statement bell leads: the client's Statement tab, on that PDF. */
export const statementLink = (clientId: string, statementId: string): string =>
  `/clients/${clientId}?tab=statement&pdf=${statementId}`;

export const STATEMENT_ROW_SQL = `SELECT s.id, s.client_id, s.currency, s.from_date, s.to_date, s.issuer, s.requested_by, s.pdf_r2_key, s.failed_at,
         c.code AS client_code, c.legal_name, c.gstin AS client_gstin, c.billing_address, c.anonymised_at
  FROM statement_pdfs s JOIN clients c ON c.id = s.client_id WHERE s.id = ?1`;
const EMAIL_SETTINGS_SQL = "SELECT value FROM settings WHERE key = 'email'";

/**
 * portal-10 (owner's Q8 C, 2026-12-12; 07-ZX X46 to X51): what the statement's ageing summary ages, as the admin ageing report does (M7.3 C9, `OWED_ROW` in
 * `@techaust/db/reports`). `?1` the client, `?2` the currency, `?3` the statement's last day. The amounts are the client's OPEN debit documents of the statement:
 * tax invoices, export invoices and debit notes, issued (frozen), not voided, in the statement's currency, issued on or before its last day, status issued,
 * partially paid or partially credited, each with its `balance_minor` above zero: its total less the payments allocated to it, the credit notes against it
 * and the TDS on it (the ledger's own figure, M6.1). Proformas, credit notes, receipts and refunds are never aged (LD78). Summed per due date (NULL: no due
 * date, which core reads as not due), so a client with many invoices on one due date is one row. Read through `documents_client_type_status` (the client's
 * open debit documents only; rows read = those documents).
 */
export const STATEMENT_AGEING_SQL = `SELECT d.due_date AS due, sum(d.balance_minor) AS balance
  FROM documents d INDEXED BY documents_client_type_status
  WHERE d.client_id = ?1 AND d.type IN ('tax_invoice', 'export_invoice', 'debit_note') AND d.status IN ('issued', 'partially_paid', 'partially_credited')
    AND d.frozen_at IS NOT NULL AND d.voided_at IS NULL AND d.balance_minor > 0 AND d.currency = ?2 AND d.issue_date <= ?3
  GROUP BY d.due_date ORDER BY d.due_date`;

export type AgeingRow = { due: string | null; balance: number };
export type StatementAgeing = Readonly<Record<AgeingBucket, number>>;

/**
 * The five ageing figures (core `AGEING_BUCKETS`, by core `ageingBucket` as at `today`, the IST day the PDF is made, which is in the view hash) from
 * `STATEMENT_AGEING_SQL`'s rows, or null when the summary is not printed: nothing due (`closingMinor` ≤ 0), or the five don't add up to the closing balance
 * exactly. They differ when the client holds credit or an excess (credit is shown apart in the admin ageing report and never netted, RA-36; a statement
 * nets it), while a refund is with the gateway, or when a payment, credit note or new document since the statement's last day moved a balance; a summary
 * that doesn't add up to the "Amount due" above it is never printed. Bigint sums; an amount that is not a safe integer, or a malformed due date, is null.
 */
export function statementAgeing(
  rows: readonly AgeingRow[],
  today: string,
  closingMinor: number,
): { ageing: StatementAgeing | null; why: "none_due" | "invalid" | "not_closing" | null } {
  if (!(closingMinor > 0)) return { ageing: null, why: "none_due" };
  const sums = new Map<AgeingBucket, bigint>(AGEING_BUCKETS.map((b) => [b, 0n]));
  let total = 0n;
  for (const r of rows) {
    if (!Number.isSafeInteger(r.balance) || r.balance <= 0) return { ageing: null, why: "invalid" };
    let bucket: AgeingBucket;
    try {
      bucket = ageingBucket(r.due, today);
    } catch {
      return { ageing: null, why: "invalid" };
    }
    sums.set(bucket, (sums.get(bucket) ?? 0n) + BigInt(r.balance));
    total += BigInt(r.balance);
  }
  if (total !== BigInt(closingMinor)) return { ageing: null, why: "not_closing" };
  // every bucket is at most `total`, which equals a safe integer
  const n = (b: AgeingBucket) => Number(sums.get(b) ?? 0n);
  return {
    ageing: {
      not_due: n("not_due"),
      d1_30: n("d1_30"),
      d31_60: n("d31_60"),
      d61_90: n("d61_90"),
      d90_plus: n("d90_plus"),
    },
    why: null,
  };
}

type StatementRow = {
  id: string;
  client_id: string;
  currency: "INR" | "USD";
  from_date: string;
  to_date: string;
  issuer: string;
  requested_by: string;
  pdf_r2_key: string | null;
  failed_at: number | null;
  client_code: string;
  legal_name: string;
  client_gstin: string | null;
  billing_address: string | null;
  anonymised_at: number | null;
};
type LineRow = {
  id: string;
  kind: string;
  date: string;
  number: string;
  amount: number;
  sk: string;
  parent: string | null;
  /** core-10 (D-V13): the receipt's number on a receipt line. */
  receipt: string | null;
};

export type StatementOutcome = "rendered" | "adopted" | "delayed" | "skipped" | "failed";

const str = (v: unknown): string | null => (typeof v === "string" && v !== "" ? v : null);
const json = (text: string | null | undefined): unknown => {
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
};

/** The company block of the row's `issuer` (`{company}`), or null when it is not what the request wrote. */
export function companyOfIssuer(text: string): StatementViewInput["company"] | null {
  const parsed = json(text);
  const c = parsed && typeof parsed === "object" ? (parsed as { company?: unknown }).company : null;
  if (!c || typeof c !== "object") return null;
  const o = c as Record<string, unknown>;
  const tradeName = str(o.tradeName);
  const stateCode = str(o.stateCode);
  const logo = str(o.logo);
  if (tradeName === null || stateCode === null || logo === null) return null;
  const email = str(o.email);
  return {
    tradeName,
    legalName: str(o.legalName),
    address: str(o.address),
    gstin: str(o.gstin),
    stateCode,
    logo,
    ...(email ? { email } : {}),
  };
}

/** `senders.billing` of the stored Settings "email" row when it looks like an address, else the default. */
export function billingEmailOf(value: string | undefined): string {
  const parsed = json(value);
  const senders = parsed && typeof parsed === "object" ? (parsed as { senders?: unknown }).senders : null;
  const billing =
    senders && typeof senders === "object" ? str((senders as { billing?: unknown }).billing) : null;
  return billing !== null && /^[^\s@"<>\\]+@[^\s@"<>\\]+$/.test(billing) ? billing : DEFAULT_BILLING_EMAIL;
}

const BELL_FOR_REQUESTER = `INSERT OR IGNORE INTO notifications (id, user_id, kind, entity_type, entity_id, title, link)
  SELECT 'n_' || lower(hex(randomblob(16))), u.id, ?1, 'statement', ?2, ?3, ?4 FROM staff_users u WHERE u.id = ?5 AND u.status = 'active'`;

/**
 * portal-10 D-C9: "Statement ready" rings only for the row this run settled: it still holds this object's key and never failed (`?6` the key). A row that
 * failed in between (the dead letter, a refusal) keeps `pdf_r2_key` NULL, so the guarded `UPDATE` before it changes nothing and no bell rings.
 */
export const READY_BELL_SQL = `${BELL_FOR_REQUESTER}
    AND EXISTS (SELECT 1 FROM statement_pdfs s WHERE s.id = ?2 AND s.pdf_r2_key = ?6 AND s.failed_at IS NULL)`;

/** Redesign P0-A (the queue runs 3): a copy of the message that refuses after another copy stored the PDF rings no "couldn't be made". */
const FAILED_BELL_SQL = `${BELL_FOR_REQUESTER}
    AND EXISTS (SELECT 1 FROM statement_pdfs s WHERE s.id = ?2 AND s.failed_at IS NOT NULL)`;

/** The row failed for good: `failed_at` and the code (only while it is still pending), and the bell once (unique per person, kind and statement). */
async function fail(
  env: Env,
  row: StatementRow,
  code: string,
  now: number,
  ring: boolean,
): Promise<"failed"> {
  const statements = [
    env.DB.prepare(
      "UPDATE statement_pdfs SET failed_at = ?1, fail_code = ?2 WHERE id = ?3 AND pdf_r2_key IS NULL AND failed_at IS NULL",
    ).bind(now, code, row.id),
    ...(ring
      ? [
          env.DB.prepare(FAILED_BELL_SQL).bind(
            "statement.failed",
            row.id,
            STATEMENT_BELL_COPY.failed(row.client_code),
            statementLink(row.client_id, row.id),
            row.requested_by,
          ),
        ]
      : []),
  ];
  await env.DB.batch(statements);
  logEvent("pdf.statement_failed", { code });
  return "failed";
}

/**
 * Redesign P0-A (the queue runs 3): two copies of one message whose ledger changed in between store two files, because the key is the hash of the content, and
 * the request's row names only one. The other is given its own failed row (nobody is shown it, so it is never served), which puts it under the purge's rule:
 * deleted with its last row, after 30 days or at the next daily run once the client is anonymised. Nothing is deleted here, so a message that finds this file
 * (the same data, the same IST day) and takes it for its own row can't lose it. Written from values in memory: the request's own row may be gone by now.
 * `?1` client, `?2` currency, `?3` from, `?4` to, `?5` issuer, `?6` the person who asked, `?7` view hash, `?8` key, `?9` the PDF's hash, `?10` now.
 */
export const UNNAMED_FILE_SQL = `INSERT INTO statement_pdfs
    (id, client_id, currency, from_date, to_date, issuer, requested_by, created_at, view_sha256, pdf_r2_key, pdf_sha256, rendered_at, failed_at, fail_code)
  SELECT lower(hex(randomblob(16))), ?1, ?2, ?3, ?4, ?5, ?6, ?10, ?7, ?8, ?9, ?10, ?10, 'superseded'
  WHERE NOT EXISTS (SELECT 1 FROM statement_pdfs s WHERE s.client_id = ?1 AND s.pdf_r2_key = ?8)`;

/** Handles one `pdf.statement` message. `clock` is the pacer's (a test passes a fake). Throws for anything a retry can fix. */
export async function processStatementPdf(
  env: Env,
  msg: PdfStatementMessage,
  now = Date.now(),
  clock: Clock = realClock,
): Promise<StatementOutcome> {
  const [rowRes, emailRes] = await env.DB.batch([
    env.DB.prepare(STATEMENT_ROW_SQL).bind(msg.statementId),
    env.DB.prepare(EMAIL_SETTINGS_SQL),
  ]);
  const row = rowRes?.results[0] as StatementRow | undefined;
  if (!row) {
    logEvent("pdf.statement_skipped", { why: "not_found" });
    return "skipped";
  }
  if (row.pdf_r2_key !== null || row.failed_at !== null) {
    logEvent("pdf.statement_skipped", { why: row.failed_at !== null ? "failed" : "done" });
    return "skipped";
  }
  // Anonymised since the request: no PDF, no bell (nothing is left to try again; Researched 2026-10-28, DPDP Act s.8(7) and s.12(3) (08-C RB-11))
  if (row.anonymised_at !== null) return fail(env, row, "client_anonymised", now, false);

  const [before, lines, totals, open] = await env.DB.batch([
    env.DB.prepare(STATEMENT_BALANCE_BEFORE_SQL(false)).bind(
      ...statementBalanceBeforeBinds(row.client_id, row.currency, row.from_date),
    ),
    env.DB.prepare(STATEMENT_ENTRIES_SQL(STATEMENT_PDF_MAX_ENTRIES + 1)).bind(
      ...statementTotalsBinds(row.client_id, row.currency, row.from_date, row.to_date),
    ),
    env.DB.prepare(STATEMENT_TOTALS_SQL).bind(
      ...statementTotalsBinds(row.client_id, row.currency, row.from_date, row.to_date),
    ),
    env.DB.prepare(STATEMENT_AGEING_SQL).bind(row.client_id, row.currency, row.to_date),
  ]);
  const entries = (lines?.results ?? []) as LineRow[];
  if (entries.length > STATEMENT_PDF_MAX_ENTRIES) return fail(env, row, "statement_too_long", now, true);
  if (entries.length === 0) return fail(env, row, "statement_empty", now, true);
  const opening = (before?.results[0] as { balance: number } | undefined)?.balance ?? 0;
  const sums = (totals?.results[0] as { debit: number; credit: number } | undefined) ?? {
    debit: 0,
    credit: 0,
  };
  const done = statementEntries(
    entries.map((e) => ({
      id: e.id,
      kind: e.kind as StatementKind,
      date: e.date,
      number: e.number,
      amountMinor: e.amount,
      againstNumber: e.parent,
      receiptNumber: e.receipt,
    })),
    opening,
  );
  const company = companyOfIssuer(row.issuer);
  if (!done.ok) return fail(env, row, done.code, now, true);
  if (company === null) return fail(env, row, "issuer_invalid", now, true);
  // the totals of SQL and of the entries must agree: a statement that does not add up is never printed
  if (done.totals.debitMinor !== sums.debit || done.totals.creditMinor !== sums.credit)
    return fail(env, row, "totals_mismatch", now, true);

  const today = todayIst(now);
  const aged = statementAgeing((open?.results ?? []) as AgeingRow[], today, done.closingMinor);
  if (aged.why === "invalid" || aged.why === "not_closing")
    logEvent("pdf.statement_ageing_omitted", { why: aged.why });
  const address = json(row.billing_address);
  const view = statementView({
    company,
    client: {
      code: row.client_code,
      legalName: row.legal_name,
      address: address && typeof address === "object" ? (address as Record<string, string>) : null,
      gstin: row.client_gstin,
    },
    currency: row.currency,
    from: row.from_date,
    to: row.to_date,
    openingMinor: opening,
    entries: done.entries.map((e) => ({
      kind: e.kind,
      date: e.date,
      number: e.number,
      amountMinor: e.amountMinor,
      debitMinor: e.debitMinor,
      creditMinor: e.creditMinor,
      balanceMinor: e.balanceMinor,
      againstNumber: e.againstNumber ?? null,
      receiptNumber: e.receiptNumber ?? null,
    })),
    debitMinor: done.totals.debitMinor,
    creditMinor: done.totals.creditMinor,
    closingMinor: done.closingMinor,
    ageingMinor: aged.ageing,
    billingEmail: billingEmailOf((emailRes?.results[0] as { value: string } | undefined)?.value),
    generatedOn: today,
  });
  const viewSha = await statementViewSha256(view);
  const key = `statements/${row.client_id}/${viewSha}.pdf`;

  const settle = async (
    pdfSha: string,
    usage: { browserMs: number } | null,
    outcome: "rendered" | "adopted",
  ) => {
    const date = dayOf(now);
    const statements = [
      env.DB.prepare(
        `UPDATE statement_pdfs SET view_sha256 = ?1, pdf_r2_key = ?2, pdf_sha256 = ?3, rendered_at = ?4
         WHERE id = ?5 AND pdf_r2_key IS NULL AND failed_at IS NULL`,
      ).bind(viewSha, key, pdfSha, now, row.id),
      env.DB.prepare(READY_BELL_SQL).bind(
        "statement.ready",
        row.id,
        STATEMENT_BELL_COPY.ready(row.client_code),
        statementLink(row.client_id, row.id),
        row.requested_by,
        key,
      ),
      ...(usage
        ? [
            // after the guarded UPDATE: when that one named the file, this writes nothing
            env.DB.prepare(UNNAMED_FILE_SQL).bind(
              row.client_id,
              row.currency,
              row.from_date,
              row.to_date,
              row.issuer,
              row.requested_by,
              viewSha,
              key,
              pdfSha,
              now,
            ),
            env.DB.prepare(STAT_ADD_SQL).bind(date, "pdf.renders", 1, now),
            env.DB.prepare(STAT_ADD_SQL).bind(date, "pdf.browser_ms", usage.browserMs, now),
          ]
        : []),
    ];
    await env.DB.batch(statements);
    return outcome;
  };

  // Identical data, an object already stored (a repeat, or an earlier run whose row update was lost): adopted, never rendered twice
  const already = await env.DOCS.get(key);
  if (already !== null) {
    const outcome = await settle(
      await sha256Bytes(new Uint8Array(await already.arrayBuffer())),
      null,
      "adopted",
    );
    logEvent("pdf.statement_adopted", { entries: entries.length });
    return outcome;
  }
  const result = await renderPaced(
    env as unknown as RenderEnv,
    renderStatementHtml(view),
    pdfOptionsFor(),
    clock,
  );
  if (!result.ok) return failed(env, msg, result, now);
  const { bytes, sha256 } = await putPdfOnce(env.DOCS, key, result.bytes);
  const outcome = await settle(sha256, { browserMs: result.browserMs }, "rendered");
  logEvent("pdf.statement_rendered", {
    bytes: bytes.byteLength,
    browserMs: result.browserMs,
    entries: entries.length,
    hop: msg.hop,
  });
  return outcome;
}

/** A `pdf.statement` that ran out of tries: the row is failed (`render`) and the person who asked is told once. A row already done or failed is left alone. */
export async function processStatementDeadLetter(env: Env, body: unknown, now = Date.now()): Promise<void> {
  if (!isPdfMessage(body) || body.kind !== "pdf.statement") return;
  const row = await env.DB.prepare(STATEMENT_ROW_SQL).bind(body.statementId).first<StatementRow>();
  if (!row) {
    logEvent("pdf.dead_letter", { kind: "pdf.statement", skipped: "not_found" });
    return;
  }
  if (row.pdf_r2_key === null && row.failed_at === null)
    await fail(env, row, "render", now, row.anonymised_at === null);
  logEvent("pdf.dead_letter", { kind: "pdf.statement" });
}
