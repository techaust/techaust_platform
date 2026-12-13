// The figures of a proposal or estimate as the server worked them out (ADM-PROP-03, docs/06 §5.3 TaxBreakdown): the tax preview (place of
// supply, CGST and SGST or IGST, round-off, total, total in words), and the read-only lines and schedule tables of a sent version.
// Every amount is the server's, formatted through core; nothing is added or rounded here.
import type { Currency } from "../../api.ts";
import { Markdown } from "../../components/markdown.tsx";
import { ScrollCue, useCuedRegion } from "../../components/scroll-cue.tsx";
import { useScrollRegion } from "../../components/scroll-region.ts";
import { TRIGGER_LABELS, UNIT_LABELS } from "../../lib/catalogue-labels.ts";
import {
  DOC_COPY,
  dayText,
  discountRowLabel,
  inWords,
  lineColumns,
  lineTaxText,
  moneyText,
  placeOfSupplyLabel,
  placeOfSupplyText,
  taxLinesOf,
} from "../../lib/doc-shared.ts";
import type { LineFigures, Supply, Totals, ViewLine, ViewStep } from "../../lib/documents-api.ts";
import { taxHeadEstimate } from "../../lib/invoices.ts";
import { milliToQty } from "../../lib/qty.ts";
import { bpToPercent } from "../../lib/settings-form.ts";

/** The totals block: what the document comes to, and why. */
export function TaxPreview(props: {
  totals: Totals | null;
  supply: Supply | null;
  currency: Currency;
  /** A sent version shows the figures as frozen, without the "preview" line. */
  frozen?: boolean;
  busy?: boolean;
  /**
   * FX-4 (A5 3): where the discount comes from (`discountSources`), so the row is named for it. Review L1: always the saved state (a draft's last save,
   * `figures.discounts` or the invoice editor's saved view), so the name and the server's amount describe the same discount.
   */
  discounts?: { lines: boolean; document: boolean } | undefined;
  /**
   * FX-4 review M1 (A5 5): a proforma carrying the sealed estimate marker (`proforma.gstEstimate`; a draft proforma is issued with it) names each tax
   * head "CGST (estimate)", in the PDF's own words; a proforma sealed before FX-4, and every other type, keeps the plain heads.
   */
  estimate?: boolean | undefined;
}) {
  const { totals: t, supply, currency } = props;
  if (!t) return null;
  const kinds = taxLinesOf(supply);
  const head = (k: (typeof kinds)[number]) => (props.estimate ? taxHeadEstimate(DOC_COPY[k]) : DOC_COPY[k]);
  return (
    <div className="tax-preview" aria-busy={props.busy || undefined}>
      {supply && (
        <p className="tax-preview__pos">{placeOfSupplyText(placeOfSupplyLabel(supply.placeOfSupplyCode))}</p>
      )}
      <dl className="totals">
        {t.discountMinor > 0 && (
          <div className="totals__row">
            <dt>{discountRowLabel(props.discounts ?? { lines: false, document: true })}</dt>
            <dd className="tnum">{moneyText(t.discountMinor, currency)}</dd>
          </div>
        )}
        <div className="totals__row">
          <dt>{lineColumns.taxable}</dt>
          <dd className="tnum">{moneyText(t.taxableMinor, currency)}</dd>
        </div>
        {kinds.map((k) => (
          <div className="totals__row" key={k}>
            <dt>{head(k)}</dt>
            <dd className="tnum">
              {moneyText(k === "cgst" ? t.cgstMinor : k === "sgst" ? t.sgstMinor : t.igstMinor, currency)}
            </dd>
          </div>
        ))}
        {t.roundOffMinor !== 0 && (
          <div className="totals__row">
            <dt>{DOC_COPY.roundOff}</dt>
            <dd className="tnum">{moneyText(t.roundOffMinor, currency)}</dd>
          </div>
        )}
        <div className="totals__row totals__row--total">
          <dt>{DOC_COPY.total}</dt>
          <dd className="tnum">{moneyText(t.totalMinor, currency)}</dd>
        </div>
      </dl>
      <p className="tax-preview__words">{inWords(t.words)}</p>
      {!props.frozen && <p className="hint tax-preview__note">{DOC_COPY.previewNote}</p>}
    </div>
  );
}

const discountText = (l: ViewLine, currency: Currency) =>
  !l.discount
    ? ""
    : l.discount.kind === "percent"
      ? `${bpToPercent(l.discount.value)} %`
      : moneyText(l.discount.value, currency);

/**
 * A line's tax cell: CGST and SGST one under the other, so the column stays narrow, each named for a screen reader (the column head says only
 * "Tax"; final sweep A6). IGST, or the zero of an LUT export, is one amount.
 */
