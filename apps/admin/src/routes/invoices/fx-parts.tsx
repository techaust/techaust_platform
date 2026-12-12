// The M5.2 parts of the invoice editor (ADM-INV-06, -08, -10): the export invoice's route, endorsement, LUT, country and note, and the exchange rate
// with its dialog. Moved out of types-parts.tsx by admin-10 b3 (NFR-3) so the read view doesn't load the editor's parts; nothing in them changed.
import { TERMS_BLOCKS } from "@techaust/core/terms";
import { useState } from "react";
import { DateField, useUnreadDates } from "../../components/date-field.tsx";
import { Modal } from "../../components/dialog.tsx";
import { FormField, Switch } from "../../components/form.tsx";
import { Alert, Pencil } from "../../components/icons.tsx";
import { Notice } from "../../components/ui.tsx";
import { dateError } from "../../lib/date-field.ts";
import { moneyText } from "../../lib/format.ts";
import {
  checkFx,
  day,
  FX_SOURCE_LABELS,
  type FxForm,
  type FxValue,
  fxBody,
  fxFormOf,
  fyLabel,
  INVT_COPY,
  lutLine,
  rateDayEarlier,
} from "../../lib/invoice-types.ts";
import { blockerLine, invErrorText, typeLabel } from "../../lib/invoices.ts";
import type { InvoiceView } from "../../lib/invoices-api.ts";
import { ROUTE_LABELS, StatutoryBand, todayIso } from "./types-parts.tsx";

// ---- the export invoice (editor) -------------------------------------------------------------------------------------------------------------------

/**
 * An export draft (or a proforma for an overseas client): the route, the endorsement it will carry, the LUT of the year it would be issued in, the country
 * of destination, and the extra export note. A change saves at once (the editor's `saveFields`).
 */
export function ExportPanel(props: {
  view: InvoiceView;
  canWrite: boolean;
  busy: boolean;
  saveFields: (fields: { exportMode?: "lut" | "igst_paid"; exportDeclaration?: boolean }) => Promise<void>;
}) {
  const x = props.view.export;
  if (!x) return null;
  const isExport = props.view.type === "export_invoice";
  const noteLabel = TERMS_BLOCKS.export_declaration.label;
  return (
    <section className="lead-panel inv-export" aria-labelledby="inv-export-h">
      <h2 id="inv-export-h" className="lead-panel__title">
        {typeLabel(props.view.type)}
      </h2>
      <fieldset className="radios inv-route" disabled={!props.canWrite || props.busy}>
        <legend>{INVT_COPY.routeLegend}</legend>
        <div className="segmented">
          {(["lut", "igst_paid"] as const).map((m) => (
            <label key={m} className="segmented__opt">
              <input
                type="radio"
                name="inv-route"
                value={m}
                checked={x.mode === m}
                onChange={() => void props.saveFields({ exportMode: m })}
              />
              {ROUTE_LABELS[m]}
            </label>
          ))}
        </div>
      </fieldset>
      {isExport && x.endorsement && (
        <StatutoryBand line={x.endorsement} sub={x.lut ? lutLine(x.lut.arn, fyLabel(x.lut.fy)) : null} />
      )}
      {isExport && (
        <dl className="inv-facts">
          <div>
            <dt>{INVT_COPY.countryOfDestination}</dt>
            <dd>{x.countryName ?? x.countryCode}</dd>
          </div>
          <div>
            <dt>Place of supply</dt>
            <dd>Outside India (96)</dd>
          </div>
        </dl>
      )}
      {isExport && x.declaration.available && (
        <div className="setting inv-note">
          <div className="setting__text">
            <span id="inv-note-label" className="setting__label">
              {noteLabel}
            </span>
            <p id="inv-note-desc" className="setting__desc">
              {INVT_COPY.exportNoteHint}
            </p>
          </div>
          <div className="setting__control">
            <Switch
              id="inv-note"
              labelledBy="inv-note-label"
              describedBy="inv-note-desc"
              checked={x.declaration.pinned}
              disabled={!props.canWrite || props.busy}
              onChange={(on) => void props.saveFields({ exportDeclaration: on })}
            />
          </div>
        </div>
      )}
    </section>
  );
}

