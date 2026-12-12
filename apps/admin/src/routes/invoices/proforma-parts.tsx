// The M5.2 and M6.1 proforma parts of the invoice read view (ADM-INV-08, ADM-PAY-01): a proforma's money with the Owner's "Issue tax invoice for
// payment received", and its waiting entries. Moved out of types-parts.tsx by admin-10 b3 (NFR-3): they load only for a proforma; nothing in them changed.
import type { Role } from "@techaust/core/permissions";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { paymentsApi, RequestError, stepUpActive } from "../../api.ts";
import { DateField, useUnreadDates } from "../../components/date-field.tsx";
import { Modal, useRefusalFocus } from "../../components/dialog.tsx";
import { CurrencyMark, describedWith, FormField } from "../../components/form.tsx";
import { Alert, Check, Receipt } from "../../components/icons.tsx";
import { LazyPart, lazyNamed } from "../../components/lazy.tsx";
import { useToast } from "../../components/toast.tsx";
import { CodeField, Notice, useFieldError } from "../../components/ui.tsx";
import { ZP_UI } from "../../lib/copy-zp.ts";
import { dateError } from "../../lib/date-field.ts";
import { moneyText } from "../../lib/format.ts";
import { advanceBlockerLine, gatewayLine } from "../../lib/gateway.ts";
import {
  type AdvanceErrors,
  advanceFocus,
  arrivedEarlierMonth,
  checkAdvance,
  checkFx,
  childLine,
  day,
  type FxForm,
  fxBody,
  fxFormOf,
  INVT_COPY,
  previousPeriodShown,
  proformaNoticeOf,
  rateDateFollows,
  splitAdvanceRefusal,
  warn25Line,
} from "../../lib/invoice-types.ts";
import { blockerLine, INV_COPY, invErrorText, issuedToast, typeLabel } from "../../lib/invoices.ts";
import { type InvoiceBlocker, type InvoiceView, invoicesApi } from "../../lib/invoices-api.ts";
import { noticesApi } from "../../lib/m71-api.ts";
import { PAY_COPY, PAY_UI, payErrorText, plainAmount } from "../../lib/payments.ts";
import { CODE_MISSING, isWrongCode, withCode } from "../../lib/step-up.ts";
import { BlockerList } from "./dialogs.tsx";
import { FxFields } from "./fx-parts.tsx";
import { invoiceHref } from "./parts.tsx";
import { focusField, StatutoryBand, todayIso } from "./types-parts.tsx";

// admin-10 b3 (NFR-3): the ledger panel loads with its own loading rows, as its data does.
const PaymentsPanel = lazyNamed(() => import("../payments/panel.tsx"), "PaymentsPanel");

// ---- the proforma (read) ----------------------------------------------------------------------------------------------------------------------------

