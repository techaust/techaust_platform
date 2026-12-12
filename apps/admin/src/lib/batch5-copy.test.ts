// admin-10 b4, 07-ZW batch 5 (approved 2026-12-13 00:20 IST) [ADM-AUD-01, ADM-PAY-08]: S24's revision, S42's audit line, S43's paid line, S44's intro,
// word for word.
import { describe, expect, it } from "vitest";
import accountScreen from "../routes/account.tsx?raw";
import { paidLinkDay } from "../routes/payments/gateway-parts.tsx";
import { ACTION_LABELS, actionText } from "./audit.ts";
import { ACCOUNT_INTRO, PASSWORD_COPY, paidOnLine } from "./copy-zw.ts";

describe("07-ZW batch 5", () => {
  it("S24's revision: only the current password is compared", () => {
    expect(PASSWORD_COPY.same).toBe("Choose a password that's different from your current one.");
  });

  it("S42: the audit log reads '{name} changed their password', with no mark", () => {
    expect(ACTION_LABELS["auth.password_change"]).toBe("changed their password");
    expect(actionText("auth.password_change")).not.toContain("[Placeholder]");
  });

  it("S44: Your account's intro after the signed-in line", () => {
    expect(ACCOUNT_INTRO).toBe("Your password, where you're signed in, and your recovery codes.");
    expect(accountScreen).toContain("{ACCOUNT_INTRO}");
    expect(accountScreen).not.toContain("Where you're signed in, and your");
  });

  it("S43: the day the newest paid link's payment arrived; nothing when none was paid or its payment isn't listed", () => {
    expect(paidOnLine("12 Dec 2026")).toBe("Paid on 12 Dec 2026");
    const links = [
      { status: "expired" as const, paidPaymentId: null, createdAt: 1 },
      { status: "paid" as const, paidPaymentId: "p-old", createdAt: 2 },
      { status: "paid" as const, paidPaymentId: "p-new", createdAt: 3 },
    ];
    const payments = [
      { paymentId: "p-old", receivedOn: "2026-12-01" },
      { paymentId: "p-new", receivedOn: "2026-12-12" },
    ];
    expect(paidLinkDay(links, payments)).toBe("12 Dec 2026");
    expect(paidLinkDay(links.slice(0, 1), payments)).toBeNull();
    expect(paidLinkDay(links, [])).toBeNull();
  });
});
