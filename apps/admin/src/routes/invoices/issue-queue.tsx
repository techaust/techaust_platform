// Issue requests in the approvals queue (M5.1, ADM-APR-01/02, Q6): Staff ask the owner to issue a draft invoice; the owner issues it from here
// (approve = issue, with a fresh code and the next number) or rejects it with an optional reason shown to the requester. A request is for one
// content: a change to the draft afterwards expires it, and the queue shows it as expired. Staff see their own requests and how each went.
// M5.3: a credit or debit note's request is decided here too, in 07-T §8's words (the owner's bell as the request, the note's own issue button and toast).
import "../../notes.css";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { stepUpActive } from "../../api.ts";
import { type Column, DataTable } from "../../components/data-table.tsx";
import { Modal, useRefusalFocus } from "../../components/dialog.tsx";
import { EmptyState, When } from "../../components/display.tsx";
import { FormField } from "../../components/form.tsx";
import { Ban, CheckCircle, ClipboardCheck, Search } from "../../components/icons.tsx";
import { ShowMoreFoot } from "../../components/keyset-foot.tsx";
import { LoadFailed, useLoad } from "../../components/states.tsx";
import { useToast } from "../../components/toast.tsx";
import { CodeField, Notice, useFieldError } from "../../components/ui.tsx";
import { useShowMore } from "../../components/use-show-more.ts";
import { DOC_COPY, DOC_PENDING, DOC_TOASTS } from "../../lib/doc-shared.ts";
import type { ApprovalState } from "../../lib/documents-api.ts";
import { INVT_COPY } from "../../lib/invoice-types.ts";
import {
  INV_COPY,
  invErrorText,
  issuedToast,
  moneyText,
  rejectReasonLabel,
  requestRow,
  typeLabel,
} from "../../lib/invoices.ts";
import { type IssueApprovalRow, invoicesApi } from "../../lib/invoices-api.ts";
import { issueLabel, NOTE_COPY, noteIssuedToast, noteRequestRow } from "../../lib/notes.ts";
import type { NoteKind } from "../../lib/notes-api.ts";
import { CODE_MISSING, isWrongCode, WRONG_CODE, withCode } from "../../lib/step-up.ts";
import { ApprovalPill } from "../documents/approval-pill.tsx";
import { invoiceHref, NumberMark } from "./parts.tsx";

/** The kind of a note's request (null: an invoice's). */
const noteKindOf = (r: IssueApprovalRow): NoteKind | null =>
  r.document.type === "credit_note" ? "credit" : r.document.type === "debit_note" ? "debit" : null;

