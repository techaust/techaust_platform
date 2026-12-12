// The approvals queue's payment items (M6.1; ADM-APR-01, L18): the entries Staff recorded, waiting for the Owner's check or already checked. A payment is
// never decided here (`/approvals/:id/decide` answers `use_payment_verify`): each row opens the entry on Payments, where the Owner confirms or rejects it.
import { Link } from "react-router";
import { type PaymentApprovalItem, paymentsApi } from "../../api.ts";
import { type Column, DataTable } from "../../components/data-table.tsx";
import { EmptyState } from "../../components/display.tsx";
import { ClipboardCheck, Search } from "../../components/icons.tsx";
import { ShowMoreFoot } from "../../components/keyset-foot.tsx";
import { LoadFailed, useLoad } from "../../components/states.tsx";
import { useShowMore } from "../../components/use-show-more.ts";
import { paymentHref } from "../../lib/payment-href.ts";
import {
  moneyText,
  PAY_COPY,
  PAY_UI,
  payErrorText,
  pendingDecisionOf,
  WAITS_REFUND_LINE,
} from "../../lib/payments.ts";
import { day, PaymentPill } from "./parts.tsx";

export function PaymentApprovals(props: {
  owner: boolean;
  state: string | null;
  /** 07-ZW S17: an owner's empty pending list on the Approvals page says what it is empty of. */
  emptyLine?: string | undefined;
}) {
  const filter = props.state ? { status: props.state } : {};
  const list = useLoad(() => paymentsApi.approvals(filter), props.state ?? "all");
  // Visual review (low): the queue follows `next` with line 36's "Show more payments", as /payments does. admin-10 C16–C18: the shared pager; re-check
  // finding 6 kept: an empty page ends the list, whatever `next` it names.
  const pager = useShowMore({
    key: props.state ?? "all",
    first: list.data ? { items: list.data.approvals, next: list.data.next } : undefined,
    load: (c) =>
      paymentsApi
        .approvals({ ...filter, after: c })
        .then((r) => ({ items: r.approvals, next: r.approvals.length > 0 ? r.next : null })),
    idOf: (a: PaymentApprovalItem) => a.id,
    errorText: payErrorText,
  });
  const columns: Column<PaymentApprovalItem>[] = [
    {
      key: "date",
      header: PAY_COPY.dateReceived,
      card: "title",
      cell: (r) => (
        <Link to={paymentHref(r.payment.id)} className="tnum pay-row__link">
          {day(r.payment.receivedOn)}
        </Link>
      ),
    },
    {
      key: "client",
      header: PAY_UI.colClient,
      cell: (r) => (
        <span>
          {r.payment.clientName} <span className="docno pay-lines__code">{r.payment.clientCode}</span>
        </span>
      ),
    },
    {
      key: "amount",
      header: PAY_UI.colAmount,
      align: "end",
      cell: (r) => <span className="tnum">{moneyText(r.payment.amountMinor, r.payment.currency)}</span>,
    },
    { key: "by", header: PAY_UI.recordedBy, cell: (r) => <span>{r.requesterName ?? ""}</span> },
    { key: "at", header: PAY_UI.colStatus, cell: (r) => <PaymentPill status={r.payment.status} /> },
  ];
  if (list.state === "failed") return <LoadFailed error={list.error} onRetry={() => list.reload()} />;
  return (
    <div className="clients-table pay-table">
      <DataTable
        caption={PAY_COPY.toCheck}
        columns={columns}
        rows={pager.rows}
        rowKey={(r) => r.id}
        loading={list.state === "loading"}
        skeletonRows={3}
        actions={
          props.owner
            ? (r) =>
                r.payment.status === "pending_verification" ? (
                  // M6.3 staging fix 2 (L5): an entry asking for a proforma is confirmed only by issuing its tax invoice, from the proforma's page
                  <PendingAction payment={r.payment} />
                ) : null
            : undefined
        }
        empty={
          <EmptyState
            icon={props.state && props.state !== "pending" ? <Search /> : <ClipboardCheck />}
            title={(props.emptyLine ?? PAY_UI.noneToCheck).replace(/\.$/, "")}
          >
            {null}
          </EmptyState>
        }
      />
      <ShowMoreFoot pager={pager} label={PAY_UI.showMore} buttonClass="notes__more" />
    </div>
  );
}

/** The queue's action for a pending entry: "Confirm by issuing the tax invoice" on its proforma when it asks for one (L5), else "Confirm" (the entry on Payments). */
function PendingAction(props: { payment: PaymentApprovalItem["payment"] }) {
  const p = props.payment;
  const decision = pendingDecisionOf(p);
  const hidden = <span className="visually-hidden">{` ${p.clientName} ${day(p.receivedOn)}`}</span>;
  // M6.3 staging fixes, review M3: money above the proforma's balance can't be confirmed by issuing. The queue holds Staff entries, decided by Reject on the
  // entry (`reject`); an online payment's line would say it waits for a refund (`refund`, never in this queue).
  if (decision.kind === "refund") return <span className="pay-row__refund">{WAITS_REFUND_LINE}</span>;
  return decision.kind === "issue" ? (
    <Link to={`/invoices/${encodeURIComponent(decision.proformaId)}`} className="btn btn--secondary">
      {PAY_UI.confirmByIssuing}
      {hidden}
    </Link>
  ) : (
    <Link to={paymentHref(p.id)} className="btn btn--secondary">
      {decision.kind === "reject" ? PAY_COPY.reject : PAY_COPY.confirm}
      {hidden}
    </Link>
  );
}
