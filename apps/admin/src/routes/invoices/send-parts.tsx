import { type RefObject, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ConfirmDialog } from "../../components/confirm-dialog.tsx";
import { StatusPill } from "../../components/display.tsx";
import {
  Alert,
  Check,
  Clock,
  FileText,
  LifeBuoy,
  Lock,
  Mail,
  Pause,
  Play,
  Send,
} from "../../components/icons.tsx";
import { useToast } from "../../components/toast.tsx";
import {
  CARE_COPY,
  draftedBecause,
  hasReminders,
  periodText,
  REMINDER_COPY,
  type ReminderRowView,
  reminderActions,
  reminderDayLabel,
  reminderState,
  reminderStateText,
  remindersOf,
  SEND_COPY,
  sendErrorText,
  sendMapped,
  sendState,
  sendStateLabel,
  sendStateLook,
  sendWhen,
} from "../../lib/invoice-send.ts";
import { type InvoiceM54, type InvoiceView, invoicesApi, type SendResult } from "../../lib/invoices-api.ts";

export type SendableView = InvoiceView &
  InvoiceM54 & {
    parentLink?: { number: string | null; balanceMinor?: number | null } | null;
    noteOf?: { reason?: { code: string; text: string } | null } | null;
  };

const PILL_ICON = { clock: "clock", send: "send", check: "check", ban: "ban", alert: "alert" } as const;

/**
 * H2 (WCAG 2.4.3): an action that swaps or removes the control that had focus (Pause becomes Resume, Revoke goes) moves focus to what replaced it, or
 * to the panel's heading, once the page has the new view. `focusNext` is called before the reload; the pick runs when `view` changes.
 */
function useFocusAfterReload(view: unknown) {
  const pending = useRef<(() => HTMLElement | null) | null>(null);
  useEffect(() => {
    const pick = pending.current;
    if (!pick || view === undefined) return;
    pending.current = null;
    pick()?.focus();
  }, [view]);
  return (pick: () => HTMLElement | null) => {
    pending.current = pick;
  };
}

/** The connected element, else null (a control the new view no longer draws). */
const connected = <E extends HTMLElement>(el: E | null): E | null => (el?.isConnected ? el : null);

