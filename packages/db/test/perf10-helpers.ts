// perf-10 (NFR-2, ADM-DASH-01, ADM-REP-02, ADM-REP-07): fixtures at scale for the export reads and the ageing walk, built in bulk with recursive CTEs, and the
// proof-awaited card payment of RA-38 through the real rows (a Stripe checkout, a pending payment confirmed by an Owner, its allocation). Invented test data only.
import { env } from "cloudflare:workers";
import { uuidv7 } from "@techaust/core";
import { recomputeStatement } from "../src/ledger.ts";
import { mkMember } from "./billing-helpers.ts";
import { run } from "./helpers.ts";
import { computeFor, line } from "./reports-helpers.ts";

/** `WITH RECURSIVE n(i)` from 1 to `count`. */
export const seq = (count: number) =>
  `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${count})`;

/** D1's own count of the rows a statement read. */
export const rowsRead = async (sql: string, ...binds: unknown[]): Promise<number> =>
  (
    await env.DB.prepare(sql)
      .bind(...binds)
      .all()
  ).meta.rows_read;

/** `count` clients named `<prefix>NNNNN` (overseas, USD; or in India, INR). */
export async function bulkClients(prefix: string, count: number, currency: "INR" | "USD"): Promise<void> {
  await run(
    `${seq(count)} INSERT INTO clients (id, code, legal_name, display_name, type, country, gst_status, state_code, currency, updated_at)
     SELECT ?1 || printf('%05d', i), upper(?1) || printf('%05d', i), 'Scale Co', 'Scale Co', 'business', ?2, ?3, ?4, ?5, 5000 FROM n`,
    prefix,
    currency === "USD" ? "US" : "IN",
    currency === "USD" ? "overseas" : "unregistered",
    currency === "USD" ? null : "19",
    currency,
  );
}

const LUT = /* @__PURE__ */ computeFor({
  clientId: "x",
  currency: "USD",
  issueDate: "x",
  lines: [line(1_000_00)],
  exportMode: "lut",
});
const IGST = /* @__PURE__ */ computeFor({
  clientId: "x",
  currency: "USD",
  issueDate: "x",
  lines: [line(1_000_00)],
  exportMode: "igst_paid",
});
const INR = /* @__PURE__ */ computeFor({ clientId: "x", issueDate: "x", lines: [line(1_000_00)] });

let numberBase = 100_000;

/**
 * `count` issued export invoices `<prefix>NNNNN` for the clients `<clientPrefix>00001..clients`, issued from `firstDay` one a day; `lut` picks the route of
 * row i (odd rows LUT when "half"). `settled`: paid in full (status paid, balance 0, paid = total); else open (issued, nothing paid).
 */
export async function bulkExports(o: {
  prefix: string;
  count: number;
  clientPrefix: string;
  clients: number;
  firstDay: string;
  settled: boolean;
  lut: "all" | "half" | "none";
}): Promise<void> {
  const base = numberBase;
  numberBase += o.count + 10;
  const lutOf = o.lut === "all" ? "1" : o.lut === "none" ? "0" : "i % 2";
  await run(
    `${seq(o.count)} INSERT INTO documents (id, type, status, client_id, currency, series, fy, number, number_display, frozen_at, issue_date, due_date,
       content_sha256, snapshot_sha256, export_mode, fx_rate_micros, fx_date, fx_source, paid_minor, credited_minor, balance_minor, subtotal_minor, discount_minor,
       taxable_minor, cgst_minor, sgst_minor, igst_minor, round_off_minor, total_minor, total_inr_minor, supply_type, place_of_supply_code, computed, recipient, updated_at)
     SELECT ?1 || printf('%05d', i), 'export_invoice', ?2, ?3 || printf('%05d', 1 + i % ?4), 'USD', 'export', '2526', ?5 + i, 'E/' || (?5 + i), 1000,
       date(?6, '+' || i || ' days'), date(?6, '+' || (i + 15) || ' days'), ?7, ?8,
       CASE WHEN ${lutOf} THEN 'lut' ELSE 'igst_paid' END, 83123400, '2025-04-01', 'FBIL',
       CASE WHEN ?9 THEN CASE WHEN ${lutOf} THEN ?10 ELSE ?11 END ELSE 0 END, 0,
       CASE WHEN ?9 THEN 0 ELSE CASE WHEN ${lutOf} THEN ?10 ELSE ?11 END END,
       CASE WHEN ${lutOf} THEN ?12 ELSE ?13 END, 0, CASE WHEN ${lutOf} THEN ?12 ELSE ?13 END, 0, 0, CASE WHEN ${lutOf} THEN 0 ELSE ?14 END, 0,
       CASE WHEN ${lutOf} THEN ?10 ELSE ?11 END, CASE WHEN ${lutOf} THEN ?15 ELSE ?16 END, CASE WHEN ${lutOf} THEN 'export_lut' ELSE 'export_igst' END, '96',
       CASE WHEN ${lutOf} THEN ?17 ELSE ?18 END, '{"legalName":"Scale Co","country":"US","gstStatus":"overseas"}', 7000
     FROM n`,
    o.prefix,
    o.settled ? "paid" : "issued",
    o.clientPrefix,
    o.clients,
    base,
    o.firstDay,
    "p".repeat(64),
    "q".repeat(64),
    o.settled ? 1 : 0,
    LUT.totalMinor,
    IGST.totalMinor,
    LUT.taxableMinor,
    IGST.taxableMinor,
    IGST.igstMinor,
    LUT.inr?.totalMinor ?? null,
    IGST.inr?.totalMinor ?? null,
    JSON.stringify(LUT),
    JSON.stringify(IGST),
  );
}