// ---- the exchange rate (Q7) ----------------------------------------------------------------------------------------------------------------------------

/**
 * The blocker a draft's rate would meet at issue (builder's contract, RA-21): `dateVerdict` names which one; an older API only says `dateOk`.
 */
function fxWarning(fx: NonNullable<InvoiceView["fx"]>): "fx_same_day_exists" | "fx_date_invalid" | null {
  if (fx.dateVerdict === "same_day_exists") return "fx_same_day_exists";
  if (fx.dateVerdict === "invalid") return "fx_date_invalid";
  if (fx.dateVerdict === undefined && fx.dateOk === false) return "fx_date_invalid";
  return null;
}

/** The rate of a USD draft: the line it prints, or the blocker's sentence as the way in; "Change" opens the dialog. */
export function FxPanel(props: { view: InvoiceView; canWrite: boolean; busy: boolean; onOpen: () => void }) {
  const fx = props.view.fx;
  if (!fx?.applies) return null;
  const v = fx.value;
  const warn = fxWarning(fx);
  return (
    <section className="lead-panel inv-fx" aria-labelledby="inv-fx-h">
      <div className="lead-panel__head">
        <h2 id="inv-fx-h" className="lead-panel__title">
          {INVT_COPY.fxTitle}
        </h2>
        {v && props.canWrite && (
          <button type="button" className="btn btn--secondary" onClick={props.onOpen} disabled={props.busy}>
            <Pencil size={16} />
            Change<span className="visually-hidden"> the exchange rate</span>
          </button>
        )}
      </div>
      {v ? (
        <>
          <p className="inv-fx__rate">
            <span className="inv-fx__eq">1 USD = ₹{v.rate}</span>
            <span className="inv-fx__meta">
              {v.source}, {day(v.date)}
            </span>
          </p>
          {v.noRateThatDay === true && <p className="inv-fx__meta">{INVT_COPY.fxNoRateThatDay}</p>}
          {warn && (
            <p className="inv-fx__warn">
              <Alert size={16} />
              <span>
                {blockerLine({ code: warn, date: fx.refDate }, "USD", {
                  maxAgeDays: fx.maxAgeDays,
                })}
              </span>
            </p>
          )}
          {fx.inr && (
            <dl className="inv-facts">
              <div>
                <dt>{INVT_COPY.taxableInInr}</dt>
                <dd className="tnum">{moneyText(fx.inr.taxableMinor, "INR")}</dd>
              </div>
              {props.view.supply?.type === "export_igst" && (
                <div>
                  <dt>{INVT_COPY.igstInInr}</dt>
                  <dd className="tnum">{moneyText(fx.inr.igstMinor, "INR")}</dd>
                </div>
              )}
            </dl>
          )}
        </>
      ) : props.canWrite ? (
        // No rate yet: the blocker's own sentence is the way in (the heading already names the dialog it opens).
        <p className="inv-fx__empty">
          <button
            type="button"
            className="blockers__link inv-blockers__jump"
            onClick={props.onOpen}
            disabled={props.busy}
          >
            {blockerLine({ code: "fx_missing", date: fx.refDate }, "USD")}
          </button>
        </p>
      ) : (
        // A role that can't set it reads the same sentence, as text (it says what is missing and for which day).
        <p className="muted">{blockerLine({ code: "fx_missing", date: fx.refDate }, "USD")}</p>
      )}
    </section>
  );
}

/**
 * The three fields of a rate (07-S §4), shared by the draft's dialog and the advance dialog. `refDate` is the document's own day (the invoice date, or
 * the day the payment was received): a rate dated before it asks the Owner to say no rate was published that day (S §8; the server refuses an earlier
 * rate without it, `fx_same_day_exists`).
 */
