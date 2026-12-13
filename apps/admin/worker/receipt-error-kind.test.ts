// final-sweep-10 re-check 2: a refused receipt batch is a race (sorted after a re-read, never counted) only for the primary key and the INSERT's own
// refusal; a number already taken or a receipt trigger's refusal is lasting and counts towards RECEIPT_ISSUE_MAX_FAILURES and its bell.
import { describe, expect, it } from "vitest";
import { receiptErrorKind } from "./receipt-issue.ts";

describe("receiptErrorKind", () => {
  it("reads the primary key and the INSERT's own refusal as a race", () => {
    expect(
      receiptErrorKind("Error: D1_ERROR: UNIQUE constraint failed: documents.id: SQLITE_CONSTRAINT"),
    ).toBe("race");
    expect(receiptErrorKind("Error: PRIMARY KEY must be unique")).toBe("race");
    expect(receiptErrorKind("Error: D1_ERROR: CHECK constraint failed: issue_result_check")).toBe("race");
    expect(receiptErrorKind("Error: issue did not freeze the document")).toBe("race");
  });

  it("reads a number already taken as lasting (D1 batches run one at a time, so it is never a race)", () => {
    expect(
      receiptErrorKind(
        "Error: D1_ERROR: UNIQUE constraint failed: documents.number_display: SQLITE_CONSTRAINT",
      ),
    ).toBe("number_taken");
    expect(
      receiptErrorKind("Error: UNIQUE constraint failed: documents.series, documents.fy, documents.seq"),
    ).toBe("number_taken");
  });

  it("reads a receipt trigger's refusal as lasting", () => {
    expect(
      receiptErrorKind("Error: D1_ERROR: documents_receipt_insert: amount does not match the payment"),
    ).toBe("trigger");
  });

  it("leaves any other error to be thrown", () => {
    expect(receiptErrorKind("Error: D1_ERROR: network connection lost")).toBeNull();
    expect(receiptErrorKind("TypeError: x is undefined")).toBeNull();
  });
});
