// core-10 (07-ZX X36, R-D2) and final-sweep-10 S-M1: the client's name every client email carries for its "why you got this" line, shared by jobs and admin.
import { describe, expect, it } from "vitest";
import { clientNameText } from "../src/client-name.ts";
import { ANONYMISED_CLIENT } from "../src/clients.ts";

describe("clientNameText [07-ZX X36]", () => {
  it("a live client's display name, trimmed; an anonymised client is ANONYMISED_CLIENT, never its old name; no name is empty", () => {
    expect(clientNameText("  Sample Traders ", 0)).toBe("Sample Traders");
    expect(clientNameText("Sample Traders", false)).toBe("Sample Traders");
    expect(clientNameText("Sample Traders", 1)).toBe(ANONYMISED_CLIENT);
    expect(clientNameText(null, true)).toBe(ANONYMISED_CLIENT);
    expect(clientNameText(null, 0)).toBe("");
    expect(clientNameText(undefined, null)).toBe("");
  });
});
