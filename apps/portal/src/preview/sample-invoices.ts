// DEV ONLY (sample-api.ts imports it; never in a build): sample invoices, payment requests and notes for the M5.4 screens, so the REAL routes can be seen
// in every state without a database. SAMPLE DATA ONLY (the repo is public): made-up numbers, "(sample)" names, made-up bank details. The figures are
// written out by hand as fixtures, each set consistent with itself (taxable + GST = total); nothing here is a real invoice.

import { EXPORT_ENDORSEMENT, PROFORMA_NOTICE_V1, PROFORMA_NOTICE_V2 } from "@techaust/core/invoices";
import type { InvoiceItem, InvoiceLine, InvoiceSummary } from "../api.ts";
import { PAY_ZI } from "../copy-zi.ts";
import { moneyText } from "../lib/money.ts";

const DAY = 86_400_000;
/** A day `n` days from today, as the API writes it (IST). */
const day = (n: number) => new Date(Date.now() + n * DAY + 19_800_000).toISOString().slice(0, 10);

const INR_BANK = {
  inr: {
    accountName: "TecHaust Technologies (sample)",
    accountNo: "000000000000 (sample)",
    ifsc: "SMPL0000001",
    bankName: "Sample Bank",
    branch: "Balurghat (sample)",
  },
};
const SWIFT_BANK = {
  swift: {
    accountName: "TecHaust Technologies (sample)",
    accountNo: "000000000000 (sample)",
    swift: "SMPLINBBXXX",
    bankName: "Sample Bank",
    branch: "Balurghat (sample)",
    bankAddress: "1 Sample Road, Balurghat, West Bengal, India (sample)",
    intermediary: null,
    purposeCode: "P0802",
  },
};

const line = (
  position: number,
  description: string,
  qtyMilli: number,
  unit: string,
  rateMinor: number,
  taxableMinor: number,
  gst: { cgst?: number; sgst?: number; igst?: number; rateBp: number },
  detail: string | null = null,
): InvoiceLine => ({
  position,
  description,
  detail,
  sac: "998314",
  qtyMilli,
  unit,
  rateMinor,
  taxableMinor,
  gstRateBp: gst.rateBp,
  cgstMinor: gst.cgst ?? 0,
  sgstMinor: gst.sgst ?? 0,
  igstMinor: gst.igst ?? 0,
  lineTotalMinor: taxableMinor + (gst.cgst ?? 0) + (gst.sgst ?? 0) + (gst.igst ?? 0),
});

type Base = Omit<InvoiceSummary, "total" | "balance">;
const finish = (b: Base): InvoiceSummary => ({
  ...b,
  total: moneyText(b.totals.totalMinor, b.currency),
  balance: b.balanceMinor === null ? null : moneyText(b.balanceMinor, b.currency),
  // M7.1: "I've paid" on what is still owed (the server's `noticeAllowed`, roughly; none on a withdrawn payment request)
  paidNotice:
    b.paidNotice !== undefined
      ? b.paidNotice
      : b.status === "withdrawn"
        ? null
        : b.type !== "credit_note" && b.status !== "void" && (b.balanceMinor ?? 0) > 0
          ? { allowed: true, reason: null }
          : { allowed: false, reason: b.type === "credit_note" ? "credit_note" : "no_balance" },
});
const totals = (t: Partial<InvoiceSummary["totals"]> & { taxableMinor: number; totalMinor: number }) => ({
  subtotalMinor: t.taxableMinor,
  discountMinor: 0,
  cgstMinor: 0,
  sgstMinor: 0,
  igstMinor: 0,
  roundOffMinor: 0,
  totalInrMinor: null,
  ...t,
});

