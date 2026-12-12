// S-M2 [ADM-AUTH-05, ADM-AUTH-08; ASVS 6.2.3, 7.4.3]: a member changes their own password. Step-up first; the current password checked on the sign-in's own
// counter under the member's acct: key (the tenth wrong one locks and alerts, as at sign-in); the same password refused on the server; one batch writes the
// new password, the audit row and the alert, ends every other session and clears the counter; this session stays. Invented members (@example.com).
import { env } from "cloudflare:workers";
import { accountKey, DEFAULT_PARAMS, ipKey, LOCK_AFTER, newSalt, passwordHmac } from "@techaust/auth";
import { describe, expect, it } from "vitest";
import { PASSWORD_CHANGE_SQL } from "./auth.ts";
import { ROUTES } from "./guard.ts";
import { isSalt } from "./password-change.ts";
import { ADDRESS_LIMITED } from "./rate-limit.ts";
import {
  attemptsRow,
  bodyOf,
  call,
  captureQueue,
  extraSession,
  one,
  rows,
  sessionFor,
  type TestSession,
  withEnv,
} from "./test-helpers.ts";

const member = (role: "staff" | "owner" = "staff", stepUp: boolean | number = true) =>
  sessionFor(role, { password: true, stepUp });
const hashOf = () => {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
};
/** A change from `s`'s current password to a new one (the new one's hash under the stored salt is another value, so not the same password). */
const bodyFor = (
  s: TestSession,
  o: Partial<{ currentHash: string; newHashCurrentSalt: string; newSalt: string; newHash: string }> = {},
) => ({
  currentHash: s.clientHash,
  newHashCurrentSalt: hashOf(),
  newSalt: newSalt(),
  newHash: hashOf(),
  ...o,
});
const change = (s: TestSession, body: unknown, e: Env = env) =>
  call("/auth/password", { cookie: s.cookie, body }, e);
const user = (id: string) =>
  one<{ pw_salt: string; pw_hmac: string; pw_params: string }>(
    "SELECT pw_salt, pw_hmac, pw_params FROM staff_users WHERE id = ?",
    id,
  );
const audits = (id: string, action: string) =>
  rows<{ id: string; summary: string }>(
    "SELECT id, summary FROM audit_log WHERE entity_id = ?1 AND action = ?2",
    id,
    action,
  );
const stepUpOf = async (sessionId: string) =>
  (
    await one<{ step_up_until: number | null }>(
      "SELECT step_up_until FROM staff_sessions WHERE id = ?",
      sessionId,
    )
  )?.step_up_until;
const errorOf = async (res: Response) =>
  ((await bodyOf(res)) as { error: { code: string; details?: { retryAfterS?: number } } }).error;
const loginStatus = async (email: string, clientHash: string) =>
  (await call("/auth/login", { body: { email, clientHash } })).status;

describe("S-M2: the route", () => {
  it("is the front Worker's, for every role's own account, and limited per address like sign-in", () => {
    expect(ROUTES.find((r) => r.method === "POST" && r.path === "/api/v1/auth/password")).toMatchObject({
      access: "account.own",
      audit: "auth.password_change",
      on: "front",
    });
    expect(ROUTES.find((r) => r.method === "GET" && r.path === "/api/v1/auth/password")).toMatchObject({
      access: "account.own",
      on: "front",
    });
    expect(ADDRESS_LIMITED["/api/v1/auth/password"]).toBe("RL_SIGNIN");
  });

  it("GET gives the signed-in member their own stored salt and parameters", async () => {
    const s = await member();
    const res = await call("/auth/password", { cookie: s.cookie });
    expect(res.status).toBe(200);
    const stored = await user(s.id);
    expect(await res.json()).toEqual({
      salt: stored?.pw_salt,
      params: DEFAULT_PARAMS,
      newParams: DEFAULT_PARAMS,
    });
    expect((await call("/auth/password")).status).toBe(401);
  });
});

