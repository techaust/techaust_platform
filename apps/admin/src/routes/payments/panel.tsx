// The invoice's Payments panel (07-ZH line 1; ADM-PAY-06, ADM-INV-02, -09, -16, -17; Q60): the ledger of one document. Its figures (total, paid, TDS, credited,
// balance and what was paid above it) stand as a ledger's column, the balance last on a hairline; then the entries on it, the entries waiting for the Owner's
// check, and the actions the role has: Record payment, Record TDS (rupee tax invoices and debit notes of clients in India, L8), Use credit and Move excess to
// credit (Owner, fresh code). An export invoice adds its realisation dates, the bank's extensions and "Bank extended the date" (line 14, Owner). A proforma
// shows only the entries waiting for it and "Confirm by issuing the tax invoice" (line 12, L5), which opens the advance dialog with the payment.
// Figures come from GET /invoices/:id/payments and are formatted by core; nothing is added up here. M6.3: a USD document's card payments (07-ZM S13 to S15):
// the "Card payments" slip in place of the Payment link, Stripe's rows with their INR facts, and each one's proof slot ("Proof awaited", "Attach proof").
import { PAYABLE_TYPES } from "@techaust/core/ledger";
import type { Role } from "@techaust/core/permissions";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import {
  type GatewayPaymentRow,
  type InvoicePaymentsPanel,
  paymentsApi,
  RequestError,
  sha256Hex,
  uploadPaymentDoc,
} from "../../api.ts";
import { DateField, useUnreadDates } from "../../components/date-field.tsx";
import { Modal, useRefusalFocus } from "../../components/dialog.tsx";
import { CurrencyMark, describedWith, FormField, FormNote } from "../../components/form.tsx";
import { Alert, Calendar, CreditCard, FileText, Plus, RotateCcw, Wallet } from "../../components/icons.tsx";
import { LazyPart, lazyNamed } from "../../components/lazy.tsx";
import { LoadFailed, useLoad } from "../../components/states.tsx";
import { useToast } from "../../components/toast.tsx";
import { Notice } from "../../components/ui.tsx";
import { allowed } from "../../lib/access.ts";
import { ZO_UI } from "../../lib/copy-zo.ts";
import {
  extensionLetterFailed,
  PANEL_STALE_LINE,
  PROFORMA_ONLINE_UNMATCHED,
  REFUND_A_PAYMENT,
} from "../../lib/copy-zw.ts";
import { dateError } from "../../lib/date-field.ts";
import {
  GW_UI,
  gatewayLine,
  gatewayName,
  itemReason,
  proformaOnlineOf,
  splitWaiting,
} from "../../lib/gateway.ts";
import { INVT_COPY } from "../../lib/invoice-types.ts";
import { INV_COPY } from "../../lib/invoices.ts";
import type { InvoiceView } from "../../lib/invoices-api.ts";
import { paymentHref } from "../../lib/payment-href.ts";
import {
  creditHeldLine,
  earlierMonthLine,
  earlierMonthOf,
  isStaleVersion,
  MODE_LABELS,
  moneyText,
  moveExcessLine,
  PAY_COPY,
  PAY_ERRORS,
  PAY_UI,
  payErrorText,
  plainAmount,
  todayIst,
  WAITS_REFUND_LINE,
} from "../../lib/payments.ts";
import type { PanelM65 } from "../../lib/refunds-api.ts";
import { bpToPercent, moneyFrom } from "../../lib/settings-form.ts";
import { withCode } from "../../lib/step-up.ts";
import {
  CardPayments,
  CardProof,
  cardable,
  DocReviewNotice,
  gatewayOf,
  LinkCard,
  linkable,
  OnlineMode,
  OnlineWaiting,
  PayPalPayments,
  useDocReview,
} from "./gateway-parts.tsx";
import { day, EarlierMonthWarning, FilePick, PaymentPill, useCodeSlot, useDialogState } from "./parts.tsx";
import { ReductionDialog, Reductions } from "./reductions.tsx";
import { PaCbNotice, Ra41Notice, ReceiptCell, RefundRows } from "./refund-parts.tsx";

// admin-10 b3 (NFR-3): the panel's big dialogs load when they are first opened
const ProofDialog = lazyNamed(() => import("./proof-form.tsx"), "ProofDialog");
const RecordPaymentDialog = lazyNamed(() => import("./record-dialog.tsx"), "RecordPaymentDialog");
const RefundDialog = lazyNamed(() => import("./refund-dialog.tsx"), "RefundDialog");

type Panel = InvoicePaymentsPanel & PanelM65;
type Dialog =
  | "record"
  | "tds"
  | "credit"
  | "excess"
  | "extend"
  | "refund"
  | "reduce"
  | { certificate: string }
  | { letter: string }
  | { proof: string }
  | null;

/** The types a payment goes on (core, re-check cleanup). */
const PAYABLE: readonly string[] = PAYABLE_TYPES;
/** 07-V §5's title (approved), kept here so the panel doesn't load the reports' words. */
const REALISATION_TITLE = "Export realisation";

export { paymentHref };