export const SAMPLE_INVOICES: InvoiceSummary[] = [
  finish({
    id: "inv-due",
    type: "tax_invoice",
    status: "issued",
    numberDisplay: "TH/INV/2627/0007",
    issueDate: day(-2),
    dueDate: day(5),
    currency: "INR",
    parentNumber: null,
    totals: totals({
      taxableMinor: 2_000_000,
      cgstMinor: 180_000,
      sgstMinor: 180_000,
      totalMinor: 2_360_000,
    }),
    paidMinor: 0,
    creditedMinor: 0,
    balanceMinor: 2_360_000,
    lines: [
      line(1, "Workflow automation, phase 1 (sample)", 1000, "project", 2_000_000, 2_000_000, {
        cgst: 180_000,
        sgst: 180_000,
        rateBp: 1800,
      }),
    ],
    bank: INR_BANK,
    pdfReady: true,
  }),
  finish({
    id: "inv-overdue",
    type: "tax_invoice",
    status: "partially_paid",
    numberDisplay: "TH/INV/2627/0004",
    issueDate: day(-24),
    dueDate: day(-17),
    currency: "INR",
    parentNumber: null,
    totals: totals({
      subtotalMinor: 5_000_000,
      discountMinor: 500_000,
      taxableMinor: 4_500_000,
      igstMinor: 810_000,
      totalMinor: 5_310_000,
    }),
    paidMinor: 2_000_000,
    creditedMinor: 0,
    // M6.1 (T8): the client deducted TDS, shown in 07-ZH line 18's words (sample figures, as the server sends them)
    tdsMinor: 450_000,
    tdsRow: { label: "TDS deducted by you", amount: moneyText(450_000, "INR") },
    balanceMinor: 2_860_000,
    // final sweep P3: one line with a percent discount, one with an amount, as the PDF prints them
    lines: [
      {
        ...line(1, "Discovery workshop (sample)", 2000, "day", 1_000_000, 1_800_000, {
          igst: 324_000,
          rateBp: 1800,
        }),
        discountKind: "percent",
        discountValue: 1000,
        discount: "10 %",
      },
      {
        ...line(2, "Order portal build (sample)", 1000, "project", 3_000_000, 2_700_000, {
          igst: 486_000,
          rateBp: 1800,
        }),
        discountKind: "fixed",
        discountValue: 300_000,
        discount: moneyText(300_000, "INR"),
      },
    ],
    bank: INR_BANK,
    pdfReady: true,
  }),
  finish({
    id: "pro-due",
    type: "proforma",
    status: "issued",
    numberDisplay: "TH/PRO/2627/0002",
    issueDate: day(-1),
    dueDate: day(6),
    currency: "INR",
    parentNumber: null,
    // FX-4 (A5 5): issued with the estimate marker, so its tax heads read "CGST (estimate)"
    gstEstimate: true,
    // core-10 (R-D6): issued with notice version 2, as sealed
    proformaNotice: PROFORMA_NOTICE_V2,
    totals: totals({ taxableMinor: 1_000_000, cgstMinor: 90_000, sgstMinor: 90_000, totalMinor: 1_180_000 }),
    paidMinor: 0,
    creditedMinor: 0,
    balanceMinor: 1_180_000,
    lines: [
      line(1, "Advance for the reporting dashboard (sample)", 1000, "project", 1_000_000, 1_000_000, {
        cgst: 90_000,
        sgst: 90_000,
        rateBp: 1800,
      }),
    ],
    bank: INR_BANK,
    pdfReady: false,
  }),
  finish({
    id: "dn-due",
    type: "debit_note",
    status: "issued",
    numberDisplay: "TH/DN/2627/0001",
    issueDate: day(-3),
    dueDate: day(4),
    currency: "INR",
    parentNumber: "TH/INV/2627/0004",
    // final sweep P15: the note's invoice (openable, so linked when signed in) and its frozen reason with words typed for it
    parentId: "inv-overdue",
    noteReason: { code: "price_correction", text: "The rate on line 2 was typed lower than agreed (sample)" },
    totals: totals({ taxableMinor: 100_000, igstMinor: 18_000, totalMinor: 118_000 }),
    paidMinor: 0,
    creditedMinor: 0,
    balanceMinor: 118_000,
    lines: [
      line(1, "Price correction on line 2 (sample)", 1000, "item", 100_000, 100_000, {
        igst: 18_000,
        rateBp: 1800,
      }),
    ],
    bank: INR_BANK,
    pdfReady: true,
  }),
  finish({
    id: "cn-1",
    type: "credit_note",
    status: "issued",
    numberDisplay: "TH/CN/2627/0001",
    issueDate: day(-9),
    dueDate: null,
    currency: "INR",
    parentNumber: "TH/INV/2627/0003",
    parentId: "inv-paid",
    noteReason: { code: "service_deficient", text: "" },
    totals: totals({ taxableMinor: 200_000, cgstMinor: 18_000, sgstMinor: 18_000, totalMinor: 236_000 }),
    paidMinor: 0,
    creditedMinor: 0,
    balanceMinor: 0,
    lines: [
      line(1, "Credit for two reports delivered late (sample)", 1000, "item", 200_000, 200_000, {
        cgst: 18_000,
        sgst: 18_000,
        rateBp: 1800,
      }),
    ],
    bank: null,
    pdfReady: true,
  }),
  finish({
    id: "inv-paid",
    type: "tax_invoice",
    status: "paid",
    numberDisplay: "TH/INV/2627/0003",
    issueDate: day(-40),
    dueDate: day(-33),
    currency: "INR",
    parentNumber: null,
    totals: totals({
      taxableMinor: 1_200_000,
      cgstMinor: 108_000,
      sgstMinor: 108_000,
      totalMinor: 1_416_000,
    }),
    paidMinor: 1_180_000,
    creditedMinor: 236_000,
    // final sweep P2: the "Credited ({numbers})" row
    creditNotes: [{ id: "cn-1", numberDisplay: "TH/CN/2627/0001" }],
    // M6.5 (07-ZO lines 13 to 16): two receipts (one PDF still being made) and a refund of the excess the credit note left (sample)
    receipts: [
      {
        id: "rct_sample-1",
        numberDisplay: "TH/RCT/2627/0004",
        amountMinor: 708_000,
        receivedOn: day(-35),
        hasPdf: true,
      },
      {
        id: "rct_sample-2",
        numberDisplay: "TH/RCT/2627/0007",
        amountMinor: 708_000,
        receivedOn: day(-30),
        hasPdf: false,
      },
    ],
    refunds: [{ amountMinor: 236_000, on: day(-5) }],
    balanceMinor: 0,
    lines: [
      line(1, "Monthly care plan, Essential (sample)", 1000, "month", 1_200_000, 1_200_000, {
        cgst: 108_000,
        sgst: 108_000,
        rateBp: 1800,
      }),
    ],
    bank: INR_BANK,
    pdfReady: true,
  }),
  finish({
    id: "exp-usd",
    type: "export_invoice",
    status: "issued",
    numberDisplay: "TH/EXP/2627/0001",
    // Q3 A: the sealed facts of an LUT export (core's Rule 46 endorsement word for word; the ARN is a clearly fake sample)
    exportFacts: {
      mode: "lut",
      endorsement: EXPORT_ENDORSEMENT.lut,
      lut: { arn: "AD000000000000S", fyLabel: "2026-27" },
      countryName: "United States (sample)",
    },
    issueDate: day(-4),
    dueDate: day(10),
    currency: "USD",
    parentNumber: null,
    // portal-10 D2: the sealed FX block as the PDF prints it under "Value in INR" (a made-up rate; the LUT route has no IGST row)
    inr: {
      rate: "83.5000",
      source: "FBIL reference rate",
      date: day(-4),
      taxableMinor: 20_040_000,
      igstMinor: null,
    },
    totals: totals({ taxableMinor: 240_000, totalMinor: 240_000, totalInrMinor: 20_040_000 }),
    paidMinor: 0,
    creditedMinor: 0,
    balanceMinor: 240_000,
    lines: [
      line(1, "Shopify and Zoho sync, build (sample)", 1000, "project", 180_000, 180_000, { rateBp: 0 }),
      line(2, "Support, first month (sample)", 1000, "month", 60_000, 60_000, { rateBp: 0 }),
    ],
    bank: SWIFT_BANK,
    pdfReady: true,
  }),
  finish({
    id: "inv-long",
    type: "tax_invoice",
    status: "issued",
    numberDisplay: "TH/INV/2627/0010",
    issueDate: day(0),
    dueDate: day(7),
    currency: "INR",
    parentNumber: null,
    totals: totals({
      taxableMinor: 9_600_000,
      cgstMinor: 864_000,
      sgstMinor: 864_000,
      totalMinor: 11_328_000,
    }),
    paidMinor: 0,
    creditedMinor: 0,
    balanceMinor: 11_328_000,
    lines: Array.from({ length: 12 }, (_, i) =>
      line(
        i + 1,
        i === 0
          ? "Integration of the dealer ordering portal with the existing ERP, including the price-list import, the stock sync and the order export (sample)"
          : `Sample work item ${i + 1} (sample)`,
        1000,
        "item",
        800_000,
        800_000,
        { cgst: 72_000, sgst: 72_000, rateBp: 1800 },
        i === 0
          ? "A long detail line under the description, to show how it wraps on a phone (sample)."
          : null,
      ),
    ),
    bank: INR_BANK,
    pdfReady: true,
  }),
  finish({
    // final-sweep-10 W-1: a balance in crores (15 characters), so the slip's large figure is seen at 320 px never breaking inside the number
    id: "inv-crore",
    type: "tax_invoice",
    status: "issued",
    numberDisplay: "TH/INV/2627/0011",
    issueDate: day(-1),
    dueDate: day(14),
    currency: "INR",
    parentNumber: null,
    totals: totals({
      taxableMinor: 1_162_330_000,
      cgstMinor: 104_609_700,
      sgstMinor: 104_609_700,
      totalMinor: 1_371_549_400,
    }),
    paidMinor: 0,
    creditedMinor: 0,
    balanceMinor: 1_371_549_400,
    lines: [
      line(1, "Dealer platform rebuild, phase one (sample)", 1000, "project", 1_000_000_000, 1_000_000_000, {
        cgst: 90_000_000,
        sgst: 90_000_000,
        rateBp: 1800,
      }),
      line(2, "Data migration and training (sample)", 1000, "project", 162_330_000, 162_330_000, {
        cgst: 14_609_700,
        sgst: 14_609_700,
        rateBp: 1800,
      }),
    ],
    bank: INR_BANK,
    pdfReady: true,
  }),
  finish({
    // FX-4 (A5 5): a payment request sealed before FX-4 has no estimate marker, so its tax head stays plain "IGST" (as its PDF)
    id: "pro-old",
    type: "proforma",
    status: "issued",
    numberDisplay: "TH/PRO/2627/0001",
    issueDate: day(-20),
    dueDate: day(10),
    currency: "INR",
    parentNumber: null,
    gstEstimate: false,
    // core-10 (R-D6): sealed before notice version 2, so it keeps version 1's words (as its PDF)
    proformaNotice: PROFORMA_NOTICE_V1,
    totals: totals({ taxableMinor: 500_000, igstMinor: 90_000, totalMinor: 590_000 }),
    paidMinor: 0,
    creditedMinor: 0,
    balanceMinor: 590_000,
    lines: [
      line(1, "Advance for the site audit (sample)", 1000, "project", 500_000, 500_000, {
        igst: 90_000,
        rateBp: 1800,
      }),
    ],
    bank: INR_BANK,
    pdfReady: true,
  }),
  finish({
    // ADM-INV-10 (07-ZF 18, 19): a payment request withdrawn after the client received it: no amount due, no due date, no PDF, no bank block, and
    // never the staff's reason (the API sends none of them).
    id: "pro-withdrawn",
    type: "proforma",
    status: "withdrawn",
    withdrawnOn: day(-2),
    numberDisplay: "TH/PRO/2627/0003",
    issueDate: day(-9),
    dueDate: null,
    currency: "INR",
    parentNumber: null,
    gstEstimate: true,
    totals: totals({
      taxableMinor: 9_000_000,
      cgstMinor: 810_000,
      sgstMinor: 810_000,
      totalMinor: 10_620_000,
    }),
    paidMinor: 0,
    creditedMinor: 0,
    balanceMinor: null,
    lines: [
      line(1, "Advance for the booking form (sample)", 1000, "project", 9_000_000, 9_000_000, {
        cgst: 810_000,
        sgst: 810_000,
        rateBp: 1800,
      }),
    ],
    bank: null,
    pdfReady: false,
  }),
  finish({
    // portal-10 D2: an export invoice on the IGST route (IGST paid, no LUT line), its "Value in INR" with the IGST row, as the PDF prints it. Made-up
    // figures, each consistent with itself (IGST 18 %, the rate 83.5).
    id: "exp-usd-igst",
    type: "export_invoice",
    status: "issued",
    numberDisplay: "TH/EXP/2627/0002",
    exportFacts: {
      mode: "igst_paid",
      endorsement: EXPORT_ENDORSEMENT.igst_paid,
      lut: null,
      countryName: "United Kingdom (sample)",
    },
    issueDate: day(-2),
    dueDate: day(12),
    currency: "USD",
    parentNumber: null,
    inr: {
      rate: "83.5000",
      source: "FBIL reference rate",
      date: day(-2),
      taxableMinor: 20_040_000,
      igstMinor: 3_607_200,
    },
    totals: totals({
      taxableMinor: 240_000,
      igstMinor: 43_200,
      totalMinor: 283_200,
      totalInrMinor: 23_647_200,
    }),
    paidMinor: 0,
    creditedMinor: 0,
    balanceMinor: 283_200,
    lines: [
      line(1, "Shopify and Zoho sync, build (sample)", 1000, "project", 180_000, 180_000, {
        igst: 32_400,
        rateBp: 1800,
      }),
      line(2, "Support, first month (sample)", 1000, "month", 60_000, 60_000, { igst: 10_800, rateBp: 1800 }),
    ],
    bank: SWIFT_BANK,
    pdfReady: true,
  }),
];

