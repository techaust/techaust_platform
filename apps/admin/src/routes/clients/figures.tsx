// The money figures of a client's Overview and a project's Figures panel (FX-3, A3 4 and A3 5; ADM-CLI-03, ADM-PRJ-05), from
// GET /clients/:id/finance and the project page's `figures.billed` (worker/figures.ts: the client statement's rules, tax included).
// The figure that matters, what the client owes now, is set large in the display face with a hairline under it, as a ledger's total;
// overdue, billed to date and the credit notes follow as quiet rows, right-aligned in tabular figures. Overdue money carries the
// warning icon and its count in words, never colour alone. "Collected" arrives with payments (M6) and says so (07-V's line).
// Amounts are formatted by core (`moneyText`); nothing is added up here.

import { type ReactNode, useState } from "react";
import type { ClientFigures, ProjectBilled } from "../../api.ts";
import { api } from "../../api.ts";
import { AlertTriangle, Receipt, RefreshCw } from "../../components/icons.tsx";
import { LazyPart, lazyNamed } from "../../components/lazy.tsx";
import { useLoad } from "../../components/states.tsx";
import { useToast } from "../../components/toast.tsx";
import { allowed } from "../../lib/access.ts";
import { Y } from "../../lib/copy-y.ts";
import { ZO_UI } from "../../lib/copy-zo.ts";
import { PAY_COPY, PAY_UI } from "../../lib/payments.ts";
import { moneyText } from "../../lib/projects.ts";
import { FINANCE_COPY } from "../../lib/reports.ts";
import { useUser } from "../../session.tsx";
import { ClientRefundDialog, RefundsInProgress, useOpenRefunds } from "../payments/client-refunds.tsx";
import { useDialogState } from "../payments/parts.tsx";

// admin-10 b3 (NFR-3): the Use credit dialog loads when it is first opened
const ClientCreditDialog = lazyNamed(() => import("../payments/client-credit.tsx"), "ClientCreditDialog");

/** 07-Y (FX-3): the figure labels 07-V's dashboard tiles didn't have. */
export const FIGURES_COPY = {
  title: "Figures",
  billed: Y("Billed to date"),
  billedHint: Y("Invoices and debit notes, GST included."),
  credited: Y("Credit notes"),
  openStatement: Y("Open the statement"),
} as const;

function Amount({
  minor,
  currency,
  big,
}: {
  minor: number;
  currency: ClientFigures["currency"];
  big?: boolean;
}) {
  return (
    <span className={big ? "acct__amount acct__amount--big" : "acct__amount"}>
      {moneyText(minor, currency)}
    </span>
  );
}