export function LineTax(props: {
  figures: LineFigures | undefined;
  currency: Currency;
  supply: Supply | null;
  /** admin-10 L13: the names on screen too (the editable line, where no column says which half is which). */
  shown?: boolean | undefined;
}) {
  const parts = lineTaxText(props.figures, props.currency, props.supply).split(" + ");
  if (parts.length < 2) return <>{parts[0]}</>;
  const names = [DOC_COPY.cgst, DOC_COPY.sgst];
  return (
    <>
      {parts.map((part, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: CGST then SGST, a fixed pair that never reorders (equal amounts)
        <span key={i} className="read-lines__tax">
          <span className={props.shown ? "read-lines__tax-name" : "visually-hidden"}>{names[i]} </span>
          {part}
        </span>
      ))}
    </>
  );
}

/** A sent version's lines: a plain table (scrolls sideways inside its box on a phone). */
export function LinesTable(props: { lines: ViewLine[]; currency: Currency; supply: Supply | null }) {
  const { currency } = props;
  // On a phone the table is wider than its box: the edge shade says so (final sweep A7).
  // admin-10 C26: a Tab stop (and a named region) only while it scrolls sideways (a phone), so keyboard users can scroll it (WCAG 2.1.1)
  const [box, more, region] = useCuedRegion<HTMLElement>("Lines");
  return (
    <ScrollCue more={more}>
      <section ref={box} className="read-lines" {...region}>
        <table>
          <caption className="visually-hidden">Lines</caption>
          <thead>
            <tr>
              <th scope="col">{lineColumns.description}</th>
              <th scope="col" className="num">
                {lineColumns.quantity}
              </th>
              <th scope="col" className="num">
                {lineColumns.rate}
              </th>
              <th scope="col" className="num">
                {lineColumns.taxable}
              </th>
              <th scope="col" className="num">
                {lineColumns.tax}
              </th>
              <th scope="col" className="num">
                {lineColumns.amount}
              </th>
            </tr>
          </thead>
          <tbody>
            {props.lines.map((l) => {
              const f: LineFigures = l;
              return (
                <tr key={l.id}>
                  <th scope="row">
                    <span className="read-lines__desc">{l.description}</span>
                    {l.detail && <span className="read-lines__detail">{l.detail}</span>}
                    {l.catalogueItemId === null && (
                      <span className="read-lines__custom">{DOC_COPY.customLine}</span>
                    )}
                  </th>
                  <td className="num">
                    {milliToQty(l.qtyMilli)}
                    <span className="read-lines__unit">
                      {UNIT_LABELS[l.unit as keyof typeof UNIT_LABELS] ?? l.unit}
                    </span>
                  </td>
                  <td className="num">
                    {moneyText(l.rateMinor, currency)}
                    {l.discount && (
                      <span className="read-lines__unit">
                        {lineColumns.discount} {discountText(l, currency)}
                      </span>
                    )}
                  </td>
                  <td className="num">
                    {f.taxableMinor === null ? "" : moneyText(f.taxableMinor, currency)}
                  </td>
                  <td className="num">
                    <LineTax figures={f} currency={currency} supply={props.supply} />
                  </td>
                  <td className="num">
                    {f.lineTotalMinor === null ? "" : moneyText(f.lineTotalMinor, currency)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </ScrollCue>
  );
}

/** A sent version's payment schedule (docs/06 §7.4: instalment, trigger, share, amount; what you get and the target date). */
export function ScheduleTable(props: { steps: ViewStep[]; currency: Currency }) {
  const [box, region] = useScrollRegion<HTMLElement>("Payment schedule");
  return (
    <section ref={box} className="read-lines read-lines--schedule" {...region}>
      <table>
        <caption className="visually-hidden">Payment schedule</caption>
        <thead>
          <tr>
            <th scope="col">{DOC_COPY.instalment}</th>
            <th scope="col">{DOC_COPY.when}</th>
            <th scope="col" className="num">
              {DOC_COPY.share}
            </th>
            <th scope="col" className="num">
              {DOC_COPY.amount}
            </th>
            <th scope="col">{DOC_COPY.whatYouGet}</th>
            <th scope="col">{DOC_COPY.targetDate}</th>
          </tr>
        </thead>
        <tbody>
          {props.steps.map((s) => (
            <tr key={s.id}>
              <th scope="row">{s.label}</th>
              <td>{TRIGGER_LABELS[s.trigger]}</td>
              <td className="num">{bpToPercent(s.pctBp)} %</td>
              <td className="num">
                {s.amountMinor === null ? "" : moneyText(s.amountMinor, props.currency)}
              </td>
              <td>{s.detail ?? ""}</td>
              <td>{dayText(s.targetDate) ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** A section's body as the document shows it (the notes Markdown subset), or the "write it or hide it" line when it is empty. */
export function SectionBody({ bodyMd, cover }: { bodyMd: string | null; cover?: boolean }) {
  if (!bodyMd || bodyMd.trim() === "") return <p className="muted">{DOC_COPY.writtenPerProposal}</p>;
  // The cover is a stack of lines (client, service, …) as the PDF sets it, one per line; Markdown would join them into one sentence.
  if (cover)
    return (
      <div className="doc-md doc-cover">
        {bodyMd
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean)
          .map((l, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed lines of a frozen text, never reordered
            <Markdown key={i} source={l} className="doc-cover__line" />
          ))}
      </div>
    );
  return <Markdown source={bodyMd} className="doc-md" />;
}