export function IssueQueue(props: {
  owner: boolean;
  state: Exclude<ApprovalState, "none"> | null;
  /** The bell's request: its dialog opens for the owner (read by its id when it is older than the first page). */
  linked: string | undefined;
  /** The bell's request as the page already read it (looking it up by id to pick the tab): used instead of a second read. */
  linkedFirst?: { approvals: IssueApprovalRow[]; next: string | null } | null | undefined;
  onLinkedDone: () => void;
  /** A request was decided (the page's counts change). */
  onDecided?: () => void;
  /** 07-ZW S17: what an owner's empty pending list says (this tab's own line, or the shared one when every tab is empty). */
  emptyLine?: string | undefined;
}) {
  const toast = useToast();
  const [deciding, setDeciding] = useState<IssueApprovalRow | null>(null);
  const [result, setResult] = useState<{ approved: boolean; text: string } | null>(null);
  const key = props.state ?? "all";
  const list = useLoad(() => invoicesApi.issueApprovals({ status: props.state ?? undefined }), key);
  // A bell's request older than the first page (M5.1 review finding 8): read by its id and shown first.
  const linkedRow = useLoad(
    () =>
      props.linkedFirst !== undefined
        ? Promise.resolve(props.linkedFirst)
        : props.linked
          ? invoicesApi.issueApprovals({ id: props.linked })
          : Promise.resolve(null),
    props.linked ?? "",
  );
  // admin-10 C16–C18: the shared pager (busy, one press at a time, a failure on its own line); a new filter starts again from the first page
  const pager = useShowMore({
    key,
    first: list.data ? { items: list.data.approvals, next: list.data.next } : undefined,
    load: (c) =>
      invoicesApi
        .issueApprovals({ status: props.state ?? undefined, after: c })
        .then((r) => ({ items: r.approvals, next: r.next })),
    idOf: (a: IssueApprovalRow) => a.id,
    errorText: invErrorText,
  });
  const extra =
    linkedRow.state === "ready" && list.state === "ready"
      ? (linkedRow.data?.approvals ?? []).filter((a) => !pager.rows.some((r) => r.id === a.id))
      : [];
  const rows = [...extra, ...pager.rows];

  const linkedDone = useRef<string | null>(null);
  useEffect(() => {
    const linked = props.linked;
    if (!linked || list.state !== "ready" || !props.owner || linkedDone.current === linked) return;
    const row =
      list.data.approvals.find((a) => a.id === linked) ??
      (linkedRow.state === "ready" ? linkedRow.data?.approvals.find((a) => a.id === linked) : undefined);
    if (!row && linkedRow.state === "loading") return;
    linkedDone.current = linked;
    if (row && row.state === "pending" && row.document.status === "draft") setDeciding(row);
  }, [props.linked, list.state, list.data, linkedRow.state, linkedRow.data, props.owner]);

  const columns: Column<IssueApprovalRow>[] = [
    {
      key: "doc",
      header: DOC_COPY.colDocument,
      card: "title",
      width: "30%",
      cell: (r) => (
        <span className="person inv-name">
          <Link className="inv-name__link" to={invoiceHref(r.document.id)}>
            <NumberMark number={r.document.number} void={r.document.status === "void"} />
          </Link>
          <span className="client-name__code doc-name__meta">
            <span>{r.document.clientName}</span>
            <span className="docno">{r.document.clientCode}</span>
            <span>{typeLabel(r.document.type)}</span>
          </span>
        </span>
      ),
    },
    {
      key: "by",
      header: DOC_COPY.colRequestedBy,
      cell: (r) => <span>{r.requesterName ?? DOC_PENDING.theOwner}</span>,
    },
    {
      key: "total",
      header: DOC_COPY.colTotal,
      align: "end",
      cell: (r) => <span className="tnum">{moneyText(r.totalMinor, r.document.currency)}</span>,
    },
    { key: "at", header: DOC_COPY.colRequested, cell: (r) => <When ms={r.createdAt} /> },
    {
      key: "state",
      header: "Status",
      cell: (r) => (r.state === "none" ? null : <ApprovalPill state={r.state} />),
    },
  ];

  return (
    <>
      <p id="decided-line" className="decided-line" tabIndex={-1} role="status">
        {result && (
          <>
            {result.approved ? <CheckCircle size={16} /> : <Ban size={16} />}
            <span>{result.text}</span>
          </>
        )}
      </p>
      {list.state === "failed" ? (
        <LoadFailed error={list.error} onRetry={() => list.reload()} />
      ) : (
        <div className="clients-table approvals-table inv-requests">
          <DataTable
            caption={`${DOC_COPY.approvalsHeading}: ${INV_COPY.kindIssue}`}
            columns={columns}
            rows={rows}
            rowKey={(r) => r.id}
            loading={list.state === "loading"}
            skeletonRows={3}
            actions={
              props.owner
                ? (r) =>
                    r.state === "pending" && r.document.status === "draft" ? (
                      <button
                        type="button"
                        data-decide={r.id}
                        className="btn btn--secondary"
                        onClick={() => setDeciding(r)}
                      >
                        Decide
                        <span className="visually-hidden"> on the invoice for {r.document.clientName}</span>
                      </button>
                    ) : null
                : undefined
            }
            empty={
              <EmptyState
                icon={props.state && props.state !== "pending" ? <Search /> : <ClipboardCheck />}
                title={
                  props.owner && props.state === "pending"
                    ? (props.emptyLine ?? DOC_COPY.approvalsEmpty).replace(/\.$/, "")
                    : DOC_PENDING.noOpenApprovals.replace(/\.$/, "")
                }
              >
                {null}
              </EmptyState>
            }
          />
        </div>
      )}
      <ShowMoreFoot pager={pager} label={DOC_PENDING.showMoreRequests} buttonClass="notes__more" />
      <Modal
        open={!!deciding}
        title={
          deciding && noteKindOf(deciding) ? issueLabel(noteKindOf(deciding) as NoteKind) : INV_COPY.kindIssue
        }
        onClose={() => {
          setDeciding(null);
          props.onLinkedDone();
        }}
      >
        {deciding && (
          <IssueDecision
            row={deciding}
            onClose={() => {
              setDeciding(null);
              props.onLinkedDone();
            }}
            onDecided={(approved, number) => {
              const k = noteKindOf(deciding);
              const text = approved
                ? k
                  ? noteIssuedToast(k, number ?? "")
                  : issuedToast(number ?? "")
                : DOC_TOASTS.rejected;
              toast("success", text);
              setResult({ approved, text });
              setDeciding(null);
              props.onLinkedDone();
              list.reload(true);
              props.onDecided?.();
              requestAnimationFrame(() => document.getElementById("decided-line")?.focus());
            }}
          />
        )}
      </Modal>
    </>
  );
}