// ---- M6.4: PayPal beside "Pay by card" on USD documents (run file G1, G2). SAMPLE DATA ONLY: made-up numbers and ids; no PayPal page is ever reached (a
// press answers 07-ZN line 13, or line 10 on pp-busy, as the server would). The return's states are picked by the sample checkout id's last digit.

const HOUR = 3_600_000;
const usdLines = (minor: number) => [
  line(1, "Storefront migration and order sync, build (sample)", 1000, "project", minor, minor, {
    rateBp: 0,
  }),
];
const usdDoc = (
  id: string,
  numberDisplay: string,
  totalMinor: number,
  paidMinor: number,
  online: Partial<NonNullable<InvoiceSummary["online"]>> & { payOnline?: boolean },
  type: InvoiceSummary["type"] = "export_invoice",
): InvoiceSummary => {
  const { payOnline = true, ...rest } = online;
  return finish({
    id,
    type,
    status: paidMinor > 0 ? "partially_paid" : "issued",
    numberDisplay,
    issueDate: day(-3),
    dueDate: day(11),
    currency: "USD",
    parentNumber: null,
    totals: totals({ taxableMinor: totalMinor, totalMinor, totalInrMinor: totalMinor * 84 }),
    paidMinor,
    creditedMinor: 0,
    balanceMinor: totalMinor - paidMinor,
    lines: usdLines(totalMinor),
    bank: SWIFT_BANK,
    pdfReady: true,
    payOnline,
    provider: "stripe",
    providers: payOnline ? ["stripe", "paypal"] : [],
    wholeRupees: false,
    online: {
      open: null,
      lastPaid: null,
      pendingPayPal: false,
      proformaPending: false,
      paymentPending: false,
      minimumMinor: payOnline ? 100_00 : null,
      maximumMinor: 25_000_00,
      ...rest,
    },
  });
};

