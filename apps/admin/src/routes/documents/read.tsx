// A proposal or estimate to read (M4.3, ADM-PROP-05, ADM-EST-02): a sent version exactly as it was frozen (`computed`, never worked out
// again), or a draft for a role that may read but not change it. The page reads like the document: its sections in order, the estimate
// section with the lines, the tax preview and the payment schedule. Beside it: what can happen next (a new version, or for an accepted
// estimate an invoice draft or a care plan), the PDF of a sent version (M4.4) and the versions. T7: a never-accepted offer whose personal
// details were erased says so in a banner at the top (07-ZG line 1); its PDF panel says the PDF was deleted (line 2), and it is never sent again
// ("Send again" and the PDF's "Try again" are gone; "Revoke links" stays). Settled by the lead on the safest reading, 2026-10-30 (08-C RB-37).
import { istDate, toIsoDate } from "@techaust/core/dates";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { catalogueApi } from "../../api.ts";
import { PageHeader } from "../../components/display.tsx";
import { Calendar as CalendarIcon, CheckCircle, FileText, Receipt } from "../../components/icons.tsx";
import { Markdown } from "../../components/markdown.tsx";
import { RebuildPdf } from "../../components/rebuild-pdf.tsx";
import { useLoad } from "../../components/states.tsx";
import { useToast } from "../../components/toast.tsx";
import { Notice } from "../../components/ui.tsx";
import { allowed } from "../../lib/access.ts";
import { TIER_LABELS } from "../../lib/care.ts";
import { erasedBanner, isErased } from "../../lib/copy-zg.ts";
import {
  careOfLines,
  convertedDraftLine,
  convertedLine,
  convertedToCare,
  DOC_COPY,
  DOC_PENDING,
  DOC_TOASTS,
  dayText,
  discountSources,
  formatIstDay,
  isRequiredSection,
  moneyText,
  OPEN_IT,
  openDraftLabel,
  recipientLine,
  STATUS_LABELS,
  sectionLabel,
  TYPE_LABELS,
  termsLine,
  titleOf,
} from "../../lib/documents.ts";
import { type DocumentView, documentsApi, type ViewLine } from "../../lib/documents-api.ts";
import { convertedToInvoice } from "../../lib/invoices.ts";
import { invoicesApi } from "../../lib/invoices-api.ts";
import { canResend, OFFER_COPY, staffReplyText } from "../../lib/offers.ts";
import { PDF_COPY } from "../../lib/pdf.ts";
import { useUser } from "../../session.tsx";
import { CareDialog, InvoiceDialog, ReviseDialog } from "./dialogs.tsx";
import { LinesTable, ScheduleTable, SectionBody, TaxPreview } from "./money.tsx";
import {
  AcceptancePanel,
  DeclinePanel,
  DeliveryPanel,
  StaffReplyPanel,
  StartProjectPanel,
} from "./offer-panels.tsx";
import { crumbsFor, DocPill, docHref } from "./parts.tsx";
import { PdfPanel, useMailAfterPdf } from "./pdf-panel.tsx";
import { SendDialog } from "./send-dialog.tsx";
import { VersionsPanel } from "./side.tsx";

/** Today in IST as `YYYY-MM-DD` (what `valid_until` is compared with). */
const todayIstText = () => toIsoDate(istDate(Date.now()));

/** The care plan the lines describe (null while loading, when not asked, or when they describe none). One catalogue page: 18 services. */
function useCareOf(lines: ViewLine[] | null) {
  const codes = useLoad(
    () => (lines ? catalogueApi.list({ limit: "50" }) : Promise.resolve(null)),
    lines ? "care" : "",
  );
  if (!lines || codes.state !== "ready" || !codes.data) return null;
  const byId = new Map(codes.data.items.map((i) => [i.id, i.code]));
  return careOfLines(lines, (id) => byId.get(id));
}

