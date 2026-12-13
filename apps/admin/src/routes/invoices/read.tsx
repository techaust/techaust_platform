// An issued invoice (M5.1, ADM-INV-02, -03, -07), and a draft for a role that only reads it: the number as the page's title (set in tabular
// figures, struck through once void: it keeps its number), the locked banner, the PDF, the void action for the owner, and the lines and totals
// as frozen. Nothing here can change the invoice except the void, which keeps the number and the record (Rule 56(8); whether a never-delivered invoice
// may be reported as cancelled: Settled by the lead on the safest reading, 2026-10-30 (08-C RA-10): the owner's 2026-10-30 rule; such a void is reported as cancelled in Table 13). Step 5 (Q11): the Owner and the Accountant download the stored DUPLICATE FOR SUPPLIER copy under
// the PDF (07-R §7), never sent to a client.
// ADM-INV-10 (owner 2026-10-30, docs/13): a proforma the client has received (emailed or opened) is withdrawn, not voided: the Owner's "Withdraw proforma"
// takes the void's place in the More menu, and a withdrawn proforma reads "Withdrawn" with 07-ZF 7's banner (who, when, why) in place of the void's.
// M5.3: an issued tax or export invoice has its notes section (the deadline, its credit and debit notes, the balance after them, the actions that open the
// note dialog); an issued note says what it is against and why, the client's IMS answer on a credit note, its lines against the invoice's and its totals.
import { PAYABLE_TYPES } from "@techaust/core/ledger";
import type { Role } from "@techaust/core/permissions";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { paymentsApi } from "../../api.ts";
import { PageHeader } from "../../components/display.tsx";
import { Archive, Ban, Download, FolderKanban, Lock } from "../../components/icons.tsx";
import { LazyPart, lazyNamed } from "../../components/lazy.tsx";
import { RebuildPdf } from "../../components/rebuild-pdf.tsx";
import { useToast } from "../../components/toast.tsx";
import { allowed } from "../../lib/access.ts";
import { WITHDRAW_COPY } from "../../lib/copy-zf.ts";
import { dayText, discountSources, formatIstDay } from "../../lib/doc-shared.ts";
import type { ViewLine } from "../../lib/documents-api.ts";
import { sendState } from "../../lib/invoice-send.ts";
import { INVT_COPY } from "../../lib/invoice-types.ts";
import {
  badgeOf,
  draftTitle,
  frozenBanner,
  INV_COPY,
  milestoneBackLine,
  moneyText,
  SUPPLIER_COPY_LABEL,
  showsGstEstimate,
  supplierCopyLine,
  typeLabel,
  UNKNOWN,
  voidedLine,
  voidLockText,
} from "../../lib/invoices.ts";
import {
  canDownloadSupplierCopy,
  fetchSupplierCopy,
  type InvoiceView,
  invoicePdfHref,
  invoicesApi,
  sendActionOf,
} from "../../lib/invoices-api.ts";
import { NOTE_COPY, NOTE_ERRORS } from "../../lib/notes.ts";
import type { InvoiceWithNotes, NoteKind } from "../../lib/notes-api.ts";
import { PDF_COPY } from "../../lib/pdf.ts";
import { LinesTable, TaxPreview } from "../documents/money.tsx";
import { PdfPanel, type PdfSource, type PdfWords, useMailAfterPdf } from "../documents/pdf-panel.tsx";
import {
  AgainstInvoice,
  ImsPanel,
  isNoteView,
  NoteFacts,
  NoteLinesTable,
  NotesPanel,
  NoteTotals,
  noteKindOfView,
} from "./notes-parts.tsx";
import { INVOICES_CRUMB, InvoiceBadge, MilestoneOrigin, NumberMark } from "./parts.tsx";
import { CareOrigin, EmailsPanel, RemindersPanel, type SendableView, sentToast } from "./send-parts.tsx";
import { AdvanceOrigin, ExportFacts, ServiceDateSetOnce } from "./types-parts.tsx";

