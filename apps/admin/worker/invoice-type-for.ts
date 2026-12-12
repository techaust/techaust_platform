// What converting an accepted estimate (or starting a project's first instalment) makes, by the advance mode in Settings › Tax. Its own module (admin-10
// b4, M12) so the document read (`documents.ts`, `convertsTo`) names it without importing the convert route; `document-convert.ts` re-exports it.
type AdvanceMode = "proforma" | "invoice_upfront" | "receipt_voucher";
/** The draft's document type for an advance mode (Researched 2026-10-28, ss.13 and 31 CGST Act, Rules 50 and 51 (08-C RA-17): G-6; receipt-voucher mode is a proforma until M5 builds the voucher). */
export function invoiceTypeFor(
  mode: AdvanceMode,
  overseas: boolean,
): "proforma" | "tax_invoice" | "export_invoice" {
  if (mode === "invoice_upfront") return overseas ? "export_invoice" : "tax_invoice";
  return "proforma";
}
