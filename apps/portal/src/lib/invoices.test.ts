// M5.4 portal invoice rules (lib/invoices.ts, copy-invoices.ts): the status a client reads, quantities as text, 07-U word for word, and the invoice
// link's token (taken from `/i#t=`, stripped from the address, kept for the tab only).

import { EXPORT_PDF_COPY, NOTE_PDF_COPY, PROFORMA_PDF_COPY } from "@techaust/pdf/copy";
import { describe, expect, it } from "vitest";
import { RequestError } from "../api.ts";
import { documentWord, INV } from "../copy-invoices.ts";
import { WITHDRAWN_ZF } from "../copy-zf.ts";
import { ZX_COPY } from "../copy-zx.ts";
import routeSource from "../routes/invoices.tsx?raw";
import {
  clientStatus,
  inrValueText,
  invoiceLinkOpened,
  markInvoiceLinkOpened,
  minusMoneyText,
  noteReasonLines,
  pdfFailure,
  qtyText,
  statusLabel,
  takeInvoiceToken,
  totalsRows,
  typeLabel,
} from "./invoices.ts";
import { moneyText } from "./money.ts";

describe("FX-4 review M1 (A5 5): a marked proforma's tax heads read as estimates, in the PDF's words [POR-06]", () => {
  const t = (o: Partial<Parameters<typeof totalsRows>[0]["totals"]>) => ({
    subtotalMinor: 100_000,
    discountMinor: 0,
    taxableMinor: 100_000,
    cgstMinor: 0,
    sgstMinor: 0,
    igstMinor: 0,
    roundOffMinor: 0,
    totalMinor: 118_000,
    totalInrMinor: null,
    ...o,
  });
  const intra = t({ cgstMinor: 9_000, sgstMinor: 9_000 });
  const inter = t({ igstMinor: 18_000 });
  const labels = (d: Parameters<typeof totalsRows>[0]) => totalsRows(d).map((r) => r.label);
  it("with the marker: CGST, SGST and IGST each say (estimate), exactly as the PDF prints them", () => {
    expect(labels({ type: "proforma", currency: "INR", totals: intra, gstEstimate: true })).toEqual([
      "Taxable value",
      "CGST (estimate)",
      "SGST (estimate)",
      "Total",
    ]);
    expect(labels({ type: "proforma", currency: "INR", totals: inter, gstEstimate: true })).toEqual([
      "Taxable value",
      PROFORMA_PDF_COPY.estimate("IGST"),
      "Total",
    ]);
  });
  it("a proforma sealed before FX-4 (no marker, or an older API without the field) keeps the plain heads", () => {
    expect(labels({ type: "proforma", currency: "INR", totals: inter, gstEstimate: false })).toContain(
      "IGST",
    );
    expect(labels({ type: "proforma", currency: "INR", totals: intra })).toEqual([
      "Taxable value",
      "CGST",
      "SGST",
      "Total",
    ]);
  });
  it("never on another type, even if a stray flag came with it", () => {
    for (const type of ["tax_invoice", "export_invoice", "debit_note", "credit_note"])
      expect(labels({ type, currency: "INR", totals: intra, gstEstimate: true })).not.toContain(
        "CGST (estimate)",
      );
  });
});

/** 07-U was approved on 2026-10-28 (research and wording): its lines carry no mark. */
const M = "";

