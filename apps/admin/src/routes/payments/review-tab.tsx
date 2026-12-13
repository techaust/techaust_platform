// "Needs review" (M6.2; run file G2; ADM-PAY-02, ADM-PAY-07, ADM-G-09): the online payments the system couldn't settle on its own, oldest first, each with its
// reason in 07-ZI S20's words. The Owner's actions: "Open payment" (the entry dialog, whose "Confirm" is `POST /payments/:id/verify`: money moves only there or by
// "Confirm by issuing the tax invoice"), "Try again" (the re-fetch, or the automatic tax invoice again, where the item allows it) and "Mark as resolved", which is
// a record only and offers just the resolutions the money is already in (early check 2, finding 5). Nothing here adds up an amount.
import type { Role } from "@techaust/core/permissions";
import { type ReactNode, useState } from "react";
import { Link } from "react-router";
import { paymentsApi, type ReviewItem, type ReviewResolution } from "../../api.ts";
import { type Column, DataTable } from "../../components/data-table.tsx";
import { Modal, useRefusalFocus } from "../../components/dialog.tsx";
import { EmptyState, When } from "../../components/display.tsx";
import { FormField, FormNote } from "../../components/form.tsx";
import { CheckCircle } from "../../components/icons.tsx";
import { ShowMoreFoot } from "../../components/keyset-foot.tsx";
import { LoadFailed, useLoad } from "../../components/states.tsx";
import { useToast } from "../../components/toast.tsx";
import { Notice } from "../../components/ui.tsx";
import { useShowMore } from "../../components/use-show-more.ts";
import { allowed } from "../../lib/access.ts";
import { DISPUTE_KINDS, RECORD_KINDS, ZO_UI } from "../../lib/copy-zo.ts";
import { REVIEW_IDS } from "../../lib/copy-zw.ts";
import {
  advanceBlockerLine,
  allowedResolutions,
  canRetry,
  GW,
  GW_UI,
  gatewayName,
  gwErrorText,
  itemReason,
  RESOLUTION_LABELS,
} from "../../lib/gateway.ts";
import { INV_COPY, typeLabel } from "../../lib/invoices.ts";
import { moneyText } from "../../lib/payments.ts";
import { ReviewRefund } from "./refunds-tab.tsx";

/** What tells two rows apart for a screen reader: the amount and the document (or the client). */
const rowName = (r: ReviewItem) =>
  [
    r.amount_minor !== null ? moneyText(r.amount_minor, r.currency ?? "INR") : null,
    r.document_number ?? r.client_name,
  ]
    .filter(Boolean)
    .join(" ");

/** 07-ZW S31 (admin-10 M8): the gateway's ids an item carries (its payment, its link), so the money can be traced. */
const OK_RETRY = { processed: true, duplicate: true, issued: true, already_issued: true } as const;

function gatewayIds(r: ReviewItem): { label: string; value: string }[] {
  const f = r.facts ?? {};
  const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  const out: { label: string; value: string }[] = [];
  const pay = text(f.paymentId);
  const link = text(f.linkId);
  if (pay) out.push({ label: REVIEW_IDS.paymentId, value: pay });
  if (link) out.push({ label: REVIEW_IDS.linkId, value: link });
  return out;
}

/** The ids as a small list of label and value, in mono so they can be read and copied exactly; for a link we don't know, where to look them up. */
function GatewayIds({ item }: { item: ReviewItem }) {
  const ids = gatewayIds(item);
  if (ids.length === 0) return null;
  return (
    <>
      <dl className="pay-ids">
        {ids.map((x) => (
          <div key={x.label} className="pay-ids__row">
            <dt>{x.label}</dt>
            <dd className="mono">{x.value}</dd>
          </div>
        ))}
      </dl>
      {item.kind === "unknown_link" && (
        <span className="pay-ids__find">{REVIEW_IDS.find(gatewayName(item.provider))}</span>
      )}
    </>
  );
}

