// The M5.2 parts of the invoice screens (ADM-INV-01, -06, -08, -10, -18): the export invoice's facts (its route, the statutory endorsement, the LUT, the
// country, the extra export note), the exchange rate and its dialog, the service completion date, a proforma's money (what came in, what is left, the
// tax invoices issued from it) with the Owner's "Issue tax invoice for payment received", and the line that says which proforma a paid invoice settles.
// Words: 07-S (lib/invoice-types.ts). Money only through core; the screen sends what was typed and the server decides.
// Step 5 (research and wording): a rate dated before the document's day asks the Owner to state that no rate was published that day (S §8, `noRateThatDay`); a payment
// whose year has no LUT offers "Save the LUT first" or "Issue with IGST" (S §9, Q37; Researched 2026-10-28, 08-C RA-19, RA-21).
//
// One thing is drawn: the STATUTORY LINE. The endorsement of an export invoice and the notice of a proforma are printed on the PDF in a band (an ink bar,
// the words in semibold, word for word as frozen); the screens show the same band in the same words, so what the Owner reads here is what the client
// will read. Everything else stays in the existing panels, facts and dialogs.
// admin-10 b3 (NFR-3): the editor's export and exchange-rate parts are in fx-parts.tsx, the proforma's in proforma-parts.tsx (each loads only where used).
import { issueDateOf } from "@techaust/core/invoices";
import { useState } from "react";
import { Link } from "react-router";
import { DateField, useUnreadDates } from "../../components/date-field.tsx";
import { FormField } from "../../components/form.tsx";
import { Receipt } from "../../components/icons.tsx";
import { dateError } from "../../lib/date-field.ts";
import { moneyText } from "../../lib/format.ts";
import { advanceLine, day, fxLine, fyLabel, INVT_COPY, lutLine } from "../../lib/invoice-types.ts";
import { invErrorText, typeLabel, UNKNOWN } from "../../lib/invoices.ts";
import { type InvoiceView, invoicesApi } from "../../lib/invoices-api.ts";
import { invoiceHref } from "./parts.tsx";

export const todayIso = () => issueDateOf(Date.now());

/** Focus a field once its error is drawn, and bring the whole field (the error under it too) clear of the dialog's sticky actions. */
export const focusField = (id: string) =>
  requestAnimationFrame(() => {
    const el = document.getElementById(id);
    el?.focus({ preventScroll: true });
    el?.closest(".field")?.scrollIntoView({ block: "nearest" });
  });

/** The export routes on a draft (07-S §8). */
export const ROUTE_LABELS = { lut: INVT_COPY.routeLut, igst_paid: INVT_COPY.routeIgst } as const;

/** The statutory line in its band (07-S §1, §2): the words exactly as they print, with the LUT line or the extra note under them. */
export function StatutoryBand(props: {
  line: string;
  sub?: string | null;
  note?: string | null;
  label?: string | null;
}) {
  return (
    <div className="inv-band">
      {/* 07-ZW S39: a proforma's band says it is the line printed on the proforma, so beside "Tax invoice … issued" it never reads as a contradiction */}
      {props.label && <p className="inv-band__label">{props.label}</p>}
      <p className="inv-band__line">{props.line}</p>
      {props.sub && <p className="inv-band__sub">{props.sub}</p>}
      {props.note && <p className="inv-band__note">{props.note}</p>}
    </div>
  );
}

// ---- the service completion date (LD29) ------------------------------------------------------------------------------------------------------------

/**
 * The day the service was completed (Rule 47; not printed). The label borrows the words of 07-S §8's two lines about it ("The service completion date
 * …"). On a draft it saves with the draft; on an issued tax or export invoice it is set once.
 */
export const SERVICE_DATE_LABEL = "Service completion date";