export function FxFields(props: {
  prefix: string;
  form: FxForm;
  onChange: (f: FxForm) => void;
  errors: Partial<Record<"rate" | "note" | "date", string>>;
  dates: ReturnType<typeof useUnreadDates<"date">>;
  max: string;
  refDate?: string | null | undefined;
}) {
  const f = props.form;
  const set = (p: Partial<FxForm>) => props.onChange({ ...f, ...p });
  const P = props.prefix;
  const earlier = rateDayEarlier(f.date, props.refDate);
  return (
    <div className="form-grid inv-fx-fields">
      <FormField id={`${P}-rate`} label={INVT_COPY.fxRate} error={props.errors.rate}>
        {(a) => (
          <input
            {...a}
            className="tnum"
            inputMode="decimal"
            autoComplete="off"
            value={f.rate}
            onChange={(e) => set({ rate: e.target.value })}
          />
        )}
      </FormField>
      <FormField id={`${P}-date`} label={INVT_COPY.fxDate} error={props.errors.date}>
        {(a) => (
          <DateField
            {...a}
            {...props.dates.bind("date")}
            value={f.date}
            max={props.max}
            onChange={(date) =>
              set({ date, ...(rateDayEarlier(date, props.refDate) ? {} : { noRate: false }) })
            }
          />
        )}
      </FormField>
      {earlier && (
        <label className="check inv-fx-norate">
          <input
            id={`${P}-norate`}
            type="checkbox"
            checked={f.noRate}
            onChange={(e) => set({ noRate: e.target.checked })}
          />
          <span>{INVT_COPY.fxNoRateThatDay}</span>
        </label>
      )}
      <FormField id={`${P}-source`} label={INVT_COPY.fxSource}>
        {(a) => (
          <select
            {...a}
            value={f.source}
            onChange={(e) => set({ source: e.target.value as FxForm["source"] })}
          >
            {(["FBIL", "RBI", "OTHER"] as const).map((c) => (
              <option key={c} value={c}>
                {FX_SOURCE_LABELS[c]}
              </option>
            ))}
          </select>
        )}
      </FormField>
      {f.source === "OTHER" && (
        <FormField id={`${P}-note`} label={INVT_COPY.fxNoteLabel} error={props.errors.note}>
          {(a) => (
            <input
              {...a}
              maxLength={60}
              autoComplete="off"
              value={f.note}
              onChange={(e) => set({ note: e.target.value })}
            />
          )}
        </FormField>
      )}
    </div>
  );
}

/** "Exchange rate for this invoice" (07-S §4): the rate, its date and its source; saved with the draft (its content hash covers it, LD24). */
export function FxDialog(props: {
  open: boolean;
  view: InvoiceView;
  onClose: () => void;
  onSave: (fx: FxValue) => Promise<void>;
}) {
  return (
    <Modal open={props.open} title={INVT_COPY.fxTitle} onClose={props.onClose}>
      {props.open && <FxDialogBody {...props} />}
    </Modal>
  );
}

function FxDialogBody(props: {
  view: InvoiceView;
  onClose: () => void;
  onSave: (fx: FxValue) => Promise<void>;
}) {
  const today = props.view.fx?.refDate ?? todayIso();
  const [form, setForm] = useState<FxForm>(() => fxFormOf(props.view.fx?.value ?? null, today));
  const [errors, setErrors] = useState<Partial<Record<"rate" | "note" | "date", string>>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const dates = useUnreadDates<"date">();

  async function save() {
    const c = checkFx(form);
    const dateErr = dateError(dates.unread.date) ?? undefined;
    const found = { ...(c.ok ? {} : c.errors), ...(dateErr ? { date: dateErr } : {}) };
    setErrors(found);
    if (!c.ok || dateErr) {
      const first = found.rate ? "fxd-rate" : found.date ? "fxd-date" : "fxd-note";
      if (first) document.getElementById(first)?.focus();
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      await props.onSave(c.value);
      props.onClose();
    } catch (e) {
      setFailure(invErrorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div className="dialog__body">
        <p>{fxBody(day(today))}</p>
        <FxFields
          prefix="fxd"
          form={form}
          onChange={setForm}
          errors={errors}
          dates={dates}
          max={today}
          refDate={props.view.fx?.refDate ?? null}
        />
        {failure && <Notice tone="error">{failure}</Notice>}
      </div>
      <div className="dialog__actions">
        <button type="button" className="btn btn--secondary" onClick={props.onClose} disabled={busy}>
          {INVT_COPY.cancel}
        </button>
        <button type="submit" className="btn btn--primary" disabled={busy} aria-busy={busy || undefined}>
          {busy ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}
