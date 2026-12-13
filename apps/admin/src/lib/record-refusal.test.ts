// admin-10 D1 [ADM-PAY-05, ADM-INV-16]: a refusal of Record payment that names a document is shown where the dialog can draw it. In TDS mode there is no
// allocation table, so it goes on the invoice field (it was drawn nowhere and the dialog just stayed open). Invented ids.
import { describe, expect, it } from "vitest";
import { RequestError } from "../api.ts";
import recordSource from "../routes/payments/record-dialog.tsx?raw";
import { m71ErrorText, recordRefusalOf } from "./m71-errors.ts";
import { payErrorText } from "./payments.ts";

const naming = (code: string, documentId: string) =>
  new RequestError(409, code, "server words", "r1", [], [], [], { details: { documentId } });

describe("admin-10 D1: where Record payment shows a refusal", () => {
  it("TDS: a refusal naming the invoice goes on the invoice field, worded by its code, whether or not the invoice is listed", () => {
    for (const rows of [[], ["inv-1"]]) {
      const at = recordRefusalOf(naming("tds_not_allowed", "inv-1"), { tds: true, rows });
      expect(at).toEqual({
        at: "invoice",
        text: m71ErrorText(naming("tds_not_allowed", "inv-1"), { onRow: true }),
      });
      expect(at.text).toBe(payErrorText(naming("tds_not_allowed", "inv-1")));
    }
  });

  it("a payment: on the named row when it is listed, else the form's line; a refusal naming nothing is the form's line", () => {
    const e = naming("allocation_exceeds_balance", "inv-2");
    expect(recordRefusalOf(e, { tds: false, rows: ["inv-1", "inv-2"] })).toMatchObject({
      at: "row",
      id: "inv-2",
    });
    expect(recordRefusalOf(e, { tds: false, rows: ["inv-1"] })).toEqual({
      at: "form",
      text: m71ErrorText(e),
    });
    const plain = new RequestError(500, "internal", "x");
    expect(recordRefusalOf(plain, { tds: true, rows: [] })).toEqual({
      at: "form",
      text: m71ErrorText(plain),
    });
    expect(recordRefusalOf(new TypeError("x"), { tds: false, rows: [] }).at).toBe("form");
  });

  it("the dialog puts the TDS refusal on its invoice field and focuses it", () => {
    expect(recordSource).toContain("recordRefusalOf(e, { tds, rows: (docs ?? []).map((d) => d.id) })");
    expect(recordSource).toMatch(
      /at\.at === "invoice"\) \{\s*setErrors\(\(x\) => \(\{ \.\.\.x, invoice: at\.text \}\)\);\s*requestAnimationFrame\(\(\) => document\.getElementById\("pay-invoice"\)\?\.focus\(\)\);/,
    );
  });
});
