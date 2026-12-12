// The forms' status line (src/scripts/form-status.ts; audit W-16, site-10 review finding 2): which line a failed send shows,
// and the cut around our address that becomes the mailto link. Runs in Node; the browser part is e2e/forms.spec.ts.
import { describe, expect, it } from "vitest";
import { site } from "../src/config/site.ts";
import { formUi } from "../src/content/forms.ts";
import { splitAtEmail, statusLineFor } from "../src/scripts/form-status.ts";

const lines = { generic: formUi.generic, network: formUi.network, rate: formUi.rateLimited };

describe("statusLineFor", () => {
  it("shows the network line when no answer came (fetch rejected: offline, refused, reset)", () => {
    expect(statusLineFor({ at: "fetch" }, lines)).toBe(formUi.network);
    expect(statusLineFor({ at: "fetch", online: true }, lines)).toBe(formUi.network);
  });

  it("shows the network line when the connection dropped after the headers (reading the body rejected)", () => {
    expect(statusLineFor({ at: "read", status: 200 }, lines)).toBe(formUi.network);
  });

  it("shows the generic line for an answer that isn't JSON, or a JSON refusal", () => {
    expect(statusLineFor({ at: "parse", status: 500 }, lines)).toBe(formUi.generic);
    expect(statusLineFor({ at: "parse", status: 200 }, lines)).toBe(formUi.generic);
    expect(statusLineFor({ at: "answer", status: 400, error: "turnstile" }, lines)).toBe(formUi.generic);
  });

  it("shows the rate line for 429 or rate_limited, whatever the step", () => {
    expect(statusLineFor({ at: "parse", status: 429 }, lines)).toBe(formUi.rateLimited);
    expect(statusLineFor({ at: "answer", status: 400, error: "rate_limited" }, lines)).toBe(
      formUi.rateLimited,
    );
  });

  it("without a token: the network line only when the browser says it is offline", () => {
    expect(statusLineFor({ at: "token", online: false }, lines)).toBe(formUi.network);
    expect(statusLineFor({ at: "token", online: true }, lines)).toBe(formUi.generic);
    expect(statusLineFor({ at: "token" }, lines)).toBe(formUi.generic);
  });

  it("falls back to the generic line when the page has no network line", () => {
    expect(statusLineFor({ at: "fetch" }, { ...lines, network: "" })).toBe(formUi.generic);
  });
});

describe("splitAtEmail", () => {
  it("cuts both lines around the address, so the page puts a mailto link between the two parts", () => {
    for (const text of [formUi.network, formUi.generic]) {
      const parts = splitAtEmail(text, site.email);
      expect(parts).not.toBeNull();
      const [before, after] = parts as [string, string];
      expect(`${before}${site.email}${after}`).toBe(text);
      expect(before.endsWith("email ")).toBe(true);
      expect(after).toBe(".");
    }
  });

  it("leaves a line without the address (the rate line) or with no address set as plain text", () => {
    expect(splitAtEmail(formUi.rateLimited, site.email)).toBeNull();
    expect(splitAtEmail(formUi.network, "")).toBeNull();
  });

  it("the address is contact@ (the link the e2e test looks for)", () => {
    expect(site.email).toBe("contact@techaust.com");
  });
});
