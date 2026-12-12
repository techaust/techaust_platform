// S-M2 [ADM-AUTH-05]: the browser's side of a password change: its checks in order, the three Argon2id runs that make the body (plain texts never leave
// `hash`), the new salt's shape, and where each refusal is shown (07-ZW S19–S29). Made-up passwords.
import { describe, expect, it, vi } from "vitest";
import { api, HASH_FAILED, HashFailure, NETWORK, RequestError } from "../api.ts";
import { PASSWORD_COPY } from "./copy-zw.ts";
import {
  firstInvalid,
  lockWait,
  newPasswordSalt,
  passwordChangeBody,
  passwordFormErrors,
  passwordRefusal,
} from "./password-change.ts";

const P = { v: 1, m: 19_456, t: 2, p: 1 };

describe("the browser's checks", () => {
  it("current typed, then the new one's rules, then the two entries the same; no same-as-current check in the browser", () => {
    expect(
      passwordFormErrors({ current: "", next: "a", confirm: "b" }, "Use at least 12 characters."),
    ).toEqual({
      current: "Enter your password.",
      next: "Use at least 12 characters.",
    });
    expect(passwordFormErrors({ current: "x", next: "long enough pass", confirm: "other" }, null)).toEqual({
      confirm: PASSWORD_COPY.mismatch,
    });
    expect(
      passwordFormErrors(
        { current: "same thing here", next: "same thing here", confirm: "same thing here" },
        null,
      ),
    ).toEqual({});
    expect(firstInvalid({ confirm: "x", next: "y" })).toBe("next");
    expect(firstInvalid({})).toBeNull();
  });
});

describe("the body", () => {
  it("three hashes: current and new under the stored salt and parameters, new under a new salt and the stored-to-be parameters", async () => {
    const calls: [string, string, unknown][] = [];
    const hash = vi.fn(async (pw: string, salt: string, params: unknown) => {
      calls.push([pw, salt, params]);
      return `h(${pw}|${salt})`;
    });
    const body = await passwordChangeBody(
      { current: "old secret words", next: "new secret words" },
      { salt: "STORED", params: { ...P, t: 3 }, newParams: P },
      { hash, salt: () => "NEWSALT" },
    );
    expect(body).toEqual({
      currentHash: "h(old secret words|STORED)",
      newHashCurrentSalt: "h(new secret words|STORED)",
      newSalt: "NEWSALT",
      newHash: "h(new secret words|NEWSALT)",
    });
    expect(calls).toContainEqual(["new secret words", "NEWSALT", P]);
    expect(calls).toContainEqual(["old secret words", "STORED", { ...P, t: 3 }]);
  });

  it("the three hashes run one after another, never two Workers at once; a hashing failure stops the rest", async () => {
    let running = 0;
    let most = 0;
    const order: string[] = [];
    const hash = vi.fn(async (pw: string, salt: string) => {
      running += 1;
      most = Math.max(most, running);
      await new Promise((r) => setTimeout(r, 5));
      order.push(`${pw}|${salt}`);
      running -= 1;
      return "h";
    });
    await passwordChangeBody(
      { current: "old", next: "new" },
      { salt: "S", params: P, newParams: P },
      { hash, salt: () => "N" },
    );
    expect(most).toBe(1);
    expect(order).toEqual(["old|S", "new|S", "new|N"]);

    const failing = vi.fn(async () => {
      throw new HashFailure();
    });
    const err = await passwordChangeBody(
      { current: "old", next: "new" },
      { salt: "S", params: P, newParams: P },
      { hash: failing, salt: () => "N" },
    ).catch((e: unknown) => e);
    expect(failing).toHaveBeenCalledTimes(1);
    // shown as the sign-in screen shows a hashing failure (07-ZW S45, b5), on no field; anything else that isn't a request keeps the network line
    expect(passwordRefusal(err)).toEqual({ field: null, text: HASH_FAILED });
    expect(passwordRefusal(new TypeError("Failed to fetch dynamically imported module"))).toEqual({
      field: null,
      text: NETWORK,
    });
  });

  it("a new salt is 16 bytes, base64url, 22 characters", () => {
    const s = newPasswordSalt((b) => b.fill(255));
    expect(s).toBe("_____________________w");
    expect(newPasswordSalt()).toMatch(/^[A-Za-z0-9_-]{22}$/);
  });

  it("the api calls GET and POST /auth/password", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ salt: "s", params: P, newParams: P }), { status: 200 }),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal("fetch", fetchFn);
    await api.passwordParams();
    await api.changePassword({ currentHash: "a", newHashCurrentSalt: "b", newSalt: "c", newHash: "d" });
    expect(fetchFn.mock.calls[0]?.[0]).toBe("/api/v1/auth/password");
    expect(fetchFn.mock.calls[1]?.[1].method).toBe("POST");
    vi.unstubAllGlobals();
  });
});

describe("where a refusal shows", () => {
  const e = (code: string, status = 400, details?: Record<string, number>) =>
    new RequestError(status, code, "server words", null, [], [], [], details ? { details } : {});
  it("on its field, or as the form's line; nothing for a cancelled step-up", () => {
    expect(passwordRefusal(e("current_password_wrong"))).toEqual({
      field: "current",
      text: PASSWORD_COPY.wrongCurrent,
    });
    expect(passwordRefusal(e("same_password"))).toEqual({ field: "next", text: PASSWORD_COPY.same });
    expect(passwordRefusal(e("locked", 429, { retryAfterS: 900 }))).toEqual({
      field: null,
      text: "Too many wrong passwords. Your account is locked for 15 minutes; try again after that.",
    });
    expect(passwordRefusal(e("password_not_set", 409))?.text).toBe(PASSWORD_COPY.notSet);
    expect(passwordRefusal(e("stale_version", 409))?.text).toBe(
      "Someone else saved this at the same moment. Reload and try again.",
    );
    expect(passwordRefusal(new RequestError(403, "step_up_cancelled", "Cancelled"))).toBeNull();
    expect(passwordRefusal(new RequestError(0, "network", "x"))?.text).toBe("x");
    expect(passwordRefusal(new TypeError("x"))?.field).toBeNull();
    expect(lockWait(30)).toBe("1 minute");
    expect(lockWait(undefined)).toBe("15 minutes");
  });
});