export const SAMPLE_PAYPAL: InvoiceSummary[] = [
  // Pay by card and Pay with PayPal, the full amount or a part of at least USD 100
  usdDoc("pp-usd", "TH/EXP/2627/0011", 2_400_00, 0, {}),
  // above the online maximum (USD 25,000): 07-ZM line 6 (07-ZN line 12) over the field
  usdDoc("pp-big", "TH/EXP/2627/0012", 32_000_00, 0, {}),
  // part paid through PayPal: 07-ZN line 14 under the figures; still payable
  usdDoc("pp-paid", "TH/EXP/2627/0013", 2_400_00, 1_000_00, {
    lastPaid: { amountMinor: 1_000_00, at: Date.now() - 2 * HOUR, provider: "paypal" },
  }),
  // PayPal holds a capture: 07-ZN line 10, no Pay
  usdDoc("pp-held", "TH/EXP/2627/0014", 2_400_00, 0, {
    payOnline: false,
    pendingPayPal: true,
    paymentPending: true,
  }),
  // a USD proforma paid through PayPal, its invoice to follow (07-ZN line 14)
  usdDoc(
    "pp-pro",
    "TH/PRO/2627/0021",
    1_200_00,
    0,
    {
      payOnline: false,
      proformaPending: true,
      paymentPending: true,
      lastPaid: { amountMinor: 1_200_00, at: Date.now() - 3 * HOUR, provider: "paypal" },
    },
    "proforma",
  ),
  // a press refused because a PayPal capture is already claimed (early check 2 finding 5): 07-ZN line 10 in the dialog
  usdDoc("pp-busy", "TH/EXP/2627/0015", 2_400_00, 0, {}),
];

