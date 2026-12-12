// The client's invoices (M5.4; POR-06, Q49, LD62): the list, one document's page (the same for the emailed link and the signed-in contact), and the
// home tile. Every figure is the server's, from the document's frozen row (amounts formatted through core); the full document is the PDF. Nothing here
// pays or marks anything paid (M6, M7.1). Words: copy-invoices.ts (07-U §3, approved; the PDF's own words for the lines, totals and export facts), 07-ZX X13 and X22.
import { PORTAL_RECEIPT_COPY } from "@techaust/core/copy-zo";
import { EXPORT_PDF_COPY, unitWord } from "@techaust/pdf/copy";
import type { ReactNode } from "react";
import { Link } from "react-router";
import type { InvoiceItem, InvoiceSummary } from "../api.ts";
import { BusyButton } from "../components/busy-button.tsx";
import { DocNumber } from "../components/doc-number.tsx";
import { RTable } from "../components/document/rtable.tsx";
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  CheckCircle,
  Clock,
  Download,
  Landmark,
  Receipt,
  RotateCcw,
  ShieldQuestion,
  XCircle,
} from "../components/icons.tsx";
import { PageTitle } from "../components/shell/portal-shell.tsx";
import { Notice } from "../components/ui.tsx";
import { INV } from "../copy-invoices.ts";
import { WITHDRAWN_ZF } from "../copy-zf.ts";
import { ZP } from "../copy-zp.ts";
import { ZX_COPY } from "../copy-zx.ts";
import {
  type ClientInvoiceStatus,
  clientStatus,
  isWithdrawnDoc,
  minusMoneyText,
  noteReasonLines,
  qtyText,
  statusLabel,
  todayIst,
  totalsRows,
  typeLabel,
} from "../lib/invoices.ts";
import { moneyText } from "../lib/money.ts";
import { dateText } from "../lib/offers.ts";
import { paidRowOf, showsBankTransfer } from "../lib/pay.ts";

const LOOK = {
  due: { tone: "info", Icon: Clock },
  // docs/06 §5.5 (P-V5, P-C5): Overdue is Danger with the alert triangle.
  overdue: { tone: "danger", Icon: AlertTriangle },
  paid: { tone: "success", Icon: CheckCircle },
  credited: { tone: "muted", Icon: CheckCircle },
  void: { tone: "muted", Icon: XCircle },
  // ADM-INV-10: taken back, kept on record; muted as Void, told from it by its icon and its word.
  withdrawn: { tone: "muted", Icon: Archive },
  // Q4 A (07-ZX X13): money on the way, still being checked: docs/06 §5.5's "Pending verification" (Warning, shield-question), told apart from Due
  // (info, a clock) and from Overdue (danger), so nothing reads as "pay this now".
  processing: { tone: "warning", Icon: ShieldQuestion },
} as const;

/** 07-U §3's status, icon and words (never colour alone); a credit note has none. */
export function InvoiceStatusPill({ status }: { status: ClientInvoiceStatus }) {
  if (status === null) return null;
  const { tone, Icon } = LOOK[status];
  return (
    <span className={`spill spill--${tone}`}>
      <Icon size={16} />
      {statusLabel(status)}
    </span>
  );
}

export const invoiceHref = (id: string) => `/invoices/${encodeURIComponent(id)}`;

/** The button that was pressed has gone: focus moves to the line that says why, so it is read out and the keyboard has a place to start. */
const focusOnShow = (el: HTMLElement | null) => {
  // the next frame: a dialog that closes in the same change still holds the page inert (P-C16)
  if (el) requestAnimationFrame(() => el.focus());
};