describe("the client's status [POR-06]", () => {
  const today = "2026-11-10";
  const d = (o: Partial<{ type: string; status: string; balanceMinor: number; dueDate: string | null }>) => ({
    type: "tax_invoice",
    status: "issued",
    balanceMinor: 100,
    dueDate: "2026-11-12",
    ...o,
  });
  it("due until the due date, overdue the day after, from the balance (never a sum here)", () => {
    expect(clientStatus(d({}), today)).toBe("due");
    expect(clientStatus(d({ dueDate: today }), today)).toBe("due");
    expect(clientStatus(d({ dueDate: "2026-11-09" }), today)).toBe("overdue");
    expect(clientStatus(d({ status: "partially_paid", dueDate: "2026-11-01" }), today)).toBe("overdue");
  });
  it("paid, credited and void; a credit note has no status of its own", () => {
    expect(clientStatus(d({ status: "paid", balanceMinor: 0 }), today)).toBe("paid");
    expect(clientStatus(d({ status: "credited", balanceMinor: 0 }), today)).toBe("credited");
    expect(clientStatus(d({ status: "converted", type: "proforma", balanceMinor: 0 }), today)).toBe("paid");
    expect(clientStatus(d({ status: "converted", type: "proforma", balanceMinor: 50 }), today)).toBe("due");
    expect(clientStatus(d({ status: "void" }), today)).toBe("void");
    expect(clientStatus(d({ type: "credit_note", balanceMinor: 0, dueDate: null }), today)).toBeNull();
  });
  it("ADM-INV-10: a withdrawn payment request reads Withdrawn (its balance is null), never Paid", () => {
    const w = { type: "proforma", status: "withdrawn", balanceMinor: null, dueDate: null };
    expect(clientStatus(w, today)).toBe("withdrawn");
    expect(clientStatus({ ...w, balanceMinor: 100, dueDate: "2026-11-01" }, today)).toBe("withdrawn");
  });
});

describe("text", () => {
  it("quantities from milli-units, as the PDF prints them", () => {
    expect(qtyText(1000)).toBe("1");
    expect(qtyText(1500)).toBe("1.5");
    expect(qtyText(250)).toBe("0.25");
    expect(qtyText(12_000)).toBe("12");
  });
  it("money through core, in the document's currency", () => {
    expect(moneyText(2_360_000, "INR")).toBe("₹23,600.00");
    expect(moneyText(240_000, "USD")).toBe("$2,400.00");
    expect(minusMoneyText(500_000, "INR")).toContain("5,000.00");
    expect(minusMoneyText(500_000, "INR")).not.toBe(moneyText(500_000, "INR"));
  });
  it("07-U and 07-W words carry no mark", () => {
    expect(INV.signInHint).toBe(
      "Sign in to your client portal to see all your invoices and payment requests in one place.",
    );
    expect(INV.empty).toBe(`${M}No invoices yet. When we send you one, it appears here.`);
    expect(INV.howToPay("proforma", "TH/PRO/2627/0002")).toBe(
      `${M}Pay by bank transfer to the account shown on the payment request. Please quote TH/PRO/2627/0002 as the payment reference.`,
    );
    expect(INV.linkEnded).toBe(
      `${M}This link no longer works. Sign in to your client portal to see your invoices, or ask us for a new link at contact@techaust.com.`,
    );
    expect(INV.againstInvoice("TH/INV/2627/0004")).toBe(`${M}Against invoice TH/INV/2627/0004`);
    expect(typeLabel("proforma")).toBe(`${M}Payment request`);
    expect(typeLabel("export_invoice")).toBe(`${M}Export invoice`);
    expect(INV.pdf.howToPay).toBe("How to pay");
    expect(INV.title).toBe("Invoices");
    expect(INV.downloadPdf).toBe("Download PDF");
    expect(documentWord("debit_note")).toBe("debit note");
  });
  it("07-ZA item 11: the Credited row names the credit notes, and never shows empty brackets [POR-06]", () => {
    expect(INV.credited(["TH/CN/2627/0001"])).toBe("Credited (TH/CN/2627/0001)");
    expect(INV.credited(["TH/CN/2627/0001", "TH/CN/2627/0002"])).toBe(
      "Credited (TH/CN/2627/0001, TH/CN/2627/0002)",
    );
    expect(INV.credited([])).toBe("Credited");
  });
  it("a note's reason reads as its PDF prints it, in 07-T §3's words from core's one map [POR-06]", () => {
    expect(noteReasonLines(null)).toBeNull();
    expect(noteReasonLines(undefined)).toBeNull();
    expect(noteReasonLines({ code: "service_deficient", text: "" })).toEqual({
      line: "Reason: Service deficient",
      detail: null,
    });
    expect(noteReasonLines({ code: "price_correction", text: " Rate typed wrong " })).toEqual({
      line: "Reason: Price correction",
      detail: "Rate typed wrong",
    });
    expect(noteReasonLines({ code: "other", text: "Goodwill" })).toEqual({
      line: "Reason: Goodwill",
      detail: null,
    });
    expect(noteReasonLines({ code: "other", text: " " })).toEqual({ line: "Reason: Other", detail: null });
    expect(noteReasonLines({ code: "tax_charged_too_low", text: "" })?.line).toBe(
      "Reason: Tax charged too low",
    );
  });
});

