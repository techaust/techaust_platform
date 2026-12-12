// M6.5 review part 1, finding 3 (RA-41; ADM-PAY-08): Payments › Credit at period end, for the Owner and the Accountant (`reports.finance`). The confirmed
// payments whose credit at a GST period's end may be an advance (on no invoice, or more than ₹1,000 over its invoices), by client, with the credit then and
// the day it has been held since, so the Owner refunds it, uses it or records it in GSTR-1 Table 11 for that period. A period picker (the latest ended period
// first, then the seven before it, by Settings › Tax's filing frequency), the existing `DataTable`, keyset "Show more". Figures are the server's; nothing is
// added up here. Settled by the lead on the safest reading, 2026-11-03 (08-C RA-41).
import "../../refunds.css";
import type { Role } from "@techaust/core/permissions";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { type Column, DataTable } from "../../components/data-table.tsx";
import { EmptyState } from "../../components/display.tsx";
import { FormField } from "../../components/form.tsx";
import { Wallet } from "../../components/icons.tsx";
import { KeysetFoot } from "../../components/keyset-foot.tsx";
import { LoadFailed, useLoad } from "../../components/states.tsx";
import { useShowMore } from "../../components/use-show-more.ts";
import { periodText, ZO_UI } from "../../lib/copy-zo.ts";
import { readPastEmptyPages } from "../../lib/keyset-pages.ts";
import { amountText, payErrorText } from "../../lib/payments.ts";
import { type CreditHeldRow, periodsFrom, refundsApi } from "../../lib/refunds-api.ts";
import { day } from "./parts.tsx";

export function CreditHeldTab(_props: { role: Role }) {
  const [period, setPeriod] = useState<string | undefined>(undefined);
  // M6–M7 audit AU32: a page of the bounded scan can hold no row and still name a next one: read on by itself (with the line), never stop there.
  const [checking, setChecking] = useState(false);
  const list = useLoad(async () => {
    try {
      const first = await refundsApi.creditHeld(period ? { period } : {});
      return await readPastEmptyPages(
        (c) =>
          c === undefined
            ? Promise.resolve(first)
            : refundsApi.creditHeld({ period: first.period, cursor: c }),
        undefined,
        { onEmpty: () => setChecking(true) },
      );
    } finally {
      setChecking(false);
    }
  }, period ?? "");
  // admin-10 C6, C16–C18 (RA-41: one period's figures): the shared pager. Another period starts the list again and a "Show more" still running for the old
  // one is dropped, so rows of the previous period are never added to the one now chosen; one press at a time; a failure on the foot's line.
  const pager = useShowMore({
    key: period ?? "",
    first: list.data,
    load: (c) => refundsApi.creditHeld({ ...(list.data ? { period: list.data.period } : {}), cursor: c }),
    idOf: (r: CreditHeldRow) => r.paymentId,
    errorText: payErrorText,
    readOn: true,
    firstChecking: checking,
  });
  const rows = pager.rows;
  const shown = list.data?.period;
  // the picker's periods start from the latest ended one the server named first (picking an older one keeps them all)
  const [base, setBase] = useState<{ period: string; frequency: "monthly" | "quarterly" } | null>(null);
  useEffect(() => {
    if (!base && list.data) setBase({ period: list.data.period, frequency: list.data.frequency });
  }, [base, list.data]);
  const options = base ? periodsFrom(base.period, base.frequency) : [];

  function showMore() {
    // the page on screen must be the chosen period's (a period just picked shows the old one until its first page arrives)
    if (!shown || list.state !== "ready" || (period !== undefined && shown !== period)) return;
    pager.showMore();
  }

  const columns: Column<CreditHeldRow>[] = [
    {
      key: "client",
      header: ZO_UI.creditHeldColClient,
      card: "title",
      cell: (r) => (
        <span>
          {r.clientName} <span className="docno">{r.clientCode}</span>
        </span>
      ),
    },
    {
      key: "received",
      header: ZO_UI.creditHeldColReceived,
      cell: (r) => (
        <span className="rf-state">
          <Link to={`/payments/${encodeURIComponent(r.paymentId)}`} className="tnum">
            {day(r.receivedOn)}
          </Link>
          {/* second review, M1 (L48): on this period's list by the day the money arrived, confirmed later */}
          {r.confirmedAfter && <span className="pay-lines__meta">{ZO_UI.creditHeldConfirmedAfter}</span>}
        </span>
      ),
    },
    {
      key: "since",
      header: ZO_UI.creditHeldColSince,
      cell: (r) => <span className="tnum">{day(r.heldSince)}</span>,
    },
    {
      key: "invoice",
      header: ZO_UI.creditHeldColOnInvoice,
      cell: (r) => ZO_UI.creditHeldOnInvoice(r.onInvoice),
    },
    {
      key: "credit",
      header: ZO_UI.creditHeldColCredit,
      align: "end",
      cell: (r) => <span className="tnum pay-lines__nowrap">{amountText(r.creditMinor, r.currency)}</span>,
    },
  ];

  return (
    <div className="rf-tab">
      <p className="hint rf-tab__lede">{ZO_UI.creditHeldLede}</p>
      {options.length > 0 && (
        <div className="rf-tab__period">
          <FormField id="ch-period" label={ZO_UI.creditHeldPeriod}>
            {(a) => (
              <select {...a} value={period ?? shown} onChange={(e) => setPeriod(e.target.value)}>
                {options.map((o) => (
                  <option key={o} value={o}>
                    {periodText(o)}
                  </option>
                ))}
              </select>
            )}
          </FormField>
        </div>
      )}
      {list.state === "failed" ? (
        <LoadFailed error={list.error} onRetry={() => list.reload()} />
      ) : pager.nothingYet && list.state === "ready" ? null : (
        <div className="clients-table pay-table rf-tab__table">
          <DataTable
            caption={ZO_UI.creditHeldTab}
            columns={columns}
            rows={rows}
            rowKey={(r) => r.paymentId}
            loading={list.state === "loading"}
            skeletonRows={4}
            empty={
              // AU32: only when no next page is left; otherwise the table stays with "Show more" below
              pager.empty ? (
                <EmptyState icon={<Wallet />} title={ZO_UI.creditHeldEmpty.replace(/\.$/, "")}>
                  {null}
                </EmptyState>
              ) : undefined
            }
          />
        </div>
      )}
      {/* AU32, AU50: "Show more" with its live line; with nothing found and pages left, the line stands where the list would be */}
      <KeysetFoot
        cursor={pager.next}
        loading={pager.loading}
        line={pager.line}
        moreLabel={ZO_UI.loadMore}
        onMore={showMore}
        failed={pager.error !== null}
      />
    </div>
  );
}
