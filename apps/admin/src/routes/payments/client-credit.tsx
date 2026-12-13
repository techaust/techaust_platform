// "Use credit" from the client's Overview (07-ZH line 49, line 10's button words where no invoice is in context yet; ADM-PAY-06; Owner, fresh code): where
// the credit comes from (first in, first out, L13), the invoice it goes on and the amount. Line 10's RA-17 warning shows in the dialog as soon as the picked
// invoice is from a later month than the oldest credit (visual review finding 6), and the server's answer is said in the toast too (never a block).
import { useEffect, useState } from "react";
import { type ClientCredit, type Currency, paymentsApi } from "../../api.ts";
import { Modal, useRefusalFocus } from "../../components/dialog.tsx";
import { CurrencyMark, describedWith, FormField } from "../../components/form.tsx";
import { LoadFailed } from "../../components/states.tsx";
import { Notice } from "../../components/ui.tsx";
import { INVT_COPY } from "../../lib/invoice-types.ts";
import { INV_COPY } from "../../lib/invoices.ts";
import { loadOpenDocs, OPEN_DOCS_CAP } from "../../lib/open-docs.ts";
import {
  creditHeldLine,
  earlierMonthLine,
  earlierMonthOf,
  isStaleVersion,
  moneyText,
  type OpenDoc,
  PAY_ERRORS,
  PAY_UI,
  payErrorText,
  plainAmount,
  showingFirstLine,
} from "../../lib/payments.ts";
import { moneyFrom } from "../../lib/settings-form.ts";
import { withCode } from "../../lib/step-up.ts";
import { day, EarlierMonthWarning, useCodeSlot } from "./parts.tsx";

type Doc = OpenDoc & { updatedAt: number };