/** The panel, for an issued tax invoice, export invoice or debit note (and a proforma's waiting entries). Reloads the invoice after every change. */
export function PaymentsPanel(props: {
  view: InvoiceView;
  role: Role;
  onChanged: () => void;
  /** A proforma: the Owner confirms a waiting entry through the advance dialog (L5); an online one carries its gateway row (M6.2). */
  onConfirmByAdvance?:
    | ((payment: Panel["pending"][number], online: GatewayPaymentRow | undefined) => void)
    | undefined;
  /** M6.5 (Q1 A): opens the invoice's credit-note dialog, from the refund dialog's "This refund needs a credit note first". */
  onCreditNote?: (() => void) | undefined;
}) {
  const v = props.view;
  // admin-10 D4: a change to the invoice reads the panel again quietly, so an open dialog stays open and gets the new version (keyed on the invoice's id; a
  // new `updatedAt` reloads in place instead of unmounting the panel through its loading state).
  const panel = useLoad(() => paymentsApi.invoicePanel(v.id), v.id);
  const seenVersion = useRef(v.updatedAt);
  const reloadPanel = panel.reload;
  useEffect(() => {
    if (seenVersion.current === v.updatedAt) return;
    seenVersion.current = v.updatedAt;
    reloadPanel(true);
  }, [v.updatedAt, reloadPanel]);
  if (panel.state === "loading")
    return (
      <section className="lead-panel pay-panel" aria-labelledby="pay-h" aria-busy="true">
        <h2 id="pay-h" className="lead-panel__title">
          {PAY_COPY.heading}
        </h2>
        <div className="pay-panel__loading" aria-hidden="true">
          <span className="skeleton" style={{ width: "40%" }} />
          <span className="skeleton skeleton--figure" style={{ width: "60%" }} />
          <span className="skeleton" style={{ width: "85%" }} />
        </div>
      </section>
    );
  // admin-10 D17: a 404 (the invoice has no panel for this role or type) draws nothing, never an empty "Payments" heading; any other failure is the shared
  // failed state (it says "offline" only when the request got no answer).
  if (panel.state === "failed")
    return panel.error instanceof RequestError && panel.error.status === 404 ? null : (
      <section className="lead-panel pay-panel" aria-labelledby="pay-h">
        <h2 id="pay-h" className="lead-panel__title">
          {PAY_COPY.heading}
        </h2>
        <LoadFailed error={panel.error} onRetry={() => panel.reload()} headingLevel={3} />
      </section>
    );
  const p = panel.data;
  return v.type === "proforma" ? (
    <ProformaPayments
      view={v}
      panel={p}
      role={props.role}
      onConfirm={props.onConfirmByAdvance}
      onChanged={() => {
        panel.reload(true);
        props.onChanged();
      }}
    />
  ) : (
    <LedgerPanel
      view={v}
      panel={p}
      role={props.role}
      onCreditNote={props.onCreditNote}
      onChanged={() => {
        panel.reload(true);
        props.onChanged();
      }}
    />
  );
}