/** An issued proforma: its notice, what has come in and what is left, the tax invoices issued from it, the 25-day warning, and the Owner's action. */
export function ProformaPanel(props: { view: InvoiceView; onIssued: () => void; role?: Role | undefined }) {
  const v = props.view;
  const p = v.proforma;
  const [open, setOpen] = useState(false);
  // M6.1 (L5, 07-ZH line 12): the waiting entry the Owner confirms by issuing the tax invoice for it.
  const [prefill, setPrefill] = useState<AdvancePrefill | null>(null);
  // M7.1 (L25): opened from a client's "I've paid" notice (`?fromNotice=<id>`, the Notices tab's Owner action): the dialog starts with the notice's amount,
  // day and reference (all editable: a notice is the client's word, the bank is the record), and once the invoice is issued the notice is dismissed with S7.
  const [params, setParams] = useSearchParams();
  const fromNotice = params.get("fromNotice");
  const [noticeStart, setNoticeStart] = useState<AdvanceStart | null>(null);
  const toast = useToast();
  const canAdvance = p?.canAdvance === true && p.advanceSupplyChanged !== true;
  useEffect(() => {
    if (!fromNotice || !canAdvance) return;
    let live = true;
    paymentsApi.invoicePanel(v.id).then(
      (panel) => {
        const n = (panel.notices ?? []).find((x) => x.id === fromNotice);
        if (!live || !n) return;
        setNoticeStart({
          noticeId: n.id,
          amountMinor: n.amountMinor,
          receivedOn: n.paidOn,
          reference: n.reference,
        });
        setPrefill(null);
        setOpen(true);
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, [fromNotice, canAdvance, v.id]);
  const forgetNotice = () => {
    setNoticeStart(null);
    if (fromNotice)
      setParams(
        (q) => {
          const n = new URLSearchParams(q);
          n.delete("fromNotice");
          return n;
        },
        { replace: true },
      );
  };
  if (!p) return null;
  const late = p.warnAt !== null && Date.now() >= p.warnAt && v.number;
  // The client's GST details changed after the proforma (review 2, 6): the server would refuse, so the action is shown disabled with the reason.
  const supplyChanged = p.advanceSupplyChanged === true;
  const notice = proformaNoticeOf(v);
  // A void or withdrawn proforma with nothing of its own left to show has no panel (its banner above says what happened).
  if (v.status === "void" && !late && p.children.length === 0 && !p.canAdvance) return null;
  return (
    <section className="lead-panel inv-proforma" aria-labelledby="inv-pf-h">
      <div className="lead-panel__head">
        <h2 id="inv-pf-h" className="lead-panel__title">
          {typeLabel("proforma")}
        </h2>
        {p.canAdvance && (
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              setPrefill(null);
              setNoticeStart(null);
              setOpen(true);
            }}
            disabled={supplyChanged}
            aria-describedby={supplyChanged ? "inv-pf-supply" : undefined}
          >
            <Receipt size={20} />
            {INVT_COPY.advanceAction}
          </button>
        )}
      </div>
      {p.canAdvance && supplyChanged && (
        <p className="approval-line" data-state="pending" id="inv-pf-supply">
          <Alert size={16} />
          <span>{INVT_COPY.advanceSupplyChanged}</span>
        </p>
      )}
      {notice && <StatutoryBand line={notice} />}
      {late && (
        <p className="approval-line" data-state="expired">
          <Alert size={16} />
          <span>{warn25Line(v.number as string)}</span>
        </p>
      )}
      {/* Valid until, the total and the balance are in the strip above; this panel holds what only a proforma has. */}
      {p.children.length > 0 && (
        <ul className="inv-children">
          {p.children.map((c) => (
            <li key={c.id}>
              <Receipt size={16} />
              <span>
                {(() => {
                  const line = childLine(
                    c.number ?? "",
                    moneyText(c.totalMinor, c.currency),
                    day(c.issueDate),
                  );
                  const n = c.number ?? "";
                  const at = n ? line.indexOf(n) : -1;
                  return at < 0 ? (
                    line
                  ) : (
                    <>
                      {line.slice(0, at)}
                      <Link to={invoiceHref(c.id)}>{n}</Link>
                      {line.slice(at + n.length)}
                    </>
                  );
                })()}
              </span>
            </li>
          ))}
        </ul>
      )}
      {p.canAdvance && !supplyChanged && (
        <AdvanceDialog
          open={open}
          view={v}
          prefill={prefill}
          start={noticeStart}
          onClose={() => {
            setOpen(false);
            forgetNotice();
          }}
          onIssued={() => {
            setOpen(false);
            const n = noticeStart;
            forgetNotice();
            props.onIssued();
            // L25: the notice is done with: dismissed with the fixed note (S7); a refused dismiss leaves it open and says so
            if (n)
              noticesApi
                .dismiss(n.noticeId, ZP_UI.advanceDismissNote)
                .catch(() => toast("error", ZP_UI.advanceDoneDismissFailed));
          }}
        />
      )}
    </section>
  );
}

/** M6.1 (L5, 07-ZH line 12): a proforma's waiting entries under its panel; "Confirm by issuing the tax invoice" opens the advance dialog with the entry. */
export function ProformaPayments(props: { view: InvoiceView; role: Role; onIssued: () => void }) {
  const v = props.view;
  const p = v.proforma;
  const [prefill, setPrefill] = useState<AdvancePrefill | null>(null);
  if (!p) return null;
  const can = p.canAdvance && p.advanceSupplyChanged !== true;
  return (
    <>
      <LazyPart>
        <PaymentsPanel
          view={v}
          role={props.role}
          onChanged={props.onIssued}
          onConfirmByAdvance={
            can
              ? (w, online) =>
                  setPrefill({
                    paymentId: w.paymentId,
                    amountMinor: w.amountMinor,
                    receivedOn: w.receivedOn,
                    // M6.2: an online payment's reference is its `reference_norm` (`PAY-…`), read-only; the raw gateway id stands beside it
                    reference: w.reference ?? "",
                    online: online
                      ? {
                          provider: online.provider,
                          mode: online.mode,
                          providerPaymentId: online.providerPaymentId,
                        }
                      : null,
                  })
              : undefined
          }
        />
      </LazyPart>
      {can && (
        <AdvanceDialog
          open={prefill !== null}
          view={v}
          prefill={prefill}
          onClose={() => setPrefill(null)}
          onIssued={() => {
            setPrefill(null);
            props.onIssued();
          }}
        />
      )}
    </>
  );
}

/** M7.1 (L25): a client's notice the advance dialog starts from: its amount, day and reference, all editable (never a payment). */
export type AdvanceStart = { noticeId: string; amountMinor: number; receivedOn: string; reference: string };

/** M6.1: a waiting entry the advance dialog confirms (its amount, day and reference are the entry's, read-only). */
export type AdvancePrefill = {
  paymentId: string;
  amountMinor: number;
  receivedOn: string;
  reference: string;
  /**
   * M6.2: a Razorpay payment (07-ZI S18's line beside the reference). M6.3: a Stripe payment (S14's line), whose tax invoice waits for the rate of the day the
   * money arrived (S16, `fx_rate_needed`): the rate field is empty and takes the focus.
   */
  online?: { provider?: string; mode: string | null; providerPaymentId: string | null } | null;
};

/**
 * "Issue tax invoice for payment received" (07-S §6, Q9; the Owner, with a fresh code): the amount, the day and the bank's reference; a USD proforma also
 * takes the rate of the day the money came, and an INR export the explicit "Issue in INR". The server issues the invoice, already paid.
 */
export function AdvanceDialog(props: {
  open: boolean;
  view: InvoiceView;
  prefill?: AdvancePrefill | null | undefined;
  /** M7.1 (L25): opened from a client's notice: the fields start with its words, editable. */
  start?: AdvanceStart | null | undefined;
  onClose: () => void;
  onIssued: () => void;
}) {
  return (
    <Modal
      open={props.open}
      title={INVT_COPY.advanceAction}
      onClose={props.onClose}
      className="dialog--advance"
    >
      {props.open && <AdvanceBody {...props} />}
    </Modal>
  );
}

type AdvErrors = AdvanceErrors;

function AdvanceBody(props: {
  view: InvoiceView;
  prefill?: AdvancePrefill | null | undefined;
  start?: AdvanceStart | null | undefined;
  onClose: () => void;
  onIssued: () => void;
}) {
  const v = props.view;
  const p = v.proforma;
  const today = todayIso();
  const usd = v.currency === "USD";
  // Q8: the server's own answer when it sends one (review 2, 6); else the client on screen (an older API).
  const inrExport = p?.advanceNeedsInrConfirm ?? (v.client.gstStatus === "overseas" && v.currency === "INR");
  // M6.1 (L5): confirming a waiting entry, whose amount, day and reference are fixed (the server checks they match: `payment_mismatch`).
  const [prefill, setPrefill] = useState<AdvancePrefill | null>(props.prefill ?? null);
  const fixed = prefill !== null;
  const [form, setForm] = useState(() =>
    props.prefill
      ? {
          amount: plainAmount(props.prefill.amountMinor, v.currency),
          date: props.prefill.receivedOn,
          reference: props.prefill.reference,
        }
      : props.start
        ? {
            amount: plainAmount(props.start.amountMinor, v.currency),
            date: props.start.receivedOn,
            reference: props.start.reference,
          }
        : { amount: "", date: today, reference: "" },
  );
  // M6.1 (07-ZH line 13): a bank reference already recorded; with a waiting entry of it, the way on is to confirm that entry.
  const [seen, setSeen] = useState<{ text: string; paymentId: string | null } | null>(null);
  // The rate's date starts at the day the money came (a waiting entry's own day; Q9), never today's, so the rate typed is that day's.
  const [fx, setFx] = useState<FxForm>(() =>
    fxFormOf(null, props.prefill?.receivedOn ?? props.start?.receivedOn ?? today),
  );
  // M6.3 (Q1 A, S16): a card payment's tax invoice waits only for the rate: the field is empty, the blocker says so above it, and the field takes the focus
  // once the dialog has opened (after its own first focus).
  const cardRate = usd && prefill?.online?.provider === "stripe";
  useEffect(() => {
    if (!cardRate) return;
    const f = requestAnimationFrame(() => document.getElementById("adv-fx-rate")?.focus());
    return () => cancelAnimationFrame(f);
  }, [cardRate]);
  // The rate is for the day the money came (Q9): its date follows "Date received" until the Owner picks one of its own (review 2, 1).
  const [fxDateOwn, setFxDateOwn] = useState(false);
  // M6.3 staging fixes, review M4: "Confirm by issuing the tax invoice" in the box removes the box, and the focus with it; once the form holds that payment
  // and is no longer busy, the focus moves on as `cardRate` does (after the render, in the next frame) to what is left to do: the rate of a USD payment
  // still without one, else the authenticator code, else the issue button.
  const refocus = useRef(false);
  const submitRef = useRef<HTMLButtonElement>(null);
  const [confirmInr, setConfirmInr] = useState(false);
  // Q37: the payment's year has no LUT (409 `advance_lut_missing`, its FY); the Owner saves the LUT first or issues this one with IGST.
  const [lutMissingFy, setLutMissingFy] = useState<string | null>(null);
  const [igst, setIgst] = useState(false);
  // What the server refused with: its blocker lines (409 `issue_blocked`), drawn as the issue dialog draws them.
  const [refused, setRefused] = useState<InvoiceBlocker[]>([]);
  const [code, setCode] = useState("");
  const [codeError, setCodeError, codeErrorKey] = useFieldError();
  const [errors, setErrors] = useState<AdvErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // A refusal with no field to point at (the blocker lines, or the failure line) takes the focus (rt2 visual review 1).
  const refusal = useRefusalFocus();
  const dates = useUnreadDates<"date">();
  const fxDates = useUnreadDates<"date">();
  const needsCode = !stepUpActive();
  // Review M4 (above): runs after every render, and acts once, when the taken payment is in the form and the dialog is no longer busy. The flag is cleared
  // only in the frame that moves the focus, so a render that cancels a scheduled frame leaves it for the next one.
  useEffect(() => {
    if (!refocus.current || busy || prefill === null) return;
    const rateLeft = usd && fx.rate.trim() === "";
    const f = requestAnimationFrame(() => {
      refocus.current = false;
      const next =
        (rateLeft ? document.getElementById("adv-fx-rate") : null) ??
        (needsCode ? document.getElementById("adv-code") : null) ??
        submitRef.current;
      next?.focus();
    });
    return () => cancelAnimationFrame(f);
  });
  const toast = useToast();
  if (!p) return null;
  // 07-ZK line 8 is not shown on the LUT route (no IGST, so nothing to add with interest).
  const earlier = previousPeriodShown(arrivedEarlierMonth(form.date, today), v.supply?.type, igst);

  async function issue() {
    const c = checkAdvance(form, v.currency, p?.balanceMinor ?? 0);
    const dErr = dateError(dates.unread.date) ?? (form.date ? undefined : INVT_COPY.dateReceivedMissing);
    const f = usd ? checkFx(fx) : null;
    const fxDateErr = usd ? (dateError(fxDates.unread.date) ?? undefined) : undefined;
    const found: AdvErrors = {
      ...(c.ok ? {} : c.errors),
      ...(dErr ? { date: dErr } : {}),
      ...(f && !f.ok ? f.errors : {}),
      ...(fxDateErr ? { fxDate: fxDateErr } : {}),
    };
    setErrors(found);
    setRefused([]);
    const noCode = needsCode && code.length !== 6;
    setCodeError(noCode ? CODE_MISSING : null);
    const first = advanceFocus(found);
    if (first || !c.ok || (f && !f.ok)) {
      if (first) focusField(first);
      return;
    }
    if (noCode) {
      document.getElementById("adv-code")?.focus();
      return;
    }
    if (inrExport && !confirmInr) {
      setConfirmInr(true);
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      const r = await withCode(needsCode ? code : undefined, () =>
        invoicesApi.advance(v.id, {
          expectedProformaUpdatedAt: v.updatedAt,
          amountMinor: c.amountMinor,
          receivedOn: form.date,
          reference: form.reference.trim(),
          ...(f?.ok ? { fx: f.value } : {}),
          ...(confirmInr ? { confirmInrExport: true as const } : {}),
          ...(igst ? { route: "igst" as const } : {}),
          ...(prefill ? { paymentId: prefill.paymentId } : {}),
          ...(seen && !seen.paymentId ? { confirmDuplicate: true as const } : {}),
        }),
      );
      // Q27: a payment from an earlier month is a warning, said with the result.
      toast(
        "success",
        previousPeriodShown(r.warnings.includes("advance_previous_period"), v.supply?.type, igst)
          ? `${issuedToast(r.number)} ${INVT_COPY.previousPeriod}`
          : issuedToast(r.number),
      );
      props.onIssued();
    } catch (e) {
      // The server asks for the INR yes the screen didn't know it needed (the client changed): ask it here, issue on the next press.
      if (e instanceof RequestError && e.code === "export_currency_confirm" && !confirmInr) {
        setConfirmInr(true);
        return;
      }
      // M6.1 (07-ZH line 13): the reference was recorded before; a waiting entry of it can be confirmed here instead. M6.3 staging fix 1: an online payment
      // waits for this proforma (`online_payment_waiting`, always with its `paymentId`): the same box, whose "Confirm by issuing the tax invoice" reopens the
      // form with that payment (never `confirmDuplicate`, which the server refuses to take past it). It also answers a manual entry Staff recorded, taken from
      // the panel while the online payment waits: the box then offers the online payment instead.
      if (
        e instanceof RequestError &&
        ((e.code === "reference_seen" && !prefill) ||
          e.code === "online_payment_waiting" ||
          e.code === "payment_waiting")
      ) {
        const pid = e.extra.details?.paymentId;
        setSeen({ text: payErrorText(e), paymentId: typeof pid === "string" ? pid : null });
        refusal.show();
        return;
      }
      // Q37: no LUT for the payment's year; the choice is drawn and takes the focus (S §9).
      if (e instanceof RequestError && e.code === "advance_lut_missing") {
        setLutMissingFy(e.extra.fy ?? "");
        // Focus alone left the choice below the fold of the dialog's scrolling body (seen against the real API): bring the section into view.
        requestAnimationFrame(() => {
          const h = document.getElementById("adv-route-h");
          h?.focus({ preventScroll: true });
          // "start": the dialog's sticky actions would cover the bottom of the section with "nearest"
          h?.parentElement?.scrollIntoView({ block: "start" });
        });
        return;
      }
      // A wrong code is the code field's own error (as in the step-up dialog and the data tools): cleared, said under it, and focused.
      if (isWrongCode(e)) {
        setCode("");
        setCodeError(e.message);
        document.getElementById("adv-code")?.focus();
        return;
      }
      // The server's blockers (the rate's date against the day the money came, among others): their own lines, the rate's under its field.
      const listed = e instanceof RequestError && e.code === "issue_blocked" ? (e.extra.blockers ?? []) : [];
      if (listed.length > 0) {
        const { rateDate, rest } = splitAdvanceRefusal(listed);
        if (rateDate) {
          setErrors({
            fxDate: blockerLine(rateDate, v.currency, { maxAgeDays: v.fx?.maxAgeDays }),
          });
          focusField("adv-fx-date");
        }
        setRefused(rest);
        // the rate's own line keeps the focus on its field; the other lines take it in their box
        if (!rateDate && rest.length > 0) refusal.show();
        return;
      }
      setFailure(
        e instanceof RequestError && (e.code === "payment_not_pending" || e.code === "payment_mismatch")
          ? payErrorText(e)
          : invErrorText(e),
      );
      refusal.show();
    } finally {
      setBusy(false);
    }
  }

  /** The waiting entry named by a seen reference: read it, then the form takes its amount, day and reference (read-only). */
  async function takeSeenPayment(paymentId: string) {
    setBusy(true);
    try {
      const r = await paymentsApi.get(paymentId);
      const pay = r.payment;
      const reference = pay.reference ?? form.reference;
      // M6.3 staging fix 1: an online payment keeps its gateway's line beside the reference (and a card payment's rate takes the focus), as from the panel
      const online =
        pay.provider !== "manual"
          ? { provider: pay.provider, mode: pay.mode, providerPaymentId: pay.providerPaymentId ?? null }
          : null;
      setPrefill({ paymentId, amountMinor: pay.amountMinor, receivedOn: pay.receivedOn, reference, online });
      setForm({ amount: plainAmount(pay.amountMinor, v.currency), date: pay.receivedOn, reference });
      // the rate is for the day the money came (Q9): its date follows the payment's day unless the Owner set its own
      setFx(rateDateFollows(fx, fxDateOwn, pay.receivedOn));
      setSeen(null);
      refocus.current = true;
    } catch (e) {
      setFailure(payErrorText(e));
      refusal.show();
    } finally {
      setBusy(false);
    }
  }

  /** "Date received" changed: the rate's date goes with it unless the Owner set its own. A new day may have a LUT: the choice is asked again. */
  function setReceived(date: string) {
    setForm({ ...form, date });
    setFx(rateDateFollows(fx, fxDateOwn, date));
    if (lutMissingFy !== null) {
      setLutMissingFy(null);
      setIgst(false);
    }
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void issue();
      }}
    >
      <div className="dialog__body inv-advance">
        {/* review L2: from a client's notice, the amount is the client's word: S1's line, as in "Record payment" from a notice */}
        {props.start && !fixed && (
          <Notice tone="info">{ZP_UI.fromNotice(v.client.name, day(props.start.receivedOn))}</Notice>
        )}
        <p>{fixed ? PAY_COPY.proformaLine : INVT_COPY.advanceBody}</p>
        <dl className="inv-facts">
          <div>
            <dt>{INV_COPY.colBalance}</dt>
            <dd className="tnum">{moneyText(p.balanceMinor, v.currency)}</dd>
          </div>
        </dl>
        <div className="form-grid">
          <FormField id="adv-amount" label={INVT_COPY.amountReceived} error={errors.amount}>
            {(a) => (
              <div className="money-in">
                <CurrencyMark id={`${a.id}-cur`} symbol={v.currency === "INR" ? "₹" : "$"} />
                <input
                  {...a}
                  aria-describedby={describedWith(a["aria-describedby"], `${a.id}-cur`)}
                  inputMode="decimal"
                  autoComplete="off"
                  readOnly={fixed}
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                />
              </div>
            )}
          </FormField>
          <FormField id="adv-date" label={INVT_COPY.dateReceived} error={errors.date}>
            {(a) =>
              fixed ? (
                <input {...a} readOnly value={day(form.date)} className="tnum" />
              ) : (
                <DateField
                  {...a}
                  {...dates.bind("date")}
                  value={form.date}
                  min={v.issueDate ?? undefined}
                  max={today}
                  onChange={setReceived}
                />
              )
            }
          </FormField>
        </div>
        <FormField
          id="adv-ref"
          label={INVT_COPY.paymentReference}
          error={errors.reference}
          status={
            prefill?.online ? (
              <span className="docno break">
                {gatewayLine(
                  prefill.online.provider ?? "razorpay",
                  prefill.online.mode,
                  prefill.online.providerPaymentId,
                )}
              </span>
            ) : undefined
          }
        >
          {(a) => (
            <input
              {...a}
              maxLength={80}
              autoComplete="off"
              spellCheck={false}
              readOnly={fixed}
              value={form.reference}
              onChange={(e) => {
                setForm({ ...form, reference: e.target.value });
                setSeen(null);
              }}
            />
          )}
        </FormField>
        {earlier && (
          <p className="approval-line" data-state="pending">
            <Alert size={16} />
            <span>{INVT_COPY.previousPeriod}</span>
          </p>
        )}
        {usd && (
          <fieldset className="form-section inv-advance__fx">
            <legend>{INVT_COPY.fxTitle}</legend>
            <p className="hint">{fxBody(day(form.date))}</p>
            {cardRate && fx.rate.trim() === "" && (
              // the dialog's own "still to do" line (as its earlier-month line), not an error: nothing was typed wrong yet
              <p className="approval-line" data-state="pending" id="adv-fx-needed">
                <Alert size={16} />
                <span>{advanceBlockerLine("fx_rate_needed")}</span>
              </p>
            )}
            <FxFields
              prefix="adv-fx"
              form={fx}
              onChange={(next) => {
                if (next.date !== fx.date) setFxDateOwn(true);
                setFx(next);
              }}
              errors={{
                ...(errors.rate ? { rate: errors.rate } : {}),
                ...(errors.fxDate ? { date: errors.fxDate } : {}),
                ...(errors.note ? { note: errors.note } : {}),
              }}
              dates={fxDates}
              max={form.date || today}
              refDate={form.date || null}
            />
          </fieldset>
        )}
        {lutMissingFy !== null && (
          <section className="inv-route-choice" aria-labelledby="adv-route-h">
            <h3 id="adv-route-h" className="inv-route-choice__title" tabIndex={-1}>
              {INVT_COPY.advanceRouteLegend}
            </h3>
            <p className="inv-route-choice__why">
              {invErrorText(
                new RequestError(409, "advance_lut_missing", "", null, [], [], [], {
                  ...(lutMissingFy ? { fy: lutMissingFy } : {}),
                }),
              )}
            </p>
            <div className="inv-route-choice__options">
              <Link className="btn btn--secondary" to="/settings/tax#luts">
                {INVT_COPY.advanceRouteSaveLut}
              </Link>
              <button
                type="button"
                className="btn btn--secondary"
                aria-pressed={igst}
                onClick={() => setIgst(!igst)}
                disabled={busy}
              >
                {igst && <Check size={16} />}
                {INVT_COPY.advanceRouteIgst}
              </button>
            </div>
            {igst && <p className="inv-route-choice__note">{INVT_COPY.advanceIgstNote}</p>}
          </section>
        )}
        {refused.length > 0 && (
          <div className="inv-issue__blocked" role="alert" tabIndex={-1} ref={refusal.ref}>
            <p className="inv-issue__fix">{INV_COPY.fixFirst}</p>
            <BlockerList
              blockers={refused}
              clientId={v.client.id}
              currency={v.currency}
              maxAgeDays={v.fx?.maxAgeDays}
            />
          </div>
        )}
        {confirmInr && <Notice tone="info">{INVT_COPY.inrConfirm}</Notice>}
        {seen && (
          <div className="pay-seen" role="alert" tabIndex={-1} ref={refusal.ref}>
            <Alert size={20} />
            <div className="pay-seen__body">
              <p>{seen.text}</p>
              {seen.paymentId && (
                <button
                  type="button"
                  className="btn btn--secondary"
                  disabled={busy}
                  onClick={() => void takeSeenPayment(seen.paymentId as string)}
                >
                  {PAY_UI.confirmByIssuing}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
      {needsCode && (
        <CodeField
          id="adv-code"
          label="Authenticator code"
          hint="Enter the 6-digit code from your authenticator app to continue."
          value={code}
          onChange={setCode}
          error={codeError}
          errorKey={codeErrorKey}
        />
      )}
      {failure && (
        <Notice tone="error" ref={refusal.ref}>
          {failure}
        </Notice>
      )}
      <div className="dialog__actions">
        <button type="button" className="btn btn--secondary" onClick={props.onClose} disabled={busy}>
          {INVT_COPY.cancel}
        </button>
        <button
          ref={submitRef}
          type="submit"
          className="btn btn--primary"
          disabled={busy}
          aria-busy={busy || undefined}
        >
          {busy
            ? "Working…"
            : confirmInr
              ? INVT_COPY.issueInInr
              : seen && !seen.paymentId
                ? PAY_UI.recordAgain
                : INVT_COPY.advanceAction}
        </button>
      </div>
    </form>
  );
}
