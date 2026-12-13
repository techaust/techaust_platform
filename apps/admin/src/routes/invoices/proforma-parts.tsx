// The M5.2 and M6.1 proforma parts of the invoice read view (ADM-INV-08, ADM-PAY-01): a proforma's money with the Owner's "Issue tax invoice for
// payment received", and its waiting entries. Moved out of types-parts.tsx by admin-10 b3 (NFR-3): they load only for a proforma; nothing in them changed.
import type { Role } from "@techaust/core/permissions";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { paymentsApi } from "../../api.ts";
import { Alert, Receipt } from "../../components/icons.tsx";
import { LazyPart, lazyNamed } from "../../components/lazy.tsx";
import { useToast } from "../../components/toast.tsx";
import { ZP_UI } from "../../lib/copy-zp.ts";
import { PRINTED_ON_PROFORMA } from "../../lib/copy-zw.ts";
import { moneyText } from "../../lib/format.ts";
import { childLine, day, INVT_COPY, proformaNoticeOf, warn25Line } from "../../lib/invoice-types.ts";
import { typeLabel } from "../../lib/invoices.ts";
import type { InvoiceView } from "../../lib/invoices-api.ts";
import { noticesApi } from "../../lib/m71-api.ts";
import type { AdvancePrefill, AdvanceStart } from "./advance-dialog.tsx";
import { invoiceHref } from "./parts.tsx";
import { StatutoryBand } from "./types-parts.tsx";

// admin-10 b3 (NFR-3): the ledger panel loads with its own loading rows, as its data does.
const PaymentsPanel = lazyNamed(() => import("../payments/panel.tsx"), "PaymentsPanel");
// admin-10 b4 (NFR-3): the advance dialog (its form, the rate fields and the blocker list) loads when it is first opened.
const AdvanceDialog = lazyNamed(() => import("./advance-dialog.tsx"), "AdvanceDialog");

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
      {notice && <StatutoryBand label={PRINTED_ON_PROFORMA} line={notice} />}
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
      {p.canAdvance && !supplyChanged && open && (
        <LazyPart fallback={null}>
          <AdvanceDialog
            open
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
        </LazyPart>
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
      {can && prefill !== null && (
        <LazyPart fallback={null}>
          <AdvanceDialog
            open
            view={v}
            prefill={prefill}
            onClose={() => setPrefill(null)}
            onIssued={() => {
              setPrefill(null);
              props.onIssued();
            }}
          />
        </LazyPart>
      )}
    </>
  );
}
