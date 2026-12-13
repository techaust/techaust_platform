// core-10 (portal-10 D-C20): the 07-ZQ and 07-ZT greetings follow the other emails' rule: "Hi {first name}," and, with no first name, "Hi," (never "Hi ,").
// 07-ZR's unused C4 sign-off is gone (07-ZX X35 dropped it from the email).
import { describe, expect, it } from "vitest";
import { greetingOf, REFUND_EMAIL_COPY, SIGNIN_UNFINISHED_COPY } from "../src/copy-zq.ts";
import { REQUEST_RECEIVED_COPY } from "../src/copy-zr.ts";
import { REFUND_REVERSED_COPY } from "../src/copy-zt.ts";

describe("greetingOf [07-ZQ, 07-ZT]", () => {
  it("names the first name, trimmed; a blank name reads 'Hi,'", () => {
    expect(greetingOf("Asha")).toBe("Hi Asha,");
    expect(greetingOf("  Asha ")).toBe("Hi Asha,");
    expect(greetingOf("")).toBe("Hi,");
    expect(greetingOf("   ")).toBe("Hi,");
  });

  it("every 07-ZQ and 07-ZT greeting: never 'Hi ,'; the words after it unchanged", () => {
    const lines = (first: string) => [
      REFUND_EMAIL_COPY.body(first, "₹1.00", "TH/INV/2627/0001", "4 Nov 2026"),
      SIGNIN_UNFINISHED_COPY.body(first, "5 Nov 2026, 10:00 IST"),
      REFUND_REVERSED_COPY.body(first, "₹1.00", "TH/INV/2627/0001"),
    ];
    for (const l of lines("")) {
      expect(l).toMatch(/^Hi, \S/);
      expect(l).not.toContain("Hi ,");
    }
    for (const l of lines("Asha")) expect(l).toMatch(/^Hi Asha, \S/);
    expect(REFUND_EMAIL_COPY.body("", "₹1.00", "TH/INV/2627/0001", "4 Nov 2026")).toBe(
      "Hi, we've refunded ₹1.00 for TH/INV/2627/0001 on 4 Nov 2026. Banks and card networks may take longer to show it.",
    );
    expect(REFUND_REVERSED_COPY.body("", "₹1.00", "TH/INV/2627/0001")).toBe(
      "Hi, the refund of ₹1.00 for TH/INV/2627/0001 was returned to us by the bank or card network, so it didn't reach you. The amount is held as credit on your account.",
    );
  });

  it("07-ZR's acknowledgement has no sign-off line left (07-ZX X35)", () => {
    expect(Object.keys(REQUEST_RECEIVED_COPY).sort()).toEqual(["body", "subject"]);
  });
});
