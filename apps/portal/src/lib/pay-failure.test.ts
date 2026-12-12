// P-C2 (POR-06): the Pay dialog never shows the server's generic texts; only the codes `payAnswer` words keep their message.
import { describe, expect, it } from "vitest";
import payWorker from "../../worker/pay.ts?raw";
import { RequestError } from "../api.ts";
import { COPY } from "../copy.ts";
import { PENDING } from "../copy-documents.ts";
import { INV } from "../copy-invoices.ts";
import { PAY_ZI } from "../copy-zi.ts";
import { PAY_ZN } from "../copy-zn.ts";
import { ZX_COPY } from "../copy-zx.ts";
import { PAY_WORDED_CODES, payFailureText } from "./pay.ts";

const SIGNED_IN = { provider: "razorpay", link: false } as const;
const LINK = { provider: "razorpay", link: true } as const;

describe("payFailureText [POR-06]", () => {
  it("each worded code keeps the server's approved message", () => {
    for (const code of PAY_WORDED_CODES) {
      const words = `Approved words for ${code}.`;
      expect(payFailureText(new RequestError(409, code, words), SIGNED_IN), code).toBe(words);
      expect(payFailureText(new RequestError(429, code, words), LINK), code).toBe(words);
    }
  });

  it("an empty message on a worded code falls back to the mapping", () => {
    expect(payFailureText(new RequestError(503, "gateway_unavailable", " "), SIGNED_IN)).toBe(
      PAY_ZI.unavailable,
    );
  });

  it("the server's generic texts never pass", () => {
    const generic: [number, string, string][] = [
      [404, "not_found", "Not found"],
      [429, "rate_limited", "Too many requests. Please try again later."],
      [400, "bad_request", "Check the form and try again"],
      [403, "csrf", "Request refused"],
      [500, "internal", "Something went wrong"],
    ];
    for (const provider of ["razorpay", "stripe", "paypal"] as const)
      for (const link of [false, true])
        for (const [status, code, words] of generic)
          expect(
            payFailureText(new RequestError(status, code, words), { provider, link }),
            `${code} ${provider}`,
          ).not.toBe(words);
  });

  it("404: the link that ended on a link, the unavailable line signed in", () => {
    const e = new RequestError(404, "not_found", "Not found");
    expect(payFailureText(e, LINK)).toBe(INV.linkEnded);
    expect(payFailureText(e, SIGNED_IN)).toBe(PAY_ZI.unavailable);
    expect(payFailureText(e, { provider: "paypal", link: false })).toBe(PAY_ZN.unavailable);
  });

  it("another 429: the wait, in the link's words or 07-ZX X25", () => {
    const e = new RequestError(429, "rate_limited", "Too many requests. Please try again later.", null, 120);
    expect(payFailureText(e, LINK)).toBe(PENDING.linkRateLimited("2 minutes"));
    expect(payFailureText(e, SIGNED_IN)).toBe(ZX_COPY.rateLimitedSignedIn("2 minutes"));
  });

  it("anything else: the gateway's unavailable line (PayPal's own for PayPal); the network is the network", () => {
    expect(payFailureText(new RequestError(500, "internal", "Something went wrong"), SIGNED_IN)).toBe(
      PAY_ZI.unavailable,
    );
    expect(
      payFailureText(new RequestError(403, "csrf", "Request refused"), { provider: "stripe", link: true }),
    ).toBe(PAY_ZI.unavailable);
    expect(payFailureText(new RequestError(500, "internal", "x"), { provider: "paypal", link: true })).toBe(
      PAY_ZN.unavailable,
    );
    expect(payFailureText(new RequestError(0, "network", "network"), SIGNED_IN)).toBe(COPY.network);
    expect(payFailureText(new TypeError("x"), SIGNED_IN)).toBe(COPY.network);
  });

  it("the worded codes are exactly the ones payAnswer words in worker/pay.ts (not_found aside)", () => {
    const start = payWorker.indexOf("export function payAnswer(");
    expect(start).toBeGreaterThan(-1);
    const body = payWorker.slice(start, payWorker.indexOf("\n}\n", start));
    const named = new Set([
      ...[...body.matchAll(/case "([a-z_]+)":/g)].map((m) => m[1] as string),
      ...[...body.matchAll(/e\("([a-z_]+)"/g)].map((m) => m[1] as string),
    ]);
    named.delete("not_found");
    expect([...named].sort()).toEqual([...PAY_WORDED_CODES].sort());
  });
});

describe("P-C2, P-C15 wiring [POR-06]", () => {
  const sources = import.meta.glob(
    ["../components/pay/pay-now.tsx", "../components/pay/paid-notice.tsx", "../screens/m71/profile.tsx"],
    { query: "?raw", import: "default", eager: true },
  ) as Record<string, string>;
  const src = (name: string) => Object.entries(sources).find(([k]) => k.endsWith(name))?.[1] ?? "";

  it("the Pay dialog words a refusal through payFailureText with the page's link flag, never the raw message", () => {
    const pay = src("pay-now.tsx");
    expect(pay).toContain("payFailureText(e, { provider: props.provider, link: props.link === true })");
    expect(pay).not.toMatch(/e\.message\s*\n?\s*\?\s*e\.message/);
  });

  it("Pay, I've paid and New request pass their busy state to the Modal, so Escape can't close them mid-request", () => {
    expect(src("pay-now.tsx")).toMatch(/<Modal\s[^>]*busy=\{busy\}/);
    expect(src("paid-notice.tsx")).toMatch(/<Modal [^>]*busy=\{busy\}/);
    expect(src("profile.tsx")).toMatch(/<Modal [^>]*busy=\{requestBusy\}/);
  });
});