function CurrencyFigures({ f, many, inFlight }: { f: ClientFigures; many: boolean; inFlight?: ReactNode }) {
  const groupId = `acct-${f.currency}`;
  const rows = (
    <dl className="acct__rows">
      <div className="acct__row acct__lead">
        <dt>{FINANCE_COPY.outstanding}</dt>
        <dd>
          {f.balanceMinor > 0 ? (
            <Amount minor={f.balanceMinor} currency={f.currency} big />
          ) : (
            <span className="acct__none">{FINANCE_COPY.noneOutstanding}</span>
          )}
        </dd>
      </div>
      <div className="acct__row">
        <dt>{FINANCE_COPY.overdue}</dt>
        <dd>
          {f.overdueCount > 0 ? (
            <>
              <span className="acct__overdue">
                <AlertTriangle size={16} />
                <Amount minor={f.overdueMinor} currency={f.currency} />
              </span>
              <span className="acct__sub">{FINANCE_COPY.documents(f.overdueCount)}</span>
            </>
          ) : (
            <span className="acct__none">{FINANCE_COPY.noneOverdue}</span>
          )}
        </dd>
      </div>
      <div className="acct__row">
        {/* The note names what the figure counts, so it sits under the label; the amount keeps its own column. */}
        <dt>
          {FIGURES_COPY.billed}
          <span className="acct__sub">{FIGURES_COPY.billedHint}</span>
        </dt>
        <dd>
          <Amount minor={f.billedMinor} currency={f.currency} />
        </dd>
      </div>
      {f.creditedMinor > 0 && (
        <div className="acct__row">
          <dt>{FIGURES_COPY.credited}</dt>
          <dd>
            <Amount minor={f.creditedMinor} currency={f.currency} />
          </dd>
        </div>
      )}
      {/* M6.1 (07-ZH line 17): confirmed payments, all time; (line 10) what they hold unallocated as the client's credit */}
      <div className="acct__row">
        <dt>{PAY_COPY.collected}</dt>
        <dd>
          <Amount minor={f.collectedMinor} currency={f.currency} />
        </dd>
      </div>
      {f.creditMinor > 0 && (
        <div className="acct__row acct__row--credit">
          <dt>{PAY_COPY.creditHeld}</dt>
          <dd>
            <Amount minor={f.creditMinor} currency={f.currency} />
          </dd>
        </div>
      )}
      {/* M6.5: the refunds still on their way, beside the credit they came out of (each is one refund's own amount) */}
      {inFlight}
    </dl>
  );
  // With two currencies each is its own labelled group under its code; with one the code adds nothing (the amounts carry the symbol).
  return many ? (
    <section className="acct__group" aria-labelledby={groupId}>
      <h3 className="acct__currency docno" id={groupId}>
        {f.currency}
      </h3>
      {rows}
    </section>
  ) : (
    <div className="acct__group">{rows}</div>
  );
}

/** The client Overview's figures panel (finance roles; not shown for an anonymised client). */
export function ClientFiguresPanel(props: {
  clientId: string;
  /** Code re-check of M6.5, finding 2 (L6): the refund dialog's "Paid by" starts on SWIFT for a client outside India. */
  clientOverseas?: boolean;
  clientName?: string;
  onStatement: () => void;
}) {
  const user = useUser();
  const finance = useLoad(() => api.clientFinance(props.clientId), props.clientId);
  const [using, setUsingState] = useDialogState<true>("acct-h");
  const setUsing = (on: boolean) => setUsingState(on ? true : null);
  const toast = useToast();
  // M6.5 (G3): the client's refunds still on their way (finance readers of refunds), and the Owner's "Refund credit"
  const [refunding, setRefundingState] = useDialogState<true>("acct-h");
  const [tick, setTick] = useState(0);
  const open = useOpenRefunds(props.clientId, allowed(user.role, "refunds.read"), `${tick}`);
  if (finance.state === "ready" && !finance.data.available) return null;
  const rows = finance.state === "ready" && finance.data.available ? finance.data.currencies : [];
  return (
    <section
      className="lead-panel acct"
      aria-labelledby="acct-h"
      aria-busy={finance.state === "loading" || undefined}
    >
      <h2 id="acct-h" className="lead-panel__title">
        {FIGURES_COPY.title}
      </h2>
      {finance.state === "loading" ? (
        <div className="acct__loading" aria-hidden="true">
          <span className="skeleton" style={{ width: "45%" }} />
          <span className="skeleton skeleton--figure" style={{ width: "70%" }} />
          <span className="skeleton" style={{ width: "85%" }} />
          <span className="skeleton" style={{ width: "60%" }} />
        </div>
      ) : finance.state === "failed" ? (
        // One quiet line inside the panel (never a card in a card), in the words of the shared LoadFailed.
        <>
          <p className="panel-empty" role="alert">
            <RefreshCw size={20} />
            <span>This didn't load. Try again in a moment.</span>
          </p>
          <button type="button" className="btn btn--text panel-link" onClick={() => finance.reload()}>
            Try again
          </button>
        </>
      ) : rows.length === 0 ? (
        <p className="panel-empty">
          <Receipt size={20} />
          <span>{FINANCE_COPY.noneInvoiced}</span>
        </p>
      ) : (
        <>
          {rows.map((f) => (
            <CurrencyFigures
              key={f.currency}
              f={f}
              many={rows.length > 1}
              inFlight={<RefundsInProgress rows={open.filter((r) => r.currency === f.currency)} />}
            />
          ))}
          {allowed(user.role, "payments.applyCredit") && rows.some((f) => f.creditMinor > 0) && (
            <button
              type="button"
              className="btn btn--secondary acct__credit-btn"
              onClick={() => setUsing(true)}
            >
              {PAY_UI.useCreditShort}
            </button>
          )}
          {allowed(user.role, "refunds.issue") && rows.some((f) => f.creditMinor > 0) && (
            <button
              type="button"
              className="btn btn--secondary acct__credit-btn rf-credit-btn"
              onClick={() => setRefundingState(true)}
            >
              {ZO_UI.refundCredit}
            </button>
          )}
          {refunding && (
            <ClientRefundDialog
              clientId={props.clientId}
              clientOverseas={props.clientOverseas === true}
              currency={rows.find((f) => f.creditMinor > 0)?.currency ?? "INR"}
              onClose={() => setRefundingState(null)}
              onDone={(text) => {
                setRefundingState(null);
                toast("success", text);
                setTick((n) => n + 1);
                finance.reload(true);
              }}
            />
          )}
          {using && (
            <LazyPart fallback={null}>
              <ClientCreditDialog
                clientId={props.clientId}
                currency={rows.find((f) => f.creditMinor > 0)?.currency}
                onClose={() => setUsing(false)}
                onDone={(text) => {
                  setUsing(false);
                  toast("success", text);
                  finance.reload(true);
                }}
              />
            </LazyPart>
          )}
          <button type="button" className="btn btn--text panel-link" onClick={props.onStatement}>
            <Receipt size={16} />
            {FIGURES_COPY.openStatement}
          </button>
        </>
      )}
    </section>
  );
}