// ---- portal-10 (preview gap 1): an INR invoice payable through Razorpay ("Pay now", 07-ZI), so the INR dialog and its words can be seen. A press answers
// 07-ZI's unavailable line (no gateway page is ever reached from the preview). SAMPLE DATA ONLY.
export const SAMPLE_RAZORPAY: InvoiceSummary[] = [
  finish({
    id: "rzp-due",
    type: "tax_invoice",
    status: "issued",
    numberDisplay: "TH/INV/2627/0031",
    issueDate: day(-2),
    dueDate: day(12),
    currency: "INR",
    parentNumber: null,
    totals: totals({
      taxableMinor: 20_000_00,
      totalMinor: 23_600_00,
      totalInrMinor: null,
      igstMinor: 3_600_00,
    }),
    paidMinor: 0,
    creditedMinor: 0,
    balanceMinor: 23_600_00,
    lines: [
      line(1, "Order portal build, second milestone (sample)", 1000, "milestone", 20_000_00, 20_000_00, {
        rateBp: 1800,
        igst: 3_600_00,
      }),
    ],
    bank: INR_BANK,
    pdfReady: true,
    payOnline: true,
    provider: "razorpay",
    providers: ["razorpay"],
    wholeRupees: true,
    online: {
      open: null,
      lastPaid: null,
      pendingPayPal: false,
      proformaPending: false,
      paymentPending: false,
      minimumMinor: 1_000_00,
      maximumMinor: null,
    },
  }),
];