describe("the invoice link's token (POR-06)", () => {
  const token = `I${"a".repeat(42)}`;
  const store = () => {
    const m = new Map<string, string>();
    return {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: (k: string) => void m.delete(k),
    };
  };
  it("takes #t= on /i, strips the fragment from the address and keeps the token for the tab", () => {
    const replaced: string[] = [];
    const hist = { replaceState: (_d: unknown, _u: string, url?: string) => void replaced.push(url ?? "") };
    const s = store();
    expect(takeInvoiceToken({ pathname: "/i", search: "", hash: `#t=${token}` }, hist, s)).toBe(token);
    expect(replaced).toEqual(["/i"]);
    // a reload of the tab still has it
    expect(takeInvoiceToken({ pathname: "/i", search: "", hash: "" }, hist, s)).toBe(token);
  });
  it("only on /i, and only a token of the right shape", () => {
    const hist = { replaceState: () => undefined };
    expect(takeInvoiceToken({ pathname: "/o", search: "", hash: `#t=${token}` }, hist, store())).toBeNull();
    expect(takeInvoiceToken({ pathname: "/i", search: "", hash: "#t=short" }, hist, store())).toBeNull();
    expect(takeInvoiceToken({ pathname: "/i", search: "", hash: `#t=${token}` }, hist, null)).toBe(token);
  });
});

describe("a PDF download that fails (ADM-INV-10, review L3) [POR-06]", () => {
  const otherwise = () => "OTHER";
  it("409 withdrawn: 07-ZF 20, word for word, and the page loads the document again (its withdrawn view)", () => {
    const r = pdfFailure(new RequestError(409, "withdrawn", "withdrawn"), otherwise, true);
    expect(r).toEqual({ text: WITHDRAWN_ZF.pdfRefused, reload: true });
    expect(r.text).toBe("The PDF isn't available because this payment request was withdrawn.");
  });
  it("every other answer keeps the page as it is", () => {
    expect(pdfFailure(new RequestError(409, "pdf_pending", "x"), otherwise, false)).toEqual({
      text: INV.pdfNotReady,
      reload: false,
    });
    // P-C11: a 404 is the ended link only on the emailed link; signed in it is 07-ZX X18
    expect(pdfFailure(new RequestError(404, "not_found", "x"), otherwise, true)).toEqual({
      text: INV.linkEnded,
      reload: false,
    });
    expect(pdfFailure(new RequestError(404, "not_found", "x"), otherwise, false)).toEqual({
      text: ZX_COPY.pdfMissing,
      reload: false,
    });
    expect(pdfFailure(new RequestError(500, "server", "x"), otherwise, false)).toEqual({
      text: "OTHER",
      reload: false,
    });
    expect(pdfFailure(new TypeError("offline"), otherwise, true)).toEqual({ text: "OTHER", reload: false });
  });
});

describe("re-check N2: another document starts without the last one's download message [POR-06]", () => {
  it("clears the message when the page loads a different document, and keeps it on the in-place refresh (L3)", () => {
    const effect = routeSource.slice(
      routeSource.indexOf("void props.loadKey;"),
      routeSource.indexOf("[load, props.loadKey]"),
    );
    expect(effect).toMatch(/setPdfProblem\(null\);\s*load\(\);/);
    const refresh = routeSource.slice(
      routeSource.indexOf("const refresh = useCallback"),
      routeSource.indexOf("}, [source, seq]);", routeSource.indexOf("const refresh = useCallback")),
    );
    expect(refresh.length).toBeGreaterThan(0);
    expect(refresh).not.toContain("setPdfProblem");
  });
});

