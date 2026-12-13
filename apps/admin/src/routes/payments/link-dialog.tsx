import type { Role } from "@techaust/core/permissions";
import { useState } from "react";
import { type InvoicePaymentsPanel, paymentsApi, RequestError } from "../../api.ts";
import { Modal, useRefusalFocus } from "../../components/dialog.tsx";
import { CurrencyMark, describedWith, FormField } from "../../components/form.tsx";
import { Notice } from "../../components/ui.tsx";
import { PANEL_STALE_LINE } from "../../lib/copy-zw.ts";
import { GW, GW_UI, gwErrorText, linkHint } from "../../lib/gateway.ts";
import { INVT_COPY } from "../../lib/invoice-types.ts";
import { INV_COPY } from "../../lib/invoices.ts";
import type { InvoiceView } from "../../lib/invoices-api.ts";
import { isStaleVersion, plainAmount } from "../../lib/payments.ts";
import { moneyFrom } from "../../lib/settings-form.ts";

type Panel = InvoicePaymentsPanel;

/**
 * "Create payment link": one amount, the balance prefilled. The hint gives the range from the panel's `minimumMinor` (fix round 3 item 4: the server works it
 * out from Settings › Payment terms for every role, so a Staff member, who can't read the settings, sees it too); without it (an older API) the balance only.
 */
export function LinkDialog(props: {
  view: InvoiceView;
  panel: Panel;
  role: Role;
  onClose: () => void;
  /** admin-10 D4: a 409 `stale_version` reads the panel again; the dialog stays open with the line. */
  onStale: () => void;
  onDone: (reused: boolean) => void;
}) {
  const { view: v, panel: p } = props;
  const proforma = v.type === "proforma";
  // `linkHint` takes a floor; the minimum is one (`onlineMinimumOf(minimum, balance)` is the minimum itself).
  const floor = p.gateway?.minimumMinor ?? null;
  const [text, setText] = useState(plainAmount(p.balanceMinor, "INR"));
  const [error, setError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const refusal = useRefusalFocus();

  async function submit() {
    const m = moneyFrom(text, "INR");
    const e = !m.ok ? m.error : m.minor <= 0 ? INVT_COPY.amountZero : null;
    setError(e);
    setFailure(null);
    if (e || !m.ok) {
      document.getElementById("pay-link-amount")?.focus();
      return;
    }
    setBusy(true);
    try {
      const r = await paymentsApi.createLink(v.id, { amountMinor: m.minor, expectedUpdatedAt: p.updatedAt });
      props.onDone(r.reused);
    } catch (err) {
      // The amount's own refusals (S24, the server's words with the minimum or the balance) go under the field; anything else above the actions.
      if (err instanceof RequestError && err.status === 400 && err.code.startsWith("amount_")) {
        setError(gwErrorText(err));
        document.getElementById("pay-link-amount")?.focus();
        return;
      }
      if (isStaleVersion(err)) {
        props.onStale();
        setFailure(PANEL_STALE_LINE); // 07-ZW S9: the panel has read itself again
      } else setFailure(gwErrorText(err));
      refusal.show();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open title={GW.createLink} onClose={props.onClose} busy={busy}>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="dialog__body pay-form">
          <p>{GW_UI.createLede}</p>
          <FormField
            id="pay-link-amount"
            label={GW_UI.linkAmount}
            hint={linkHint(p.balanceMinor, floor, proforma)}
            error={error}
          >
            {(a) => (
              <div className="money-in">
                <CurrencyMark id={`${a.id}-cur`} symbol={"₹"} />
                <input
                  {...a}
                  aria-describedby={describedWith(a["aria-describedby"], `${a.id}-cur`)}
                  inputMode={proforma ? "numeric" : "decimal"}
                  autoComplete="off"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
              </div>
            )}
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
            {busy ? "Working…" : GW.createLink}
          </button>
        </div>
      </form>
    </Modal>
  );
}