/** The sample checkout ids of the return: `…000N`, N picks the state the server answers (0 and 9: none, the server's call failed). */
export const SAMPLE_CHECKOUT = (n: number) => `0195f000-0000-7000-8000-00000000000${n.toString(16)}`;
const RETURN_STATES = [
  null,
  "paid",
  "processing",
  "pending",
  "declined",
  "not_completed",
  "expired",
  "changed",
  "not_found",
  null,
] as const;
const SAMPLE_RETRY = "https://www.sandbox.paypal.com/checkoutnow?token=SAMPLE0RDER0000";

function payPalReturnSample(checkoutId: string): { state: string; retryUrl?: string } | null {
  const n = Number.parseInt(checkoutId.slice(-1), 16);
  if (n === 4) return { state: "declined", retryUrl: SAMPLE_RETRY };
  if (n === 12) return { state: "declined" };
  const state = RETURN_STATES[n] ?? null;
  return state ? { state } : null;
}

const ZN10 =
  "PayPal is still checking this payment. It will show on this invoice once PayPal completes it. There's no need to pay again.";
const ZN13 = "PayPal isn't available right now. You can pay another way shown on this page.";

const itemOf = (d: InvoiceSummary): InvoiceItem => ({
  id: d.id,
  type: d.type,
  status: d.status,
  numberDisplay: d.numberDisplay,
  issueDate: d.issueDate,
  dueDate: d.dueDate,
  currency: d.currency,
  totalMinor: d.totals.totalMinor,
  balanceMinor: d.balanceMinor,
  total: d.total,
  balance: d.balance,
  withdrawnOn: d.withdrawnOn ?? null,
});

/** The invoice link tokens of the sample: 43 characters; the first letter picks the case. */
export const SAMPLE_INVOICE_TOKENS = {
  invoice: `I${"a".repeat(42)}`,
  proforma: `P${"a".repeat(42)}`,
  credit: `C${"a".repeat(42)}`,
  withdrawn: `W${"a".repeat(42)}`,
  ended: `Z${"a".repeat(42)}`,
  /** M6.4: a USD export invoice with Pay by card and Pay with PayPal. */
  paypal: `Y${"a".repeat(42)}`,
};

const ofToken = (t: string) =>
  t.startsWith("I")
    ? SAMPLE_INVOICES[0]
    : t.startsWith("P")
      ? SAMPLE_INVOICES[2]
      : t.startsWith("C")
        ? SAMPLE_INVOICES[4]
        : t.startsWith("W")
          ? SAMPLE_INVOICES.find((x) => x.id === "pro-withdrawn")
          : t.startsWith("Y")
            ? SAMPLE_PAYPAL[0]
            : undefined;

/**
 * Review L3: a payment request withdrawn while its page is open. It reads as due until its PDF is asked for; that answer is 409 `withdrawn`, and from
 * then on (until the tab reloads) the page's reload finds it withdrawn. Not in the list.
 */
