// P-C4 and P-C9: one wording of a failed request, a test per branch.
import { describe, expect, it } from "vitest";
import { RequestError } from "../api.ts";
import { COPY } from "../copy.ts";
import { PENDING } from "../copy-documents.ts";
import { ZX_COPY } from "../copy-zx.ts";
import { problemText } from "./problem.ts";

describe("problemText", () => {
  it("the network only when no answer came (or the error isn't a request's)", () => {
    expect(problemText(new RequestError(0, "network", "network"))).toBe(COPY.network);
    expect(problemText(new TypeError("Failed to fetch"))).toBe(COPY.network);
    expect(problemText(undefined, { link: true })).toBe(COPY.network);
  });
  it("a 429 says how long to wait: the link's words on a link page, 07-ZX X25 signed in", () => {
    const e = new RequestError(429, "rate_limited", "Too many requests", null, 600);
    expect(problemText(e, { link: true })).toBe(PENDING.linkRateLimited("10 minutes"));
    expect(problemText(e)).toBe(ZX_COPY.rateLimitedSignedIn("10 minutes"));
    expect(problemText(new RequestError(429, "rate_limited", "x"))).toBe(
      ZX_COPY.rateLimitedSignedIn("a minute"),
    );
  });
  it("any other answer is our side, never the server's own words", () => {
    for (const [status, code] of [
      [500, "internal"],
      [502, "bad_gateway"],
      [404, "not_found"],
      [400, "bad_request"],
      [200, "server"],
    ] as const) {
      expect(problemText(new RequestError(status, code, "Something went wrong")), code).toBe(COPY.server);
      expect(problemText(new RequestError(status, code, "x"), { link: true }), code).toBe(COPY.server);
    }
  });
});