/** The organisation's invoices, payment requests and notes, newest first (a table from md up, a card per document on phones). */
export function InvoicesScreen(props: { items: InvoiceItem[]; more?: ReactNode; now?: number }) {
  const today = todayIst(props.now);
  return (
    <div className="screen inv-sheet">
      <header className="screen__head">
        <PageTitle text={INV.title} className="screen__title">
          {INV.title}
        </PageTitle>
      </header>
      {props.items.length === 0 ? (
        <div className="empty">
          <span className="empty__icon">
            <Receipt size={24} />
          </span>
          <p className="muted">{INV.empty}</p>
        </div>
      ) : (
        <RTable
          caption={INV.title}
          className="inv-table"
          rowKey={(d) => d.id}
          rows={props.items}
          columns={[
            {
              key: "number",
              label: INV.cols.number,
              lead: true,
              cell: (d) => (
                <Link to={invoiceHref(d.id)} className="inv-table__link">
                  {d.numberDisplay ?? "–"}
                </Link>
              ),
            },
            { key: "type", label: INV.cols.type, cell: (d) => typeLabel(d.type) },
            {
              key: "issued",
              label: INV.cols.issued,
              cell: (d) => <span className="nowrap">{dateText(d.issueDate)}</span>,
            },
            {
              key: "due",
              label: INV.cols.due,
              cell: (d) =>
                d.type === "credit_note" || !d.dueDate ? (
                  "–"
                ) : (
                  <span className="nowrap">{dateText(d.dueDate)}</span>
                ),
            },
            {
              key: "total",
              label: INV.cols.total,
              num: true,
              // A credit note takes its amount off what is owed: a true minus sign, as the PDF prints a deduction (final sweep P16).
              cell: (d) => (d.type === "credit_note" ? minusMoneyText(d.totalMinor, d.currency) : d.total),
            },
            {
              key: "balance",
              label: INV.cols.balance,
              num: true,
              // a withdrawn payment request owes nothing (ADM-INV-10): no balance, a dash as a credit note's
              cell: (d) => (d.type === "credit_note" || d.balance === null ? "–" : d.balance),
            },
            {
              key: "status",
              label: INV.cols.status,
              // a credit note owes nothing: no status of its own, a dash as in its Due and Balance cells
              cell: (d) => {
                const s = clientStatus(d, today);
                return s === null ? "–" : <InvoiceStatusPill status={s} />;
              },
            },
          ]}
        />
      )}
      {props.more}
    </div>
  );
}

/** One bank account, as the document prints it (07-R §6 and 07-S §1 labels). */
function BankBlock({ bank }: { bank: NonNullable<InvoiceSummary["bank"]> }) {
  const rows: [string, string][] = [];
  let lead: string;
  if ("swift" in bank) {
    const b = bank.swift;
    if (!b) return null;
    lead = INV.pdf.swiftLine;
    rows.push(
      [INV.pdf.beneficiary, b.accountName],
      [INV.pdf.accountNumber, b.accountNo],
      [INV.pdf.swiftBic, b.swift],
    );
    rows.push([INV.pdf.bankAndBranch, b.branch ? `${b.bankName}, ${b.branch}` : b.bankName]);
    if (b.bankAddress) rows.push([INV.pdf.bankAddress, b.bankAddress]);
    if (b.intermediary) rows.push([INV.pdf.intermediary, b.intermediary]);
  } else {
    const b = bank.inr;
    if (!b) return null;
    lead = INV.pdf.bankLine;
    rows.push([INV.pdf.accountName, b.accountName], [INV.pdf.accountNumber, b.accountNo]);
    if (b.ifsc) rows.push([INV.pdf.ifsc, b.ifsc]);
    rows.push([INV.pdf.bankAndBranch, b.branch ? `${b.bankName}, ${b.branch}` : b.bankName]);
  }
  const purpose = "swift" in bank ? bank.swift?.purposeCode : null;
  return (
    <>
      <p className="inv-pay__lead">{lead}</p>
      <dl className="inv-pay__bank">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {purpose && <p className="inv-pay__lead">{INV.pdf.purposeCode(purpose)}</p>}
    </>
  );
}

/**
 * One document: its number as the heading, the summary slip (issued, due, total and the balance due as the page's one large figure), Download PDF,
 * how to pay while something is owed, then the lines and totals as on the PDF. ADM-INV-10 (owner 2026-10-31, Q3): a withdrawn payment request says so
 * first (07-ZF 19) and keeps its details, with no amount due, no due date, no PDF and no way to pay (the stored PDF still carries the bank details).
 */