describe("S-M2: a change", () => {
  it("writes the new password, ends every other session, keeps this one, clears the counter; one audit row, one alert, one message", async () => {
    const s = await member();
    const other = await call("/auth/sessions", { cookie: s.cookie }); // this session works
    expect(other.status).toBe(200);
    // a second session of the same member
    const second = await sessionFor("staff", { email: `second-${s.id.slice(-6)}@example.com` });
    await env.DB.prepare("UPDATE staff_sessions SET user_id = ?1 WHERE id = ?2")
      .bind(s.id, second.sessionId)
      .run();
    const key = await accountKey(env.SALT_PEPPER, s.email);
    await env.DB.prepare(
      "INSERT INTO auth_attempts (key, window_start, failures, locked_until) VALUES (?1, ?2, 2, NULL)",
    )
      .bind(key, Date.now())
      .run();
    const before = await user(s.id);
    const stepUpBefore = await stepUpOf(s.sessionId);
    expect(stepUpBefore).toBeGreaterThan(Date.now());
    const q = captureQueue();
    const body = bodyFor(s);
    const res = await change(s, body, q.env);
    expect(res.status, await res.clone().text()).toBe(200);
    // the counter is cleared by the change's own batch (asserted before any sign-in below, which would write it again)
    expect(await attemptsRow(key)).toBeNull();
    // this session keeps its step-up exactly as it was
    expect(await stepUpOf(s.sessionId)).toBe(stepUpBefore);
    const after = await user(s.id);
    expect(after?.pw_salt).toBe(body.newSalt);
    expect(after?.pw_hmac).not.toBe(before?.pw_hmac);
    expect(JSON.parse(after?.pw_params as string)).toEqual(DEFAULT_PARAMS);
    expect(await loginStatus(s.email, body.newHash)).toBe(200);
    expect(await loginStatus(s.email, s.clientHash)).toBe(401);
    // this session stays (with its step-up); the other one is ended
    expect((await call("/auth/sessions", { cookie: s.cookie })).status).toBe(200);
    expect((await call("/auth/sessions", { cookie: second.cookie })).status).toBe(401);
    expect(await audits(s.id, "auth.password_change")).toHaveLength(1);
    const alerts = await audits(s.id, "alert.2fa_change");
    expect(alerts).toHaveLength(1);
    expect(JSON.parse(alerts[0]?.summary as string)).toMatchObject({ change: "password_changed" });
    expect(q.sent).toEqual([{ kind: "staff.alert", auditId: alerts[0]?.id }]);
  });

  it("no step-up: 403 step_up_required, nothing written and nothing counted", async () => {
    const s = await member("staff", false);
    const before = await user(s.id);
    const res = await change(s, bodyFor(s));
    expect(res.status).toBe(403);
    expect((await errorOf(res)).code).toBe("step_up_required");
    expect(await user(s.id)).toEqual(before);
    expect(await attemptsRow(await accountKey(env.SALT_PEPPER, s.email))).toBeNull();
  });

  it("a wrong current password: 400 current_password_wrong (never 401), counted on the sign-in's counter; the tenth locks and alerts; then 429 with retryAfterS", async () => {
    const s = await member();
    const key = await accountKey(env.SALT_PEPPER, s.email);
    for (let i = 1; i <= LOCK_AFTER; i++) {
      const res = await change(s, bodyFor(s, { currentHash: hashOf() }));
      expect(res.status, `try ${i}`).toBe(400);
      expect((await errorOf(res)).code).toBe("current_password_wrong");
    }
    const counted = await attemptsRow(key);
    expect(counted?.failures).toBe(LOCK_AFTER);
    expect(counted?.locked_until).toBeGreaterThan(Date.now());
    expect(await audits(s.id, "alert.lockout")).toHaveLength(1);
    // locked: refused before any check, even with the right password, and the session still works (no 401)
    const locked = await change(s, bodyFor(s));
    expect(locked.status).toBe(429);
    const b = await errorOf(locked);
    expect(b.code).toBe("locked");
    expect(b.details?.retryAfterS).toBeGreaterThan(0);
    expect((await call("/auth/sessions", { cookie: s.cookie })).status).toBe(200);
    // sign-in is locked by the same counter (no second lock)
    expect(await loginStatus(s.email, s.clientHash)).toBe(429);
  });

  it("the same password: 400 same_password, nothing written, the reservation given back", async () => {
    const s = await member();
    const before = await user(s.id);
    const res = await change(s, bodyFor(s, { newHashCurrentSalt: s.clientHash }));
    expect(res.status).toBe(400);
    expect((await errorOf(res)).code).toBe("same_password");
    expect(await user(s.id)).toEqual(before);
    expect(await attemptsRow(await accountKey(env.SALT_PEPPER, s.email))).toBeNull();
  });

  it("a bad salt or hash shape: 400, nothing counted", async () => {
    const s = await member();
    for (const bad of [
      bodyFor(s, { newSalt: "short" }),
      bodyFor(s, { newSalt: `${newSalt()}x` }),
      bodyFor(s, { newHash: "not-a-hash" }),
      bodyFor(s, { currentHash: "A".repeat(42) }),
      { currentHash: s.clientHash },
    ]) {
      const res = await change(s, bad);
      expect(res.status).toBe(400);
    }
    expect(await attemptsRow(await accountKey(env.SALT_PEPPER, s.email))).toBeNull();
    expect(isSalt(newSalt())).toBe(true);
    expect(isSalt(`${"A".repeat(21)}B`)).toBe(false); // 22 characters with stray bits in the last one
  });

  it("two changes at once from two sessions: one wins, the other writes nothing (409 stale_version): no alert, no message, no revocation", async () => {
    const s = await member();
    // a second session of the same member, also with a step-up: the loser's batch, if it wrote anything, would end the winner's session
    const t = await extraSession(s);
    await env.DB.prepare("UPDATE staff_sessions SET step_up_until = ?1 WHERE id = ?2")
      .bind(Date.now() + 10 * 60_000, t.sessionId)
      .run();
    const third = await extraSession(s);
    const q = captureQueue();
    const bodies = [bodyFor(s), bodyFor(s)] as const;
    const [a, b] = await Promise.all([
      change(s, bodies[0], q.env),
      change({ ...s, cookie: t.cookie }, bodies[1], q.env),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    const loser = a.status === 409 ? a : b;
    expect((await errorOf(loser)).code).toBe("stale_version");
    const wonFirst = a.status === 200;
    const [winnerBody, winnerSession, loserSession] = wonFirst
      ? [bodies[0], s.sessionId, t.sessionId]
      : [bodies[1], t.sessionId, s.sessionId];
    // the winner's salt is the one stored
    expect((await user(s.id))?.pw_salt).toBe(winnerBody.newSalt);
    expect(await audits(s.id, "auth.password_change")).toHaveLength(1);
    const alerts = await audits(s.id, "alert.2fa_change");
    expect(alerts).toHaveLength(1);
    expect(q.sent).toEqual([{ kind: "staff.alert", auditId: alerts[0]?.id }]);
    // the winner ended the loser's session and the third one; the loser ended nothing (the winner's session is live)
    const revoked = await rows<{ id: string }>(
      "SELECT id FROM staff_sessions WHERE user_id = ?1 AND revoked_at IS NOT NULL ORDER BY id",
      s.id,
    );
    expect(revoked.map((r) => r.id)).toEqual([loserSession, third.sessionId].sort());
    expect(
      (
        await one<{ revoked_at: number | null }>(
          "SELECT revoked_at FROM staff_sessions WHERE id = ?",
          winnerSession,
        )
      )?.revoked_at,
    ).toBeNull();
  });

  it("CSRF: another origin is refused before anything", async () => {
    const s = await member();
    const before = await user(s.id);
    const res = await call("/auth/password", {
      cookie: s.cookie,
      body: bodyFor(s),
      headers: { Origin: "https://evil.example" },
    });
    expect(res.status).toBe(403);
    expect(await user(s.id)).toEqual(before);
  });

  it("the address limiter's 429 comes before any password check", async () => {
    const s = await member();
    const before = await user(s.id);
    const refusing = { limit: async () => ({ success: false }) };
    const res = await change(s, bodyFor(s), withEnv(env, { RL_SIGNIN: refusing }));
    expect(res.status).toBe(429);
    expect((await errorOf(res)).code).toBe("rate_limited");
    expect(await user(s.id)).toEqual(before);
    expect(await attemptsRow(await accountKey(env.SALT_PEPPER, s.email))).toBeNull();
  });

  it("a member with no password set (a reset in progress): 409 password_not_set, nothing counted", async () => {
    const s = await sessionFor("staff", { stepUp: true }); // no password stored
    const res = await change(s, bodyFor(s, { currentHash: hashOf() }));
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe("password_not_set");
    expect(await attemptsRow(await accountKey(env.SALT_PEPPER, s.email))).toBeNull();
  });
});

describe("S-M2: the early check's cases (b4a)", () => {
  it("an expired step-up: 403 step_up_required, nothing written and nothing counted", async () => {
    const s = await member("staff", Date.now() - 1_000);
    const before = await user(s.id);
    const res = await change(s, bodyFor(s));
    expect(res.status).toBe(403);
    expect((await errorOf(res)).code).toBe("step_up_required");
    expect(await user(s.id)).toEqual(before);
    expect(await attemptsRow(await accountKey(env.SALT_PEPPER, s.email))).toBeNull();
    expect(await audits(s.id, "auth.password_change")).toHaveLength(0);
  });

  it("PASSWORD_CHANGE_SQL on its own: changes nothing for a past step-up or a revoked session, and one row for a live one", async () => {
    const s = await member();
    const stored = await user(s.id);
    const run = async () =>
      (
        await env.DB.prepare(PASSWORD_CHANGE_SQL)
          .bind(
            s.id,
            newSalt(),
            await passwordHmac(env.PASSWORD_PEPPER, newSalt(), hashOf()),
            JSON.stringify(DEFAULT_PARAMS),
            Date.now(),
            stored?.pw_hmac,
            s.sessionId,
          )
          .run()
      ).meta.changes;
    const setSession = (stepUpUntil: number, revokedAt: number | null) =>
      env.DB.prepare("UPDATE staff_sessions SET step_up_until = ?1, revoked_at = ?2 WHERE id = ?3")
        .bind(stepUpUntil, revokedAt, s.sessionId)
        .run();
    await setSession(Date.now() - 1_000, null);
    expect(await run()).toBe(0);
    await setSession(Date.now() + 10 * 60_000, Date.now());
    expect(await run()).toBe(0);
    expect(await user(s.id)).toEqual(stored);
    // the control: the same statement with a live step-up session writes (D1 counts trigger writes too, so `> 0`)
    await setSession(Date.now() + 10 * 60_000, null);
    expect(await run()).toBeGreaterThan(0);
    expect((await user(s.id))?.pw_hmac).not.toBe(stored?.pw_hmac);
  });

  it("the tenth wrong current password queues the lockout message; its summary carries ua, country and city", async () => {
    const s = await member();
    const q = captureQueue();
    for (let i = 1; i <= LOCK_AFTER; i++) {
      const res = await call(
        "/auth/password",
        {
          cookie: s.cookie,
          body: bodyFor(s, { currentHash: hashOf() }),
          headers: { "User-Agent": "LockoutAgent/1" },
        },
        q.env,
      );
      expect(res.status, `try ${i}`).toBe(400);
      if (i < LOCK_AFTER) expect(q.sent, `try ${i}`).toEqual([]);
    }
    const lockouts = await audits(s.id, "alert.lockout");
    expect(lockouts).toHaveLength(1);
    expect(q.sent).toEqual([{ kind: "staff.alert", auditId: lockouts[0]?.id }]);
    const summary = JSON.parse(lockouts[0]?.summary as string) as Record<string, unknown>;
    expect(Object.keys(summary).sort()).toEqual(["city", "country", "ua"]);
    expect(summary.ua).toBe("LockoutAgent/1");
  });

  it("a wrong current password also counts one failure for the address (ip: key)", async () => {
    const s = await member();
    const ip = "198.51.100.42";
    const ik = await ipKey(env.SALT_PEPPER, ip);
    expect(await attemptsRow(ik)).toBeNull();
    const res = await call("/auth/password", {
      cookie: s.cookie,
      body: bodyFor(s, { currentHash: hashOf() }),
      headers: { "CF-Connecting-IP": ip },
    });
    expect(res.status).toBe(400);
    expect((await attemptsRow(ik))?.failures).toBe(1);
    // a right one from the same address counts nothing more
    const ok = await call("/auth/password", {
      cookie: s.cookie,
      body: bodyFor(s),
      headers: { "CF-Connecting-IP": ip },
    });
    expect(ok.status).toBe(200);
    expect((await attemptsRow(ik))?.failures).toBe(1);
  });

  it("GET for a member with no password set: 409 password_not_set", async () => {
    const s = await sessionFor("staff", { stepUp: true }); // no password stored
    const res = await call("/auth/password", { cookie: s.cookie });
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe("password_not_set");
  });

  it("a deactivated member's POST: 401, nothing written and nothing counted", async () => {
    const s = await member();
    const other = await extraSession(s);
    await env.DB.prepare("UPDATE staff_users SET status = 'deactivated' WHERE id = ?").bind(s.id).run();
    const before = await user(s.id);
    const res = await change(s, bodyFor(s));
    expect(res.status).toBe(401);
    expect(await user(s.id)).toEqual(before);
    expect(await attemptsRow(await accountKey(env.SALT_PEPPER, s.email))).toBeNull();
    expect(await audits(s.id, "auth.password_change")).toHaveLength(0);
    expect(await audits(s.id, "alert.2fa_change")).toHaveLength(0);
    expect(
      await rows(
        "SELECT id FROM staff_sessions WHERE id IN (?1, ?2) AND revoked_at IS NOT NULL",
        s.sessionId,
        other.sessionId,
      ),
    ).toEqual([]);
  });
});