// admin-10 b3 (NFR-3): the note dialog loads when it is first opened
const NoteDialog = lazyNamed(() => import("./note-dialog.tsx"), "NoteDialog");
// admin-10 b4 (NFR-3): the send dialog loads when it is first opened
const InvoiceSendDialog = lazyNamed(() => import("./send-dialog.tsx"), "InvoiceSendDialog");
// admin-10 b3 (NFR-3): a proforma's parts load only for a proforma
const ProformaPanel = lazyNamed(() => import("./proforma-parts.tsx"), "ProformaPanel");
const ProformaPayments = lazyNamed(() => import("./proforma-parts.tsx"), "ProformaPayments");
// admin-10 b3 (NFR-3): the ledger panel loads with its own loading rows, as its data does.
const PaymentsPanel = lazyNamed(() => import("../payments/panel.tsx"), "PaymentsPanel");
// admin-10 b4 (NFR-3): the void and withdraw dialogs load when they are first opened.
const VoidDialog = lazyNamed(() => import("./dialogs.tsx"), "VoidDialog");
const WithdrawDialog = lazyNamed(() => import("./dialogs.tsx"), "WithdrawDialog");

/** M6.1: the documents a payment goes on (core `PAYABLE_TYPES`). */
const PAYABLE: readonly string[] = PAYABLE_TYPES;

const PDF_WORDS: PdfWords = {
  // 07-R has no heading for a ready PDF: the approved 07-P one stands in (it says the same thing).
  ready: PDF_COPY.ready,
  making: INV_COPY.pdfPreparing,
  slow: INV_COPY.pdfFailed,
  download: INV_COPY.pdfDownload,
  tryAgain: INV_COPY.pdfTryAgain,
};
const PDF_SOURCE: PdfSource = {
  load: (id) => invoicesApi.get(id),
  retry: (id) => invoicesApi.retryPdf(id),
  href: invoicePdfHref,
};

/** The invoice's lines in the shape the read-only table draws (the same columns as a sent proposal). */
const asViewLines = (v: InvoiceView): ViewLine[] =>
  v.lines.map((l) => ({ ...l, catalogueRateMinor: null, catalogueLine: null }));

/** "Issued {date} by {name}.": the first sentence of 07-R §4's locked banner (a note's banner goes on with 07-T's final statement). */
const issuedLine = (date: string, name: string) => `Issued ${date} by ${name}.`;

/** Who issued it: the staff member frozen into the issuer block (the approver, when an owner approved a request). */
const issuedBy = (v: InvoiceView) => v.issuer?.sender?.name ?? UNKNOWN;

/**
 * "Download supplier copy" (07-R §7): asks for the copy first, then saves it; while the jobs Worker is still making it (it follows the original), the
 * toast says so in 07-R §4's words, and a failure says to try again. A text button under the client's PDF: the client's copy stays the panel's action.
 * FX-4 (early check M1, review L2): the button is drawn only once the client's PDF is ready, so the one 409 `pdf_pending` it can meet is an anonymised
 * client's, whose copy is never made: a line says so and stays under the button (not a passing toast). A live client's 409 can't follow from this screen
 * and is said like any other failure.
 */
