// core-10 (07-ZX X36, R-D2): the client's name every client email carries for its "why you got this" line.

import { clientNameText } from "@techaust/core/client-name";
import { ANONYMISED_CLIENT } from "@techaust/core/clients";
import { describe, expect, it } from "vitest";
import { documentData } from "../src/invoice-mail.ts";

describe("clientNameText [07-ZX X36]", () => {
  it("a live client's display name, trimmed; an anonymised client is ANONYMISED_CLIENT, never its old name; no name is empty (no line, never guessed)", () => {
    expect(clientNameText("  Sample Traders ", 0)).toBe("Sample Traders");
    expect(clientNameText("Sample Traders", false)).toBe("Sample Traders");
    expect(clientNameText("Sample Traders", 1)).toBe(ANONYMISED_CLIENT);
    expect(clientNameText("Sample Traders", true)).toBe("Anonymised client");
    expect(clientNameText(null, 0)).toBe("");
    expect(clientNameText(undefined, null)).toBe("");
  });

  it("documentData fills client_name from the row's client columns", () => {
    const doc = {
      type: "tax_invoice",
      number_display: "TH/INV/2627/0001",
      issue_date: "2026-10-26",
      due_date: "2026-11-02",
      total_minor: 118_000,
      balance_minor: 118_000,
      paid_minor: 0,
      tds_minor: 0,
      currency: "INR",
      issuer: null,
      parent_number: null,
    };
    const who = { name: "Asha Rao", url: "https://portal.example.test/i#t=x", attached: false };
    expect(documentData({ ...doc, client_name: "Sample Traders", client_gone: 0 }, who).client_name).toBe(
      "Sample Traders",
    );
    expect(documentData({ ...doc, client_name: "Sample Traders", client_gone: 1 }, who).client_name).toBe(
      ANONYMISED_CLIENT,
    );
    expect(documentData(doc, who).client_name).toBe("");
  });
});
