// Early check finding 1 (portal-10, item 8; Free plan: index every filter, bounded reads): the Invoices list and Home's "Invoices to pay" read the two
// money-on-its-way flags only for a row with a balance (and the proforma flag only on a proforma), so a client with a long settled history and many payments
// costs no payment-row visits per row. Pinned with D1's own `meta.rows_read` at 200 documents x 200 payments. Invented data only.
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { TO_PAY_SQL } from "./home.ts";
import { LIST_SQL } from "./invoices.ts";

const CLIENT = "cl-rows-read";
const N_DOCS = 200;
const N_OPEN = 5;
const N_PAYMENTS = 200;
const NOW = 1_797_000_000_000;
const seq = (n: number) => `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${n})`;

/**
 * Ceilings: the first page (50 rows + 1) of 205 documents is read once by the sort (about 205 rows), the 5 open ones search the client's 200 payments
 * through `payments_client` for the gateway flag (about 5 x 200), plus the checkout seeks. Measured 1,415 (list) and 1,210 (to pay) on 2026-12-12; the
 * unguarded form read 41,415. The ceilings leave room for the planner and fail the unguarded form. The cost still grows with OPEN documents x the client's
 * payments (each open row searches the client's payments), which stays small in practice.
 */
const LIST_CEILING = 2_500;
const TO_PAY_CEILING = 2_500;

async function seed() {
  const run = (sql: string) => env.DB.prepare(sql).run();
  await run(
    `INSERT INTO clients (id, code, legal_name, display_name, type, country, gst_status, state_code, currency) VALUES ('${CLIENT}', 'RRD1', 'Rows Read Pvt Ltd', 'Rows Read', 'business', 'IN', 'unregistered', '19', 'INR')`,
  );
  await run(
    "INSERT INTO staff_users (id, email, name, role, status) VALUES ('st-rows-read', 'rows-read@example.test', 'Rows Owner', 'owner', 'active')",
  );
  // 200 settled tax invoices (paid in full) and 5 still open, all issued and frozen
  await run(`${seq(N_DOCS)}
    INSERT INTO documents (id, type, status, client_id, currency, series, fy, number, number_display, frozen_at, issue_date, due_date, subtotal_minor, taxable_minor, total_minor, paid_minor, balance_minor)
    SELECT 'rr-paid-' || printf('%04d', i), 'tax_invoice', 'paid', '${CLIENT}', 'INR', 'rr', '2627', i, 'TH/RR/2627/' || printf('%04d', i), ${NOW},
           date('2026-04-01', '+' || i || ' days'), date('2026-04-08', '+' || i || ' days'), 10000, 10000, 10000, 10000, 0 FROM n`);
  await run(`${seq(N_OPEN)}
    INSERT INTO documents (id, type, status, client_id, currency, series, fy, number, number_display, frozen_at, issue_date, due_date, subtotal_minor, taxable_minor, total_minor, balance_minor)
    SELECT 'rr-open-' || i, 'tax_invoice', 'issued', '${CLIENT}', 'INR', 'rr', '2627', 1000 + i, 'TH/RR/2627/1' || printf('%03d', i), ${NOW},
           date('2026-04-01', '+' || (i * 40) || ' days'), date('2026-04-08', '+' || (i * 40) || ' days'), 10000, 10000, 10000, 10000 FROM n`);
  await run(`${seq(N_PAYMENTS)}
    INSERT INTO payments (id, client_id, kind, provider, status, currency, amount_minor, received_on, mode, reference_norm, recorded_by, recorded_at, verified_by, verified_at)
    SELECT 'rr-pay-' || i, '${CLIENT}', 'payment', 'manual', 'confirmed', 'INR', 10000, date('2026-04-10', '+' || (i % 200) || ' days'), 'neft', 'UTRRR' || i,
           'st-rows-read', ${NOW} - i, 'st-rows-read', ${NOW} - i FROM n`);
}

describe("rows read by the list flags [POR-06, Q4; early check finding 1]", () => {
  it(`GET /invoices' first page at ${N_DOCS + N_OPEN} documents x ${N_PAYMENTS} payments stays under ${LIST_CEILING} rows read; Home's to-pay under ${TO_PAY_CEILING}`, async () => {
    await seed();
    const list = await env.DB.prepare(LIST_SQL)
      .bind(CLIENT, null, "", 51)
      .all<{ id: string; payment_pending: number }>();
    expect(list.results).toHaveLength(51);
    expect(list.results.every((r) => r.payment_pending === 0)).toBe(true);
    const listRead = list.meta.rows_read as number;
    const toPay = await env.DB.prepare(TO_PAY_SQL).bind(CLIENT).all<{ id: string }>();
    expect(toPay.results.map((r) => r.id).sort()).toEqual(
      Array.from({ length: N_OPEN }, (_, i) => `rr-open-${i + 1}`).sort(),
    );
    const toPayRead = toPay.meta.rows_read as number;
    expect(listRead).toBeLessThanOrEqual(LIST_CEILING);
    expect(toPayRead).toBeLessThanOrEqual(TO_PAY_CEILING);
    // the guard is what keeps it there: the same page with every row's flags forced on reads each row x every payment
    const unguarded = LIST_SQL.replaceAll(
      "CASE WHEN d.balance_minor > 0 AND d.type = 'proforma' THEN",
      "CASE WHEN 1 THEN",
    ).replaceAll("CASE WHEN d.balance_minor > 0 THEN", "CASE WHEN 1 THEN");
    expect(unguarded).not.toBe(LIST_SQL);
    const without = await env.DB.prepare(unguarded).bind(CLIENT, null, "", 51).all();
    expect(without.meta.rows_read as number).toBeGreaterThan(LIST_CEILING * 4);
  });
});
