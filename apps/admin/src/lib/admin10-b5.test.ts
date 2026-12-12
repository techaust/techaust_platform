// admin-10 (project-10 stream A), fix step b5 after review 1 [ADM-G-03]: R4 (a USD refund's INR figure in rupees), and the steps that follow in this file.
import { describe, expect, it } from "vitest";
import { errorText, NETWORK, RequestError } from "../api.ts";
import auditScreen from "../routes/audit.tsx?raw";
import inviteSource from "../routes/invite.tsx?raw";
import { auditCsv, entryActionText, readSummary } from "./audit.ts";
import { INVITE_LINK_INCOMPLETE } from "./copy-zw.ts";
import { inviteLinkRefused, inviteStartFailure } from "./format.ts";

describe("R4: the audit log shows a refund's INR figure in rupees", () => {
  it("refund.inr on a USD refund: the bank's INR debit reads as rupees, never dollars", () => {
    const r = readSummary({
      refundId: "01a26a01-0000-4000-8000-000000000001",
      paymentId: "01a26a01-0000-4000-8000-000000000002",
      currency: "USD",
      inrMinor: 8_300_000,
    });
    expect(r.facts).toEqual([
      { field: "Currency", value: "USD" },
      { field: "INR amount", value: "₹83,000.00" },
    ]);
  });

  it("any key ending in InrMinor is INR too; the summary's other money keeps its own currency", () => {
    const r = readSummary({ currency: "USD", amountMinor: 100_000, bankInrMinor: 8_312_345 });
    expect(r.facts).toEqual([
      { field: "Currency", value: "USD" },
      { field: "Amount", value: "$1,000.00" },
      { field: "Bank inr", value: "₹83,123.45" },
    ]);
  });

  it("an INR figure reads as rupees even when the summary names no currency", () => {
    expect(readSummary({ inrMinor: 50_000 }).facts).toEqual([{ field: "INR amount", value: "₹500.00" }]);
  });

  it("the CSV carries the same rupee figure", () => {
    const csv = auditCsv([
      {
        id: "a1",
        at: Date.UTC(2026, 11, 12, 6, 0),
        actorType: "staff",
        actorId: null,
        actorName: null,
        role: "owner",
        action: "refund.inr",
        entityType: "refund",
        entityId: "r1",
        summary: { currency: "USD", inrMinor: 8_300_000 },
        ip: null,
        userAgent: null,
      },
    ]);
    expect(csv).toContain("INR amount: ₹83,000.00");
    expect(csv).not.toContain("$83,000.00");
  });
});

describe("R5: the invite page calls only a broken link broken", () => {
  /** What the page does with an error from `/auth/invite/start`, as invite.tsx wires it. */
  const outcome = (err: unknown) => {
    const e = err instanceof RequestError ? err : null;
    return {
      text: inviteStartFailure(e, errorText(err), INVITE_LINK_INCOMPLETE),
      refused: inviteLinkRefused(e),
    };
  };

  it("a link refused by its shape (400 invalid): S14, and the link is called broken", () => {
    expect(outcome(new RequestError(400, "invalid", "Check the form and try again"))).toEqual({
      text: INVITE_LINK_INCOMPLETE,
      refused: true,
    });
  });

  it("an unknown, used or expired link (400 invite_invalid): the server's words, and the link is called broken", () => {
    expect(
      outcome(new RequestError(400, "invite_invalid", "This invite link is invalid or has expired")),
    ).toEqual({ text: "This invite link is invalid or has expired", refused: true });
  });

  it("a rate limit (429 rate_limited): its own line, the link not called broken", () => {
    expect(
      outcome(new RequestError(429, "rate_limited", "Too many requests. Please try again later.")),
    ).toEqual({
      text: "Too many requests. Please try again later.",
      refused: false,
    });
  });

  it("a server failure (5xx): the server's line, the link not called broken", () => {
    expect(outcome(new RequestError(500, "internal", "Something went wrong"))).toEqual({
      text: "Something went wrong",
      refused: false,
    });
    expect(outcome(new RequestError(503, "unavailable", "Try again in a minute"))).toEqual({
      text: "Try again in a minute",
      refused: false,
    });
  });

  it("no answer (network) or a non-request error: the connection's line, the link not called broken", () => {
    expect(outcome(new RequestError(0, "network", NETWORK))).toEqual({ text: NETWORK, refused: false });
    expect(outcome(new TypeError("x"))).toEqual({ text: NETWORK, refused: false });
  });

  it("the page shows the broken-link card only for a refused link; anything else keeps the setup card with its line", () => {
    expect(inviteSource).toMatch(
      /if \(inviteLinkRefused\(e\)\) setInvalid\(text\);\s*else setFailed\(text\);/,
    );
    expect(inviteSource).toMatch(
      /if \(failed\)\s*return \(\s*<Card title="Set up your account">\s*<Notice tone="error">\{failed\}<\/Notice>/,
    );
  });
});

describe("R7: a security alert row says what changed, never the raw code", () => {
  const alert = (change: string, actorName = "Asha Verma") => ({
    id: "a1",
    at: Date.UTC(2026, 11, 12, 6, 0),
    actorType: "staff",
    actorId: "u1",
    actorName,
    role: "staff",
    action: "alert.2fa_change",
    entityType: "staff_user",
    entityId: "u1",
    summary: { ua: "Firefox", country: "IN", city: "Balurghat", change },
    ip: null,
    userAgent: null,
  });

  it("a password change reads as 07-ZW S42 after the name, with no Change fact", () => {
    const e = alert("password_changed");
    expect(entryActionText(e)).toBe("changed their password");
    expect(entryActionText(e)).toBe(entryActionText({ action: "auth.password_change", summary: null }));
    expect(readSummary(e.summary).facts.map((f) => f.field)).not.toContain("Change");
    expect(readSummary(e.summary).technical).toEqual([]);
    const csv = auditCsv([e]);
    expect(csv).toContain("changed their password");
    expect(csv).not.toContain("password_changed");
    expect(csv).not.toContain("changed two-step sign-in");
  });

  it("new recovery codes and an owner's reset read as their own action rows do", () => {
    expect(entryActionText(alert("recovery_codes_regenerated"))).toBe("made new recovery codes");
    expect(entryActionText(alert("reset_by_owner", "Rupa Owner"))).toBe("reset someone's sign-in");
    for (const c of ["recovery_codes_regenerated", "reset_by_owner"]) {
      const csv = auditCsv([alert(c)]);
      expect(csv).not.toContain(c);
    }
  });

  it("a recovery code used keeps the alert's label, its change in words", () => {
    const e = alert("recovery_code_used");
    expect(entryActionText(e)).toBe("changed two-step sign-in");
    expect(readSummary(e.summary).facts).toContainEqual({ field: "Change", value: "Recovery code" });
    expect(auditCsv([e])).not.toContain("recovery_code_used");
  });

  it("an alert with no change, or another action with a change key, reads as before", () => {
    expect(entryActionText({ action: "alert.2fa_change", summary: null })).toBe("changed two-step sign-in");
    expect(entryActionText({ action: "alert.new_device", summary: { change: "password_changed" } })).toBe(
      "signed in on a new device",
    );
    expect(entryActionText(alert("constructor"))).toBe("changed two-step sign-in");
  });

  it("the audit screen names each entry through entryActionText", () => {
    expect(auditScreen).toContain("const what = entryActionText(e);");
  });
});