describe("P-C1: each invoice page is its own keyed screen; only the newest read sets state [POR-06]", () => {
  it("InvoiceRoute renders one keyed child per id, which takes its own pay return", () => {
    expect(routeSource).toMatch(/<InvoiceDocument key=\{id\} id=\{id\} \/>/);
    const child = routeSource.slice(routeSource.indexOf("function InvoiceDocument("));
    expect(child).toContain("useState(() => takePayReturn(id))");
  });
  it("no shared alive flag is left; reads go through the request counter", () => {
    expect(routeSource).not.toContain("alive.current");
    expect(routeSource).toContain("useRequestSeq()");
  });
});

describe("Q1 A: the emailed link asks for one press before anything is sent [POR-06, RA-10]", () => {
  it("the route shows Open document (X23, X24) until pressed in this tab; the press is recorded before the document loads", () => {
    const route = routeSource.slice(routeSource.indexOf("export function InvoiceLinkRoute("));
    expect(route).toContain("useState(() => token !== null && invoiceLinkOpened(sessionStore()))");
    const gate = route.indexOf("if (source && !opened)");
    expect(gate).toBeGreaterThan(-1);
    expect(route.indexOf("<DocumentScreen")).toBeGreaterThan(gate);
    expect(route).toContain("ZX_COPY.openLede");
    expect(route).toContain("{ZX_COPY.openDocument}");
    expect(route.indexOf("markInvoiceLinkOpened(sessionStore())")).toBeLessThan(
      route.indexOf("setOpened(true)"),
    );
  });
});

describe("Q1 A and P-C19: the link's token and the one press of Open document [POR-06]", () => {
  const token = `I${"a".repeat(42)}`;
  const other = `J${"b".repeat(42)}`;
  const hist = { replaceState: () => undefined };
  const store = (initial: Record<string, string> = {}) => {
    const m = new Map(Object.entries(initial));
    return {
      m,
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: (k: string) => void m.delete(k),
    };
  };
  const at = (hash: string) => ({ pathname: "/i", search: "", hash });

  it("a malformed new #t= with a stored token opens nothing and forgets the stored token and the press", () => {
    for (const hash of ["#t=short", "#t=", `#t=${token}x`, `#t=${"!".repeat(43)}`]) {
      const s = store({ "ta.invoice-link": token, "ta.invoice-link-opened": "1" });
      expect(takeInvoiceToken(at(hash), hist, s), hash).toBeNull();
      expect(s.m.has("ta.invoice-link"), hash).toBe(false);
      expect(invoiceLinkOpened(s), hash).toBe(false);
    }
  });

  it("a new valid token needs the press again; a reload with the token and the press counts as opened", () => {
    const s = store({ "ta.invoice-link": token, "ta.invoice-link-opened": "1" });
    expect(takeInvoiceToken(at(`#t=${other}`), hist, s)).toBe(other);
    expect(invoiceLinkOpened(s)).toBe(false);
    markInvoiceLinkOpened(s);
    expect(invoiceLinkOpened(s)).toBe(true);
    // the same tab reloads: no fragment, the kept token and the press
    expect(takeInvoiceToken(at(""), hist, s)).toBe(other);
    expect(invoiceLinkOpened(s)).toBe(true);
    // the same email link opened again in the same tab: the press again
    expect(takeInvoiceToken(at(`#t=${other}`), hist, s)).toBe(other);
    expect(invoiceLinkOpened(s)).toBe(false);
  });

  it("a storage that refuses: the token still works for the page, and it reads as not opened", () => {
    const refusing = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    };
    expect(takeInvoiceToken(at(`#t=${token}`), hist, refusing)).toBe(token);
    expect(takeInvoiceToken(at("#t=short"), hist, refusing)).toBeNull();
    expect(invoiceLinkOpened(refusing)).toBe(false);
    expect(() => markInvoiceLinkOpened(refusing)).not.toThrow();
    expect(invoiceLinkOpened(null)).toBe(false);
  });
});