/** The emails of the document (newest first) with "Email to client" (first time) or "Email again", and "Revoke links". */
export function EmailsPanel(props: {
  view: SendableView;
  /** This member may email it now (the view's `actions.send`). */
  canSend: boolean;
  /** Show 07-U's lock line: off where the page's banner already says why it can't be voided (the owner sees 07-R's line there). */
  showLock: boolean;
  onEmail: () => void;
  onRevoked: () => void;
  /** The "Email to client" / "Email again" button, so the page can give it focus back when the send dialog closes (H2). */
  emailRef?: RefObject<HTMLButtonElement | null> | undefined;
}) {
  const { view: v } = props;
  const toast = useToast();
  const [revoking, setRevoking] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const revokeRef = useRef<HTMLButtonElement>(null);
  const focusNext = useFocusAfterReload(v);
  const rows = v.sends ?? [];
  const live = v.links?.live ?? 0;
  // L1: a row not queued yet waits for the PDF only while the PDF isn't ready; otherwise it is "Queued" like a queued row not sent yet.
  const pdfReady = v.pdf?.state === "ready";
  const waiting = rows.some((r) => sendState({ ...r, pdfReady }) === "waiting");
  const queued = rows.some((r) => sendState({ ...r, pdfReady }) === "queued");
  const pauses = hasReminders(v.type);
  // The void lock line (Q1): an emailed tax, export or proforma invoice can't be voided any more. A note is never voided anyway.
  const lockable = v.type === "tax_invoice" || v.type === "export_invoice" || v.type === "proforma";
  const emailed = rows.some((r) => r.cancelledAt === null);
  return (
    <section className="lead-panel inv-mail" aria-labelledby="inv-mail-h">
      <h2 id="inv-mail-h" className="lead-panel__title inv-mail__title" ref={headingRef} tabIndex={-1}>
        <Mail size={20} />
        {SEND_COPY.emailsHeading}
      </h2>
      {rows.length > 0 && (
        <ul className="deliv inv-mail__list">
          {rows.map((r) => {
            const state = sendState({ ...r, pdfReady });
            const look = sendStateLook(state);
            return (
              <li key={r.id} className="deliv__row">
                <dl className="inv-mail__row">
                  <div className="inv-mail__who">
                    <dt className="visually-hidden">{SEND_COPY.colTo}</dt>
                    <dd>
                      <span className="deliv__name">{r.contactName ?? r.email ?? "–"}</span>
                      {r.contactName && r.email && <span className="deliv__meta break">{r.email}</span>}
                    </dd>
                  </div>
                  {r.kind === "auto" ? (
                    <div>
                      <dt className="visually-hidden">{SEND_COPY.colSentBy}</dt>
                      <dd className="deliv__meta">{SEND_COPY.sentAutomatically}</dd>
                    </div>
                  ) : (
                    r.sentByName && (
                      <div className="inv-mail__by">
                        <dt className="deliv__meta">{SEND_COPY.colSentBy}</dt>
                        <dd className="deliv__meta">{r.sentByName}</dd>
                      </div>
                    )
                  )}
                  <div>
                    <dt className="visually-hidden">{SEND_COPY.colWhen}</dt>
                    <dd className="deliv__meta">{sendWhen(r.createdAt)}</dd>
                  </div>
                  <div className="inv-mail__state">
                    <dt className="visually-hidden">{SEND_COPY.colStatus}</dt>
                    <dd>
                      <StatusPill tone={look.tone} icon={PILL_ICON[look.icon]}>
                        {sendStateLabel(state)}
                      </StatusPill>
                    </dd>
                  </div>
                </dl>
              </li>
            );
          })}
        </ul>
      )}
      {waiting && (
        <p className="approval-line" data-state="pending">
          <FileText size={16} />
          <span>{SEND_COPY.waitingForPdf}</span>
        </p>
      )}
      {!waiting && queued && (
        <p className="approval-line" data-state="pending">
          <Clock size={16} />
          <span>{SEND_COPY.queued}</span>
        </p>
      )}
      {props.showLock && emailed && lockable && v.status !== "void" && (
        <p className="inv-mail__lock">
          <Lock size={16} />
          <span>{SEND_COPY.locked(v.type)}</span>
        </p>
      )}
      {props.canSend && (
        <div className="send-panel__actions">
          <button
            type="button"
            ref={props.emailRef}
            className={`btn ${rows.length === 0 ? "btn--primary" : "btn--secondary"} btn--block`}
            onClick={props.onEmail}
          >
            <Send size={20} />
            {rows.length === 0 ? SEND_COPY.emailToClient : SEND_COPY.emailAgain}
          </button>
          {(live > 0 || waiting) && (
            <button
              type="button"
              ref={revokeRef}
              className="btn btn--text btn--block"
              onClick={() => setRevoking(true)}
            >
              {SEND_COPY.revoke}
            </button>
          )}
        </div>
      )}
      <ConfirmDialog
        open={revoking}
        tone="danger"
        title={SEND_COPY.revokeTitle(v.number ?? "")}
        confirmLabel={SEND_COPY.revoke}
        onClose={() => setRevoking(false)}
        onConfirm={async () => {
          try {
            await invoicesApi.revokeLinks(v.id);
            setRevoking(false);
            toast("success", SEND_COPY.revoked);
            // "Revoke links" goes once no link is live: focus to the panel's heading (the button, if a send still waits).
            focusNext(() => connected(revokeRef.current) ?? headingRef.current);
            props.onRevoked();
            return undefined;
          } catch (e) {
            throw sendMapped(e, v.type);
          }
        }}
      >
        <p>{SEND_COPY.revokeBody(v.type)}</p>
        {pauses && <p>{SEND_COPY.revokePauses}</p>}
      </ConfirmDialog>
    </section>
  );
}

const NODE_ICON = { sent: Check, due: null, paused: Pause, skipped: null } as const;

