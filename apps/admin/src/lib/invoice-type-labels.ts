// An invoice-family document's type in words (core's series labels), its own tiny module so the audit log names a type without loading lib/invoices.ts
// (admin-10 L15).
import { SERIES, type Series } from "@techaust/core/numbering";
import type { InvoiceType } from "./invoices-api.ts";

const SERIES_OF_TYPE: Record<InvoiceType, Series> = {
  tax_invoice: "invoice",
  export_invoice: "export",
  credit_note: "creditNote",
  debit_note: "debitNote",
  proforma: "proforma",
};

/** The type's name: core's series label ("Tax invoice", "Export invoice", …); any other value as it is. */
export const typeLabel = (t: InvoiceType | string): string =>
  Object.hasOwn(SERIES_OF_TYPE, t) ? SERIES[SERIES_OF_TYPE[t as InvoiceType]].label : t;

/** The types by their names, for lookups. */
export const DOCUMENT_TYPE_LABELS: Readonly<Record<string, string>> = Object.fromEntries(
  (Object.keys(SERIES_OF_TYPE) as InvoiceType[]).map((t) => [t, typeLabel(t)]),
);
