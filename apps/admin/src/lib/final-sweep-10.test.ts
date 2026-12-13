// final-sweep-10 (project-10 step 5), the designer's fixes [ADM-G-03]: reviewer S's M2 (three approved 07-ZW lines that were never shown: S35, S36,
// S39) and L3 (the receipt number on the admin statement screen). The pool has no DOM, so the screens are checked through their pure parts and, where
// the words are placed in JSX, through the screens' source.
import { describe, expect, it } from "vitest";
import paymentsCss from "../payments.css?raw";
import reportsCss from "../reports.css?raw";
import legalHoldSource from "../routes/clients/legal-hold.tsx?raw";
import statementSource from "../routes/clients/statement.tsx?raw";
import sendDialogSource from "../routes/documents/send-dialog.tsx?raw";
import invoiceEditorSource from "../routes/invoices/editor.tsx?raw";
import proformaPartsSource from "../routes/invoices/proforma-parts.tsx?raw";
import typesPartsSource from "../routes/invoices/types-parts.tsx?raw";
import paymentPanelSource from "../routes/payments/panel.tsx?raw";
import paymentPartsSource from "../routes/payments/parts.tsx?raw";
import refundPartsSource from "../routes/payments/refund-parts.tsx?raw";
import { ZR_HOLD } from "./copy-zr.ts";
import { HOLD_LIFT_HINT, NUMBERED_WHEN_SENT, PRINTED_ON_PROFORMA } from "./copy-zw.ts";
import { figureFit, moneyText } from "./format.ts";
import { EMAIL_PREVIEW } from "./offers.ts";
import { statementDocCell } from "./reports.ts";

describe("07-ZW S35: lifting a legal hold has its own hint", () => {
  it("keeps the approved words, apart from the hint for setting a hold", () => {
    expect(HOLD_LIFT_HINT).toBe(
      "Why the hold can end, for example the case is closed. Kept in the hold's history.",
    );
    expect(HOLD_LIFT_HINT).not.toBe(ZR_HOLD.reasonHint);
  });

  it("the reason field shows the setting hint when a hold is set and the lifting hint when it is lifted", () => {
    expect(legalHoldSource).toContain("hint={on ? ZR_HOLD.reasonHint : HOLD_LIFT_HINT}");
    expect(legalHoldSource).not.toContain("hint={ZR_HOLD.reasonHint}");
  });
});

describe("07-ZW S36: a document's number in the send preview before it is sent", () => {
  it("reads '(numbered when sent)' where it had shown '…', and the number itself once there is one", () => {
    expect(NUMBERED_WHEN_SENT).toBe("(numbered when sent)");
    expect(EMAIL_PREVIEW.number(null)).toBe(NUMBERED_WHEN_SENT);
    expect(EMAIL_PREVIEW.number("TH/EST/2627/0004")).toBe("TH/EST/2627/0004");
  });

  it("the subject and the Number fact both take it (07-ZW: the ellipsis becomes the line)", () => {
    expect(EMAIL_PREVIEW.subject("estimate", "Site audit", EMAIL_PREVIEW.subjectNumber(null), 1)).toBe(
      "Estimate: Site audit (numbered when sent, v1)",
    );
    expect(sendDialogSource).toContain("const shownNumber = EMAIL_PREVIEW.number(props.number);");
    // the formatter may break the call over lines (final-sweep-10 re-check 1)
    expect(sendDialogSource).toMatch(
      /EMAIL_PREVIEW\.subject\(\s*props\.type,\s*props\.title,\s*EMAIL_PREVIEW\.subjectNumber\(props\.number\),\s*props\.version,?\s*\)/,
    );
    expect(sendDialogSource).toContain("{shownNumber} v{props.version}");
    expect(sendDialogSource).not.toMatch(/props\.number \?\? "…"/);
  });
});

describe("07-ZW S39: a proforma's statutory band is labelled as the line printed on it", () => {
  it("keeps the approved words", () => {
    expect(PRINTED_ON_PROFORMA).toBe("Printed on the proforma:");
  });

  it("the band prints an optional label before its line, and both proforma bands (draft editor, issued panel) pass it", () => {
    expect(typesPartsSource).toMatch(
      /\{props\.label && <p className="inv-band__label">\{props\.label\}<\/p>\}\s*<p className="inv-band__line">/,
    );
    expect(invoiceEditorSource).toContain(
      "<StatutoryBand label={PRINTED_ON_PROFORMA} line={v.proforma.notice} />",
    );
    expect(proformaPartsSource).toContain("<StatutoryBand label={PRINTED_ON_PROFORMA} line={notice} />");
  });
});