/** The project's billed rows, for its Figures list (absent for Sales; none for an anonymised client). */
export function ProjectBilledFacts({ billed }: { billed: ProjectBilled[] }) {
  const many = billed.length > 1;
  if (billed.length === 0)
    return (
      <div>
        <dt>{FIGURES_COPY.billed}</dt>
        <dd>
          <span className="panel-empty">
            <Receipt size={20} />
            <span>{FINANCE_COPY.noneInvoiced}</span>
          </span>
        </dd>
      </div>
    );
  return (
    <>
      <div>
        <dt>{FIGURES_COPY.billed}</dt>
        <dd className="acct__stack">
          {billed.map((b) => (
            <span key={b.currency} className="acct__line">
              <Amount minor={b.billedMinor} currency={b.currency} />
              {many && <span className="acct__code docno">{b.currency}</span>}
            </span>
          ))}
          <span className="acct__sub">{FIGURES_COPY.billedHint}</span>
        </dd>
      </div>
      {/* M6.1 (07-ZH line 17): what has been paid on the project's invoices and debit notes */}
      <div>
        <dt>{PAY_COPY.projectPaid}</dt>
        <dd className="acct__stack">
          {billed.map((b) => (
            <span key={b.currency} className="acct__line">
              <Amount minor={b.paidMinor} currency={b.currency} />
              {many && <span className="acct__code docno">{b.currency}</span>}
            </span>
          ))}
        </dd>
      </div>
      {billed.some((b) => b.creditedMinor > 0) && (
        <div>
          <dt>{FIGURES_COPY.credited}</dt>
          <dd className="acct__stack">
            {billed
              .filter((b) => b.creditedMinor > 0)
              .map((b) => (
                <span key={b.currency} className="acct__line">
                  <Amount minor={b.creditedMinor} currency={b.currency} />
                  {many && <span className="acct__code docno">{b.currency}</span>}
                </span>
              ))}
          </dd>
        </div>
      )}
    </>
  );
}