function LedgerPanel(props: {
  view: InvoiceView;
  panel: Panel;
  role: Role;
  onChanged: () => void;
  onCreditNote?: (() => void) | undefined;
}) {
  const { view: v, panel: p, role } = props;
  const [dialog, setDialog] = useDialogState<NonNullable<Dialog>>("pay-h");
  const [reduced, setReduced] = useState(0);
  const toast = useToast();
  const live = v.status !== "void" && !v.client.anonymised && PAYABLE.includes(v.type);
  const canRecord = live && allowed(role, "payments.record") && p.balanceMinor > 0;
  const tdsOk =
    canRecord &&
    v.currency === "INR" &&
    (v.type === "tax_invoice" || v.type === "debit_note") &&
    v.client.country === "IN" &&
    v.client.gstStatus !== "overseas";
  const credit = p.credits.find((c) => c.currency === p.currency)?.creditMinor ?? 0;
  const canCredit = live && allowed(role, "payments.applyCredit") && credit > 0 && p.balanceMinor > 0;
  // Code review finding 1: only what the confirmed payments can give back; the TDS part of an excess stays as refund due.
  const canMove = live && allowed(role, "payments.applyCredit") && p.releasableMinor > 0;
  const canCert = allowed(role, "payments.attachProof") && !v.client.anonymised;
  const done = (text: string, tone: "success" | "error" = "success") => {
    setDialog(null);
    toast(tone, text);
    props.onChanged();
  };
  const cur = p.currency;
  // Visual review (low): one `from` object per invoice and balance, so the dialog's open invoices aren't read again on every render.
  const from = useMemo(
    () => ({ id: v.id, number: v.number, type: v.type, balanceMinor: p.balanceMinor, currency: v.currency }),
    [v.id, v.number, v.type, v.currency, p.balanceMinor],
  );
  const client = useMemo(
    () => ({ id: v.client.id, name: v.client.name, currency: v.currency }),
    [v.client.id, v.client.name, v.currency],
  );
  // M6.2: what came in online and still waits for the Owner (a mismatch, a document no longer payable), and this document's open review items.
  const reviewCount = p.gateway?.openReviewCount ?? 0;
  const review = useDocReview(v.id, reviewCount);
  // admin-10 D2: a no-request online payment is listed once, under "Paid online", never also under "To check"
  const waiting = splitWaiting(p.pending, p.gateway?.payments ?? []);
  const onlineWaiting = waiting.online;
  // M6.5 (G1, Q1 A): the payments a refund may come from: the confirmed money-received entries on this invoice, each with what it can give back from credit
  // and what it holds here (the dialog asks for the credit note first when the invoice's excess can't cover it).
  const refundable = p.payments
    .filter((r) => r.kind === "payment" && r.status === "confirmed")
    .map((r) => ({
      id: r.paymentId,
      receivedOn: r.receivedOn,
      currency: r.currency,
      freeMinor: p.receipts?.[r.paymentId]?.freeMinor ?? 0,
      holdingMinor: r.heldMinor,
      // Review P2-4: the payment's own gateway from the server, never this document's checkouts (a gateway payment that reached it another way).
      provider: r.provider,
      status: r.status,
      amountMinor: r.amountMinor,
    }));
  const canRefund =
    !v.client.anonymised &&
    allowed(role, "refunds.issue") &&
    p.receipts !== undefined &&
    refundable.length > 0;
  return (
    <section className="lead-panel pay-panel" aria-labelledby="pay-h">
      <div className="lead-panel__head">
        <h2 id="pay-h" className="lead-panel__title" tabIndex={-1}>
          {PAY_COPY.heading}
        </h2>
        {(canRecord || tdsOk || canRefund) && (
          <div className="pay-panel__actions">
            {/* admin-10 M4 (07-ZW S30): the refund of one of this invoice's payments sits with the payments' own actions, named for what it refunds
                (in the credit box it read as a refund of the credit) */}
            {canRefund && (
              <button type="button" className="btn btn--secondary" onClick={() => setDialog("refund")}>
                <RotateCcw size={20} />
                {REFUND_A_PAYMENT}
              </button>
            )}
            {tdsOk && (
              <button type="button" className="btn btn--secondary" onClick={() => setDialog("tds")}>
                {PAY_UI.recordTds}
              </button>
            )}
            {canRecord && (
              <button type="button" className="btn btn--primary" onClick={() => setDialog("record")}>
                <Plus size={20} />
                {PAY_COPY.recordTitle}
              </button>
            )}
          </div>
        )}
      </div>

      <dl className="pay-figures">
        <div className="pay-figures__row">
          <dt>{INV_COPY.colTotal}</dt>
          <dd>{moneyText(p.totalMinor, cur)}</dd>
        </div>
        <div className="pay-figures__row">
          <dt>{PAY_COPY.paid}</dt>
          <dd>{moneyText(p.paidMinor, cur)}</dd>
        </div>
        {(p.tdsMinor > 0 || cur === "INR") && (
          <div className="pay-figures__row">
            <dt>{PAY_COPY.tds}</dt>
            <dd>{moneyText(p.tdsMinor, cur)}</dd>
          </div>
        )}
        <div className="pay-figures__row">
          <dt>{PAY_COPY.credited}</dt>
          <dd>{moneyText(p.creditedMinor, cur)}</dd>
        </div>
        <div className="pay-figures__row pay-figures__total">
          <dt>{PAY_COPY.balance}</dt>
          <dd>{moneyText(p.balanceMinor, cur)}</dd>
        </div>
        {p.excessMinor > 0 && (
          <div className="pay-figures__row pay-figures__excess">
            <dt>{PAY_COPY.excess}</dt>
            <dd>{moneyText(p.excessMinor, cur)}</dd>
          </div>
        )}
      </dl>

      <PaCbNotice paCb={p.paCb} />
      {/* Review part 1, finding 3 (RA-41): credit here that may be an advance. */}
      <Ra41Notice receipts={p.receipts} />

      {(canCredit || canMove || credit > 0) && (
        <div className="pay-credit">
          {credit > 0 && (
            <p className="pay-credit__held">
              <Wallet size={16} />
              <span>{creditHeldLine(moneyText(credit, cur))}</span>
            </p>
          )}
          <div className="pay-credit__actions">
            {canCredit && (
              <button type="button" className="btn btn--secondary" onClick={() => setDialog("credit")}>
                {PAY_COPY.useCredit}
              </button>
            )}
            {canMove && (
              <button type="button" className="btn btn--secondary" onClick={() => setDialog("excess")}>
                {PAY_UI.moveExcess}
              </button>
            )}
          </div>
        </div>
      )}

      <DocReviewNotice items={review.items} count={reviewCount} />
      <LinkCard view={v} panel={p} role={role} onChanged={props.onChanged} />
      <CardPayments view={v} panel={p} />
      <PayPalPayments view={v} panel={p} role={role} onChanged={props.onChanged} />

      <Entries
        panel={p}
        role={role}
        canCert={canCert}
        onCertificate={(id) => setDialog({ certificate: id })}
        onProof={(id) => setDialog({ proof: id })}
      />
      {/* M6.5 (G1, L45): the refunds of this invoice's payments, each with its state (whatever became of its review item) */}
      {p.refunds && p.refunds.length > 0 && (
        <div className="rf-block">
          <h3 className="pay-sub">{ZO_UI.refundsHeading}</h3>
          <RefundRows
            rows={p.refunds}
            role={role}
            caption={ZO_UI.refundsHeading}
            onChanged={(t) => {
              toast("success", t);
              props.onChanged();
            }}
          />
        </div>
      )}
      {waiting.staff.length > 0 && <Waiting rows={waiting.staff} role={role} />}
      <OnlineWaiting rows={onlineWaiting} currency={p.currency} />
      {p.realisation && (
        <Realisation
          realisation={p.realisation}
          canExtend={allowed(role, "realisation.extend") && live}
          onExtend={() => setDialog("extend")}
          onLetter={(extensionId) => setDialog({ letter: extensionId })}
          reductions={
            <Reductions
              documentId={v.id}
              stage={p.realisation.stage}
              canAdd={allowed(role, "realisation.reduce") && !v.client.anonymised}
              onAdd={() => setDialog("reduce")}
              // Review part 2, P2-6: recording a reduction doesn't move the invoice's `updated_at`, so its own count reloads the list
              refreshKey={`${v.updatedAt}:${reduced}`}
            />
          }
        />
      )}
      {dialog === "refund" && (
        <LazyPart fallback={null}>
          <RefundDialog
            mode="refund"
            payments={refundable}
            document={{
              id: v.id,
              number: v.number,
              type: v.type,
              updatedAt: p.updatedAt,
              excessMinor: p.excessMinor,
            }}
            clientOverseas={v.client.gstStatus === "overseas"}
            onCreditNote={props.onCreditNote}
            onClose={() => setDialog(null)}
            onDone={(t) => done(t)}
          />
        </LazyPart>
      )}
      {dialog === "reduce" && (
        <ReductionDialog
          documentId={v.id}
          currency={v.currency}
          onClose={() => setDialog(null)}
          onDone={() => {
            setReduced((n) => n + 1);
            done(ZO_UI.reductionSaved);
          }}
        />
      )}

      {(dialog === "record" || dialog === "tds") && (
        <LazyPart fallback={null}>
          <RecordPaymentDialog
            open
            kind={dialog === "tds" ? "tds" : "payment"}
            role={role}
            client={client}
            from={from}
            onClose={() => setDialog(null)}
            onDone={() => {
              setDialog(null);
              props.onChanged();
            }}
          />
        </LazyPart>
      )}
      {dialog === "credit" && (
        <CreditDialog
          clientId={v.client.id}
          issueDate={v.issueDate}
          panel={p}
          credit={credit}
          onClose={() => setDialog(null)}
          onStale={props.onChanged}
          onDone={(warning) => done(warning ? `${PAY_UI.creditUsed} ${warning}` : PAY_UI.creditUsed)}
        />
      )}
      {dialog === "excess" && (
        <ExcessDialog
          panel={p}
          onClose={() => setDialog(null)}
          onStale={props.onChanged}
          onDone={() => done(PAY_UI.excessMoved)}
        />
      )}
      {dialog === "extend" && p.realisation && (
        <ExtendDialog
          documentId={v.id}
          femaDue={p.realisation.femaDue}
          onClose={() => setDialog(null)}
          onDone={(t, tone) => done(t, tone)}
        />
      )}
      {dialog && typeof dialog === "object" && "letter" in dialog && (
        <LetterDialog
          documentId={v.id}
          extensionId={dialog.letter}
          onClose={() => setDialog(null)}
          onDone={() => done(PAY_UI.letterSaved)}
        />
      )}
      {dialog && typeof dialog === "object" && "proof" in dialog && (
        <LazyPart fallback={null}>
          <ProofDialog
            payment={{
              id: dialog.proof,
              currency: p.currency,
              provider: gatewayOf(p, dialog.proof)?.provider ?? "stripe",
            }}
            onClose={() => setDialog(null)}
            onDone={(t) => done(t)}
          />
        </LazyPart>
      )}
      {dialog && typeof dialog === "object" && "certificate" in dialog && (
        <CertificateDialog
          paymentId={dialog.certificate}
          onClose={() => setDialog(null)}
          onDone={() => done(PAY_UI.certificateSaved)}
        />
      )}
    </section>
  );
}