export function ReadView({ view, reload }: { view: DocumentView; reload: () => void }) {
  const user = useUser();
  const toast = useToast();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<"revise" | "invoice" | "care" | "resend" | null>(null);
  const v = view;
  useMailAfterPdf(
    v.pdf?.state === "ready" && (v.delivery ?? []).some((r) => r.state === "waiting_pdf"),
    reload,
  );
  const accepted = v.versions.some((x) => x.status === "accepted");
  // T7: whether the personal details were erased (`redactedAt`, the newest erasure, is then the banner's date).
  const erased = isErased(v);
  const newer = v.versions.filter((x) => x.version > v.version).at(-1);
  const latestSent = Math.max(
    0,
    ...v.versions.filter((x) => x.number !== null || x.sentAt !== null).map((x) => x.version),
  );
  const canRevise =
    v.frozen &&
    allowed(user.role, "proposals.draft") &&
    !accepted &&
    !newer &&
    v.version === latestSent &&
    !v.client.anonymised;
  // A converted estimate offers neither conversion again (review fix 9); it says what it became instead.
  // A proposal's first-instalment draft (M4.5 "Start project") is said by the start-project panel, not as a conversion.
  const converted = v.type === "estimate" ? (v.convertedTo ?? null) : null;
  const convertible = v.type === "estimate" && v.status === "accepted" && !converted;
  const canInvoice = convertible && allowed(user.role, "invoices.draft");
  // M5.1 (docs/13 2026-10-26): "Converted to invoice {number or "a draft"}." with a link, for the roles that open invoices; Sales keeps DOC37.
  const canOpenInvoice = allowed(user.role, "invoices.read");
  const invoiceRead = useInvoiceNumber(converted?.kind === "invoice" && canOpenInvoice ? converted.id : null);
  const canCare = convertible && allowed(user.role, "carePlans.write");
  const hasMonthly = v.lines.some((l) => l.unit === "month");
  // 07-ZE line 5: the reply to an acceptance by email, for the roles that write to clients about offers (they hold proposals.send).
  const staffReply = allowed(user.role, "proposals.send") ? staffReplyText(v) : null;
  const number = v.number ?? titleOf(v.title);
  // 07-Q Q8: an Acceptance section with no text shows no heading until there is an acceptance or a decline to show.
  const decided = Boolean(v.acceptance) || v.decision?.status === "rejected";
  const sections = v.sections.filter(
    (s) => !s.hidden && !(s.kind === "acceptance" && !s.bodyMd?.trim() && !decided),
  );
  const hasEstimate = sections.some((s) => s.kind === "estimate");
  // A sent version reads who it was addressed to as frozen at send (review fix 1); a draft reads the live client and contact. The server
  // already shows "Anonymised client" and no contact name or email once the client or the contact was anonymised: a client that was
  // anonymised reads as that one name (no contact part); a contact that was anonymised alone leaves the client's name alone.
  const { name: forName, contact: forContact } = recipientLine(v);
  // The care plan this estimate describes (for the dialog's summary and the "Converted to" line): core's mapping over the frozen lines,
  // with each line's service code from the catalogue. Loaded only where it is shown.
  const needsCare =
    v.type === "estimate" && v.status === "accepted" && (canCare || converted?.kind === "care_plan");
  const care = useCareOf(needsCare ? v.lines : null);
  const tierName = care ? TIER_LABELS[care.tier] : null;

  const estimateBlock = (
    <div className="doc-sheet__estimate">
      <LinesTable lines={v.lines} currency={v.currency} supply={v.supply} />
      <TaxPreview
        totals={v.totals}
        supply={v.supply}
        currency={v.currency}
        frozen={v.frozen}
        discounts={discountSources(v)}
      />
      {v.schedule.length > 0 && (
        <>
          <h3 className="doc-sheet__h3">Payment schedule</h3>
          <ScheduleTable steps={v.schedule} currency={v.currency} />
        </>
      )}
    </div>
  );

  return (
    <>
      <PageHeader
        title={titleOf(v.title)}
        crumbs={crumbsFor(v.type)}
        status={<DocPill status={v.status} approval={v.frozen ? "none" : v.approval.state} />}
      />
      <dl className="client-strip doc-strip">
        <div className="client-strip__fact">
          <dt>Client</dt>
          <dd>
            <Link to={`/clients/${encodeURIComponent(v.client.id)}`}>{v.client.name}</Link>{" "}
            <span className="docno">{v.client.code}</span>
          </dd>
        </div>
        <div className="client-strip__fact">
          <dt>{TYPE_LABELS[v.type]}</dt>
          <dd>
            {v.number ? <span className="docno">{v.number}</span> : null} v{v.version}
          </dd>
        </div>
        {v.sentAt && (
          <div className="client-strip__fact">
            <dt>{STATUS_LABELS.sent}</dt>
            <dd>{formatIstDay(v.sentAt)}</dd>
          </div>
        )}
        {v.validUntil && (
          <div className="client-strip__fact">
            <dt>Valid until</dt>
            <dd>{dayText(v.validUntil)}</dd>
          </div>
        )}
        {v.totals && (
          <div className="client-strip__fact">
            <dt>{DOC_COPY.total}</dt>
            <dd className="tnum">{moneyText(v.totals.totalMinor, v.currency)}</dd>
          </div>
        )}
      </dl>

      {erased && <Notice tone="info">{erasedBanner(formatIstDay(v.redactedAt as number))}</Notice>}

      <div className="doc-page doc-page--read">
        <div className="doc-page__send">
          {v.frozen && v.pdf && v.pdf.state !== "none" && (
            <PdfPanel
              key={v.id}
              id={v.id}
              sentAt={v.sentAt}
              initial={v.pdf}
              canRetry={allowed(user.role, "proposals.send") && !v.client.anonymised && !erased}
              onReady={reload}
              extra={<RebuildPdf kind="offer" id={v.id} number={v.number} ready />}
            />
          )}
          {!v.frozen && <p className="hint">{PDF_COPY.afterSend(v.type)}</p>}
          {v.acceptance && (
            <AcceptancePanel
              docId={v.acceptance.documentId}
              acceptance={v.acceptance}
              certificate={v.certificate?.state ?? "pending"}
              number={v.number}
            />
          )}
          {v.decision && v.decision.status === "rejected" && <DeclinePanel decision={v.decision} />}
          {v.startProject && (
            <StartProjectPanel
              docId={v.id}
              info={v.startProject}
              currency={v.currency}
              canStart={allowed(user.role, "projects.write") && !v.client.anonymised}
              onStarted={reload}
            />
          )}
          {v.delivery && v.delivery.length > 0 && (
            <DeliveryPanel
              docId={v.id}
              rows={v.delivery}
              canSend={allowed(user.role, "proposals.send") && !v.client.anonymised}
              canResend={canResend(v, todayIstText(), v.version === latestSent && !newer)}
              onResend={() => setDialog("resend")}
              onRevoked={reload}
            />
          )}
          {staffReply && <StaffReplyPanel text={staffReply} />}
          {(canRevise || canInvoice || canCare || newer || converted) && (
            <section className="lead-panel send-panel" aria-labelledby="next-h">
              <h2 id="next-h" className="lead-panel__title">
                {DOC_PENDING.nextHeading}
              </h2>
              {newer && (
                <p className="next-line">
                  <FileText size={16} />
                  <span>
                    {DOC_PENDING.newerDraftExists}{" "}
                    <Link to={docHref({ id: newer.id, type: v.type })}>{DOC_PENDING.openLatest}</Link>
                  </span>
                </p>
              )}
              {converted && (
                <p className="next-line next-line--done">
                  <CheckCircle size={16} />
                  <span>
                    {converted.kind === "invoice" ? (
                      canOpenInvoice ? (
                        <>
                          {/* admin-10 M12 (07-ZW S34): a draft is named by its type; an issued one by its number, as before */}
                          {invoiceRead.number === null && invoiceRead.type !== null
                            ? convertedDraftLine(invoiceRead.type)
                            : convertedToInvoice(invoiceRead.number)}{" "}
                          <Link
                            to={`/invoices/${encodeURIComponent(converted.id)}`}
                            className="btn btn--text next-line__open"
                          >
                            {invoiceRead.number === null && invoiceRead.type !== null
                              ? openDraftLabel(invoiceRead.type)
                              : OPEN_IT}
                          </Link>
                        </>
                      ) : (
                        // admin-10 M12 (07-ZW S34): a role that can't open invoices reads the line by the made type; S46 (b5): without "draft" once issued
                        convertedLine(converted.type, converted.status)
                      )
                    ) : (
                      <>
                        {convertedToCare(v.client.name, tierName)}{" "}
                        <Link to={`/care-plans/${encodeURIComponent(converted.id)}`}>{OPEN_IT}</Link>
                      </>
                    )}
                  </span>
                </p>
              )}
              <div className="send-panel__actions">
                {canRevise && (
                  <button
                    type="button"
                    className="btn btn--primary btn--block"
                    onClick={() => setDialog("revise")}
                  >
                    {DOC_COPY.reviseButton}
                  </button>
                )}
                {canCare && (
                  <button
                    type="button"
                    className={hasMonthly ? "btn btn--primary btn--block" : "btn btn--secondary btn--block"}
                    onClick={() => setDialog("care")}
                  >
                    <CalendarIcon size={20} />
                    {DOC_COPY.careButton}
                  </button>
                )}
                {canInvoice && (
                  <button
                    type="button"
                    className={hasMonthly ? "btn btn--secondary btn--block" : "btn btn--primary btn--block"}
                    onClick={() => setDialog("invoice")}
                  >
                    <Receipt size={20} />
                    {DOC_COPY.invoiceButton}
                  </button>
                )}
              </div>
            </section>
          )}
        </div>

        <div className="doc-page__main">
          {!v.frozen && <Notice tone="info">{DOC_PENDING.readOnlyDraft}</Notice>}
          <article className="lead-panel doc-sheet" aria-labelledby="sheet-h">
            <header className="doc-sheet__head">
              <p className="doc-sheet__kind">
                {TYPE_LABELS[v.type]}
                {v.number && <span className="docno">{v.number}</span>}
                <span className="docno">v{v.version}</span>
              </p>
              <h2 id="sheet-h" className="doc-sheet__title">
                {titleOf(v.title)}
              </h2>
              <p className="doc-sheet__for">
                {forName}
                {forContact && <span>, {forContact}</span>}
              </p>
              {v.issuer && (
                <p className="doc-sheet__from">
                  {v.issuer.company.tradeName}, {v.issuer.sender.name}
                </p>
              )}
            </header>
            {sections.map((s) => (
              <section key={s.id} className="doc-sheet__section" aria-labelledby={`rs-${s.id}`}>
                <h3 id={`rs-${s.id}`} className="doc-sheet__h">
                  {s.title?.trim() || sectionLabel(s.kind)}
                </h3>
                {s.bodyMd?.trim() ? (
                  <SectionBody bodyMd={s.bodyMd} cover={s.kind === "cover"} />
                ) : s.kind === "terms" && v.terms ? (
                  <>
                    <p>{termsLine(v.terms.version)}</p>
                    {v.terms.bodyMd?.trim() ? (
                      <Markdown source={v.terms.bodyMd} className="terms-md" />
                    ) : null}
                  </>
                ) : !v.frozen && !isRequiredSection(s.kind) ? (
                  <SectionBody bodyMd={null} />
                ) : null}
                {s.kind === "estimate" && estimateBlock}
              </section>
            ))}
            {!hasEstimate && estimateBlock}
          </article>
        </div>

        <div className="doc-page__versions">
          <VersionsPanel versions={v.versions} type={v.type} />
        </div>
      </div>

      <SendDialog
        open={dialog === "resend"}
        mode="resend"
        type={v.type}
        number={v.number}
        title={titleOf(v.title)}
        version={v.version}
        totalMinor={v.totals?.totalMinor ?? null}
        currency={v.currency}
        clientId={v.client.id}
        clientName={v.client.name}
        attachPdfDefault={v.attachPdfDefault}
        validUntil={v.validUntil ? dayText(v.validUntil) : null}
        onClose={() => setDialog(null)}
        onSend={async (contactIds, attachPdf) => {
          await documentsApi.resend(v.id, contactIds, attachPdf);
          setDialog(null);
          toast("success", OFFER_COPY.sentTo(contactIds.length));
          reload();
        }}
      />
      <ReviseDialog
        open={dialog === "revise"}
        version={v.version}
        onClose={() => setDialog(null)}
        onConfirm={async () => {
          const r = await documentsApi.revise(v.id);
          setDialog(null);
          toast("success", DOC_TOASTS.revised);
          navigate(docHref({ id: r.id, type: v.type }));
        }}
      />
      <InvoiceDialog
        open={dialog === "invoice"}
        id={v.id}
        number={number}
        version={v.version}
        totalMinor={v.totals?.totalMinor ?? null}
        currency={v.currency}
        client={v.client.name}
        convertsTo={v.convertsTo ?? null}
        onDone={reload}
        onClose={() => setDialog(null)}
      />
      <CareDialog
        open={dialog === "care"}
        id={v.id}
        number={number}
        version={v.version}
        client={v.client.name}
        currency={v.currency}
        care={care}
        onDone={reload}
        onClose={() => setDialog(null)}
      />
    </>
  );
}

/** The number of the invoice an estimate became (null while it is a draft, or not loaded yet). */
function useInvoiceNumber(id: string | null): { number: string | null; type: string | null } {
  const r = useLoad(() => (id ? invoicesApi.get(id) : Promise.resolve(null)), id ?? "");
  return r.state === "ready" && r.data
    ? { number: r.data.number, type: r.data.type }
    : { number: null, type: null };
}