export function ClientCreditDialog(props: {
  clientId: string;
  /** The currency of the client's credit as the Overview showed it: the held line's currency when the credit read finds none left (admin-10 D5). */
  currency?: Currency | undefined;
  onClose: () => void;
  onDone: (toast: string) => void;
}) {
  // admin-10 D5: the credit read has its own state: loading (null), read, or failed with Try again; the form can't be sent until it is read.
  const [credit, setCredit] = useState<ClientCredit | null>(null);
  const [creditFailed, setCreditFailed] = useState<unknown>(null);
  const [creditTry, setCreditTry] = useState(0);
  const [docs, setDocs] = useState<Doc[] | null>(null);
  // Re-check findings 5 and 7: every open document (the shared paged loader, up to its cap), in due-date order, so no "Show more" is needed.
  const [capped, setCapped] = useState(false);
  // Re-check finding 4: a failed read is the failed-load state with "Try again", never an empty picker.
  const [docsFailed, setDocsFailed] = useState<unknown>(null);
  const [docsTry, setDocsTry] = useState(0);
  const [doc, setDoc] = useState("");
  const [text, setText] = useState("");
  const [errors, setErrors] = useState<{ doc?: string; amount?: string }>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const code = useCodeSlot("pay-credit-code", true);
  const refusal = useRefusalFocus();
  useEffect(() => {
    let live = true;
    void creditTry;
    setCredit(null);
    setCreditFailed(null);
    paymentsApi
      .clientCredit(props.clientId)
      .then((c) => live && setCredit(c))
      .catch((e: unknown) => live && setCreditFailed(e ?? new Error("failed")));
    return () => {
      live = false;
    };
  }, [props.clientId, creditTry]);
  useEffect(() => {
    let live = true;
    void docsTry;
    setDocs(null);
    setDocsFailed(null);
    loadOpenDocs(props.clientId, { kind: "payment", proformas: false })
      .then((page) => {
        if (!live) return;
        setDocs(page.docs);
        setCapped(page.capped);
      })
      .catch((e: unknown) => live && setDocsFailed(e ?? new Error("failed")));
    return () => {
      live = false;
    };
  }, [props.clientId, docsTry]);
  const held = credit?.credits[0];
  const currency: Currency = held?.currency ?? props.currency ?? "INR";
  // what the client holds once read (0 when the read found none: the credit was used meanwhile); null until read
  const heldMinor = credit === null ? null : (held?.creditMinor ?? 0);
  const picked = docs?.find((d) => d.id === doc) ?? null;
  // first in, first out: the oldest source is always drawn first, so its month decides line 10's warning
  const month = picked ? earlierMonthOf(credit?.sources[0]?.receivedOn, [picked.issueDate]) : null;

  function pick(id: string) {
    setDoc(id);
    const d = docs?.find((x) => x.id === id);
    if (d && held) setText(plainAmount(Math.min(d.balanceMinor, held.creditMinor), currency));
  }

  async function submit() {
    const m = moneyFrom(text, currency);
    const e: { doc?: string; amount?: string } = {};
    if (!picked) e.doc = PAY_UI.creditInvoiceMissing;
    if (!m.ok) e.amount = m.error;
    else if (m.minor <= 0) e.amount = INVT_COPY.amountZero;
    else if (heldMinor !== null && m.minor > heldMinor) e.amount = PAY_ERRORS.exceeds_credit;
    else if (picked && m.minor > picked.balanceMinor) e.amount = PAY_UI.allocMore;
    setErrors(e);
    if (e.doc || e.amount || !m.ok || !picked) {
      document.getElementById(e.doc ? "pay-credit-doc" : "pay-credit-amount")?.focus();
      return;
    }
    if (heldMinor === null || !code.ready()) return;
    setBusy(true);
    setFailure(null);
    try {
      const r = await withCode(code.code, () =>
        paymentsApi.applyCredit(props.clientId, {
          documentId: picked.id,
          amountMinor: m.minor,
          expectedUpdatedAt: picked.updatedAt,
        }),
      );
      const w = r.warnings[0];
      props.onDone(w ? `${PAY_UI.creditUsed} ${earlierMonthLine(w.month)}` : PAY_UI.creditUsed);
    } catch (err) {
      if (code.refused(err)) return;
      // admin-10 D4: the invoice (or the credit) changed meanwhile: read both again, so the next press carries the new version; the line stays
      if (isStaleVersion(err)) {
        setDocsTry((n) => n + 1);
        setCreditTry((n) => n + 1);
      }
      setFailure(payErrorText(err));
      refusal.show();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open title={PAY_UI.useCreditShort} onClose={props.onClose} busy={busy} className="dialog--pay">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="dialog__body pay-form">
          {creditFailed !== null ? (
            <LoadFailed error={creditFailed} onRetry={() => setCreditTry((n) => n + 1)} headingLevel={3} />
          ) : heldMinor !== null ? (
            <p className="pay-credit__held">{creditHeldLine(moneyText(heldMinor, currency))}</p>
          ) : (
            <span className="skeleton" style={{ width: "40%" }} />
          )}
          {credit && credit.sources.length > 0 && (
            <ul className="pay-sources">
              {credit.sources.map((s) => (
                <li key={s.paymentId}>
                  <span>{PAY_UI.fromPayment(day(s.receivedOn))}</span>
                  <span className="tnum">{moneyText(s.availableMinor, currency)}</span>
                </li>
              ))}
            </ul>
          )}
          {docsFailed !== null ? (
            <LoadFailed error={docsFailed} onRetry={() => setDocsTry((n) => n + 1)} headingLevel={3} />
          ) : (
            <FormField
              id="pay-credit-doc"
              label={PAY_UI.allocInvoice}
              error={errors.doc}
              {...(capped ? { hint: showingFirstLine(OPEN_DOCS_CAP) } : {})}
            >
              {(a) => (
                <select {...a} value={doc} disabled={docs === null} onChange={(e) => pick(e.target.value)}>
                  <option value="">{docs === null ? "Loading…" : ""}</option>
                  {(docs ?? []).map((d) => (
                    <option key={d.id} value={d.id}>
                      {`${d.number ?? ""} · ${INV_COPY.colBalance} ${moneyText(d.balanceMinor, d.currency)}`}
                    </option>
                  ))}
                </select>
              )}
            </FormField>
          )}
          <EarlierMonthWarning month={month} />
          <FormField id="pay-credit-amount" label={PAY_UI.amountToUse} error={errors.amount}>
            {(a) => (
              <div className="money-in">
                <CurrencyMark id={`${a.id}-cur`} symbol={currency === "INR" ? "₹" : "$"} />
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
          <button
            type="submit"
            className="btn btn--primary"
            disabled={busy || docs === null || heldMinor === null}
            aria-busy={
              busy ||
              (docs === null && docsFailed === null) ||
              (heldMinor === null && creditFailed === null) ||
              undefined
            }
          >
            {busy ? "Working…" : PAY_UI.useCreditShort}
          </button>
        </div>
      </form>
    </Modal>
  );
}