describe("Q4 A: money on the way reads Processing (07-ZX X13) [POR-06]", () => {
  const base = { type: "tax_invoice", status: "issued", balanceMinor: 1000, dueDate: "2026-11-01" };
  const today = "2026-11-10";
  it("each flag, while a balance is due, overdue or not", () => {
    expect(clientStatus({ ...base, online: { paymentPending: true, proformaPending: false } }, today)).toBe(
      "processing",
    );
    expect(
      clientStatus(
        { ...base, type: "proforma", online: { paymentPending: false, proformaPending: true } },
        today,
      ),
    ).toBe("processing");
    expect(clientStatus({ ...base, dueDate: "2026-12-01", online: { paymentPending: true } }, today)).toBe(
      "processing",
    );
    // no flag, or no online block (a list row from an older API): as before
    expect(clientStatus({ ...base, online: { paymentPending: false, proformaPending: false } }, today)).toBe(
      "overdue",
    );
    expect(clientStatus({ ...base, online: null }, today)).toBe("overdue");
    expect(clientStatus(base, today)).toBe("overdue");
  });
  it("a zero balance stays paid, withdrawn stays withdrawn, void stays void, a credit note has none", () => {
    const on = { paymentPending: true, proformaPending: true };
    expect(clientStatus({ ...base, balanceMinor: 0, online: on }, today)).toBe("paid");
    expect(clientStatus({ ...base, status: "withdrawn", online: on }, today)).toBe("withdrawn");
    expect(clientStatus({ ...base, status: "void", online: on }, today)).toBe("void");
    expect(clientStatus({ ...base, type: "credit_note", online: on }, today)).toBeNull();
  });
  it("the label is X13's word", () => {
    expect(statusLabel("processing")).toBe(ZX_COPY.status.processing);
    expect(statusLabel("processing")).toBe("Processing");
  });
});

describe("portal-10 D2: the value in INR reads as the PDF's block, from the sealed inr (Q3) [POR-06]", () => {
  const lut = {
    rate: "83.5000",
    source: "FBIL reference rate",
    date: "2026-10-27",
    taxableMinor: 20_040_000,
    igstMinor: null,
  };
  const invoice = { type: "export_invoice" as const, parentNumber: null };

  it("the LUT route: the heading, the rate line with its source and the portal's long date, the taxable value; no IGST row", () => {
    const t = inrValueText(invoice, lut);
    expect(t.heading).toBe("Value in INR");
    expect(t.rate).toBe(EXPORT_PDF_COPY.inr.rate("83.5000", "FBIL reference rate", "27 Oct 2026"));
    expect(t.rate).toBe("Exchange rate: 1 USD = ₹83.5000 (FBIL reference rate, 27 Oct 2026)");
    expect(t.rows).toEqual([{ label: "Taxable value in INR", value: moneyText(20_040_000, "INR") }]);
  });

  it("the IGST route: the IGST in INR after the taxable value, both formatted by core", () => {
    const t = inrValueText(invoice, { ...lut, igstMinor: 3_607_200 });
    expect(t.rows).toEqual([
      { label: EXPORT_PDF_COPY.inr.taxable, value: moneyText(20_040_000, "INR") },
      { label: EXPORT_PDF_COPY.inr.igst, value: moneyText(3_607_200, "INR") },
    ]);
    expect(t.rows[1]?.value).toBe("₹36,072.00");
  });

  it("a credit or debit note prints its invoice's rate, as its PDF does; any other type the source and day", () => {
    for (const type of ["credit_note", "debit_note"] as const)
      expect(inrValueText({ type, parentNumber: "TH/EXP/2627/0001" }, lut).rate).toBe(
        NOTE_PDF_COPY.rate("83.5000", "TH/EXP/2627/0001"),
      );
    // a tax invoice with a parent (a payment request it came from) is no note: the source and day
    expect(inrValueText({ type: "tax_invoice", parentNumber: "TH/PRO/2627/0001" }, lut).rate).toContain(
      "FBIL reference rate",
    );
  });
});
