// M6.5 (run file G4; ADM-PAY-08, L44–L46): the Refunds tab of Payments, every refund newest first with its state (a chip filter: all, or one state), the
// Owner's "Try again" and "Cancel refund" on the open ones; and the refund dialog opened from a "Needs review" item ("Record this refund" for a refund made in
// the gateway's dashboard, "Record lost dispute" for a chargeback, L7, L40), with the invoice's ledger read first so the dialog knows what the payment holds.
import "../../refunds.css";
import type { Role } from "@techaust/core/permissions";
import { REFUND_STATUSES, type RefundStatus } from "@techaust/core/refunds";
import { useState } from "react";
import { Link } from "react-router";
import { paymentsApi, type ReviewItem } from "../../api.ts";
import { type Column, DataTable, FilterBar } from "../../components/data-table.tsx";
import { Modal } from "../../components/dialog.tsx";
import { EmptyState } from "../../components/display.tsx";
import { RotateCcw } from "../../components/icons.tsx";
import { ShowMoreFoot } from "../../components/keyset-foot.tsx";
import { LoadFailed, useLoad } from "../../components/states.tsx";
import { useToast } from "../../components/toast.tsx";
import { useShowMore } from "../../components/use-show-more.ts";
import { allowed } from "../../lib/access.ts";
import { DISPUTE_KINDS, ZO_UI } from "../../lib/copy-zo.ts";
import { INV_COPY } from "../../lib/invoices.ts";
import { moneyText, payErrorText } from "../../lib/payments.ts";
import { type RefundView, refundsApi } from "../../lib/refunds-api.ts";
import { day } from "./parts.tsx";
import { RefundDialog } from "./refund-dialog.tsx";
import { isOpen, needsInr, RefundActions, RefundInrButton, RefundState } from "./refund-parts.tsx";

/** The IST day of a moment (UTC ms). */
const istDay = (ms: number) => new Date(ms + 19_800_000).toISOString().slice(0, 10);

// code stream Q3: core's list, not a second copy of it
const STATES: readonly RefundStatus[] = REFUND_STATUSES;

export function RefundsTab(props: { role: Role }) {
  const toast = useToast();
  const [status, setStatus] = useState<RefundStatus | null>(null);
  const [tick, setTick] = useState(0);
  const list = useLoad(() => refundsApi.list(status ? { status } : {}), `${status ?? ""}:${tick}`);
  // admin-10 C16–C18: the shared pager (busy, one press at a time, a failure on its own line with Try again); an empty page ends the list
  const pager = useShowMore({
    key: `${status ?? ""}:${tick}`,
    first: list.data,
    load: (cursor) =>
      refundsApi
        .list({ ...(status ? { status } : {}), cursor })
        .then((r) => ({ items: r.items, next: r.items.length > 0 ? r.next : null })),
    idOf: (x: RefundView) => x.id,
    errorText: payErrorText,
  });
  const rows = pager.rows;

  const changed = (t: string) => {
    toast("success", t);
    setTick((n) => n + 1);
  };

  const owner = allowed(props.role, "refunds.issue");
  const columns: Column<RefundView>[] = [
    {
      key: "asked",
      header: ZO_UI.colRequested,
      card: "title",
      cell: (r) => (
        <Link to={`/payments/${encodeURIComponent(r.paymentId)}`} className="tnum rf-date">
          {day(istDay(r.requestedAt))}
        </Link>
      ),
    },
    {
      key: "client",
      header: ZO_UI.colClient,
      cell: (r) => (
        <span>
          {r.clientName ?? ""} {r.clientCode && <span className="docno">{r.clientCode}</span>}
        </span>
      ),
    },
    { key: "how", header: ZO_UI.colWay, cell: (r) => ZO_UI.origin(r.origin, r.provider) },
    { key: "reason", header: ZO_UI.colReason, cell: (r) => ZO_UI.reason[r.reasonCode] },
    {
      key: "amount",
      header: ZO_UI.colAmount,
      align: "end",
      cell: (r) => <span className="tnum pay-lines__nowrap">{moneyText(r.amountMinor, r.currency)}</span>,
    },
    { key: "status", header: ZO_UI.colStatus, cell: (r) => <RefundState row={r} /> },
  ];

  return (
    <div className="rf-tab">
      <FilterBar
        groups={[
          {
            key: "status",
            label: ZO_UI.colStatus,
            options: STATES.map((s) => ({ value: s, label: ZO_UI.status[s] })),
            selected: status ? [status] : [],
          },
        ]}
        onToggle={(_g, v) => setStatus((s) => (s === v ? null : (v as RefundStatus)))}
        onClear={() => setStatus(null)}
        // review part 2, P2-8: "1 refund", "{n} refunds", "50+ refunds" (S44)
        result={list.state === "ready" ? ZO_UI.refundCount(rows.length, pager.next !== null) : ""}
      />
      {list.state === "failed" ? (
        <LoadFailed error={list.error} onRetry={() => list.reload()} />
      ) : (
        <div className="clients-table pay-table rf-tab__table">
          <DataTable
            caption={ZO_UI.refundsTab}
            columns={columns}
            rows={rows}
            rowKey={(r) => r.id}
            loading={list.state === "loading"}
            skeletonRows={4}
            actions={
              owner
                ? (r) =>
                    isOpen(r.status) ? (
                      <RefundActions row={r} onChanged={changed} />
                    ) : needsInr(r) ? (
                      <RefundInrButton row={r} onChanged={changed} />
                    ) : null
                : undefined
            }
            empty={
              <EmptyState
                icon={<RotateCcw />}
                title={status ? ZO_UI.refundsEmptyFiltered : ZO_UI.refundsEmpty}
              >
                {null}
              </EmptyState>
            }
          />
        </div>
      )}
      <ShowMoreFoot pager={pager} label={ZO_UI.loadMore} buttonClass="notes__more" />
    </div>
  );
}