export function ServiceDateSetOnce(props: { view: InvoiceView; canWrite: boolean; onSaved: () => void }) {
  const v = props.view;
  const set = v.serviceCompletedOn ?? null;
  const [date, setDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const dates = useUnreadDates<"date">();
  if (v.type !== "tax_invoice" && v.type !== "export_invoice") return null;
  if (v.serviceCompletedOn === undefined) return null;
  if (set)
    return (
      <div className="lead-panel">
        <dl className="inv-facts inv-service">
          <div>
            <dt>{SERVICE_DATE_LABEL}</dt>
            <dd>{day(set)}</dd>
          </div>
        </dl>
      </div>
    );
  if (!props.canWrite || v.status === "void") return null;

  async function save() {
    const unread = dateError(dates.unread.date);
    if (unread || !date) {
      setError(unread ?? INVT_COPY.serviceDateMissing);
      document.getElementById("inv-service")?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await invoicesApi.serviceCompleted(v.id, v.updatedAt, date);
      props.onSaved();
    } catch (e) {
      setError(invErrorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="lead-panel inv-service"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <FormField id="inv-service" label={SERVICE_DATE_LABEL} optional error={error}>
        {(a) => <DateField {...a} {...dates.bind("date")} value={date} max={todayIso()} onChange={setDate} />}
      </FormField>
      <button type="submit" className="btn btn--secondary" disabled={busy} aria-busy={busy || undefined}>
        {busy ? "Saving…" : "Save"}
      </button>
    </form>
  );
}

// ---- the issued export invoice and the paid invoice (read) -----------------------------------------------------------------------------------------

/** An issued export invoice's own facts, as sealed: the endorsement band, the LUT line, the extra note, the country, the place of supply, the INR values. */
export function ExportFacts({ view }: { view: InvoiceView }) {
  const x = view.export;
  const fx = view.fx;
  // A proforma for an overseas client carries its route but no endorsement and no rate: nothing to show here.
  if (view.type !== "export_invoice" && !fx?.value) return null;
  return (
    <section className="lead-panel inv-export" aria-labelledby="inv-xf-h">
      <h2 id="inv-xf-h" className="visually-hidden">
        {typeLabel(view.type)}
      </h2>
      {x?.endorsement && (
        <StatutoryBand
          line={x.endorsement}
          sub={x.lut ? lutLine(x.lut.arn, fyLabel(x.lut.fy)) : null}
          note={x.declaration.text}
        />
      )}
      <dl className="inv-facts">
        {x && view.type === "export_invoice" && (
          <>
            <div>
              <dt>{INVT_COPY.countryOfDestination}</dt>
              <dd>{x.countryName ?? x.countryCode}</dd>
            </div>
            <div>
              <dt>Place of supply</dt>
              <dd>Outside India (96)</dd>
            </div>
          </>
        )}
        {fx?.value && (
          <div className="inv-facts__wide">
            <dt>{INVT_COPY.valueInInr}</dt>
            <dd>{fxLine(fx.value.rate, fx.value.source, day(fx.value.date))}</dd>
          </div>
        )}
        {fx?.inr && (
          <div>
            <dt>{INVT_COPY.taxableInInr}</dt>
            <dd className="tnum">{moneyText(fx.inr.taxableMinor, "INR")}</dd>
          </div>
        )}
        {fx?.inr && view.supply?.type === "export_igst" && (
          <div>
            <dt>{INVT_COPY.igstInInr}</dt>
            <dd className="tnum">{moneyText(fx.inr.igstMinor, "INR")}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}

/** The tax or export invoice issued for a payment received: which proforma it settles and when the money came (07-S §8), the proforma a link. */
export function AdvanceOrigin({ view }: { view: InvoiceView }) {
  const a = view.advance;
  if (!a) return null;
  const line = advanceLine(
    a.proformaNumber,
    day(a.proformaIssueDate),
    day(a.receivedOn),
    a.igstNoLutFy ? fyLabel(a.igstNoLutFy, UNKNOWN) : null,
  );
  const at = line.indexOf(a.proformaNumber);
  return (
    <p className="inv-origin">
      <Receipt size={16} />
      <span>
        {line.slice(0, at)}
        <Link to={invoiceHref(a.proformaId)}>{a.proformaNumber}</Link>
        {line.slice(at + a.proformaNumber.length)}
      </span>
    </p>
  );
}
