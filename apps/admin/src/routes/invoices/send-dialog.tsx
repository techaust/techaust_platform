// "Email {document} {number}" (M5.4, M7.2): the invoice family's send dialog, moved from send-parts.tsx unchanged. Its own module (admin-10 b4, NFR-3):
// it loads when the dialog is first opened, not with the invoice's read view.
import { firstNameOf } from "@techaust/core/offers";
import { type FormEvent, useEffect, useId, useState } from "react";
import { Link } from "react-router";
import { api, type ContactView, RequestError } from "../../api.ts";
import { Modal } from "../../components/dialog.tsx";
import { Switch } from "../../components/form.tsx";
import { Send } from "../../components/icons.tsx";
import { FieldError, Notice } from "../../components/ui.tsx";
import { ZQ_UI } from "../../lib/copy-zq.ts";
import {
  BILLING_FROM,
  invoiceRecipientChoices,
  MAX_RECIPIENTS,
  previewBody,
  previewFacts,
  previewSubject,
  SEND_COPY,
  sendErrorText,
} from "../../lib/invoice-send.ts";
import { invoicesApi, type SendResult } from "../../lib/invoices-api.ts";

import type { SendableView } from "./send-parts.tsx";

/** M7.2 (G4): the reason a stopped address shows in the picker (the contact read's `suppression.label`; core's generic label otherwise). */
const stoppedLabel = (s: ContactView["suppression"]) => s?.label ?? ZQ_UI.stopped;

type Loaded =
  | { state: "loading" }
  | { state: "failed"; error: unknown }
  | { state: "ready"; contacts: ContactView[]; attachDefault: boolean };