export function ReviewList(props: {
  role: Role;
  onChanged: () => void;
  /** The payment's entry dialog (the page's own, so Confirm and its step-up work as on the other tabs). */
  entry: (id: string, close: () => void, changed: (toast: string) => void) => ReactNode;
}) {
  const owner = allowed(props.role, "payments.review");
  const toast = useToast();
  const list = useLoad(() => paymentsApi.review({ status: "open" }), "open");
  const [open, setOpen] = useState<string | null>(null);
  const [resolving, setResolving] = useState<ReviewItem | null>(null);
  const [retrying, setRetrying] = useState<string | null>(null);
  const [retried, setRetried] = useState<{ id: string; ok: boolean; text: string } | null>(null);
  // M6.5 (L7, L40): "Record this refund" / "Record lost dispute" (the Owner; the refund route holds every ledger rule)
  const [recording, setRecording] = useState<ReviewItem | null>(null);
  const canRecord = allowed(props.role, "refunds.issue");
  // admin-10 C16–C18: the shared pager (busy, one press at a time, a failure on its own line with Try again); an empty page ends the list
  const [tick, setTick] = useState(0);
  const pager = useShowMore({
    key: `open|${tick}`,
    first: list.data,
    load: (c) =>
      paymentsApi
        .review({ status: "open", after: c })
        .then((r) => ({ items: r.items, next: r.items.length > 0 ? r.next : null })),
    idOf: (x: ReviewItem) => x.id,
    errorText: gwErrorText,
  });
  const rows = pager.rows;

  function reload() {
    setTick((n) => n + 1);
    list.reload(true);
    props.onChanged();
  }

  async function retry(it: ReviewItem) {
    setRetrying(it.id);
    setRetried(null);
    try {
      const r = await paymentsApi.retryReview(it.id);
      const said = GW_UI.retried[r.result] ?? GW_UI.retried.other;
      const blockers = (r.blockers ?? []).map(advanceBlockerLine);
      const text = [said, ...blockers].join(" ");
      setRetried({ id: it.id, ok: r.result !== "blocked", text });
      // admin-10 M8: an item that still needs review is neither a success nor a failure: an information toast
      toast(r.result === "blocked" ? "error" : r.result in OK_RETRY ? "success" : "info", text);
      reload();
    } catch (e) {
      setRetried({ id: it.id, ok: false, text: gwErrorText(e) });
      toast("error", gwErrorText(e));
    } finally {
      setRetrying(null);
    }
  }

  const reasonCell = (r: ReviewItem) => (
    <span className="pay-reason">
      {/* M6.3 (run file G2): the item's gateway (a proper name) leads its reason, a tag rather than a sixth column, so the reason keeps its width */}
      <span className="pay-reason__gw">{gatewayName(r.provider)}</span>
      <span>{itemReason(r)}</span>
      <GatewayIds item={r} />
      {/* admin-10 C17: what "Try again" found stays on the row (the toast is its echo) */}
      {retried?.id === r.id && (
        <span className={retried.ok ? "pay-ids__find" : "pay-retry-failed"}>{retried.text}</span>
      )}
      {/* S21 "Open payment": the entry dialog, whose Confirm is POST /payments/:id/verify (the money moves only there) */}
      {r.payment_id && (
        <button
          type="button"
          className="btn btn--text pay-reason__open"
          onClick={() => setOpen(r.payment_id)}
        >
          {GW.openPayment}
          <span className="visually-hidden">{` ${moneyText(r.amount_minor ?? 0, r.currency ?? "INR")}`}</span>
        </button>
      )}
    </span>
  );

  const columns: Column<ReviewItem>[] = [
    {
      key: "arrived",
      header: GW_UI.colArrived,
      card: "title",
      cell: (r) => <When ms={r.created_at} />,
    },
    {
      key: "reason",
      header: GW_UI.colReason,
      width: "34%",
      // in the card layout the reason stands under the date, across the card (cardSub)
      card: "hidden",
      cell: (r) => reasonCell(r),
    },
    {
      key: "client",
      header: GW_UI.colClient,
      cell: (r) =>
        r.client_id && r.client_name ? (
          <Link to={`/clients/${encodeURIComponent(r.client_id)}`}>{r.client_name}</Link>
        ) : (
          <span className="pay-lines__meta">{GW_UI.noClient}</span>
        ),
    },
    {
      key: "document",
      header: GW_UI.colDocument,
      cell: (r) =>
        r.document_id ? (
          <Link to={`/invoices/${encodeURIComponent(r.document_id)}`} className="docno">
            {r.document_number ?? (r.document_type ? typeLabel(r.document_type as never) : "…")}
          </Link>
        ) : (
          <span className="pay-lines__meta">–</span>
        ),
    },
    {
      key: "amount",
      header: GW_UI.colAmount,
      align: "end",
      cell: (r) =>
        r.amount_minor !== null ? (
          <span className="tnum pay-lines__nowrap">{moneyText(r.amount_minor, r.currency ?? "INR")}</span>
        ) : (
          <span className="pay-lines__meta">–</span>
        ),
    },
  ];

  return (
    <>
      {list.state === "failed" ? (
        <LoadFailed error={list.error} onRetry={() => list.reload()} />
      ) : (
        <div className="clients-table pay-table pay-review">
          <DataTable
            caption={GW.needsReview}
            columns={columns}
            rows={rows}
            rowKey={(r) => r.id}
            cardSub={(r) => reasonCell(r)}
            loading={list.state === "loading"}
            skeletonRows={3}
            actions={
              owner
                ? (r) => (
                    <span className="pay-review__acts">
                      {canRetry(r) && (
                        <button
                          type="button"
                          className="btn btn--secondary"
                          disabled={retrying !== null}
                          aria-busy={retrying === r.id || undefined}
                          onClick={() => void retry(r)}
                        >
                          {retrying === r.id ? "Working…" : GW.tryAgain}
                          <span className="visually-hidden">{` ${rowName(r)}`}</span>
                        </button>
                      )}
                      {canRecord && r.payment_id && RECORD_KINDS.includes(r.kind) && (
                        <button type="button" className="btn btn--primary" onClick={() => setRecording(r)}>
                          {DISPUTE_KINDS.includes(r.kind) ? ZO_UI.recordLostDispute : ZO_UI.recordThisRefund}
                          <span className="visually-hidden">{` ${rowName(r)}`}</span>
                        </button>
                      )}
                      <button type="button" className="btn btn--secondary" onClick={() => setResolving(r)}>
                        {GW.markResolved}
                        <span className="visually-hidden">{` ${rowName(r)}`}</span>
                      </button>
                    </span>
                  )
                : undefined
            }
            empty={
              <EmptyState icon={<CheckCircle />} title={GW.nothingToReview.replace(/\.$/, "")}>
                {null}
              </EmptyState>
            }
          />
        </div>
      )}
      <ShowMoreFoot pager={pager} label="Show more" buttonClass="notes__more" />
      {open &&
        props.entry(
          open,
          () => setOpen(null),
          (text) => {
            setOpen(null);
            toast("success", text);
            reload();
          },
        )}
      {recording && (
        <ReviewRefund
          item={recording}
          onClose={() => setRecording(null)}
          onDone={(t) => {
            setRecording(null);
            toast("success", t);
            reload();
          }}
        />
      )}
      {resolving && (
        <ResolveDialog
          item={resolving}
          onClose={() => setResolving(null)}
          onDone={() => {
            setResolving(null);
            toast("success", GW_UI.resolveDone);
            reload();
          }}
        />
      )}
    </>
  );
}