export function InvoicePage(props: {
  doc: InvoiceSummary;
  notices?: ReactNode;
  downloading: boolean;
  /** The download's own message (the PDF isn't ready, or the request failed). */
  pdfProblem: string | null;
  onPdf: () => void;
  /**
   * The signed-in page: a note's invoice is a link to that invoice's page (final sweep P15). The emailed link opens one document only, so there the
   * invoice is named, never linked (its page would ask the reader to sign in).
   */
  linkParent?: boolean;
  now?: number;
  /** M6.2 (POR-06): Pay now, when the document can be paid online (the slip's first action; Download PDF steps back to secondary). */
  pay?: ReactNode;
  /** M6.2, M6.3: back from the gateway, the Processing state and its end, or a payment still being confirmed (above the slip). */
  payStatus?: ReactNode;
  /** M6.5 (POR-07): a receipt's PDF, on the signed-in page only (the emailed link opens one document). */
  onReceipt?: ((id: string, numberDisplay: string) => void) | undefined;
  /** The receipt being downloaded, and a receipt's own message (its PDF isn't ready, or the request failed). */
  receiptBusy?: string | null;
  receiptProblem?: { id: string; text: string } | null;
  /**
   * M7.1 (C13, L10): "I've paid", at the end of the bank-transfer section, when the document can take a notice (`paidNotice.allowed`); null otherwise. A
   * withdrawn payment request has neither (no payment field at all).
   */
  paidNotice?: ReactNode;
  /** M7.1 (C14): a notice was just sent from this page. */
  noticeSent?: boolean;
}) {
  const d = props.doc;
  const status = clientStatus(d, todayIst(props.now));
  const credit = d.type === "credit_note";
  const withdrawn = isWithdrawnDoc(d);
  const owed = !credit && !withdrawn && d.balanceMinor !== null && d.balanceMinor > 0 && d.status !== "void";
  const number = d.numberDisplay ?? "–";
  const reason = noteReasonLines(d.noteReason);
  // 07-ZA item 11: what credit notes took off, by their numbers (final sweep P2).
  const creditNumbers = (d.creditNotes ?? []).flatMap((n) => (n.numberDisplay ? [n.numberDisplay] : []));
  // M6.2 (07-ZI line 16), M6.3 (07-ZM line 8), M6.4 (07-ZN line 14): the online payment's row under the figures.
  const paidRow = withdrawn ? null : paidRowOf(d, dateText);
  // M7.1 (C12): the bank-transfer way, while something is owed and no gateway payment waits (the section under the slip; the chooser's button leads there).
  const bankShown = owed && d.bank !== null && showsBankTransfer(d.online);
  return (
    <div className="screen inv-sheet inv-doc">
      <header className="screen__head inv-doc__head">
        <p className="dcard__kind">
          <Receipt size={20} />
          {typeLabel(d.type)}
        </p>
        {/* P-V2: at 320 px the number breaks only after a "/" */}
        <PageTitle text={number} className="screen__title inv-doc__number">
          <DocNumber text={number} />
        </PageTitle>
        {(status !== null || d.parentNumber) && (
          <div className="inv-doc__meta">
            <InvoiceStatusPill status={status} />
            {d.parentNumber &&
              (props.linkParent && d.parentId ? (
                <Link to={invoiceHref(d.parentId)} className="inv-doc__against inv-doc__against--link">
                  {INV.againstInvoice(d.parentNumber)}
                  <ArrowRight size={16} />
                </Link>
              ) : (
                <span className="inv-doc__against">{INV.againstInvoice(d.parentNumber)}</span>
              ))}
          </div>
        )}
        {/* A note says why it was issued, as its PDF does (07-T §1; final sweep P15). */}
        {reason && (
          <div className="inv-doc__reason">
            <p className="inv-doc__reason-line">{reason.line}</p>
            {reason.detail && <p className="inv-doc__reason-detail">{reason.detail}</p>}
          </div>
        )}
      </header>
      {withdrawn && (
        <div className="notice notice--info inv-doc__withdrawn" role="note">
          <Archive size={20} />
          <div>{WITHDRAWN_ZF.banner(d.withdrawnOn ? dateText(d.withdrawnOn) : "")}</div>
        </div>
      )}
      {/* Q3 A (owner 2026-12-12): an export invoice says what its PDF says under the title, word for word: the sealed endorsement, its LUT line and
          the country of destination (labels from @techaust/pdf/copy; display only, the PDF stays the tax invoice) */}
      {d.exportFacts && <ExportBand facts={d.exportFacts} />}
      {props.notices}
      {props.payStatus}
      {/* 07-ZA item 15's "A tax invoice will be issued when payment is received." would contradict 07-ZF 19 on a withdrawn request: not shown there. */}
      {d.type === "proforma" && !withdrawn && (
        <p className="sheet-notice inv-doc__notice">{INV.proformaNotice}</p>
      )}

      <section className="inv-slip" aria-label={number}>
        <p className="inv-slip__dates">
          {d.issueDate && <span>{INV.issuedOn(dateText(d.issueDate))}</span>}
          {!credit && d.dueDate && (
            <span className={status === "overdue" ? "inv-slip__late" : undefined}>
              {INV.dueOn(dateText(d.dueDate))}
            </span>
          )}
        </p>
        <div className="inv-slip__money">
          <dl className="inv-slip__figures">
            <div>
              <dt>{INV.total}</dt>
              <dd>{d.total}</dd>
            </div>
            {/* 07-ZA item 11: a payment shows between the total and the balance (final sweep P2). */}
            {!credit && d.paidMinor > 0 && (
              <div>
                <dt>{INV.paid}</dt>
                <dd>{moneyText(d.paidMinor, d.currency)}</dd>
              </div>
            )}
            {/* M6.1 (T8; 07-ZH line 18, approved): the TDS the client deducted, in the server's words and amount (core-formatted), after Paid. */}
            {!credit && d.tdsRow && (
              <div>
                <dt>{d.tdsRow.label}</dt>
                <dd>{d.tdsRow.amount}</dd>
              </div>
            )}
            {!credit && d.creditedMinor > 0 && (
              <div className="inv-slip__credited">
                <dt>{INV.credited(creditNumbers)}</dt>
                <dd>{moneyText(d.creditedMinor, d.currency)}</dd>
              </div>
            )}
            {/* Q4 A (07-ZX X13): while money on the way is checked, the balance steps down to one quiet line under the figures */}
            {!credit && !withdrawn && d.balance !== null && status !== "processing" && (
              // P-V18: nothing left to pay is not the page's headline: a settled balance takes the other figures' size
              <div className={d.balanceMinor === 0 ? undefined : "inv-slip__balance"}>
                <dt>{INV.balanceDue}</dt>
                <dd>{d.balance}</dd>
              </div>
            )}
          </dl>
          {status === "processing" && d.balance !== null && (
            <p className="inv-slip__after">
              <ShieldQuestion size={16} />
              <span>{ZX_COPY.balanceAfterConfirm(d.balance)}</span>
            </p>
          )}
        </div>
        {/* Withdrawn while the page was open (review L3): the reloaded page keeps the download's answer, 07-ZF 20, where the button was. */}
        {withdrawn && props.pdfProblem && (
          <p className="inv-slip__note" role="status" tabIndex={-1} ref={focusOnShow}>
            {props.pdfProblem}
          </p>
        )}
        {!withdrawn && (
          <div className="inv-slip__actions">
            {props.pay}
            {bankShown && (
              <button
                type="button"
                className={props.pay ? "btn btn--secondary" : "btn btn--primary"}
                onClick={toBankSection}
              >
                <Landmark size={20} />
                {ZP.bankTransfer}
              </button>
            )}
            <BusyButton
              type="button"
              className={props.pay || bankShown ? "btn btn--secondary" : "btn btn--primary"}
              onClick={props.onPdf}
              busy={props.downloading}
            >
              <Download size={20} />
              {INV.downloadPdf}
            </BusyButton>
            {(props.pdfProblem || !d.pdfReady) && (
              <p className="inv-slip__note" role="status">
                {props.pdfProblem ?? INV.pdfNotReady}
              </p>
            )}
          </div>
        )}
        {/* M6.2 (07-ZI line 16), M6.3 (07-ZM line 8, a card payment in dollars), M6.4 (07-ZN line 14): a proforma's online payment waits for its invoice
            (a clock), or a payment came through PayPal (a tick); said with its date, under the figures and the actions, across the slip. */}
        {paidRow && (
          <p className="inv-slip__paid" data-waits={paidRow.waits || undefined}>
            {paidRow.waits ? <Clock size={16} /> : <CheckCircle size={16} />}
            <span>{paidRow.text}</span>
          </p>
        )}
        {/* M6.5 (07-ZO line 14): each refund that went out, under the figures as a payment's row is (clients see a refund only once it has gone through) */}
        {(d.refunds ?? []).map((r, i) => (
          // review part 2, P2-13: two equal refunds on one day are two rows (the list has no id; its order is the server's, oldest first)
          // biome-ignore lint/suspicious/noArrayIndexKey: the rows carry no id and never reorder on this page
          <p key={`${i}:${r.on}:${r.amountMinor}`} className="inv-slip__refund">
            <span className="inv-slip__refund-icon">
              <RotateCcw size={16} />
            </span>
            <span>{PORTAL_RECEIPT_COPY.refunded(moneyText(r.amountMinor, d.currency), dateText(r.on))}</span>
          </p>
        ))}
      </section>

      {/* M6.5 (07-ZO lines 13, 15 and 16): the receipts of the payments on this document, each with its PDF (signed in only) */}
      {props.onReceipt && (d.receipts ?? []).length > 0 && (
        <section className="block inv-receipts" aria-labelledby="inv-receipts-h">
          <h2 id="inv-receipts-h" className="block__title">
            <Receipt size={20} />
            {PORTAL_RECEIPT_COPY.receiptsHeading}
          </h2>
          <ul className="inv-receipts__list">
            {(d.receipts ?? []).map((r) => (
              <li key={r.id} className="inv-receipts__row">
                <span className="inv-receipts__text">
                  {/* review part 2, P2-13: without its day the line would end "received on " (the API names no other date): the number and the
                      amount stand alone then, no words added */}
                  {r.receivedOn ? (
                    PORTAL_RECEIPT_COPY.receiptRow(
                      r.numberDisplay,
                      moneyText(r.amountMinor, d.currency),
                      dateText(r.receivedOn),
                    )
                  ) : (
                    <>
                      <span className="docno">{r.numberDisplay}</span>{" "}
                      <span className="tnum">{moneyText(r.amountMinor, d.currency)}</span>
                    </>
                  )}
                </span>
                <BusyButton
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => props.onReceipt?.(r.id, r.numberDisplay)}
                  busy={props.receiptBusy === r.id}
                >
                  <Download size={20} />
                  {PORTAL_RECEIPT_COPY.receiptLink}
                  <span className="visually-hidden">{` ${r.numberDisplay}`}</span>
                </BusyButton>
                {props.receiptProblem?.id === r.id && (
                  <p className="inv-receipts__note" role="status">
                    {props.receiptProblem.text}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {bankShown && d.bank && (
        <section className="block inv-pay" aria-labelledby="inv-pay-h">
          <h2 id="inv-pay-h" className="block__title" tabIndex={-1}>
            <Landmark size={20} />
            {INV.pdf.howToPay}
          </h2>
          <p className="inv-pay__ref">{INV.howToPay(d.type, number)}</p>
          <BankBlock bank={d.bank} />
          {props.noticeSent && (
            <div className="pnotice-sent" tabIndex={-1} ref={focusOnShow}>
              <Notice tone="success">{ZP.paidThanks}</Notice>
            </div>
          )}
          {props.paidNotice && <div className="pnotice-row">{props.paidNotice}</div>}
        </section>
      )}

      <section className="block" aria-labelledby="inv-lines-h">
        <h2 id="inv-lines-h" className="visually-hidden">
          {ZX_COPY.linesCaption}
        </h2>
        <RTable
          caption={ZX_COPY.linesCaption}
          className="rtable--lines inv-lines"
          rowKey={(l) => String(l.position)}
          rows={d.lines}
          columns={[
            {
              key: "description",
              label: INV.pdf.lines.description,
              lead: true,
              cell: (l) => (
                <span className="lcell">
                  <span className="lcell__desc">{l.description}</span>
                  {l.detail && <span className="lcell__detail">{l.detail}</span>}
                </span>
              ),
            },
            { key: "sac", label: INV.pdf.lines.sac, cell: (l) => l.sac ?? "–" },
            {
              key: "qty",
              label: INV.pdf.lines.qty,
              num: true,
              // P-C6 (07-U): the unit as the PDF prints it ("1 lump sum", "2 days"), never the stored code
              cell: (l) => (
                <span className="nowrap">{`${qtyText(l.qtyMilli)} ${unitWord(l.unit, qtyText(l.qtyMilli))}`}</span>
              ),
            },
            {
              key: "rate",
              label: INV.pdf.lines.rate,
              num: true,
              cell: (l) => moneyText(l.rateMinor, d.currency),
            },
            // As the PDF: a Discount column only when a line has one, its text as printed ("10 %", or the amount; final sweep P3).
            ...(d.lines.some((l) => l.discount)
              ? [
                  {
                    key: "discount",
                    label: INV.pdf.lines.discount,
                    num: true,
                    cell: (l: InvoiceSummary["lines"][number]) => (
                      <span className="nowrap">{l.discount || "–"}</span>
                    ),
                  },
                ]
              : []),
            {
              key: "taxable",
              label: INV.pdf.lines.taxable,
              num: true,
              cell: (l) => moneyText(l.taxableMinor, d.currency),
            },
          ]}
          foot={totalsRows(d)}
        />
        {d.exportFacts && <InrValue doc={d} />}
      </section>
    </div>
  );
}

/** Q3 A: the export invoice's statutory band (the PDF's `inv-band`): the endorsement as sealed, the LUT line, the country of destination. */
function ExportBand({ facts }: { facts: NonNullable<InvoiceSummary["exportFacts"]> }) {
  return (
    <section className="inv-band" aria-label={EXPORT_PDF_COPY.title}>
      <p className="inv-band__line">{facts.endorsement}</p>
      {facts.lut && <p className="inv-band__sub">{EXPORT_PDF_COPY.lut(facts.lut.arn, facts.lut.fyLabel)}</p>}
      <p className="inv-band__sub">
        {EXPORT_PDF_COPY.countryOfDestination}: {facts.countryName}
      </p>
    </section>
  );
}

/**
 * Q3 A: the value in INR, as the PDF's "Value in INR" block names it. On the LUT route the document carries no tax, so its INR total is its taxable value
 * in INR (shown only when the server's own figures say so: taxable equals total and the IGST is nil). The IGST route's split and the rate's source and day
 * aren't in the answer yet (a follow-up), so nothing is shown there rather than a figure the PDF doesn't print.
 */
function InrValue({ doc }: { doc: InvoiceSummary }) {
  const t = doc.totals;
  if (t.totalInrMinor === null || t.igstMinor !== 0 || t.taxableMinor !== t.totalMinor) return null;
  return (
    <div className="inv-inr">
      <h3 className="inv-inr__title">{EXPORT_PDF_COPY.inr.heading}</h3>
      <dl className="inv-inr__rows">
        <div>
          <dt>{EXPORT_PDF_COPY.inr.taxable}</dt>
          <dd>{moneyText(t.totalInrMinor, "INR")}</dd>
        </div>
      </dl>
    </div>
  );
}

/** M7.1 (C12): the chooser's "Bank transfer" leads to the bank details under the slip (never a hash in the address: the emailed link's page reloads on one). */
function toBankSection() {
  const h = document.getElementById("inv-pay-h");
  if (!h) return;
  h.scrollIntoView({
    block: "start",
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
  });
  h.focus({ preventScroll: true });
}
