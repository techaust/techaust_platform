// The statement of account of one client in one currency (M5.5b, LD78; ADM-CLI-04, JOB-PDF-01). Pure, no I/O, no zod, no floats:
// money in minor units with bigint sums and a checked way back to a safe integer. Worker-safe (the admin API, the jobs Worker and
// the SPA all import it as `@techaust/core/statement`).
// What a statement lists before online payments exist (M6; Q58, Researched 2026-10-28, s.31 CGST Act, Rule 46 (08-C RA-28)):
//   debits   tax invoices, export invoices and debit notes (not voided);
//   credits  credit notes, and the advance payments recorded against proformas (`advance_receipts`, Q9); from M6.1 every confirmed payment (a `receipt`
//            line) and every TDS entry (a `tds` line), the advance receipts having been back-filled as payments (L4);
// and NOT proformas (not a tax document; their payment shows through the tax invoice, so nothing counts twice, LD22). The closing
// balance of a statement made today equals the ledger's: Σ `balance_minor` of the client's debit documents (what it owes), minus what was settled above
// what they owe (the excess: paid + credited + TDS − total, where positive), minus the client's credit (what its confirmed payments hold unallocated); the
// database's `STATEMENT_LEDGER_SQL`, twin-tested with `CLIENT_FIGURES_SQL` (M6.1, early check A4). M6.5 (L9): a succeeded refund is a debit line; a refund still with
// the gateway is no line and no credit, so while one is in flight the statement closes above `balance − excess − credit` by exactly its amount.
// M6–M7 audit AU45 (the run file docs/runs/au45-statement.md; replaces AU37's "as at" rule): a statement is a list of dated lines. A refund that went out stays a
// debit on the day it went out, also after it came back; one that came back (a gateway refund reversed, never a lost dispute or a manual refund) is ALSO a credit
// `refund_returned` of the same amount on the IST day it came back. So a statement that ended before the return never changes, every closing balance is the
// next statement's opening balance, and after the return the two lines net to zero (the ledger counts only succeeded refunds as gone).

/** The kinds of line on a statement. */
/** M6.1 (T8, 07-ZH line 19): `tds` is the tax the client deducted at source (a credit, like a receipt). */
/** M6.5 (L9): `refund` is money we paid back to the client (a debit: it lowers the client's credit), dated by the IST day it succeeded. */
/** AU45: `refund_returned` is a refund that came back to us (a credit, by not being a debit type; 07-ZU U1), dated by the IST day it came back. */
export type StatementKind =
  | "tax_invoice"
  | "export_invoice"
  | "debit_note"
  | "credit_note"
  | "receipt"
  | "tds"
  | "refund"
  | "refund_returned";

/** The line kinds that add to what the client owes (a credit note, a receipt and TDS reduce it); M6.5: a refund too. */
export const STATEMENT_DEBIT_TYPES = ["tax_invoice", "export_invoice", "debit_note", "refund"] as const;

/** A statement PDF lists at most this many lines (a longer period is refused: make the range shorter, or use the CSV). */
export const STATEMENT_PDF_MAX_ENTRIES = 200;

/** One line as the database gives it: the amount is positive and the kind says which side it is on. */
export type StatementRow = {
  readonly id: string;
  readonly kind: StatementKind;
  /** The document's issue date, or the day the money arrived (ISO, IST). */
  readonly date: string;
  /** The document's printed number (a receipt shows the number of the invoice it paid). */
  readonly number: string;
  readonly amountMinor: number;
  /** A credit or debit note: the number of the invoice it is against (07-V "Credit note against {number}"; FX-4, 07-Y "Debit note against {number}"); null or absent for every other kind. */
  readonly againstNumber?: string | null;
  /** core-10 (D-V13): a receipt line's payment receipt number (TH/RCT/…) once the receipt is issued and not void, beside `number`; null or absent otherwise. */
  readonly receiptNumber?: string | null;
};

export type StatementEntry = StatementRow & {
  readonly debitMinor: number;
  readonly creditMinor: number;
  /** The running balance after this line, opening balance included. */
  readonly balanceMinor: number;
};

export type StatementResult =
  | {
      readonly ok: true;
      readonly entries: readonly StatementEntry[];
      readonly totals: { readonly debitMinor: number; readonly creditMinor: number };
      readonly closingMinor: number;
    }
  | { readonly ok: false; readonly code: "amount_invalid" | "amount_out_of_range" };

/**
 * Only the debit document types add; every other line is a credit. M6.1 (T8): the database also gives `tds` lines (tax the client deducted, dated by its
 * advice), which are credits like a receipt (`StatementKind` "tds", labelled "TDS deducted", 07-ZH line 19), so this test is by membership, never by listing
 * the credits.
 */
const isDebit = (kind: string): boolean => (STATEMENT_DEBIT_TYPES as readonly string[]).includes(kind);

const back = (value: bigint): number | null => {
  const n = Number(value);
  return Number.isSafeInteger(n) ? n : null;
};

/**
 * The lines with a running balance, in the order given (the database orders them by date, then debit documents, credit notes and
 * receipts; the page keyset is that order). An amount that is not a positive safe integer is `amount_invalid` and a sum beyond the
 * safe-integer range is `amount_out_of_range`: nothing is rounded or clipped.
 */
export function statementEntries(rows: readonly StatementRow[], openingMinor: number): StatementResult {
  if (!Number.isSafeInteger(openingMinor)) return { ok: false, code: "amount_invalid" };
  let balance = BigInt(openingMinor);
  let debits = 0n;
  let credits = 0n;
  const entries: StatementEntry[] = [];
  for (const row of rows) {
    if (!Number.isSafeInteger(row.amountMinor) || row.amountMinor <= 0)
      return { ok: false, code: "amount_invalid" };
    const amount = BigInt(row.amountMinor);
    const debit = isDebit(row.kind);
    if (debit) {
      debits += amount;
      balance += amount;
    } else {
      credits += amount;
      balance -= amount;
    }
    const running = back(balance);
    if (running === null) return { ok: false, code: "amount_out_of_range" };
    entries.push({
      ...row,
      debitMinor: debit ? row.amountMinor : 0,
      creditMinor: debit ? 0 : row.amountMinor,
      balanceMinor: running,
    });
  }
  const debitMinor = back(debits);
  const creditMinor = back(credits);
  const closingMinor = back(balance);
  if (debitMinor === null || creditMinor === null || closingMinor === null) {
    return { ok: false, code: "amount_out_of_range" };
  }
  return { ok: true, entries, totals: { debitMinor, creditMinor }, closingMinor };
}