/** "Mark as resolved": only what the money already is (the payment read first), with an optional note (≤ 500, never in the audit log). */
function ResolveDialog(props: { item: ReviewItem; onClose: () => void; onDone: () => void }) {
  const it = props.item;
  const pay = useLoad(
    () => (it.payment_id ? paymentsApi.get(it.payment_id) : Promise.resolve(null)),
    it.payment_id ?? "none",
  );
  const payment = pay.state === "ready" && pay.data ? pay.data.payment : null;
  const options = pay.state === "loading" ? [] : allowedResolutions(it.kind, payment);
  const [choice, setChoice] = useState<ReviewResolution | null>(null);
  const picked = choice && options.includes(choice) ? choice : (options[0] ?? null);
  const [note, setNote] = useState("");
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const refusal = useRefusalFocus();

  async function submit() {
    if (!picked) return;
    setBusy(true);
    setFailure(null);
    try {
      await paymentsApi.resolveReview(it.id, { resolution: picked, note: note.trim() || null });
      props.onDone();
    } catch (e) {
      setFailure(gwErrorText(e));
      refusal.show();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open title={GW.markResolved} onClose={props.onClose} busy={busy} className="dialog--pay">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="dialog__body pay-form">
          <FormNote />
          <div className="pay-review__item">
            <p>{itemReason(it)}</p>
            <GatewayIds item={it} />
            {it.amount_minor !== null && (
              <p className="tnum">
                {moneyText(it.amount_minor, it.currency ?? "INR")}
                {it.document_number && <span className="pay-lines__meta">{` ${it.document_number}`}</span>}
              </p>
            )}
          </div>
          {pay.state === "failed" ? (
            <LoadFailed error={pay.error} onRetry={() => pay.reload()} headingLevel={3} />
          ) : pay.state === "loading" ? (
            <div aria-busy="true">
              <span className="skeleton" style={{ width: "70%" }} />
            </div>
          ) : (
            <fieldset className="pay-resolve">
              <legend>{GW_UI.resolveLegend}</legend>
              {options.map((o) => (
                <label key={o} className="pay-resolve__opt">
                  <input
                    type="radio"
                    name="pay-resolution"
                    value={o}
                    checked={picked === o}
                    onChange={() => setChoice(o)}
                  />
                  {RESOLUTION_LABELS[o]}
                </label>
              ))}
            </fieldset>
          )}
          <FormField id="pay-resolve-note" label={GW_UI.resolveNote} optional>
            {(a) => (
              <textarea
                {...a}
                rows={3}
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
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
          <button
            type="submit"
            className="btn btn--primary"
            disabled={busy || !picked || pay.state !== "ready"}
            aria-busy={busy || undefined}
          >
            {busy ? "Working…" : GW.markResolved}
          </button>
        </div>
      </form>
    </Modal>
  );
}
