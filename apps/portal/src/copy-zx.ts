// 07-ZX (docs/07-content-appendix/ZX-portal-10.md): the portal-10 lines [POR-06, ADM-PROP-07], approved by the owner word for word on 2026-12-12 (X1–X22 at
// 16:05 IST, X23–X24 at 16:15 IST, X25–X26 at 16:35 IST). One switch for the page (the copy-zf.ts pattern): a line added later and not yet approved goes
// under its own switch, marked "[Placeholder] " until the owner says yes. copy-zx.test.ts reads the page, so a change made there and not here fails.
// The builder adds the keys the logic needs (X12, X13, X18, X19, X23–X26); the designer adds the rest of 07-ZX to this same object.

export const APPROVED_07ZX = true;
const ZX = (line: string): string => (APPROVED_07ZX ? line : `[Placeholder] ${line}`);

export const ZX_COPY = {
  payReturn: {
    /** X12: the signed-out return page after PayPal, PayPal down (the signed-in page keeps 07-ZN's line). */
    paypalOtherWay: ZX("Open the link in our email again to pay another way."),
    /** X12: the signed-out return page after PayPal, the order expired. */
    paypalStartAgain: ZX("Open the link in our email again to start a new payment."),
  },
  status: {
    /** X13: an online payment still being checked, or a proforma paid online whose tax invoice is still to come. */
    processing: ZX("Processing"),
  },
  /** X13: the quieter balance line beside "Processing"; `amount` as the page formats money. */
  balanceAfterConfirm: (amount: string) => ZX(`Balance due after we confirm: ${amount}`),
  /** X18: signed in, an invoice's PDF or a receipt that can't be found. */
  pdfMissing: ZX("This PDF isn't available right now. Reload the page, or ask us at contact@techaust.com."),
  /** X19: a proposal's PDF or acceptance certificate that can't be found. */
  offerDocGone: ZX("This document is no longer available. Ask us at contact@techaust.com if you need it."),
  /** X23: the one press on an emailed "View & pay" link before the document shows (owner's Q1 A). */
  openDocument: ZX("Open document"),
  /** X24: the line above that button. */
  openLede: ZX(
    "Your document from TecHaust Technologies is ready. Press the button to see it on this device.",
  ),
  /** X25: signed in, too many requests from one network; `wait` as `waitText` words it ("a minute"). */
  rateLimitedSignedIn: (wait: string) =>
    ZX(`Too many requests from this network. Wait ${wait}, then reload the page.`),
  /** X26: New request, details with a character the server refuses (control characters pasted from a PDF). */
  detailsInvalid: ZX("The details have a character we can't accept. Remove it and try again."),
} as const;