/** Issue or reject one request (07-R §3): who asked, for whom, the total; approving issues it now and needs the owner's code. */
function IssueDecision(props: {
  row: IssueApprovalRow;
  onClose: () => void;
  onDecided: (approved: boolean, number: string | null) => void;
}) {
  const r = props.row;
  const requester = r.requesterName ?? DOC_PENDING.theOwner;
  const [note, setNote] = useState("");
  const [code, setCode] = useState("");
  const [codeError, setCodeError, codeErrorKey] = useFieldError();
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Any other refusal takes the focus (the buttons were disabled while busy; polish sweep re-check 1, WCAG 2.4.3).
  const refusal = useRefusalFocus();
  const needsCode = !stepUpActive();
  // Q8 (07-S §4): an export invoice in INR is approved only with the explicit "Issue in INR"; the question is on the dialog before the button.
  const inrExport = r.document.type === "export_invoice" && r.document.currency === "INR";
  const kind = noteKindOf(r);

  async function decide(decision: "approve" | "reject") {
    if (decision === "approve" && needsCode && code.length !== 6) {
      setCodeError(CODE_MISSING);
      document.getElementById("issue-decide-code")?.focus();
      return;
    }
    setCodeError(null);
    setBusy(decision);
    setError(null);
    try {
      const n = note.trim() || undefined;
      if (decision === "approve") {
        const done = await withCode(needsCode ? code : undefined, () =>
          invoicesApi.decide(r.id, "approve", n, inrExport),
        );
        props.onDecided(true, "number" in done ? done.number : null);
      } else {
        await invoicesApi.decide(r.id, "reject", n);
        props.onDecided(false, null);
      }
    } catch (e) {
      // A wrong code is the code field's own error (polish sweep 3a, review 2): cleared, said under it, and focused.
      if (isWrongCode(e)) {
        setCode("");
        setCodeError(WRONG_CODE);
        document.getElementById("issue-decide-code")?.focus();
        return;
      }
      setError(invErrorText(e));
      refusal.show();
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <div className="dialog__body decision">
        <p className="inv-request-line">
          {kind
            ? noteRequestRow(requester, kind, r.document.clientName)
            : requestRow(requester, r.document.clientName, moneyText(r.totalMinor, r.document.currency))}
        </p>
        {kind && (
          <dl className="inv-facts note-decide__total">
            <div>
              <dt>{DOC_COPY.colTotal}</dt>
              <dd className="tnum">{moneyText(r.totalMinor, r.document.currency)}</dd>
            </div>
          </dl>
        )}
        <p>{kind ? NOTE_COPY.finalStatement : INV_COPY.approveNote}</p>
        <FormField id="issue-decide-note" label={rejectReasonLabel(requester)}>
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
        {inrExport && (
          <div className="inv-inr-ask">
            <p>{INVT_COPY.inrConfirm}</p>
          </div>
        )}
      </div>
      {needsCode && (
        <CodeField
          id="issue-decide-code"
          label="Authenticator code"
          hint="Enter the 6-digit code from your authenticator app to continue."
          value={code}
          onChange={setCode}
          error={codeError}
          errorKey={codeErrorKey}
        />
      )}
      {error && (
        <Notice tone="error" ref={refusal.ref}>
          {error}
        </Notice>
      )}
      <div className="dialog__actions">
        <button type="button" className="btn btn--secondary" onClick={props.onClose} disabled={busy !== null}>
          {INV_COPY.cancel}
        </button>
        <button
          type="button"
          className="btn btn--danger"
          onClick={() => decide("reject")}
          disabled={busy !== null}
          aria-busy={busy === "reject" || undefined}
        >
          {INV_COPY.rejectButton}
        </button>
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => decide("approve")}
          disabled={busy !== null}
          aria-busy={busy === "approve" || undefined}
        >
          {inrExport ? INVT_COPY.issueInInr : kind ? issueLabel(kind) : INV_COPY.approveButton}
        </button>
      </div>
    </>
  );
}
