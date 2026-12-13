// final-sweep-10 (project-10 step 5), the designer's fixes [ADM-G-03]: reviewer S's M2 (three approved 07-ZW lines that were never shown: S35, S36,
// S39) and L3 (the receipt number on the admin statement screen). The pool has no DOM, so the screens are checked through their pure parts and, where
// the words are placed in JSX, through the screens' source.
import { describe, expect, it } from "vitest";
import legalHoldSource from "../routes/clients/legal-hold.tsx?raw";
import sendDialogSource from "../routes/documents/send-dialog.tsx?raw";
import invoiceEditorSource from "../routes/invoices/editor.tsx?raw";
import proformaPartsSource from "../routes/invoices/proforma-parts.tsx?raw";
import typesPartsSource from "../routes/invoices/types-parts.tsx?raw";
import { ZR_HOLD } from "./copy-zr.ts";
import { HOLD_LIFT_HINT, NUMBERED_WHEN_SENT, PRINTED_ON_PROFORMA } from "./copy-zw.ts";
import { EMAIL_PREVIEW } from "./offers.ts";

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
    expect(EMAIL_PREVIEW.subject("estimate", "Site audit", EMAIL_PREVIEW.number(null), 1)).toBe(
      "Estimate: Site audit ((numbered when sent) v1)",
    );
    expect(sendDialogSource).toContain("const shownNumber = EMAIL_PREVIEW.number(props.number);");
    expect(sendDialogSource).toContain(
      "EMAIL_PREVIEW.subject(props.type, props.title, shownNumber, props.version)",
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