/**
 * `count` issued INR tax invoices `<prefix>NNNNN` for the clients `<clientPrefix>NNNNN` from `firstClient` on, one each, due on `due`: `owed` leaves the whole
 * total outstanding (issued), else paid in full (paid, balance 0).
 */
export async function bulkInvoices(o: {
  prefix: string;
  count: number;
  clientPrefix: string;
  firstClient: number;
  due: string;
  owed: boolean;
}): Promise<void> {
  const base = numberBase;
  numberBase += o.count + 10;
  await run(
    `${seq(o.count)} INSERT INTO documents (id, type, status, client_id, currency, series, fy, number, number_display, frozen_at, issue_date, due_date,
       content_sha256, snapshot_sha256, paid_minor, credited_minor, balance_minor, subtotal_minor, discount_minor, taxable_minor, cgst_minor, sgst_minor, igst_minor,
       round_off_minor, total_minor, supply_type, place_of_supply_code, computed, recipient, updated_at)
     SELECT ?1 || printf('%05d', i), 'tax_invoice', ?2, ?3 || printf('%05d', ?4 + i - 1), 'INR', 'invoice', '2526', ?5 + i, 'I/' || (?5 + i), 1000, '2026-04-01', ?6,
       ?7, ?8, CASE WHEN ?9 THEN 0 ELSE ?10 END, 0, CASE WHEN ?9 THEN ?10 ELSE 0 END, ?11, 0, ?11, ?12, ?13, 0, ?14, ?10, 'intra', '19', ?15,
       '{"legalName":"Scale Co","country":"IN","gstStatus":"unregistered"}', 7000
     FROM n`,
    o.prefix,
    o.owed ? "issued" : "paid",
    o.clientPrefix,
    o.firstClient,
    base,
    o.due,
    "p".repeat(64),
    "q".repeat(64),
    o.owed ? 1 : 0,
    INR.totalMinor,
    INR.taxableMinor,
    INR.cgstMinor,
    INR.sgstMinor,
    INR.roundOffMinor,
    JSON.stringify(INR),
  );
}

const T = 1_880_000_000_000;

/**
 * RA-38: a confirmed card payment (Stripe) of `amount` from export `documentId`'s client, allocated on it, with no proof file (so in `payments_proof_awaited`),
 * through the real rows: a checkout for the document, the payment recorded pending as the gateway leaves it, then confirmed by an Owner. Returns its id.
 */
export async function proofAwaitedPayment(
  documentId: string,
  clientId: string,
  amount: number,
): Promise<string> {
  const owner = await mkMember("owner");
  const checkout = uuidv7();
  await run(
    `INSERT INTO checkout_sessions (id, provider, document_id, client_id, created_by, source, currency, amount_minor, status, expires_at, created_at, updated_at)
     VALUES (?1, 'stripe', ?2, ?3, ?4, 'staff', 'USD', ?5, 'creating', ?6, ?7, ?7)`,
    checkout,
    documentId,
    clientId,
    owner,
    amount,
    T + 86_400_000,
    T,
  );
  const id = uuidv7();
  await run(
    `INSERT INTO payments (id, client_id, kind, provider, status, currency, amount_minor, charges_minor, received_on, mode, reference_norm, recorded_at, provider_payment_id, checkout_id, refetched_at)
     VALUES (?1, ?2, 'payment', 'stripe', 'pending_verification', 'USD', ?3, 0, '2025-06-02', 'card', ?4, ?5, ?4, ?6, ?5)`,
    id,
    clientId,
    amount,
    `pi_${id.slice(-12)}`,
    T,
    checkout,
  );
  await run(
    "UPDATE payments SET status = 'confirmed', verified_by = ?2, verified_at = ?3 WHERE id = ?1",
    id,
    owner,
    T + 9,
  );
  await allocate(id, documentId, amount);
  await recomputeStatement(env.DB, { documentIds: [documentId] }, T + 10).run();
  return id;
}