/** "Email {document} {number}": the client's contacts with portal access (billing contacts ticked, up to five), "Attach the PDF", and the email as it will go. */
export function InvoiceSendDialog(props: {
  open: boolean;
  view: SendableView;
  onClose: () => void;
  onSent: (r: SendResult) => void;
}) {
  const { open, view: v } = props;
  const [loaded, setLoaded] = useState<Loaded>({ state: "loading" });
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [attach, setAttach] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [invalid, setInvalid] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const groupId = useId();
  const attachId = useId();
  const clientId = v.client.id;

  // The contacts and the client's "Attach PDF" setting (the switch's starting position), read when the dialog opens.
  useEffect(() => {
    if (!open) return;
    let alive = true;
    setLoaded({ state: "loading" });
    setError(null);
    setInvalid(new Set());
    api.client(clientId).then(
      (page) => {
        if (!alive) return;
        const { ticked } = invoiceRecipientChoices(page.contacts);
        const attachDefault = page.client.attachPdf === true;
        setPicked(new Set(ticked));
        setAttach(attachDefault);
        setLoaded({ state: "ready", contacts: page.contacts, attachDefault });
      },
      (e: unknown) => alive && setLoaded({ state: "failed", error: e }),
    );
    return () => {
      alive = false;
    };
  }, [open, clientId]);

  const choices = loaded.state === "ready" ? invoiceRecipientChoices(loaded.contacts).choices : [];
  const noneCan = loaded.state === "ready" && !choices.some((c) => c.block === null);
  // H1: some have portal access but none can see finance: say what to turn on (not "no portal access").
  const noneWithFinance = noneCan && choices.some((c) => c.block === "no_finance");
  const firstPicked = choices.find((c) => picked.has(c.id));
  const firstName = firstPicked ? firstNameOf(firstPicked.name) : "";
  const facts = previewFacts({
    type: v.type,
    number: v.number,
    issueDate: v.issueDate,
    dueDate: v.dueDate,
    totalMinor: v.totals?.totalMinor ?? null,
    currency: v.currency,
    parentNumber: v.parentLink?.number ?? null,
    reason: v.noteOf?.reason ?? null,
    parentBalanceMinor: v.type === "credit_note" ? (v.parentLink?.balanceMinor ?? null) : null,
    balanceMinor: v.balanceMinor,
    paidMinor: v.paidMinor,
    tdsMinor: v.tdsMinor ?? 0,
    issuer: v.issuer,
  });
  const body = previewBody(facts, firstName || "…", attach);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || loaded.state !== "ready") return;
    if (picked.size === 0) {
      setError(SEND_COPY.chooseOne);
      document.getElementById(`${groupId}-0`)?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const r = await invoicesApi.send(
        v.id,
        choices.filter((c) => picked.has(c.id)).map((c) => c.id),
        attach,
      );
      props.onSent(r);
    } catch (err) {
      if (err instanceof RequestError && err.code === "recipient_invalid" && err.extra.contactIds?.length)
        setInvalid(new Set(err.extra.contactIds));
      setError(sendErrorText(err, v.type));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      title={SEND_COPY.dialogTitle(v.type, v.number ?? "")}
      onClose={props.onClose}
      busy={busy}
      wide
    >
      <form className="sendd" noValidate onSubmit={submit}>
        <div className="sendd__form">
          {loaded.state === "loading" && (
            <p className="hint" role="status">
              Loading…
            </p>
          )}
          {loaded.state === "failed" && <Notice tone="error">{sendErrorText(loaded.error, v.type)}</Notice>}
          {noneCan && (
            <Notice tone="info">
              {noneWithFinance ? SEND_COPY.noneWithFinance : SEND_COPY.noneWithPortal}{" "}
              <Link to={`/clients/${encodeURIComponent(clientId)}?tab=contacts`} onClick={props.onClose}>
                {SEND_COPY.contactsTab}
              </Link>
            </Notice>
          )}
          {loaded.state === "ready" && (
            <>
              <fieldset
                className="radios sendd__to"
                aria-describedby={`${groupId}-hint${error ? ` ${groupId}-error` : ""}`}
              >
                <legend>{SEND_COPY.sendTo}</legend>
                <p className="hint" id={`${groupId}-hint`}>
                  {SEND_COPY.sendToHint}
                </p>
                {choices.map((c, i) => {
                  const bad = invalid.has(c.id);
                  // At most five: once five are ticked, the others wait (the server refuses a sixth).
                  const full = picked.size >= MAX_RECIPIENTS && !picked.has(c.id);
                  const why = `${groupId}-why-${i}`;
                  const described = [c.block ? why : "", bad ? `${groupId}-bad-${i}` : ""]
                    .filter(Boolean)
                    .join(" ");
                  return (
                    <label key={c.id} className={`check sendd__contact${c.block ? " is-off" : ""}`}>
                      <input
                        id={`${groupId}-${i}`}
                        type="checkbox"
                        checked={picked.has(c.id)}
                        disabled={c.block !== null || busy || full}
                        aria-invalid={bad || undefined}
                        aria-describedby={described || undefined}
                        onChange={(e) => {
                          const next = new Set(picked);
                          if (e.target.checked) next.add(c.id);
                          else next.delete(c.id);
                          setPicked(next);
                          setError(null);
                        }}
                      />
                      <span>
                        <span className="sendd__name">{c.name}</span>
                        <span className="sendd__meta">{c.email}</span>
                        {c.block && (
                          <span className="sendd__meta sendd__why" id={why}>
                            {c.block === "no_portal"
                              ? SEND_COPY.noPortal
                              : c.block === "stopped"
                                ? ZQ_UI.pickerStopped(stoppedLabel(c.suppression))
                                : SEND_COPY.noFinance}
                          </span>
                        )}
                        {bad && (
                          <span className="sendd__bad" id={`${groupId}-bad-${i}`}>
                            {sendErrorText(new RequestError(409, "recipient_invalid", ""), v.type)}
                          </span>
                        )}
                      </span>
                    </label>
                  );
                })}
                {error && <FieldError id={`${groupId}-error`}>{error}</FieldError>}
              </fieldset>
              <div className="sendd__attach">
                <div>
                  <p className="sendd__label" id={`${attachId}-label`}>
                    {SEND_COPY.attach}
                  </p>
                  <p className="hint" id={`${attachId}-hint`}>
                    {SEND_COPY.attachHint}
                  </p>
                </div>
                <Switch
                  id={attachId}
                  checked={attach}
                  onChange={setAttach}
                  labelledBy={`${attachId}-label`}
                  describedBy={`${attachId}-hint`}
                  disabled={busy}
                />
              </div>
            </>
          )}
        </div>
        <section className="sendd__preview" aria-labelledby={`${groupId}-pv`}>
          <h3 id={`${groupId}-pv`} className="sendd__label">
            {SEND_COPY.message}
          </h3>
          <dl className="sendd__head">
            <div>
              <dt>{SEND_COPY.from}</dt>
              <dd>{BILLING_FROM}</dd>
            </div>
            <div>
              <dt>{SEND_COPY.subject}</dt>
              <dd className="inv-subject">{previewSubject(facts)}</dd>
            </div>
          </dl>
          <div className="sendd__body">
            {body.paragraphs.map((p) => (
              <p key={p}>{p}</p>
            ))}
            <p>{body.closing}</p>
            <p>
              <span className="sendd__btn">{body.button}</span>
            </p>
          </div>
        </section>
        <div className="dialog__actions sendd__actions">
          <button type="button" className="btn btn--secondary" onClick={props.onClose} disabled={busy}>
            {SEND_COPY.cancel}
          </button>
          <button
            type="submit"
            className="btn btn--primary"
            disabled={busy || loaded.state !== "ready" || noneCan}
            aria-busy={busy || undefined}
          >
            <Send size={20} />
            {busy ? SEND_COPY.sending : SEND_COPY.send}
          </button>
        </div>
      </form>
    </Modal>
  );
}