/**
 * The refund dialog for a "Needs review" item (L7, L40): the payment is read (its gateway and amount) and, when the item names an invoice, that invoice's
 * Payments panel (its excess, what the payment holds there and can give back), so the record draws on the same money a refund would.
 */
export function ReviewRefund(props: {
  item: ReviewItem;
  onClose: () => void;
  onDone: (toast: string) => void;
}) {
  const it = props.item;
  const paymentId = it.payment_id ?? "";
  const pay = useLoad(() => paymentsApi.get(paymentId), paymentId);
  const panel = useLoad(
    () => (it.document_id ? paymentsApi.invoicePanel(it.document_id) : Promise.resolve(null)),
    it.document_id ?? "",
  );
  const dispute = DISPUTE_KINDS.includes(it.kind);
  // Review part 2, P2-13: the dialog opens at once, its body a skeleton (or the failed read with "Try again") while the payment and the invoice load, so
  // the press is never dead; Escape and Cancel close it as usual.
  if (pay.state !== "ready" || panel.state !== "ready")
    return (
      <Modal
        open
        title={dispute ? ZO_UI.disputeTitle : ZO_UI.recordTitle}
        onClose={props.onClose}
        className="dialog--refund"
      >
        {pay.state === "failed" || panel.state === "failed" ? (
          <LoadFailed
            error={pay.state === "failed" ? pay.error : panel.error}
            onRetry={() => {
              pay.reload();
              panel.reload();
            }}
          />
        ) : (
          <div className="dialog__body" aria-busy="true">
            <span className="skeleton" style={{ width: "60%" }} />
            <span className="skeleton" style={{ width: "80%" }} />
            <span className="skeleton" style={{ width: "45%" }} />
          </div>
        )}
        <div className="dialog__actions">
          <button type="button" className="btn btn--secondary" onClick={props.onClose}>
            {INV_COPY.cancel}
          </button>
        </div>
      </Modal>
    );
  const p = pay.data.payment;
  const doc = panel.data;
  const held = doc?.payments.find((x) => x.paymentId === p.id);
  const free = (doc as { receipts?: Record<string, { freeMinor: number }> } | null)?.receipts?.[p.id]
    ?.freeMinor;
  const settledOn = new Date(it.created_at + 19_800_000).toISOString().slice(0, 10);
  return (
    <RefundDialog
      mode={dispute ? "chargeback" : "outside"}
      payments={[
        {
          id: p.id,
          receivedOn: p.receivedOn,
          currency: p.currency,
          freeMinor: free ?? 0,
          holdingMinor: held?.heldMinor,
          provider: p.provider,
          status: p.status,
          amountMinor: p.amountMinor,
        },
      ]}
      document={
        doc && it.document_id
          ? {
              id: it.document_id,
              number: it.document_number,
              type: doc.type,
              updatedAt: doc.updatedAt,
              excessMinor: doc.excessMinor,
            }
          : undefined
      }
      prefill={{
        amountMinor: it.amount_minor ?? undefined,
        providerRefundId: typeof it.facts?.refundId === "string" ? it.facts.refundId : undefined,
        settledOn,
      }}
      onClose={props.onClose}
      onDone={props.onDone}
    />
  );
}
