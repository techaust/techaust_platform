import { type ReactNode, useState } from "react";
import { type InvoicePaymentsPanel, paymentsApi, sha256Hex, uploadPaymentDoc } from "../../api.ts";
import { DateField, useUnreadDates } from "../../components/date-field.tsx";
import { Modal, useRefusalFocus } from "../../components/dialog.tsx";
import { CurrencyMark, describedWith, FormField, FormNote } from "../../components/form.tsx";
import { Alert } from "../../components/icons.tsx";
import { useLoad } from "../../components/states.tsx";
import { Notice } from "../../components/ui.tsx";
import { extensionLetterFailed, PANEL_STALE_LINE } from "../../lib/copy-zw.ts";
import { dateError } from "../../lib/date-field.ts";
import { INVT_COPY } from "../../lib/invoice-types.ts";
import { INV_COPY } from "../../lib/invoices.ts";
import {
  creditHeldLine,
  earlierMonthLine,
  earlierMonthOf,
  isStaleVersion,
  moneyText,
  moveExcessLine,
  PAY_COPY,
  PAY_ERRORS,
  PAY_UI,
  payErrorText,
  plainAmount,
  todayIst,
} from "../../lib/payments.ts";
import type { PanelM65 } from "../../lib/refunds-api.ts";
import { moneyFrom } from "../../lib/settings-form.ts";
import { withCode } from "../../lib/step-up.ts";
import { day, EarlierMonthWarning, FilePick, useCodeSlot } from "./parts.tsx";

type Panel = InvoicePaymentsPanel & PanelM65;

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
export function CreditDialog(props: {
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
export function ExcessDialog(props: {
  panel: Panel;
  onClose: () => void;
  onStale: () => void;
  onDone: () => void;
}) {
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
export function ExtendDialog(props: {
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
export function LetterDialog(props: {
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