let raceWithdrawn = false;
const raceDoc = (): InvoiceSummary => {
  const base = SAMPLE_INVOICES.find((x) => x.id === "pro-withdrawn") as InvoiceSummary;
  return raceWithdrawn
    ? { ...base, id: "pro-race", numberDisplay: "TH/PRO/2627/0004" }
    : finish({
        ...base,
        id: "pro-race",
        numberDisplay: "TH/PRO/2627/0004",
        status: "issued",
        withdrawnOn: null,
        dueDate: day(5),
        balanceMinor: base.totals.totalMinor,
        bank: INR_BANK,
        pdfReady: true,
      });
};

type Json = (status: number, body: unknown) => Response;
type Err = (status: number, code: string) => Response;

/** The invoice part of the sample API; null when the path is not an invoice path. */
/** The server's list order: issue day, newest first, then id (`worker/invoices.ts` LIST_SQL). */
const serverOrder = (rows: InvoiceSummary[]) =>
  rows.sort((a, b) => (b.issueDate ?? "").localeCompare(a.issueDate ?? "") || b.id.localeCompare(a.id));

/** `?sample=many`: 60 documents made from the samples, each its own id and number (SAMPLE DATA ONLY). */
function manyInvoices(): InvoiceSummary[] {
  const base = SAMPLE_INVOICES.filter((d) => d.type !== "credit_note");
  return serverOrder(
    Array.from({ length: 60 }, (_, i) => {
      const d = base[i % base.length] as InvoiceSummary;
      return {
        ...d,
        id: `many-${String(i + 1).padStart(2, "0")}`,
        numberDisplay: `TH/INV/2627/${String(100 + i).padStart(4, "0")}`,
        issueDate: day(-i),
      };
    }),
  );
}

