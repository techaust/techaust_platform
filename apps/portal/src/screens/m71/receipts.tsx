// Receipts (M7.1; POR-07, L20; run file G.4): the organisation's receipts (M6.5: one for every confirmed payment, never a void one) and its issued credit
// notes, newest first, 50 a page, as a table from md up and a labelled card per row on phones: Number, Date, Amount, For, Download PDF. A receipt's PDF is
// M6.5's route, a credit note's the invoice family's; a credit note's invoice links to its page when the client may open it. Finance contacts only (the API
// answers the plain 404 otherwise; Researched 2026-10-28, 08-C RB-31). Words: copy-zp.ts C1, C11, G1 (approved); 07-ZO's "Receipt".
import { PORTAL_RECEIPT_COPY } from "@techaust/core/copy-zo";
import { Fragment, type ReactNode, useEffect } from "react";
import { Link } from "react-router";
import { invoicesApi, portalApi, type ReceiptItem } from "../../api.ts";
import { DocNumber } from "../../components/doc-number.tsx";
import { RTable } from "../../components/document/rtable.tsx";
import { FileCheck } from "../../components/icons.tsx";
import { LoadProblemScreen } from "../../components/load-problem.tsx";
import { More } from "../../components/more.tsx";
import { PageTitle } from "../../components/shell/portal-shell.tsx";
import { COPY } from "../../copy.ts";
import { INV } from "../../copy-invoices.ts";
import { GAP, ZP } from "../../copy-zp.ts";
import { ZX_COPY } from "../../copy-zx.ts";
import { forText } from "../../lib/m71.ts";
import { moneyText } from "../../lib/money.ts";
import { dateText } from "../../lib/offers.ts";
import { usePaged } from "../../lib/paged.ts";
import { useMe } from "../../session.tsx";
import { NotFoundScreen, ScreenSkeleton } from "../home.tsx";
import { invoiceHref } from "../invoices.tsx";
import { DownloadButton, type Downloads, EmptyLine, useDownloads } from "./shared.tsx";

const fileOf = (r: ReceiptItem) => `${(r.numberDisplay ?? "receipt").replace(/[^A-Za-z0-9-]+/g, "-")}.pdf`;

/** `/receipts`. */
const readReceipts = async (after?: string) => {
  const r = await portalApi.receipts(after);
  return { rows: r.items, next: r.next };
};

export function ReceiptsRoute() {
  const me = useMe();
  const list = usePaged<ReceiptItem>(readReceipts);
  const { page } = list;
  useEffect(() => {
    if (me.canSeeFinance) page();
  }, [page, me.canSeeFinance]);
  if (!me.canSeeFinance) return <NotFoundScreen homeHref="/" />;
  if (list.error && !list.rows)
    return <LoadProblemScreen title={ZP.navReceipts} error={list.error} onRetry={list.retry} />;
  if (!list.rows) return <ScreenSkeleton label={COPY.loading} />;
  return (
    <ReceiptsScreen
      items={list.rows}
      more={<More next={list.next} busy={list.busy} problem={list.moreProblem} onMore={list.more} />}
    />
  );
}

export function ReceiptsScreen(props: { items: ReceiptItem[]; more?: ReactNode }) {
  const downloads = useDownloads();
  return (
    <div className="screen inv-sheet">
      <header className="screen__head">
        <PageTitle text={ZP.navReceipts} className="screen__title">
          {ZP.navReceipts}
        </PageTitle>
      </header>
      {props.items.length === 0 ? (
        <EmptyLine icon={<FileCheck size={24} />}>{ZP.receiptsListEmpty}</EmptyLine>
      ) : (
        <ReceiptsTable items={props.items} downloads={downloads} />
      )}
      {props.more}
    </div>
  );
}

function ReceiptsTable(props: { items: ReceiptItem[]; downloads: Downloads }) {
  const { downloads } = props;
  return (
    <RTable
      caption={ZP.receiptsList}
      showCaption
      className="m71-receipts"
      rowKey={(r) => r.id}
      rows={props.items}
      columns={[
        {
          key: "number",
          label: ZP.colNumber,
          lead: true,
          cell: (r) => (
            <span className="m71-receipts__num">
              <span className="docno">
                <DocNumber text={r.numberDisplay ?? "–"} />
              </span>
              <span className="m71-receipts__kind">
                {r.kind === "receipt" ? PORTAL_RECEIPT_COPY.receiptLink : INV.types.credit_note}
              </span>
            </span>
          ),
        },
        {
          key: "date",
          label: ZP.colDate,
          cell: (r) => <span className="nowrap">{dateText(r.issueDate)}</span>,
        },
        {
          key: "amount",
          label: ZP.colAmount,
          num: true,
          cell: (r) => <span className="nowrap">{moneyText(r.amountMinor, r.currency)}</span>,
        },
        {
          key: "for",
          label: ZP.colFor,
          cell: (r) =>
            r.kind === "credit_note" && r.for.invoiceId && r.for.numbers[0] ? (
              <Link to={invoiceHref(r.for.invoiceId)} className="docno">
                <DocNumber text={r.for.numbers[0]} />
              </Link>
            ) : (
              <span className="m71-receipts__for">
                <ForList f={r.for} />
              </span>
            ),
        },
        {
          key: "pdf",
          label: <span className="visually-hidden">{ZP.downloadPdf}</span>,
          cell: (r) => (
            <DownloadButton
              id={r.id}
              label={ZP.downloadPdf}
              what={r.numberDisplay ?? ""}
              downloads={downloads}
              onPress={() =>
                downloads.run(
                  r.id,
                  () => (r.kind === "receipt" ? invoicesApi.receiptPdf(r.id) : invoicesApi.pdf(r.id)),
                  fileOf(r),
                  // P-C11 (07-ZX X18): signed in, a PDF that can't be found
                  ZX_COPY.pdfMissing,
                )
              }
            />
          ),
        },
      ]}
    />
  );
}

/** A receipt's invoices as `forText` words them, each number breaking only after a "/" (P-V2: wider text spacing on a tablet). */
function ForList({ f }: { f: { numbers: readonly string[]; more: number } }) {
  if (f.numbers.length === 0) return <>{forText(f)}</>;
  return (
    <>
      {f.numbers.map((n, i) => (
        <Fragment key={n}>
          {i > 0 && ", "}
          <DocNumber text={n} />
        </Fragment>
      ))}
      {f.more > 0 && ` ${GAP.forMore(f.more)}`}
    </>
  );
}