describe("S-L3: a receipt line on the statement screen shows its receipt number, as the PDF does", () => {
  it("a receipt with its receipt issued: the receipt's number, the line's own number (an advance's invoice or the bank reference) under it", () => {
    expect(
      statementDocCell({ kind: "receipt", number: "TH/INV/2627/0007", receiptNumber: "TH/RCT/2627/0003" }),
    ).toEqual({
      number: "TH/RCT/2627/0003",
      ref: "TH/INV/2627/0007",
    });
  });

  it("no reference line when the line's own number is empty (as the PDF's docCell)", () => {
    expect(statementDocCell({ kind: "receipt", number: "", receiptNumber: "TH/RCT/2627/0003" })).toEqual({
      number: "TH/RCT/2627/0003",
      ref: null,
    });
  });

  it("a receipt without an issued receipt, and every other kind, show their number alone", () => {
    expect(statementDocCell({ kind: "receipt", number: "TH/INV/2627/0007", receiptNumber: null })).toEqual({
      number: "TH/INV/2627/0007",
      ref: null,
    });
    expect(statementDocCell({ kind: "receipt", number: "TH/INV/2627/0007" })).toEqual({
      number: "TH/INV/2627/0007",
      ref: null,
    });
    expect(
      statementDocCell({ kind: "tds", number: "TH/INV/2627/0007", receiptNumber: "TH/RCT/2627/0003" }),
    ).toEqual({
      number: "TH/INV/2627/0007",
      ref: null,
    });
  });

  it("the screen's Document cell uses it, the reference in its own quiet line", () => {
    expect(statementSource).toContain("const doc = statementDocCell(r);");
    expect(statementSource).toContain('{doc.ref && <span className="statement-doc-ref">{doc.ref}</span>}');
    expect(reportsCss).toMatch(/\.statement-doc-ref \{\s*display: block;/);
  });
});

describe("W-1 in admin: the statement's four figures never break inside the number", () => {
  it("each figure passes its length to CSS, which steps the size down only as far as it must", () => {
    expect(figureFit("₹1,37,15,494.00")).toEqual({ "--chars": "15" });
    expect(
      statementSource.match(/<dd style=\{figureFit\(moneyText\(page\.first\.range\.\w+Minor, cur\)\)\}>/g),
    ).toHaveLength(4);
    expect(moneyText(1_371_549_400, "INR")).toBe("₹1,37,15,494.00");
  });

  it("the tiles are size containers and the figure stays on one line", () => {
    expect(reportsCss).toMatch(/\.statement-balances > div \{\s*container-type: inline-size;/);
    const dd = reportsCss.slice(
      reportsCss.indexOf("\n.statement-balances dd {"),
      reportsCss.indexOf("}", reportsCss.indexOf("\n.statement-balances dd {")),
    );
    expect(dd).toContain("white-space: nowrap;");
    expect(dd).not.toContain("anywhere");
    expect(dd).toContain(
      "font-size: clamp(var(--text-caption), calc(100cqi / (var(--chars, 16) * 0.66)), var(--text-h4));",
    );
  });
});

describe("W-6: the Payments panel's ledger tables scroll in their own box, never the page", () => {
  it("LinesBox is the shared cued scroll region (a keyboard stop only while it scrolls)", () => {
    expect(paymentPartsSource).toContain(
      "const [box, more, region] = useCuedRegion<HTMLDivElement>(props.label);",
    );
    expect(paymentPartsSource).toMatch(
      /<ScrollCue more=\{more\}>\s*<div ref=\{box\} className="pay-lines-box" \{\.\.\.region\}>/,
    );
  });

  it("the entries and the refunds tables are both inside one", () => {
    expect(paymentPanelSource).toMatch(
      /<LinesBox label=\{PAY_COPY\.heading\}>\s*<table className="pay-lines">/,
    );
    expect(refundPartsSource).toMatch(
      /<LinesBox label=\{props\.caption\}>\s*<table className="pay-lines rf-lines">/,
    );
  });

  it("the box scrolls sideways and keeps room for a focus ring at its edges", () => {
    const box = paymentsCss.slice(
      paymentsCss.indexOf(".pay-lines-box {"),
      paymentsCss.indexOf("}", paymentsCss.indexOf(".pay-lines-box {")),
    );
    expect(box).toContain("overflow-x: auto;");
    expect(box).toContain("padding-inline: var(--space-1);");
    expect(box).toContain("margin-inline: calc(-1 * var(--space-1));");
  });
});
