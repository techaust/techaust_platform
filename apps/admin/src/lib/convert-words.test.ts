// admin-10 M12 [ADM-EST-02; 07-ZW S34]: converting an accepted estimate names what it makes, before (the read's `convertsTo`) and after (`convertedTo.type`),
// one wording for every role.
import { describe, expect, it } from "vitest";
import convertDialog from "../routes/documents/dialogs.tsx?raw";
import estimateRead from "../routes/documents/read.tsx?raw";
import { convertDoneTitle, convertedDraftLine, convertTitle, openDraftLabel } from "./documents.ts";

describe("the convert words follow the type", () => {
  it("the question: a proforma draft in the advance mode `proforma`, else an invoice draft (07-ZW S34)", () => {
    expect(convertTitle("proforma", "TH/EST/2627/0001", 1)).toBe(
      "Create a proforma draft from TH/EST/2627/0001 v1?",
    );
    expect(convertTitle("tax_invoice", "TH/EST/2627/0001", 1)).toBe(
      "Create an invoice draft from TH/EST/2627/0001 v1?",
    );
    expect(convertTitle("export_invoice", "TH/EST/2627/0001", 2)).toBe(
      "Create an invoice draft from TH/EST/2627/0001 v2?",
    );
    // an older answer without the field: the invoice line, as before
    expect(convertTitle(null, "TH/EST/2627/0001", 1)).toBe(
      "Create an invoice draft from TH/EST/2627/0001 v1?",
    );
  });

  it("the result and the record's line (S33, S34)", () => {
    expect(convertDoneTitle("proforma")).toBe("Proforma draft created.");
    expect(convertDoneTitle("tax_invoice")).toBe("Invoice draft created.");
    expect(convertedDraftLine("proforma")).toBe("Converted to a proforma draft.");
    expect(convertedDraftLine("export_invoice")).toBe("Converted to an invoice draft.");
    expect(convertedDraftLine(null)).toBe("Converted to an invoice draft.");
    expect(openDraftLabel("proforma")).toBe("Open the proforma draft");
  });

  it("the dialog asks with the read's convertsTo; a role that can't open invoices reads the line by the made type", () => {
    expect(convertDialog).toContain("title={convertTitle(props.convertsTo, props.number, props.version)}");
    expect(estimateRead).toContain("convertsTo={v.convertsTo ?? null}");
    expect(estimateRead).toContain("convertedLine(converted.type, converted.status)");
    expect(estimateRead).not.toContain("CONVERTED_TO_INVOICE");
  });
});