function SupplierCopy({
  id,
  number,
  anonymised,
}: {
  id: string;
  number: string | null;
  anonymised: boolean;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [line, setLine] = useState<string | null>(null);
  const lineId = `supplier-copy-${id}`;
  async function download() {
    if (busy) return;
    setBusy(true);
    try {
      const r = await fetchSupplierCopy(id);
      const said = supplierCopyLine(r.state, anonymised);
      setLine(said);
      if (said) return;
      if (r.state === "ready") {
        const url = URL.createObjectURL(r.blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = r.filename ?? `${(number ?? "invoice").replace(/[^\w.-]+/g, "-")}-supplier.pdf`;
        document.body.append(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
      } else
        toast(
          r.state === "pending" ? "success" : "error",
          r.state === "pending" ? INV_COPY.pdfPreparing : INV_COPY.pdfFailed,
        );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="pdf-panel__supplier-wrap">
      <button
        type="button"
        className="btn btn--text pdf-panel__supplier"
        onClick={() => void download()}
        disabled={busy}
        aria-busy={busy || undefined}
        aria-describedby={line ? lineId : undefined}
      >
        <Download size={16} />
        {SUPPLIER_COPY_LABEL}
      </button>
      {/* polite and always in the tree, so the line is read when it appears */}
      <p id={lineId} className="pdf-panel__supplier-note" role="status">
        {line}
      </p>
      <RebuildPdf kind="supplier" id={id} number={number} ready />
    </div>
  );
}

export function InvoiceRead({ view, reload, role }: { view: InvoiceView; reload: () => void; role: Role }) {
  const toast = useToast();
  const [voiding, setVoiding] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [noting, setNoting] = useState<NoteKind | null>(null);
  // M5.4: the send dialog, and the "Resume reminders" offer after a send that left them paused (early check finding 5).
  const [sending, setSending] = useState(false);
  const [offerResume, setOfferResume] = useState(false);
  // H2: the send dialog is unmounted, not closed, so it can't hand focus back itself: once it is gone, focus returns to "Email to client" (the same
  // button, which then reads "Email again" when the reload lands), or to the Emails heading if the button isn't drawn.
  const emailRef = useRef<HTMLButtonElement>(null);
  const wasSending = useRef(false);
  useEffect(() => {
    if (sending) {
      wasSending.current = true;
      return;
    }
    if (!wasSending.current) return;
    wasSending.current = false;
    (emailRef.current ?? document.getElementById("inv-mail-h"))?.focus();
  }, [sending]);
  const v = view as InvoiceWithNotes & SendableView;
  const sendAction = sendActionOf(v);
  const canSend = v.frozen && sendAction?.allowed === true;
  const showMail = v.frozen && (canSend || (v.sends?.length ?? 0) > 0);
  // Finding 10: the emails that waited for the PDF go a moment after it is ready; the Emails panel reads them again until they have.
  useMailAfterPdf(
    v.pdf?.state === "ready" && (v.sends ?? []).some((r) => sendState({ ...r, pdfReady: true }) === "queued"),
    reload,
  );
  const isVoid = v.status === "void";
  const withdrawn = isVoid && v.void.withdrawn === true;
  const badge = badgeOf({ status: v.status, overdue: v.overdue, withdrawn });
  const isNote = isNoteView(v);
  const kind = isNote ? noteKindOfView(v) : null;
  const ownerVoids = allowed(role, "invoices.void");
  // A note is never voided (07-T §8 `note_not_voidable`): the banner says how it is corrected instead.
  const voidWhy =
    ownerVoids && v.frozen && !isVoid
      ? isNote
        ? NOTE_ERRORS.note_not_voidable
        : voidLockText({ anonymised: v.client.anonymised, codes: v.void.blockers, type: v.type })
      : null;
  const title = v.number ?? draftTitle(v.client.name, v.type);
  const canVoidNow = v.frozen && ownerVoids && !isVoid && v.void.canVoid;
  // ADM-INV-10: the server's flag (the Owner, a delivered proforma, nothing paid, nothing made from it); Void and Withdraw never both apply.
  const canWithdrawNow = v.frozen && !isVoid && v.type === "proforma" && v.withdraw?.canWithdraw === true;
  const showMore = canVoidNow || canWithdrawNow;
  // FX-5 re-check, finding 1: closing the void (or withdraw) dialog hands focus back to More, but the reload after it (or after a refusal because the
  // client opened it) removes More, whose only item it was. Focus would fall to the page; it goes to the title instead.
  const takingBack = voiding || withdrawing;
  // M7.1 (S4, L10): the client's open "I've paid" notices, read when a void or withdraw opens; a warning in the dialog, never a block (a failed read: none shown)
  const [openNotices, setOpenNotices] = useState(0);
  useEffect(() => {
    if (!takingBack) return;
    let live = true;
    paymentsApi.invoicePanel(v.id).then(
      (p) => live && setOpenNotices(p.notices?.length ?? 0),
      () => live && setOpenNotices(0),
    );
    return () => {
      live = false;
    };
  }, [takingBack, v.id]);
  const wasVoiding = useRef(false);
  useEffect(() => {
    if (takingBack) {
      wasVoiding.current = true;
      return;
    }
    if (!wasVoiding.current || showMore) return;
    wasVoiding.current = false;
    const active = document.activeElement;
    if (!active || active === document.body || !active.isConnected)
      document.querySelector<HTMLElement>("#main h1")?.focus();
  }, [takingBack, showMore]);

  return (
    <>
      <PageHeader
        title={title}
        crumbs={INVOICES_CRUMB}
        status={<InvoiceBadge badge={badge} />}
        lede={v.frozen ? undefined : INV_COPY.draftLede}
        more={
          canVoidNow
            ? [
                {
                  // The action keeps one name from the menu to the dialog's button (07-ZA item 9 for a proforma).
                  label: v.type === "proforma" ? INV_COPY.voidProformaConfirm : INV_COPY.voidButton,
                  icon: <Ban size={16} />,
                  tone: "danger",
                  onSelect: () => setVoiding(true),
                },
              ]
            : canWithdrawNow
              ? [
                  {
                    // 07-ZF 1 and 5: one name from the menu to the dialog's button.
                    label: WITHDRAW_COPY.button,
                    icon: <Archive size={16} />,
                    tone: "danger",
                    onSelect: () => setWithdrawing(true),
                  },
                ]
              : undefined
        }
      />
      <dl className="client-strip doc-strip inv-strip">
        {!v.frozen && (
          <div className="client-strip__fact">
            <dt>{INV_COPY.colNumber}</dt>
            <dd>
              <NumberMark number={null} />
            </dd>
          </div>
        )}
        <div className="client-strip__fact">
          <dt>{INV_COPY.colClient}</dt>
          <dd>
            <Link to={`/clients/${encodeURIComponent(v.client.id)}`}>{v.client.name}</Link>{" "}
            <span className="docno">{v.client.code}</span>
          </dd>
        </div>
        <div className="client-strip__fact">
          <dt>{INV_COPY.filterType}</dt>
          <dd>{typeLabel(v.type)}</dd>
        </div>
        {v.issueDate && (
          <div className="client-strip__fact">
            <dt>{INV_COPY.colIssued}</dt>
            <dd>{dayText(v.issueDate)}</dd>
          </div>
        )}
        {v.dueDate && (
          <div className="client-strip__fact">
            <dt>{v.type === "proforma" ? INVT_COPY.validUntil : INV_COPY.colDue}</dt>
            <dd className={v.overdue && !isVoid ? "inv-due--late" : undefined}>{dayText(v.dueDate)}</dd>
          </div>
        )}
        {v.totals && (
          <div className="client-strip__fact">
            <dt>{INV_COPY.colTotal}</dt>
            <dd className="tnum">{moneyText(v.totals.totalMinor, v.currency)}</dd>
          </div>
        )}
        {isNote && <AgainstInvoice view={v} />}
        {/* a credit note owes nothing: it has no balance of its own (M5.3) */}
        {v.frozen && !isVoid && kind !== "credit" && (
          <div className="client-strip__fact">
            <dt>{INV_COPY.colBalance}</dt>
            <dd className="tnum">{moneyText(v.balanceMinor, v.currency)}</dd>
          </div>
        )}
      </dl>

      {v.frozen && (
        <div className="notice notice--info inv-lock" role="status">
          {withdrawn ? <Archive size={20} /> : isVoid ? <Ban size={20} /> : <Lock size={20} />}
          <div>
            {isVoid && v.void.voidedAt !== null && (
              <p className="inv-lock__void">
                {(withdrawn ? WITHDRAW_COPY.banner : voidedLine)(
                  formatIstDay(v.void.voidedAt),
                  v.void.voidedByName || UNKNOWN,
                  v.void.reason ?? "",
                )}
              </p>
            )}
            {isNote ? (
              // the first sentence of 07-R's line (who issued it, when), then 07-T §3's final statement in place of the invoice's correction advice
              <p>
                {issuedLine(v.issueDate ? (dayText(v.issueDate) ?? v.issueDate) : "", issuedBy(v))}{" "}
                {NOTE_COPY.finalStatement}
              </p>
            ) : isVoid ? (
              // A void invoice is not corrected with notes (final sweep A5): only who issued it and when, without the locked line.
              <p>{issuedLine(v.issueDate ? (dayText(v.issueDate) ?? v.issueDate) : "", issuedBy(v))}</p>
            ) : (
              <p>
                {frozenBanner(v.issueDate ? (dayText(v.issueDate) ?? v.issueDate) : "", issuedBy(v), v.type)}
              </p>
            )}
            {voidWhy && <p className="inv-lock__why">{voidWhy}</p>}
          </div>
        </div>
      )}

      <div className="doc-page doc-page--read inv-page">
        <div className="doc-page__send">
          {v.frozen && v.pdf.state !== "none" && (
            <PdfPanel
              // FX-4 review H2: one panel per document. A page read that finds the PDF in another state is taken in place by the panel (it follows
              // `initial`), so it is never drawn afresh: the focus stays put and the polite region announces "PDF ready".
              key={v.id}
              id={v.id}
              sentAt={v.frozenAt}
              initial={v.pdf}
              canRetry={allowed(role, "invoices.draft") && !v.client.anonymised}
              words={PDF_WORDS}
              source={PDF_SOURCE}
              onReady={reload}
              extra={
                <>
                  <RebuildPdf kind="invoice" id={v.id} number={v.number} ready />
                  {canDownloadSupplierCopy(role, v.type) && (
                    <SupplierCopy id={v.id} number={v.number} anonymised={v.client.anonymised} />
                  )}
                </>
              }
            />
          )}
          {showMail && (
            <EmailsPanel
              view={v}
              canSend={canSend}
              showLock={voidWhy === null}
              onEmail={() => setSending(true)}
              emailRef={emailRef}
              onRevoked={() => {
                setOfferResume(false);
                reload();
              }}
            />
          )}
          {v.frozen && !isVoid && (
            <RemindersPanel
              view={v}
              canAct={canSend}
              offerResume={offerResume}
              onChanged={() => {
                setOfferResume(false);
                reload();
              }}
            />
          )}
        </div>

        <div className="doc-page__main">
          {v.care && <CareOrigin care={v.care} canOpenPlan={allowed(role, "carePlans.read")} />}
          <AdvanceOrigin view={v} />
          {v.frozen && v.type === "proforma" && (
            <LazyPart>
              <ProformaPanel view={v} onIssued={reload} />
            </LazyPart>
          )}
          {/* M6.1: a proforma's entries waiting for the Owner's check (07-ZH line 12) */}
          {v.frozen && v.type === "proforma" && v.status !== "void" && allowed(role, "payments.read") && (
            <LazyPart>
              <ProformaPayments view={v} role={role} onIssued={reload} />
            </LazyPart>
          )}
          {v.frozen && <ExportFacts view={v} />}
          {/* M6.1 (07-ZH line 1): the ledger of an issued tax invoice, export invoice or debit note */}
          {v.frozen && PAYABLE.includes(v.type) && allowed(role, "payments.read") && (
            <LazyPart>
              <PaymentsPanel
                view={v}
                role={role}
                onChanged={reload}
                // Review part 2, P2-5: no credit note on a debit note (M5.3 offers none; the refund dialog says why on one)
                onCreditNote={isNote ? undefined : () => setNoting("credit")}
              />
            </LazyPart>
          )}
          {isNote && <NoteFacts view={v} />}
          {isNote && <ImsPanel view={v} onSaved={reload} />}
          {v.frozen && !isNote && <NotesPanel view={v} role={role} onIssue={setNoting} />}
          {v.frozen && (
            <ServiceDateSetOnce
              view={v}
              canWrite={allowed(role, "invoices.draft") && !v.client.anonymised}
              onSaved={reload}
            />
          )}
          {v.milestone?.projectName ? (
            <MilestoneOrigin
              milestone={v.milestone.title}
              project={v.milestone.projectName}
              href={
                allowed(role, "projects.read")
                  ? `/projects/${encodeURIComponent(v.milestone.projectId)}`
                  : null
              }
            />
          ) : (
            v.milestone && (
              <p className="inv-origin">
                <FolderKanban size={16} />
                <span>
                  {allowed(role, "projects.read") ? (
                    <Link to={`/projects/${encodeURIComponent(v.milestone.projectId)}`}>
                      {v.milestone.title}
                    </Link>
                  ) : (
                    v.milestone.title
                  )}
                </span>
              </p>
            )
          )}
          {/* Named by its number and type, not "Lines": the lines table inside is its own region named "Lines" (final sweep A4, axe landmark-unique). */}
          <section className="lead-panel doc-sheet inv-sheet" aria-labelledby="inv-sheet-name">
            <h2 className="visually-hidden">{INV_COPY.lines}</h2>
            <div className="inv-sheet__head" id="inv-sheet-name">
              <NumberMark number={v.number} void={isVoid} size="lead" />
              <span className="inv-sheet__type">{typeLabel(v.type)}</span>
            </div>
            {kind ? (
              <>
                <NoteLinesTable view={v} />
                {v.totals && (
                  <NoteTotals
                    kind={kind}
                    currency={v.currency}
                    supplyType={v.supply?.type ?? null}
                    totals={v.totals}
                  />
                )}
              </>
            ) : (
              <>
                <LinesTable lines={asViewLines(v)} currency={v.currency} supply={v.supply} />
                <TaxPreview
                  totals={v.totals}
                  supply={v.supply}
                  currency={v.currency}
                  frozen={v.frozen}
                  discounts={discountSources(v)}
                  estimate={showsGstEstimate(v)}
                />
              </>
            )}
          </section>
        </div>
      </div>

      {sending && (
        <LazyPart fallback={null}>
          <InvoiceSendDialog
            open
            view={v}
            onClose={() => setSending(false)}
            onSent={(r) => {
              setSending(false);
              setOfferResume(r.remindersPaused);
              toast("success", sentToast(r));
              reload();
            }}
          />
        </LazyPart>
      )}
      {noting && (
        <LazyPart fallback={null}>
          <NoteDialog
            open
            kind={noting}
            parent={v}
            draftId={noting === "credit" ? (v.notes?.drafts.credit ?? null) : (v.notes?.drafts.debit ?? null)}
            onClose={() => setNoting(null)}
            onDone={reload}
          />
        </LazyPart>
      )}
      {v.number && voiding && (
        <LazyPart fallback={null}>
          <VoidDialog
            open
            number={v.number}
            type={v.type}
            openNotices={openNotices}
            onClose={() => setVoiding(false)}
            onStale={reload}
            onVoid={async (reason) => {
              const r = await invoicesApi.void(v.id, v.updatedAt, reason);
              setVoiding(false);
              reload();
              // The void answers with the milestone's new status (M5.1 L3): the toast says where it went, with no extra read.
              const line = milestoneBackLine(r.milestone?.status ?? null);
              if (line) toast("success", line);
            }}
          />
        </LazyPart>
      )}
      {v.number && v.type === "proforma" && withdrawing && (
        <LazyPart fallback={null}>
          <WithdrawDialog
            open
            number={v.number}
            openNotices={openNotices}
            onClose={() => setWithdrawing(false)}
            onStale={reload}
            onWithdraw={async (reason) => {
              const r = await invoicesApi.withdraw(v.id, v.updatedAt, reason);
              setWithdrawing(false);
              reload();
              // 07-ZF 6, then the milestone's line as after a void (the withdrawal frees it the same way, L4).
              const line = milestoneBackLine(r.milestone?.status ?? null);
              const number = r.number ?? v.number ?? "";
              toast("success", line ? `${WITHDRAW_COPY.toast(number)} ${line}` : WITHDRAW_COPY.toast(number));
            }}
          />
        </LazyPart>
      )}
    </>
  );
}