export function answerInvoices(
  path: string,
  method: string,
  body: Record<string, unknown>,
  empty: boolean,
  h: { json: Json; error: Err; pdf: (name: string) => Response },
  many = false,
): Response | null {
  const file = (d: InvoiceSummary) => `${(d.numberDisplay ?? "invoice").replaceAll("/", "-")}.pdf`;
  if (method === "GET" && /^\/invoices(\?|$)/.test(path)) {
    // preview gap 2 (`?sample=many`): 60 rows, 50 on the first page with a cursor, and the second page answers 500 (the failed "Show more")
    if (many) {
      if (path.includes("after=")) return h.error(500, "internal");
      return h.json(200, { invoices: manyInvoices().slice(0, 50).map(itemOf), next: "sample-page-2" });
    }
    // preview gap 4: newest first, as the server sorts (`ORDER BY d.issue_date DESC, d.id DESC`)
    return h.json(200, {
      invoices: empty ? [] : serverOrder([...SAMPLE_INVOICES, ...SAMPLE_RAZORPAY]).map(itemOf),
      next: null,
    });
  }
  // preview gap 1: the INR invoice payable through Razorpay; a press answers 07-ZI's unavailable line
  const rz = /^\/invoices\/(rzp-[a-z]+)(\/pay|\/pdf)?$/.exec(path);
  if (rz && !empty) {
    const d = SAMPLE_RAZORPAY.find((x) => x.id === rz[1]);
    if (!d) return h.error(404, "not_found");
    if (rz[2] === "/pdf") return h.pdf(file(d));
    if (rz[2])
      return h.json(503, {
        error: { code: "gateway_unavailable", message: PAY_ZI.unavailable },
        request_id: "sample-request",
      });
    return h.json(200, { document: d });
  }
  // M6.5: a receipt's PDF (the sample's second receipt is still being made: 409 `pdf_pending`)
  const rc = /^\/receipts\/([^/]+)\/pdf$/.exec(path);
  if (rc && method === "GET")
    return rc[1] === "rct_sample-2" ? h.error(409, "pdf_pending") : h.pdf("TH-RCT-2627-0004.pdf");
  // M6.4: the PayPal samples (signed in, and the press, and the emailed link's return route)
  const pp = /^\/invoices\/(pp-[a-z]+)(\/pay|\/pdf)?(?:\?c=([0-9a-f-]{36}))?$/.exec(path);
  if (pp && !empty) {
    const d = SAMPLE_PAYPAL.find((x) => x.id === pp[1]);
    if (!d) return h.error(404, "not_found");
    if (pp[2] === "/pdf") return h.pdf(file(d));
    if (pp[2]) {
      // a press never leaves for PayPal here: line 10 on pp-busy (the holder's line), else line 13
      const busy = d.id === "pp-busy";
      return h.json(busy ? 409 : 503, {
        error: { code: busy ? "payment_processing" : "gateway_unavailable", message: busy ? ZN10 : ZN13 },
        request_id: "sample-request",
      });
    }
    if (!pp[3]) return h.json(200, { document: d });
    // …000a: the pay quota refuses the `?c=` ask (review 2 finding 7); the page reads the document plainly and keeps checking
    if (Number.parseInt(pp[3].slice(-1), 16) === 10)
      return new Response(
        JSON.stringify({
          error: { code: "rate_limited", message: "Too many requests. Please try again later." },
          request_id: "sample-request",
        }),
        { status: 429, headers: { "Content-Type": "application/json", "Retry-After": "540" } },
      );
    const ret = payPalReturnSample(pp[3]);
    // paid: the server's answer already shows the payment (the newest online one, through PayPal)
    const doc: InvoiceSummary =
      ret?.state === "paid"
        ? finish({
            ...d,
            status: "paid",
            paidMinor: d.totals.totalMinor,
            balanceMinor: 0,
            payOnline: false,
            online: {
              ...(d.online as NonNullable<InvoiceSummary["online"]>),
              lastPaid: { amountMinor: d.balanceMinor ?? 0, at: Date.now() - 5_000, provider: "paypal" },
            },
          })
        : ret?.state === "pending"
          ? {
              ...d,
              payOnline: false,
              online: {
                ...(d.online as NonNullable<InvoiceSummary["online"]>),
                pendingPayPal: true,
                paymentPending: true,
              },
            }
          : d;
    return h.json(200, {
      document: ret ? { ...doc, online: { ...doc.online, payPalReturn: ret } } : doc,
    });
  }
  if (path === "/pay/paypal/return" && method === "POST") {
    const id = String(body.checkoutId ?? "");
    const n = Number.parseInt(id.slice(-1), 16);
    if (n === 10)
      return new Response(
        JSON.stringify({
          error: { code: "rate_limited", message: "Too many requests. Please try again later." },
          request_id: "sample-request",
        }),
        { status: 429, headers: { "Content-Type": "application/json", "Retry-After": "540" } },
      );
    if (n === 11)
      return h.json(503, {
        error: { code: "gateway_unavailable", message: ZN13 },
        request_id: "sample-request",
      });
    const ret = payPalReturnSample(id);
    // the server answers `processing` when its call failed (early check 2 finding 1)
    return h.json(200, ret ?? { state: "processing" });
  }
  const m = /^\/invoices\/([^/?]+)(\/pdf)?$/.exec(path);
  if (m && m[1] === "pro-race" && !empty) {
    if (!m[2]) return h.json(200, { document: raceDoc() });
    raceWithdrawn = true;
    return h.error(409, "withdrawn");
  }
  if (m) {
    const id = decodeURIComponent(m[1] ?? "");
    const d = (id.startsWith("many-") ? manyInvoices() : SAMPLE_INVOICES).find((x) => x.id === id);
    if (!d || empty) return h.error(404, "not_found");
    if (m[2])
      return d.status === "withdrawn"
        ? h.error(409, "withdrawn")
        : d.pdfReady
          ? h.pdf(file(d))
          : h.error(409, "pdf_pending");
    return h.json(200, { document: d });
  }
  // M6.4: a press from the emailed link never leaves for PayPal here either (07-ZN line 13)
  if (path === "/t/document/pay" && method === "POST")
    return h.json(503, {
      error: { code: "gateway_unavailable", message: ZN13 },
      request_id: "sample-request",
    });
  const t = /^\/t\/document(\/pdf)?$/.exec(path);
  if (t) {
    const d = ofToken(String(body.token ?? ""));
    if (!d) return h.error(404, "not_found");
    if (t[1])
      return d.status === "withdrawn"
        ? h.error(409, "withdrawn")
        : d.pdfReady
          ? h.pdf(file(d))
          : h.error(409, "pdf_pending");
    return h.json(200, { document: d });
  }
  return null;
}