/** The payment reminders as a schedule around the due date (07-U §5), the window, and pause or resume. */
export function RemindersPanel(props: {
  view: SendableView;
  canAct: boolean;
  /** The last send answered `remindersPaused`: say so first and offer "Resume reminders" at once. */
  offerResume: boolean;
  onChanged: () => void;
}) {
  const { view: v } = props;
  const toast = useToast();
  const [busy, setBusy] = useState<"pause" | "resume" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const pauseRef = useRef<HTMLButtonElement>(null);
  const resumeRef = useRef<HTMLButtonElement>(null);
  const focusNext = useFocusAfterReload(v);
  if (!hasReminders(v.type)) return null;
  const now = Date.now();
  // M2: a reminder whose day passed while paused is "missed while paused", and the banner shows only while a paused one is still ahead.
  const r = remindersOf(v.reminders, now);
  const rows: ReminderRowView[] = r.rows;
  const acts = reminderActions(rows, now);

  async function act(kind: "pause" | "resume") {
    setBusy(kind);
    setError(null);
    try {
      if (kind === "pause") await invoicesApi.pauseReminders(v.id);
      else await invoicesApi.resumeReminders(v.id);
      toast("success", kind === "pause" ? REMINDER_COPY.pausedDone : REMINDER_COPY.resumedDone);
      // H2: Pause becomes Resume and the other way round; with neither left, the panel's heading.
      const other = kind === "pause" ? resumeRef : pauseRef;
      focusNext(() => connected(other.current) ?? headingRef.current);
      props.onChanged();
    } catch (e) {
      setError(sendErrorText(e, v.type));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="lead-panel inv-remind" aria-labelledby="inv-remind-h">
      <h2 id="inv-remind-h" className="lead-panel__title inv-mail__title" ref={headingRef} tabIndex={-1}>
        <Clock size={20} />
        {REMINDER_COPY.heading}
      </h2>
      {!r.started || rows.length === 0 ? (
        <p className="muted inv-remind__empty">{REMINDER_COPY.notStarted(v.type)}</p>
      ) : (
        <>
          {(r.paused || (props.offerResume && acts.canResume)) && (
            <p className="approval-line" data-state="pending" role={props.offerResume ? "status" : undefined}>
              <Pause size={16} />
              <span>{REMINDER_COPY.paused}</span>
            </p>
          )}
          <ol className="remind">
            {rows.map((row) => {
              const state = reminderState(row);
              const Icon = NODE_ICON[state];
              return (
                <li
                  key={row.offset}
                  className="remind__row"
                  data-state={state}
                  data-due={row.offset === 0 || undefined}
                >
                  <span className="remind__node" aria-hidden="true">
                    {Icon && <Icon size={16} />}
                  </span>
                  <span className="remind__day">{reminderDayLabel(row.offset)}</span>
                  <span className="remind__state">{reminderStateText(row)}</span>
                </li>
              );
            })}
          </ol>
          {r.window && (
            <p className="hint inv-remind__window">{REMINDER_COPY.window(r.window.from, r.window.to)}</p>
          )}
        </>
      )}
      {error && (
        <p className="approval-line" data-state="rejected" role="alert">
          <Alert size={16} />
          <span>{error}</span>
        </p>
      )}
      {props.canAct && r.started && (acts.canPause || acts.canResume) && (
        <div className="send-panel__actions">
          {acts.canResume && (
            <button
              type="button"
              ref={resumeRef}
              className={`btn ${props.offerResume ? "btn--primary" : "btn--secondary"} btn--block`}
              onClick={() => act("resume")}
              disabled={busy !== null}
              aria-busy={busy === "resume" || undefined}
            >
              <Play size={20} />
              {REMINDER_COPY.resume}
            </button>
          )}
          {acts.canPause && (
            <button
              type="button"
              ref={pauseRef}
              className="btn btn--secondary btn--block"
              onClick={() => act("pause")}
              disabled={busy !== null}
              aria-busy={busy === "pause" || undefined}
            >
              <Pause size={20} />
              {REMINDER_COPY.pause}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

/** A care invoice: the plan it bills and its period; on a draft, why the system didn't issue it by itself (07-U §6). */
export function CareOrigin(props: { care: NonNullable<InvoiceM54["care"]>; canOpenPlan: boolean }) {
  const { care } = props;
  const because = care.auto && !care.auto.eligible ? draftedBecause(care.auto.reasons) : null;
  const period = periodText(care.periodStart, care.periodEnd);
  return (
    <>
      <p className="inv-origin">
        <LifeBuoy size={16} />
        <span>
          {props.canOpenPlan ? (
            <Link to={`/care-plans/${encodeURIComponent(care.planId)}`}>{CARE_COPY.carePlan}</Link>
          ) : (
            CARE_COPY.carePlan
          )}
          , {period}
        </span>
      </p>
      {because && (
        <p className="approval-line inv-care-why" data-state="pending">
          <Alert size={16} />
          <span>{because}</span>
        </p>
      )}
    </>
  );
}

/** The words of a finished send, for the toast: queued while the PDF is made, else sent to n contacts. */
export const sentToast = (r: SendResult) =>
  r.waitingForPdf ? SEND_COPY.waitingForPdf : SEND_COPY.sent(r.sends);