type Entry = Panel["payments"][number];

/**
 * What an entry's reference is (review finding 13, re-check medium 1): a bank payment's UTR, a Razorpay payment's own id (as Razorpay writes it, not the
 * ledger's normalised reference), a TDS entry's Form 16A number. Each row carries its own label, so the cards below md never borrow the column's.
 */
export function referenceLabel(panel: Panel, r: Entry): string {
  if (r.kind === "tds") return PAY_COPY.tdsCertificate;
  return gatewayOf(panel, r.paymentId) ? GW_UI.paymentId : PAY_COPY.reference;
}

/** The reference column's heading: "Payment ID" only when every entry came through Razorpay (no bank payment, no TDS); else the UTR heading. */
export function referenceHeading(panel: Panel): string {
  const rows = panel.payments;
  return rows.length > 0 && rows.every((r) => referenceLabel(panel, r) === GW_UI.paymentId)
    ? GW_UI.paymentId
    : PAY_COPY.reference;
}

/** The confirmed entries on this invoice, as ledger lines (a table; cards below md through the same markup). */
function Entries(props: {
  panel: Panel;
  role: Role;
  canCert: boolean;
  onCertificate: (paymentId: string) => void;
  /** M6.3: attach the proof of a Stripe payment (S15). */
  onProof: (paymentId: string) => void;
}) {
  const rows = props.panel.payments;
  if (rows.length === 0)
    return (
      <p className="panel-empty pay-panel__empty">
        <Wallet size={20} />
        <span>{PAY_UI.noneOnInvoice}</span>
      </p>
    );
  const refHead = referenceHeading(props.panel);
  return (
    <table className="pay-lines">
      <caption className="visually-hidden">{PAY_COPY.heading}</caption>
      <thead>
        <tr>
          <th scope="col">{PAY_COPY.dateReceived}</th>
          <th scope="col">{PAY_COPY.mode}</th>
          <th scope="col">{refHead}</th>
          <th scope="col" className="num">
            {PAY_UI.colAmount}
          </th>
          <th scope="col">{PAY_UI.colStatus}</th>
          <th scope="col">{PAY_COPY.proof}</th>
          {props.panel.receipts !== undefined && <th scope="col">{ZO_UI.receipt}</th>}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const online = gatewayOf(props.panel, r.paymentId);
          const refLabel = referenceLabel(props.panel, r);
          // At table width a value the column heading doesn't name names itself; the cards below md show the row's own label instead (payments.css).
          const ownLabel =
            refLabel === refHead ? null : (
              <span className="pay-lines__meta pay-lines__ref-label">{refLabel}</span>
            );
          return (
            <tr key={r.paymentId}>
              <th scope="row" className="tnum">
                <Link to={paymentHref(r.paymentId)} className="pay-row__link">
                  {day(r.receivedOn)}
                </Link>
              </th>
              <td data-label={PAY_COPY.mode}>
                {online ? (
                  <OnlineMode row={online} />
                ) : r.kind === "tds" ? (
                  <span className="pay-tds">
                    <span>{PAY_UI.kindTds}</span>
                    {r.tds?.section && (
                      <span className="pay-lines__meta">
                        {r.tds.section}
                        {r.tds.rateBp !== null ? ` · ${bpToPercent(r.tds.rateBp)}\u00a0%` : ""}
                      </span>
                    )}
                  </span>
                ) : r.mode ? (
                  MODE_LABELS[r.mode]
                ) : (
                  ""
                )}
              </td>
              <td data-label={refLabel}>
                {ownLabel}
                {r.kind === "tds" ? (
                  r.tds?.certificateAwaited ? (
                    <span className="pay-await">
                      <span className="pay-badge">
                        <Calendar size={16} />
                        {PAY_COPY.certificateAwaited}
                      </span>
                      {props.canCert && (
                        <button
                          type="button"
                          className="btn btn--text"
                          onClick={() => props.onCertificate(r.paymentId)}
                        >
                          {PAY_UI.addCertificate}
                        </button>
                      )}
                    </span>
                  ) : (
                    <span className="docno">{r.tds?.certificateNo}</span>
                  )
                ) : (
                  // review 2 finding 2: a gateway's id keeps one line at table width (payments.css); a typed bank reference wraps as before
                  <span className={online?.providerPaymentId ? "docno pay-lines__gateway-id" : "docno break"}>
                    {online?.providerPaymentId ?? r.reference}
                  </span>
                )}
              </td>
              <td className="num tnum" data-label={PAY_UI.colAmount}>
                {moneyText(r.heldMinor, r.currency)}
                {r.heldMinor !== r.amountMinor && (
                  <span className="pay-lines__meta">{`${PAY_UI.colAmount} ${moneyText(r.amountMinor, r.currency)}`}</span>
                )}
              </td>
              <td data-label={PAY_UI.colStatus}>
                <PaymentPill status={r.status} />
              </td>
              <td data-label={PAY_COPY.proof}>
                {online?.provider === "stripe" || online?.provider === "paypal" ? (
                  // M6.3 (L11, S15): a card payment's proof is Stripe's payment advice or the bank's e-FIRA, attached here. M6.4: a PayPal payment's too, and
                  // either may be proved by a remittance advice instead (Step 0.2 item 6)
                  <CardProof
                    paymentId={r.paymentId}
                    hasProof={r.hasProof}
                    onAdvice={online.onAdvice === true}
                    canAttach={
                      props.canCert && (r.status === "confirmed" || r.status === "pending_verification")
                    }
                    onAttach={props.onProof}
                  />
                ) : online ? (
                  // M6.2: the gateway's own record is the proof of an online payment; nothing to attach (its name, never a hard-coded one: M6.3 staging fix)
                  <span className="pay-lines__meta pay-lines__nowrap">{gatewayName(online.provider)}</span>
                ) : r.hasProof ? (
                  <a href={paymentsApi.proofHref(r.paymentId)} className="pay-proof-link">
                    <FileText size={16} />
                    {PAY_UI.openProof}
                  </a>
                ) : (
                  <span className="pay-lines__meta pay-lines__nowrap">{PAY_UI.noProof}</span>
                )}
              </td>
              {/* M6.5 (G1, S1–S4): the entry's receipt; a TDS entry gets none */}
              {props.panel.receipts !== undefined && (
                <td data-label={ZO_UI.receipt}>
                  {r.kind === "tds" ? (
                    <span className="pay-lines__meta pay-lines__nowrap">{"–"}</span>
                  ) : (
                    <ReceiptCell
                      receipt={props.panel.receipts[r.paymentId]}
                      role={props.role}
                      status={r.status}
                    />
                  )}
                </td>
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** The entries Staff recorded against this document, waiting for the Owner's check (line 3): the Owner opens each on Payments. */
function Waiting({ rows, role }: { rows: Panel["pending"]; role: Role }) {
  const owner = allowed(role, "payments.verify");
  return (
    <div className="pay-waiting">
      <h3 className="pay-sub">{PAY_COPY.toCheck}</h3>
      <ul className="pay-waiting__list">
        {rows.map((w) => (
          <li key={w.paymentId} className="pay-waiting__row">
            <span className="pay-waiting__what">
              <Link to={paymentHref(w.paymentId)} className="tnum pay-row__link">
                {day(w.receivedOn)}
              </Link>
              <span className="pay-lines__meta">
                {[w.mode ? MODE_LABELS[w.mode] : PAY_UI.kindTds, w.reference].filter(Boolean).join(" · ")}
              </span>
            </span>
            <span className="tnum pay-waiting__amount">{moneyText(w.askedMinor, w.currency)}</span>
            <PaymentPill status="pending_verification" />
            {owner && (
              <Link to={paymentHref(w.paymentId)} className="btn btn--secondary pay-waiting__go">
                {PAY_COPY.confirm}
                <span className="visually-hidden">{` ${day(w.receivedOn)} ${moneyText(w.askedMinor, w.currency)}`}</span>
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * A proforma's waiting entries (line 12): the Owner confirms one by issuing the tax invoice for the payment received. M6.2: an online payment shows "Paid online,
 * tax invoice to follow" with S18's line while the automatic issue runs (L6); if that was blocked, S20's reason stands above as the banner, and "Confirm by
 * issuing the tax invoice" opens the advance dialog with its Razorpay reference (read-only). The Payment link card follows.
 */
function ProformaPayments(props: {
  view: InvoiceView;
  panel: Panel;
  role: Role;
  onConfirm?:
    | ((payment: Panel["pending"][number], online: GatewayPaymentRow | undefined) => void)
    | undefined;
  onChanged: () => void;
}) {
  const p = props.panel;
  const reviewCount = p.gateway?.openReviewCount ?? 0;
  const review = useDocReview(p.documentId, reviewCount);
  const blocked = review.items.filter((i) => i.kind === "advance_blocked");
  const others = review.items.filter((i) => i.kind !== "advance_blocked");
  const hasLink =
    (p.gateway?.links.length ?? 0) > 0 ||
    (p.gateway !== undefined && (linkable(props.view, props.role) || cardable(props.view)));
  if (p.pending.length === 0 && !hasLink && reviewCount === 0) return null;
  const owner = allowed(props.role, "invoices.advance") && props.onConfirm !== undefined;
  return (
    <section className="lead-panel pay-panel" aria-labelledby="pay-h">
      <h2 id="pay-h" className="lead-panel__title">
        {p.pending.length > 0 ? PAY_COPY.toCheck : PAY_COPY.heading}
      </h2>
      {/* review M3: the lede says how a waiting payment is confirmed, so only while one can be (money above the balance can't) */}
      {p.pending.some((w) => w.waitsRefund !== true) && (
        <p className="pay-panel__lede">{PAY_COPY.proformaLine}</p>
      )}
      {blocked.map((b) => (
        <div key={b.id} className="pay-blocked" role="note">
          <Alert size={20} />
          <p>{itemReason(b)}</p>
        </div>
      ))}
      {others.length > 0 && <DocReviewNotice items={others} count={others.length} />}
      {p.pending.length > 0 && (
        <ul className="pay-waiting__list">
          {p.pending.map((w) => {
            const online = gatewayOf(p, w.paymentId);
            // admin-10 D3: "tax invoice to follow" only for a payment that came with its request and has nothing open in Needs review; a mismatch says it
            // waits for the Owner's check (07-ZW S5) with a primary Confirm. `blocked` keeps its banner (advance_blocked's reason).
            const state = online ? proformaOnlineOf(online, review.items) : null;
            const isBlocked = state === "blocked";
            const unmatched = state === "unmatched";
            // early check item 4: matched, but another item is open for it: "Paid online" with that item's reason
            const inReview = state === "in_review";
            const reasons = inReview ? review.items.filter((i) => i.payment_id === w.paymentId) : [];
            // M6.3 staging fixes, review M3: money above the proforma's balance can't be confirmed by issuing (the advance would refuse it), so no action
            // is offered; an online payment waits for a refund and its line stands where the action would; a Staff entry is rejected on its own page
            const over = w.waitsRefund === true;
            const refund = over && online !== undefined;
            return (
              <li key={w.paymentId} className="pay-waiting__row pay-waiting__row--proforma">
                <span className="pay-waiting__what">
                  <Link to={paymentHref(w.paymentId)} className="tnum pay-row__link">
                    {day(w.receivedOn)}
                  </Link>
                  {online ? (
                    <>
                      <span className="pay-online__what">
                        <CreditCard size={16} />
                        {refund || inReview
                          ? GW_UI.paidOnline
                          : unmatched
                            ? PROFORMA_ONLINE_UNMATCHED.label
                            : GW_UI.proformaToFollow}
                      </span>
                      <span className="pay-lines__meta break">
                        {gatewayLine(online.provider, online.mode, online.providerPaymentId)}
                      </span>
                      {!refund && unmatched && (
                        <span className="pay-lines__meta">{PROFORMA_ONLINE_UNMATCHED.line}</span>
                      )}
                      {!refund &&
                        reasons.map((i) => (
                          <span key={i.id} className="pay-lines__meta">
                            {itemReason(i)}
                          </span>
                        ))}
                      {/* M6.3 (Q1 A): a card payment's tax invoice is never issued automatically: the Owner issues it with the day's rate (M6.4: PayPal's too) */}
                      {state === "to_follow" &&
                        !refund &&
                        online.provider !== "stripe" &&
                        online.provider !== "paypal" && (
                          <span className="pay-lines__meta">{GW_UI.issuingNow}</span>
                        )}
                    </>
                  ) : (
                    <span className="pay-lines__meta">
                      {[w.mode ? MODE_LABELS[w.mode] : "", w.reference].filter(Boolean).join(" · ")}
                    </span>
                  )}
                </span>
                <span className="tnum pay-waiting__amount">{moneyText(w.amountMinor, w.currency)}</span>
                {(!online || isBlocked || unmatched || inReview || refund) && (
                  <PaymentPill status="pending_verification" />
                )}
                {refund ? (
                  <span className="pay-lines__meta pay-waiting__refund">{WAITS_REFUND_LINE}</span>
                ) : (
                  owner &&
                  !over && (
                    <button
                      type="button"
                      className={`btn ${state === "to_follow" ? "btn--secondary" : "btn--primary"} pay-waiting__go`}
                      onClick={() => props.onConfirm?.(w, online)}
                    >
                      {PAY_UI.confirmByIssuing}
                    </button>
                  )
                )}
              </li>
            );
          })}
        </ul>
      )}
      <LinkCard view={props.view} panel={p} role={props.role} onChanged={props.onChanged} />
      <CardPayments view={props.view} panel={p} />
      <PayPalPayments view={props.view} panel={p} role={props.role} onChanged={props.onChanged} />
    </section>
  );
}

/** An export invoice's realisation (Q60): the FEMA and GST dates as the scan works them out, the bank's extensions, and the Owner's action. */
function Realisation(props: {
  realisation: NonNullable<Panel["realisation"]>;
  canExtend: boolean;
  onExtend: () => void;
  onLetter: (extensionId: string) => void;
  /** M6.5 (RB-43): the bank's FEMA reductions under the dates. */
  reductions?: ReactNode;
}) {
  const r = props.realisation;
  return (
    <div className="pay-real">
      <div className="pay-real__head">
        {/* 07-V §5's report title names the block (approved); the dates under it are line 41's */}
        <h3 className="pay-sub">{REALISATION_TITLE}</h3>
        {props.canExtend && (
          <button type="button" className="btn btn--secondary" onClick={props.onExtend}>
            <Calendar size={20} />
            {PAY_COPY.extend}
          </button>
        )}
      </div>
      <dl className="inv-facts pay-real__dates">
        <div>
          <dt>{PAY_UI.femaDate}</dt>
          <dd className="tnum">{day(r.femaDue)}</dd>
        </div>
        <div>
          <dt>{PAY_UI.gstDate}</dt>
          <dd className="tnum">{day(r.gstDue)}</dd>
        </div>
      </dl>
      {r.extensions.length > 0 && (
        <div className="pay-real__ext">
          <h4 className="pay-real__ext-h">{PAY_UI.extensions}</h4>
          <ul className="pay-real__list">
            {r.extensions.map((x) => (
              <li key={x.id}>
                <span>{PAY_UI.extensionRow(day(x.extendedTo), x.bankRef)}</span>
                {x.hasLetter || !props.canExtend ? (
                  <span className="pay-lines__meta">
                    {x.hasLetter ? PAY_COPY.bankLetter : PAY_UI.noLetter}
                  </span>
                ) : (
                  // Visual review finding 9: a letter that came after the extension was saved is attached here (line 48).
                  <span className="pay-real__letter">
                    <span className="pay-lines__meta">{PAY_UI.noLetter}</span>
                    <button type="button" className="btn btn--text" onClick={() => props.onLetter(x.id)}>
                      {PAY_UI.attachLetter}
                      <span className="visually-hidden">{` ${PAY_UI.extensionRow(day(x.extendedTo), x.bankRef)}`}</span>
                    </button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {props.reductions}
    </div>
  );
}

// ---- the dialogs ----------------------------------------------------------------------------------------------------------------------------------------

function AmountDialog(props: {
  title: string;
  lede: string;
  label: string;
  initialMinor: number;
  maxMinor: number;
  currency: Panel["currency"];
  exceedsText: string;
  confirmLabel: string;
  onClose: () => void;
  /** admin-10 D4: a 409 `stale_version`: the panel reads itself again (the dialog stays open with the line, its next press carries the new version). */
  onStale: () => void;
  run: (amountMinor: number) => Promise<void>;
  extra?: ReactNode;
}) {
  const [text, setText] = useState(plainAmount(props.initialMinor, props.currency));
  const [error, setError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const code = useCodeSlot("pay-amount-code", true);
  const refusal = useRefusalFocus();
  async function submit() {
    const m = moneyFrom(text, props.currency);
    const e = !m.ok
      ? m.error
      : m.minor <= 0
        ? INVT_COPY.amountZero
        : m.minor > props.maxMinor
          ? props.exceedsText
          : null;
    setError(e);
    if (e || !m.ok) {
      document.getElementById("pay-amount-one")?.focus();
      return;
    }
    if (!code.ready()) return;
    setBusy(true);
    setFailure(null);
    try {
      await withCode(code.code, () => props.run(m.minor));
    } catch (err) {
      if (code.refused(err)) return;
      if (isStaleVersion(err)) {
        props.onStale();
        setFailure(PANEL_STALE_LINE); // 07-ZW S9: the panel has read itself again
      } else setFailure(payErrorText(err));
      refusal.show();
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open title={props.title} onClose={props.onClose} busy={busy}>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="dialog__body pay-form">
          <p>{props.lede}</p>
          {props.extra}
          <FormField id="pay-amount-one" label={props.label} error={error}>
            {(a) => (
              <div className="money-in">
                <CurrencyMark id={`${a.id}-cur`} symbol={props.currency === "INR" ? "₹" : "$"} />
                <input
                  {...a}
                  aria-describedby={describedWith(a["aria-describedby"], `${a.id}-cur`)}
                  inputMode="decimal"
                  autoComplete="off"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
              </div>
            )}
          </FormField>
        </div>
        {code.field}
        {failure && (
          <Notice tone="error" ref={refusal.ref}>
            {failure}
          </Notice>
        )}
        <div className="dialog__actions">
          <button type="button" className="btn btn--secondary" onClick={props.onClose} disabled={busy}>
            {INV_COPY.cancel}
          </button>
          <button type="submit" className="btn btn--primary" disabled={busy} aria-busy={busy || undefined}>
            {busy ? "Working…" : props.confirmLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/** "Use credit on this invoice" (line 10; Owner, fresh code): first in, first out from the client's credit; the RA-17 warning comes back with the result. */
function CreditDialog(props: {
  clientId: string;
  issueDate: string | null;
  panel: Panel;
  credit: number;
  onClose: () => void;
  onStale: () => void;
  onDone: (warning: string | null) => void;
}) {
  const p = props.panel;
  const most = Math.min(props.credit, p.balanceMinor);
  // Visual review finding 6: first in, first out, so the oldest source is always used first; its month against the invoice's warns before the submit.
  const sources = useLoad(() => paymentsApi.clientCredit(props.clientId), props.clientId);
  const oldest = sources.state === "ready" ? sources.data.sources[0]?.receivedOn : undefined;
  const month = earlierMonthOf(oldest, [props.issueDate]);
  return (
    <AmountDialog
      title={PAY_COPY.useCredit}
      lede={creditHeldLine(moneyText(props.credit, p.currency))}
      extra={<EarlierMonthWarning month={month} />}
      label={PAY_UI.amountToUse}
      initialMinor={most}
      maxMinor={most}
      currency={p.currency}
      exceedsText={props.credit < p.balanceMinor ? PAY_ERRORS.exceeds_credit : PAY_UI.allocMore}
      confirmLabel={PAY_COPY.useCredit}
      onClose={props.onClose}
      onStale={props.onStale}
      run={async (amountMinor) => {
        const r = await paymentsApi.applyCredit(props.clientId, {
          documentId: p.documentId,
          amountMinor,
          expectedUpdatedAt: p.updatedAt,
        });
        const w = r.warnings[0];
        props.onDone(w ? earlierMonthLine(w.month) : null);
      }}
    />
  );
}

/** "Move excess to credit" (line 11; Owner, fresh code): what was paid above what the invoice owes goes to the client's credit. */
function ExcessDialog(props: { panel: Panel; onClose: () => void; onStale: () => void; onDone: () => void }) {
  const p = props.panel;
  return (
    <AmountDialog
      title={PAY_UI.moveExcess}
      lede={moveExcessLine(moneyText(p.releasableMinor, p.currency))}
      label={PAY_UI.amountToMove}
      initialMinor={p.releasableMinor}
      maxMinor={p.releasableMinor}
      currency={p.currency}
      exceedsText={PAY_ERRORS.exceeds_excess}
      confirmLabel={PAY_UI.moveExcess}
      onClose={props.onClose}
      onStale={props.onStale}
      run={async (amountMinor) => {
        await paymentsApi.releaseExcess(p.documentId, { amountMinor, expectedUpdatedAt: p.updatedAt });
        props.onDone();
      }}
    />
  );
}

/** "Bank extended the date" (line 14; Owner): the new last date, the bank's reference and its letter (uploaded after the extension is saved). */
function ExtendDialog(props: {
  documentId: string;
  femaDue: string;
  onClose: () => void;
  onDone: (toast: string, tone?: "success" | "error") => void;
}) {
  const [date, setDate] = useState("");
  const [ref, setRef] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<{ date?: string; ref?: string }>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const dates = useUnreadDates<"date">();
  const refusal = useRefusalFocus();
  async function submit() {
    const dErr = dateError(dates.unread.date) ?? (date ? undefined : PAY_UI.newDateMissing);
    const e = { ...(dErr ? { date: dErr } : {}), ...(ref.trim() ? {} : { ref: PAY_UI.bankRefMissing }) };
    setErrors(e);
    if (e.date || e.ref) {
      document.getElementById(e.date ? "pay-ext-date" : "pay-ext-ref")?.focus();
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      const r = await paymentsApi.extendRealisation(props.documentId, {
        extendedTo: date,
        bankRef: ref.trim(),
      });
      // admin-10 D8: the extension saved but its letter didn't upload: an error, in 07-ZW S6's words (never a green "Extension saved." with the error inside)
      let letterFailed: string | null = null;
      if (file) {
        try {
          await uploadPaymentDoc(
            { letterOf: { documentId: props.documentId, extensionId: r.id } },
            file,
            await sha256Hex(file),
            () => {},
          );
        } catch (err) {
          letterFailed = payErrorText(err);
        }
      }
      if (letterFailed === null) props.onDone(PAY_UI.extensionSaved);
      else props.onDone(extensionLetterFailed(letterFailed), "error");
    } catch (err) {
      setFailure(payErrorText(err));
      refusal.show();
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open title={PAY_COPY.extend} onClose={props.onClose} busy={busy}>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="dialog__body pay-form">
          <FormNote />
          <p className="approval-line" data-state="pending">
            <Alert size={16} />
            <span>{PAY_COPY.extendHint}</span>
          </p>
          <dl className="inv-facts">
            <div>
              <dt>{PAY_UI.femaDate}</dt>
              <dd className="tnum">{day(props.femaDue)}</dd>
            </div>
          </dl>
          <FormField id="pay-ext-date" label={PAY_COPY.newLastDate} error={errors.date}>
            {(a) => (
              <DateField {...a} {...dates.bind("date")} value={date} min={props.femaDue} onChange={setDate} />
            )}
          </FormField>
          <FormField id="pay-ext-ref" label={PAY_COPY.bankRef} error={errors.ref}>
            {(a) => (
              <input
                {...a}
                maxLength={64}
                autoComplete="off"
                spellCheck={false}
                value={ref}
                onChange={(e) => setRef(e.target.value)}
              />
            )}
          </FormField>
          <FilePick id="pay-ext-letter" label={PAY_COPY.bankLetter} file={file} onFile={setFile} optional />
        </div>
        {failure && (
          <Notice tone="error" ref={refusal.ref}>
            {failure}
          </Notice>
        )}
        <div className="dialog__actions">
          <button type="button" className="btn btn--secondary" onClick={props.onClose} disabled={busy}>
            {INV_COPY.cancel}
          </button>
          <button type="submit" className="btn btn--primary" disabled={busy} aria-busy={busy || undefined}>
            {busy ? "Working…" : PAY_COPY.extend}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/** "Attach the bank's letter" (line 48; Owner): the letter of an extension saved without one, through the extension's upload route (set once). */
function LetterDialog(props: {
  documentId: string;
  extensionId: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const refusal = useRefusalFocus();
  async function submit() {
    if (!file) {
      setError(PAY_UI.letterMissing);
      document.getElementById("pay-letter-file")?.focus();
      return;
    }
    setError(null);
    setBusy(true);
    setFailure(null);
    try {
      await uploadPaymentDoc(
        { letterOf: { documentId: props.documentId, extensionId: props.extensionId } },
        file,
        await sha256Hex(file),
        () => {},
      );
      props.onDone();
    } catch (err) {
      setFailure(payErrorText(err));
      refusal.show();
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open title={PAY_UI.attachLetter} onClose={props.onClose} busy={busy}>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="dialog__body pay-form">
          <FilePick
            id="pay-letter-file"
            label={PAY_COPY.bankLetter}
            file={file}
            onFile={setFile}
            error={error}
          />
        </div>
        {failure && (
          <Notice tone="error" ref={refusal.ref}>
            {failure}
          </Notice>
        )}
        <div className="dialog__actions">
          <button type="button" className="btn btn--secondary" onClick={props.onClose} disabled={busy}>
            {INV_COPY.cancel}
          </button>
          <button type="submit" className="btn btn--primary" disabled={busy} aria-busy={busy || undefined}>
            {busy ? "Working…" : PAY_UI.attachLetter}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/** "Add the TDS certificate": the Form 16A number and date, set once (L19). */
export function CertificateDialog(props: { paymentId: string; onClose: () => void; onDone: () => void }) {
  const [no, setNo] = useState("");
  const [on, setOn] = useState("");
  const [errors, setErrors] = useState<{ no?: string; on?: string }>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const dates = useUnreadDates<"on">();
  const refusal = useRefusalFocus();
  const today = todayIst();
  async function submit() {
    const onErr = dateError(dates.unread.on) ?? (on ? undefined : PAY_UI.certificateBoth);
    const e = { ...(no.trim() ? {} : { no: PAY_UI.certificateBoth }), ...(onErr ? { on: onErr } : {}) };
    setErrors(e);
    if (e.no || e.on) {
      document.getElementById(e.no ? "pay-cert-no1" : "pay-cert-on1")?.focus();
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      await paymentsApi.tdsCertificate(props.paymentId, no.trim(), on);
      props.onDone();
    } catch (err) {
      setFailure(payErrorText(err));
      refusal.show();
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open title={PAY_UI.certificateTitle} onClose={props.onClose} busy={busy}>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="dialog__body pay-form">
          <FormField id="pay-cert-no1" label={PAY_COPY.tdsCertificate} error={errors.no}>
            {(a) => (
              <input
                {...a}
                maxLength={40}
                autoComplete="off"
                spellCheck={false}
                value={no}
                onChange={(e) => setNo(e.target.value)}
              />
            )}
          </FormField>
          <FormField id="pay-cert-on1" label={PAY_UI.certificateOn} error={errors.on}>
            {(a) => <DateField {...a} {...dates.bind("on")} value={on} max={today} onChange={setOn} />}
          </FormField>
        </div>
        {failure && (
          <Notice tone="error" ref={refusal.ref}>
            {failure}
          </Notice>
        )}
        <div className="dialog__actions">
          <button type="button" className="btn btn--secondary" onClick={props.onClose} disabled={busy}>
            {INV_COPY.cancel}
          </button>
          <button type="submit" className="btn btn--primary" disabled={busy} aria-busy={busy || undefined}>
            {busy ? "Working…" : PAY_UI.addCertificate}
          </button>
        </div>
      </form>
    </Modal>
  );
}