/** An allocation (or a release) row of payment `p` on document `d`. */
export const allocate = (p: string, d: string, amount: number, kind: "allocate" | "release" = "allocate") =>
  run(
    "INSERT INTO payment_allocations (id, payment_id, document_id, amount_minor, kind, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
    uuidv7(),
    p,
    d,
    amount,
    kind,
    T,
  );

/** The proof of payment `p` is on file now (it leaves `payments_proof_awaited`). */
export const proofOnFile = (p: string) =>
  run(
    "UPDATE payments SET proof_kind = 'advice', proof_r2_key = 'k', proof_sha256 = ?2, proof_mime = 'application/pdf' WHERE id = ?1",
    p,
    "a".repeat(64),
  );

/**
 * perf-10 F1: `count` settled LUT exports `<prefix>NNNNN` (for the clients `<clientPrefix>00001..clients`), each paid in full by its own confirmed Stripe
 * payment with no proof file (so in `payments_proof_awaited`), through the real rows in bulk: a checkout per export, the payment recorded pending then
 * confirmed, its allocation, the recompute. `advised`: each payment is then linked to one remittance advice (active), which proves it (RA-38) without
 * setting a proof file. Returns the payment ids.
 */
export async function bulkCardPaidExports(o: {
  prefix: string;
  count: number;
  clientPrefix: string;
  clients: number;
  firstDay: string;
  advised: boolean;
}): Promise<string[]> {
  await bulkExports({ ...o, settled: false, lut: "all" });
  const owner = await mkMember("owner");
  const docs = `SELECT d.id, d.client_id, d.total_minor, substr(d.id, length(?1) + 1) AS k FROM documents d WHERE d.id LIKE ?1 || '%' AND length(d.id) = length(?1) + 5`;
  await run(
    `INSERT INTO checkout_sessions (id, provider, document_id, client_id, created_by, source, currency, amount_minor, status, expires_at, created_at, updated_at)
     SELECT 'co' || x.id, 'stripe', x.id, x.client_id, ?2, 'staff', 'USD', x.total_minor, 'creating', ?3, ?4, ?4 FROM (${docs}) x`,
    o.prefix,
    owner,
    T + 86_400_000,
    T,
  );
  await run(
    `INSERT INTO payments (id, client_id, kind, provider, status, currency, amount_minor, charges_minor, received_on, mode, reference_norm, recorded_at, provider_payment_id, checkout_id, refetched_at)
     SELECT 'py' || x.id, x.client_id, 'payment', 'stripe', 'pending_verification', 'USD', x.total_minor, 0, '2025-06-02', 'card', 'pi_' || x.id, ?2, 'pi_' || x.id, 'co' || x.id, ?2
     FROM (${docs}) x`,
    o.prefix,
    T,
  );
  await run(
    "UPDATE payments SET status = 'confirmed', verified_by = ?2, verified_at = ?3 WHERE id LIKE 'py' || ?1 || '%' AND status = 'pending_verification'",
    o.prefix,
    owner,
    T + 9,
  );
  await run(
    `INSERT INTO payment_allocations (id, payment_id, document_id, amount_minor, kind, created_at)
     SELECT 'pal' || x.id, 'py' || x.id, x.id, x.total_minor, 'allocate', ?2 FROM (${docs}) x`,
    o.prefix,
    T,
  );
  const ids = (
    await env.DB.prepare(`SELECT x.id FROM (${docs}) x`).bind(o.prefix).all<{ id: string }>()
  ).results.map((r) => r.id);
  await recomputeStatement(env.DB, { documentIds: ids }, T + 10).run();
  if (o.advised) {
    const advice = `adv-${o.prefix}`;
    await run(
      "INSERT INTO realisation_advices (id, provider, kind, advice_ref, issued_on, recorded_by) VALUES (?1, 'stripe', 'efira', ?2, '2025-07-01', ?3)",
      advice,
      `R-${o.prefix}`,
      owner,
    );
    await run(
      `INSERT INTO realisation_advice_payments (id, advice_id, payment_id, created_by) SELECT 'rap' || x.id, ?2, 'py' || x.id, ?3 FROM (${docs}) x`,
      o.prefix,
      advice,
      owner,
    );
  }
  return ids.map((id) => `py${id}`);
}
