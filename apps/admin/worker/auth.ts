// Staff sign-in API (docs/05 §6.1; ADM-AUTH-01, -02, -04, -05, -06, -07, -09): salt → login → code (TOTP or recovery
// code) → session, invite acceptance, logout. Raw D1 statements keep these hot paths cheap (the Free plan's 10 ms CPU
// budget counts every D1 call); every refusal uses the same generic bodies, so nothing reveals which accounts exist.
//
// Lockout (LD1, ADM-AUTH-06): an attempt is COUNTED FIRST, atomically (`RESERVE_SQL`), then verified. Passwords count
// on `acct:<hash of email>`, codes on `code:<user id>`; a full sign-in deletes both. A per-IP failure counter
// (`ip:`) blocks an address after 100 failures an hour; a request from a blocked address writes nothing at all.
//
// Turnstile (M2.4b, ADM-AUTH-06): only /login, and only from the 4th failure of an hour on. The token (if any) is checked
// BEFORE the reservation; the reservation (`RESERVE_GATED_SQL`) counts a request without a verified token only while fewer
// than 3 failures stand. A refused request does not move the ACCOUNT counter, so a script without a token can never lock a
// staff account; it does count one failure for its own ADDRESS (`ip:`), so it cannot write access rows without end.
import { sValidator } from "@hono/standard-validator";
import {
  ATTEMPT_READ,
  accountKey,
  base32,
  CHALLENGE_TTL_MS,
  clearCookie,
  codeKey,
  DEFAULT_PARAMS,
  DEVICE_COOKIE,
  deviceCookie,
  deviceFor,
  FAIL_SQL,
  fakeSalt,
  formatRecoveryCode,
  IP_LOCK_AFTER,
  IP_LOCK_MS,
  IP_READ,
  IP_WINDOW_MS,
  inviteFinishRequest,
  inviteStartRequest,
  ipKey,
  isAttemptKey,
  isChallengeId,
  isRecoveryCode,
  issuedAtOf,
  LOCK_AFTER,
  LOCK_MS,
  loginRequest,
  newChallengeId,
  newRecoveryCodes,
  newSession,
  newTotpSecret,
  normaliseRecoveryCode,
  openTotpSecretRotating,
  passwordHmac,
  RESERVE_GATED_SQL,
  RESERVE_SQL,
  readChallenge,
  readCookie,
  recoveryCodeHash,
  recoveryRequest,
  saltRequest,
  sealTotpSecret,
  sessionCookie,
  signChallenge,
  stepUpActive,
  TURNSTILE_AFTER,
  tokenHash,
  totpKeysOf,
  totpRequest,
  totpUri,
  verifyChallenge,
  verifyPassword,
  verifyTotp,
  verifyTurnstile,
  WINDOW_MS,
} from "@techaust/auth";
import { uuidv7 } from "@techaust/core/ids";
import type { Role } from "@techaust/core/permissions";
import { accessStmt, auditStmt, type GuardSql } from "@techaust/db/log";
import { SIGNIN_PENDING_INSERT_SQL, signinPendingDoneSql } from "@techaust/db/signin-pending";
import { Hono } from "hono/tiny";
import { type Alert, alertStmt, lockoutAlert, queueAlerts } from "./alerts.ts";
import {
  type ApiError,
  type AppEnv,
  accessEntry,
  actor,
  BAD_REQUEST,
  type Ctx,
  err,
  logBatch,
  mutate,
  requestInfo,
  STEP_UP_REQUIRED,
} from "./context.ts";
import { STALE_VERSION } from "./http.ts";
import { passwordChangeRequest } from "./password-change.ts";
import { addressLimit } from "./rate-limit.ts";

type UserRow = {
  id: string;
  email: string;
  name: string;
  role: Role;
  status: string;
  totp_secret_enc: string | null;
  totp_last_step: number | null;
  /** M7.5 (L34): read with the code step, so a right code on a spent challenge is told apart (`challenge_used`). */
  last_login_at: number | null;
};

const INVALID: ApiError = { code: "invalid_credentials", message: "Invalid email, password or code" };
const LOCKED: ApiError = { code: "locked", message: "Too many attempts. Try again in 15 minutes." };
/** 401 with its own code: the SPA shows the widget and sends the same client hash again with a token. */
export const TURNSTILE_REQUIRED: ApiError = {
  code: "turnstile_required",
  message: "Verification required",
};
/**
 * M7.5 (L9, M1.5 L3): the authenticator step of an invite outlived its 10-minute window (a genuine, expired enrolment challenge): the screen goes back to
 * step 1, where the name and password start a new window. Staff line drafted under the lead's delegation (run file, B1 report: for the lead).
 */
export const ENROLMENT_EXPIRED: ApiError = {
  code: "enrolment_expired",
  message:
    "Setting up took more than 10 minutes, so it has stopped. Enter your name and password again to start over.",
};
/**
 * M7.5 (L34, the early check's F3): a right code on a challenge a finished sign-in has already spent (another tab signed in first). Uncounted: the code proves
 * the person, so they are never locked out by their own second tab. The SPA goes back to the password step and shows this line (approved by the lead under the
 * owner's delegation, run file "Lead's triage of the early check").
 */
export const CHALLENGE_USED: ApiError = {
  code: "challenge_used",
  message: "This sign-in has already been used. Enter your password again.",
};
const INVITE_INVALID: ApiError = {
  code: "invite_invalid",
  message: "This invite link is invalid or has expired",
};

export const json = <S extends Parameters<typeof sValidator>[1]>(schema: S) =>
  sValidator("json", schema, (result, c) => (result.success ? undefined : err(c as Ctx, BAD_REQUEST, 400)));

const now = () => Date.now();

/** The start-up dry run's made-up challenge id (22 characters, the shape of `newChallengeId`). */
export const WARM_CHALLENGE_ID = "warmupchallengeid00000";

// ---- lockout SQL --------------------------------------------------------------------------------------------

// FAIL_SQL, RESERVE_SQL and IP_READ moved to @techaust/auth in M1.6 (the portal reuses them); re-exported under the same names.
export { FAIL_SQL, IP_READ, RESERVE_SQL };

/** The reads of /login (?1 email), /totp and /recovery (?1 user id); tests EXPLAIN them. */
export const LOGIN_READ =
  "SELECT id, status, role, pw_salt, pw_hmac, totp_enabled_at FROM staff_users WHERE email = ?1";
export const TOTP_READ =
  "SELECT id, email, name, role, totp_secret_enc, totp_last_step, last_login_at FROM staff_users WHERE id = ?1 AND status = 'active'";
export const RECOVERY_USER_READ =
  "SELECT id, email, name, role, last_login_at FROM staff_users WHERE id = ?1 AND status = 'active'";
/** M7.5 (L5): /invite/totp's read (?1 user id, ?2 invite hash, ?3 now), in the counter's batch: the member being enrolled with the live invite's role. */
export const INVITE_TOTP_READ =
  "SELECT u.id, u.email, u.name, i.role AS role, u.totp_secret_enc, u.totp_last_step FROM staff_users u JOIN staff_invites i ON i.token_hash = ?2 AND i.email = u.email AND i.used_at IS NULL AND i.expires_at > ?3 WHERE u.id = ?1 AND u.status = 'invited'";
export const RECOVERY_CODE_READ =
  "SELECT 1 AS ok FROM staff_recovery_codes WHERE user_id = ?1 AND code_hash = ?2 AND used_at IS NULL";

type Counted = { failures: number; locked_until: number | null };

/**
 * M7.5 (L34): gives back the code counter's reservation of THIS request (a right code on a spent challenge), by compare-and-set on exactly what the
 * reservation left (`?2` its failures, `?3` its lock), so a concurrent attempt's count is never taken back. The reservation's own lock (it reached `LOCK_AFTER`)
 * is lifted (`?4` = 1). A reservation that started the row or its window (`failures` 1) deletes it instead: `CODE_RELEASE_FIRST_SQL` (`?4` its window start).
 */
export const CODE_RELEASE_SQL =
  "UPDATE auth_attempts SET failures = failures - 1, locked_until = CASE WHEN ?4 = 1 THEN NULL ELSE locked_until END WHERE key = ?1 AND failures = ?2 AND locked_until IS ?3";
export const CODE_RELEASE_FIRST_SQL =
  "DELETE FROM auth_attempts WHERE key = ?1 AND failures = ?2 AND locked_until IS ?3 AND window_start = ?4";

const releaseStmt = (db: D1Database, key: string, reserved: Counted, t: number) =>
  reserved.failures <= 1
    ? db.prepare(CODE_RELEASE_FIRST_SQL).bind(key, reserved.failures, reserved.locked_until, t)
    : db
        .prepare(CODE_RELEASE_SQL)
        .bind(key, reserved.failures, reserved.locked_until, reserved.failures >= LOCK_AFTER ? 1 : 0);

/**
 * M7.5 (L45): a right code on a spent challenge proves the member was there, so that challenge's unfinished sign-in marker (`staff_signin_pending`, keyed by
 * its `jti`, 0075) goes too, or the hourly scan would email "unfinished sign-in" for the second tab. Only the row of THIS challenge for THIS member.
 */
export const SIGNIN_PENDING_SPENT_SQL = "DELETE FROM staff_signin_pending WHERE id = ?1 AND user_id = ?2";

/**
 * M7.5 (L34): the answer to a right code on a spent challenge: 401 `challenge_used`, the code counter's reservation given back and the address not counted,
 * in the one call that writes the access row. No session, no alert. L45: the challenge's sign-in marker is deleted in the same call.
 */
async function challengeUsed(
  c: Ctx,
  key: string,
  t: number,
  reserved: Counted,
  pending: { jti: unknown; userId: string },
) {
  const db = c.env.DB;
  await logBatch(c, 401, [
    releaseStmt(db, key, reserved, t),
    ...(isChallengeId(pending.jti)
      ? [db.prepare(SIGNIN_PENDING_SPENT_SQL).bind(pending.jti, pending.userId)]
      : []),
  ]);
  return err(c, CHALLENGE_USED, 401);
}

/** M7.5 (L4, L34): a sign-in finished since the challenge was issued has spent it (`last_login_at` is moved to at least the finishing challenge's `iat`). */
const spent = (lastLoginAt: number | null | undefined, iat: number) =>
  typeof lastLoginAt === "number" && lastLoginAt >= iat;

/**
 * The first call of /login, /totp and /recovery: [ip lock read, reservation, ...reads] in one batch. When the
 * address is blocked the reservation is skipped by its own SQL, so nothing was written.
 */
async function attempt(c: Ctx, key: string, reads: D1PreparedStatement[], gate?: { verified: boolean }) {
  const db = c.env.DB;
  const t = now();
  const ipk = c.var.ip ? await ipKey(c.env.SALT_PEPPER, c.var.ip) : null;
  // With a `gate` (the password counter, M2.4b) the batch also reads the counter BEFORE the reservation, so a refusal can
  // be told apart: a lock in force (429) or a missing Turnstile token (401). Nothing is written in either case.
  const guard = gate
    ? [
        db.prepare(ATTEMPT_READ).bind(key),
        db
          .prepare(RESERVE_GATED_SQL)
          .bind(key, t, WINDOW_MS, LOCK_AFTER, LOCK_MS, ipk, gate.verified ? 1 : 0, TURNSTILE_AFTER),
      ]
    : [db.prepare(RESERVE_SQL).bind(key, t, WINDOW_MS, LOCK_AFTER, LOCK_MS, ipk)];
  const results = await db.batch([db.prepare(IP_READ).bind(ipk), ...guard, ...reads]);
  const ip = results[0]?.results[0] as { locked_until: number | null } | undefined;
  const before = gate ? (results[1]?.results[0] as { locked_until: number | null } | undefined) : undefined;
  const first = gate ? 3 : 2;
  return {
    t,
    ipk,
    ipLocked: !!ip?.locked_until && ip.locked_until > t,
    /** The account counter's lock was in force before this request (only with a `gate`). */
    accountLocked: !!before?.locked_until && before.locked_until > t,
    /** S-M2: when that lock ends (only with a `gate`), for the answer's `retryAfterS`. */
    lockedUntil: before?.locked_until ?? null,
    reserved: results[first - 1]?.results[0] as Counted | undefined,
    reads: results.slice(first).map((r) => r.results[0]),
  };
}

/** Failed attempt: the address's failure count (+ any alert) and the access row, in one call; then the generic 401. */
type Attempt = { ipk: string | null; t: number; ipLocked: boolean };

/** The address's failure count, as a statement for the caller's single log batch (none without an address). */
const ipFail = (c: Ctx, a: Pick<Attempt, "ipk" | "t">) =>
  a.ipk ? [c.env.DB.prepare(FAIL_SQL).bind(a.ipk, a.t, IP_WINDOW_MS, IP_LOCK_AFTER, IP_LOCK_MS)] : [];

async function refuse(c: Ctx, a: Pick<Attempt, "ipk" | "t">, alerts: Alert[] = []) {
  await logBatch(c, 401, [...ipFail(c, a), ...alerts.map((x) => x.stmt)]);
  queueAlerts(
    c,
    alerts.map((x) => x.id),
  );
  return err(c, INVALID, 401);
}

/**
 * A password attempt that needs Turnstile and has no verified token. Answered the same for every email (the counter is
 * keyed by a hash, so unknown emails behave exactly like real ones). The account counter does not move; the caller's
 * address counts one failure, in the same single call that writes the access row (as for a locked account), so a script
 * without tokens ends up blocked. The request carried a token or not: a bad one is no different from none.
 */
async function turnstileRequired(c: Ctx, a: Pick<Attempt, "ipk" | "t">) {
  await logBatch(c, 401, ipFail(c, a));
  return err(c, TURNSTILE_REQUIRED, 401);
}

/**
 * The 429. From a blocked address nothing at all is written. For a locked account the attempt still counts as a
 * failure for the address (so hammering a locked account can't go on writing access rows for ever), in the same
 * single call that writes the access row.
 */
async function locked(c: Ctx, a: Attempt) {
  if (a.ipLocked) c.set("accessDone", true);
  else await logBatch(c, 429, ipFail(c, a));
  return err(c, LOCKED, 429);
}

// ---- sessions -----------------------------------------------------------------------------------------------

export type SessionStart = {
  user: { id: string; role: Role };
  /** Runs first; the session exists only if it changed one row (the TOTP replay guard, the recovery code's use). */
  guard: D1PreparedStatement;
  via: "totp" | "recovery" | "invite";
  /** Lockout counters a full sign-in deletes. */
  clear?: string[];
  /** M7.2 (Q3 A): the finished challenge's id; its `staff_signin_pending` row is deleted in the same batch, once the session row exists. */
  pendingId?: string | undefined;
  /**
   * M7.5 (L33, the early check's F2): the finishing challenge's `iat`. A recovery sign-in sets `last_login_at = max(now, iat)`, so a clock behind the one that
   * issued the challenge can't leave it usable again.
   */
  iat?: number | undefined;
  /**
   * M7.5 (L23): a key rotation is in progress and only `TOTP_ENC_KEY_PREVIOUS` opened the member's secret: `sealed` is the same secret under the current key,
   * stored in the same batch once the session row exists, and only while the row still holds `was` (so a concurrent change is never overwritten).
   */
  reseal?: { sealed: string; was: string } | undefined;
};

/**
 * Creates the session in ONE batch of about eight statements. Everything after the session insert is guarded on
 * the session row existing, so a lost race (a replayed code, a recovery code used twice) writes nothing but is
 * visible as `null`. Also in the batch: the `auth.login` audit row, the known-device bookkeeping and its alert
 * (not at enrolment), the 2FA-change alert (recovery code used), the lockout rows' deletion and the access row.
 */
export async function startSession(c: Ctx, o: SessionStart) {
  const db = c.env.DB;
  const t = now();
  const s = await newSession(t);
  const device = await deviceFor(readCookie(c.req.header("Cookie"), DEVICE_COOKIE));
  const uid = o.user.id;
  const live = (at: number) => `EXISTS (SELECT 1 FROM staff_sessions WHERE id = ?${at})`;
  const info = requestInfo(c);
  // Alerts ride in the same batch; the ones whose statement changed a row go to the email queue afterwards.
  const alerts: { at: number; id: string }[] = [];
  const addAlert = (a: Alert) => {
    alerts.push({ at: stmts.length, id: a.id });
    stmts.push(a.stmt);
  };
  const stmts: D1PreparedStatement[] = [
    o.guard,
    db
      .prepare(
        "INSERT INTO staff_sessions (id, user_id, last_seen_at, idle_expires_at, abs_expires_at, ip, user_agent) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7 WHERE changes() = 1",
      )
      .bind(s.id, uid, s.lastSeenAt, s.idleExpiresAt, s.absExpiresAt, info.ip, info.ua),
    auditStmt(
      db,
      {
        ...info,
        actorId: uid,
        role: o.user.role,
        action: "auth.login",
        entityType: "staff_user",
        entityId: uid,
        summary: { via: o.via },
      },
      s.id,
    ),
  ];
  if (o.via === "recovery") {
    stmts.push(
      db
        .prepare(
          `UPDATE staff_users SET last_login_at = MAX(?2, ?4), updated_at = ?2 WHERE id = ?1 AND ${live(3)}`,
        )
        .bind(uid, t, s.id, o.iat ?? t),
    );
    addAlert(
      alertStmt(
        c,
        "alert.2fa_change",
        { userId: uid, role: o.user.role, change: "recovery_code_used" },
        s.id,
      ),
    );
  }
  if (o.via !== "invite") {
    // A new device raises an alert; this runs BEFORE the device row is stored, so a known device is skipped.
    addAlert(
      alertStmt(
        c,
        "alert.new_device",
        { userId: uid, role: o.user.role },
        {
          sql: (at) =>
            `${live(at)} AND NOT EXISTS (SELECT 1 FROM staff_known_devices WHERE user_id = ?${at + 1} AND device_hash = ?${at + 2})`,
          params: [s.id, uid, device.hash],
        },
      ),
    );
  }
  stmts.push(
    db
      .prepare(
        `INSERT INTO staff_known_devices (user_id, device_hash, user_agent) SELECT ?1, ?2, ?3 WHERE EXISTS (SELECT 1 FROM staff_sessions WHERE id = ?4) ON CONFLICT(user_id, device_hash) DO NOTHING`,
      )
      .bind(uid, device.hash, info.ua, s.id),
  );
  if (o.clear?.length) {
    stmts.push(
      db
        .prepare(
          `DELETE FROM auth_attempts WHERE key IN (${o.clear.map((_, i) => `?${i + 1}`).join(", ")}) AND ${live(o.clear.length + 1)}`,
        )
        .bind(...o.clear, s.id),
    );
  }
  if (o.pendingId) stmts.push(db.prepare(signinPendingDoneSql(3)).bind(o.pendingId, uid, s.id));
  if (o.reseal)
    stmts.push(resealStmt(db, uid, o.reseal, `EXISTS (SELECT 1 FROM staff_sessions WHERE id = ?4)`, s.id));
  stmts.push(accessStmt(db, accessEntry(c, 200, uid), s.id));
  const results = await db.batch(stmts);
  if (results[1]?.meta.changes !== 1) return null;
  c.set("accessDone", true);
  c.header("Set-Cookie", sessionCookie(s.token, Math.floor((s.absExpiresAt - t) / 1000)), { append: true });
  c.header("Set-Cookie", deviceCookie(device.token), { append: true });
  // A new device means the guarded insert ran (a new browser, never the enrolment); a 2FA alert means the recovery code
  // was used. Only an alert whose row exists is queued.
  queueAlerts(
    c,
    alerts.filter((x) => results[x.at]?.meta.changes === 1).map((x) => x.id),
  );
  return s;
}

/**
 * M7.5 (L23): stores a secret re-sealed under the current `TOTP_ENC_KEY`, only while the row still holds the seal that was opened (`was`) and `guardSql` (on
 * ?4) holds; shared by sign-in (the session row exists) and step-up (the audit row exists).
 */
export function resealStmt(
  db: D1Database,
  userId: string,
  reseal: { sealed: string; was: string },
  guardSql: string,
  guardParam: string,
) {
  return db
    .prepare(
      `UPDATE staff_users SET totp_secret_enc = ?1 WHERE id = ?2 AND totp_secret_enc = ?3 AND ${guardSql}`,
    )
    .bind(reseal.sealed, userId, reseal.was, guardParam);
}

const inviteSalt = async (saltPepper: string, hash: string) => fakeSalt(saltPepper, `invite:${hash}`);

async function liveInvite(db: D1Database, token: string) {
  const hash = await tokenHash(token);
  const invite = await db
    .prepare(
      "SELECT token_hash, email, role FROM staff_invites WHERE token_hash = ?1 AND used_at IS NULL AND expires_at > ?2",
    )
    .bind(hash, now())
    .first<{ token_hash: string; email: string; role: string }>();
  return invite;
}

/**
 * The guard of an enrolment's recovery codes: the member is active since `t`, AND (M7.5 L9, M1.5 L1) `changes() = 1`, which ties the codes to THIS request's
 * activation, the statement just before them in the batch: two enrolments in the same millisecond can't both pass `totp_enabled_at = t`, so a member never
 * gets 20 codes.
 */
export const enrolCodesGuard = (userId: string, t: number): GuardSql => ({
  sql: (at) =>
    `changes() = 1 AND EXISTS (SELECT 1 FROM staff_users WHERE id = ?${at} AND status = 'active' AND totp_enabled_at = ?${at + 1})`,
  params: [userId, t],
});

/** Ten recovery-code rows in one statement (30 bound values; D1 allows 100), only if `guardSql` holds. */
export function insertRecoveryCodes(db: D1Database, userId: string, hashes: string[], guard: GuardSql) {
  const values = hashes.map((_, i) => `(?${i * 3 + 1}, ?${i * 3 + 2}, ?${i * 3 + 3})`).join(", ");
  return db
    .prepare(
      `INSERT INTO staff_recovery_codes (id, user_id, code_hash) SELECT column1, column2, column3 FROM (VALUES ${values}) WHERE ${guard.sql(hashes.length * 3 + 1)}`,
    )
    .bind(...hashes.flatMap((h) => [uuidv7(), userId, h]), ...guard.params);
}

// ---- S-M2: a member changes their own password (Your account › Password) ---------------------------------------------------------------------------

/** The member's stored salt and parameters (the browser hashes the current password, and the new one for the same-password check, with them). */
export const PASSWORD_PARAMS_READ = "SELECT status, pw_salt, pw_params FROM staff_users WHERE id = ?1";
/** What the change reads, in the attempt's batch: the member's state and stored password. */
export const PASSWORD_CHANGE_READ =
  "SELECT status, pw_salt, pw_hmac, pw_params FROM staff_users WHERE id = ?1";
/**
 * The change itself: only an active member, only while the stored password is still the one checked (a raced second change writes nothing: 409
 * `stale_version`), and only while this session holds a step-up (every condition in SQL, as well as in the route).
 */
export const PASSWORD_CHANGE_SQL = `UPDATE staff_users SET pw_salt = ?2, pw_hmac = ?3, pw_params = ?4, updated_at = ?5
   WHERE id = ?1 AND status = 'active' AND pw_hmac = ?6
     AND EXISTS (SELECT 1 FROM staff_sessions WHERE id = ?7 AND user_id = ?1 AND revoked_at IS NULL AND step_up_until > ?5)`;

/** 07-ZW S25, S24, S28 by code (the SPA words them; these are the server's own short lines). */
export const CURRENT_PASSWORD_WRONG: ApiError = {
  code: "current_password_wrong",
  message: "That isn't your current password.",
};
export const SAME_PASSWORD: ApiError = {
  code: "same_password",
  message: "Choose a password that's different from your current one.",
};
export const PASSWORD_NOT_SET: ApiError = {
  code: "password_not_set",
  message: "Your password can't be changed until the owner finishes resetting your account.",
};

export const auth = new Hono<AppEnv>()
  // M7.5 (C2, L5): the per-address Rate Limiting of /salt, /login, /totp, /recovery and the three /invite routes, before the body is read, Turnstile or any
  // D1 statement (rate-limit.ts; this router is the front's only).
  .use(addressLimit)
  // 1. Salt for an email (a deterministic fake one when there's no usable account). A lookup, not an attempt.
  .post("/salt", json(saltRequest), async (c) => {
    const { email } = c.req.valid("json");
    const user = await c.env.DB.prepare("SELECT status, pw_salt, pw_params FROM staff_users WHERE email = ?1")
      .bind(email)
      .first<{ status: string; pw_salt: string | null; pw_params: string | null }>();
    const real = user?.status === "active" && user.pw_salt;
    return c.json({
      salt: real ? user.pw_salt : await fakeSalt(c.env.SALT_PEPPER, email),
      params: real && user.pw_params ? JSON.parse(user.pw_params) : DEFAULT_PARAMS,
    });
  })

  // S-M2: the member's stored salt and parameters, signed in only (never the public /salt).
  .get("/password", async (c) => {
    const u = actor(c);
    const row = await c.env.DB.prepare(PASSWORD_PARAMS_READ)
      .bind(u.id)
      .first<{ status: string; pw_salt: string | null; pw_params: string | null }>();
    if (row?.status !== "active" || !row.pw_salt) return err(c, PASSWORD_NOT_SET, 409);
    // `newParams`: the parameters the new password is hashed with (stored as DEFAULT_PARAMS), so the browser never keeps a copy of the defaults
    return c.json({
      salt: row.pw_salt,
      params: row.pw_params ? JSON.parse(row.pw_params) : DEFAULT_PARAMS,
      newParams: DEFAULT_PARAMS,
    });
  })

  /**
   * S-M2: change one's own password. The order: CSRF, the guard (the per-session limit, then the session), the address limit (`RL_SIGNIN`, this router's middleware), the body's shape,
   * the step-up; then the sign-in's own account counter under the member's `acct:` key (a wrong current password counts towards the same lock as a wrong
   * sign-in password; a lock answers as sign-in's, with `retryAfterS`), the current password, the same-password check (the new password under the stored
   * salt), and ONE batch: the new password, the audit row, the 2FA-change alert, every other session of the member ended and the counter cleared. This
   * session stays, with its step-up. A wrong current password is 400, never 401 (the SPA would sign the member out).
   */
  .post("/password", json(passwordChangeRequest), async (c) => {
    const f = c.req.valid("json");
    const u = actor(c);
    const db = c.env.DB;
    if (!stepUpActive(u.stepUpUntil, now())) return err(c, STEP_UP_REQUIRED, 403);
    const key = await accountKey(c.env.SALT_PEPPER, u.email);
    // `verified: true`: the counter's lock is read before the reservation (for `retryAfterS`); Turnstile never applies here (signed in, step-up).
    const a = await attempt(c, key, [db.prepare(PASSWORD_CHANGE_READ).bind(u.id)], { verified: true });
    if (a.ipLocked) return locked(c, a);
    if (!a.reserved) {
      await logBatch(c, 429, ipFail(c, a));
      const retryAfterS = a.lockedUntil ? Math.max(1, Math.ceil((a.lockedUntil - a.t) / 1000)) : undefined;
      return err(c, LOCKED, 429, retryAfterS ? { retryAfterS } : undefined);
    }
    const row = a.reads[0] as
      | { status: string; pw_salt: string | null; pw_hmac: string | null; pw_params: string | null }
      | undefined;
    if (row?.status !== "active" || !row.pw_salt || !row.pw_hmac) {
      await logBatch(c, 409, [releaseStmt(db, key, a.reserved, a.t)]);
      return err(c, PASSWORD_NOT_SET, 409);
    }
    if (!(await verifyPassword(c.env.PASSWORD_PEPPER, row.pw_salt, f.currentHash, row.pw_hmac))) {
      // Counted (the reservation stands); the tenth starts the lock and its alert, as at sign-in.
      const alerts = a.reserved.failures >= LOCK_AFTER ? [lockoutAlert(c, u.id, u.role)] : [];
      await logBatch(c, 400, [...ipFail(c, a), ...alerts.map((x) => x.stmt)]);
      queueAlerts(
        c,
        alerts.map((x) => x.id),
      );
      return err(c, CURRENT_PASSWORD_WRONG, 400);
    }
    // The current password was right: this was no failed guess, so the reservation is given back whatever follows.
    if (await verifyPassword(c.env.PASSWORD_PEPPER, row.pw_salt, f.newHashCurrentSalt, row.pw_hmac)) {
      await logBatch(c, 400, [releaseStmt(db, key, a.reserved, a.t)]);
      return err(c, SAME_PASSWORD, 400);
    }
    const t = Math.max(now(), a.t);
    const hmac = await passwordHmac(c.env.PASSWORD_PEPPER, f.newSalt, f.newHash);
    let alertId: string | undefined;
    const done = await mutate(c, {
      main: db
        .prepare(PASSWORD_CHANGE_SQL)
        .bind(u.id, f.newSalt, hmac, JSON.stringify(DEFAULT_PARAMS), t, row.pw_hmac, u.sessionId),
      action: "auth.password_change",
      entityType: "staff_user",
      entityId: u.id,
      side: (g, auditId) => {
        const alert = alertStmt(
          c,
          "alert.2fa_change",
          { userId: u.id, role: u.role, change: "password_changed" },
          { auditId },
        );
        alertId = alert.id;
        return [
          alert.stmt,
          db
            .prepare(
              `UPDATE staff_sessions SET revoked_at = ?1 WHERE user_id = ?2 AND id <> ?3 AND revoked_at IS NULL AND ${g.sql(4)}`,
            )
            .bind(t, u.id, u.sessionId, ...g.params),
          db.prepare(`DELETE FROM auth_attempts WHERE key = ?1 AND ${g.sql(2)}`).bind(key, ...g.params),
        ];
      },
    });
    if (!done) {
      await logBatch(c, 409, [releaseStmt(db, key, a.reserved, a.t)]);
      return err(c, STALE_VERSION, 409);
    }
    if (alertId) queueAlerts(c, [alertId]);
    return c.json({ ok: true });
  })

  // 2. Client hash → a short-lived challenge for the code step (no session yet). One batch: the address's lock,
  //    the reservation (counts the attempt), the user.
  .post("/login", json(loginRequest), async (c) => {
    const { email, clientHash, turnstile } = c.req.valid("json");
    const key = await accountKey(c.env.SALT_PEPPER, email);
    const db = c.env.DB;
    // Checked BEFORE any counter moves. A normal sign-in carries no token and makes no siteverify call.
    const verified = turnstile
      ? await verifyTurnstile({
          secret: c.env.TURNSTILE_SECRET,
          token: turnstile,
          remoteip: c.var.ip ?? "",
          action: "admin_login",
          hostnames: c.env.TURNSTILE_HOSTNAMES,
          // the generated Env type comes from the staging config, so the literal is widened before the comparison
          local: (c.env.ENVIRONMENT as string) === "local",
        })
      : false;
    const a = await attempt(c, key, [db.prepare(LOGIN_READ).bind(email)], { verified });
    if (a.ipLocked) return locked(c, a);
    // Nothing reserved: the account is locked (429) or this attempt needs a verified token (401). Nothing was counted.
    if (!a.reserved) return a.accountLocked ? locked(c, a) : turnstileRequired(c, a);
    const row = a.reads[0] as
      | {
          id: string;
          status: string;
          role: Role;
          pw_salt: string | null;
          pw_hmac: string | null;
          totp_enabled_at: number | null;
        }
      | undefined;
    const usable = !!row && row.status === "active" && row.totp_enabled_at !== null;
    const salt = usable && row.pw_salt ? row.pw_salt : await fakeSalt(c.env.SALT_PEPPER, email);
    const ok = await verifyPassword(c.env.PASSWORD_PEPPER, salt, clientHash, usable ? row.pw_hmac : null);
    // A lock that started with THIS (failed) attempt on a real account raises an alert (unknown emails get none).
    // A correct password on the 10th attempt raises no alert; the reserved lock stays until a full sign-in clears it.
    if (!ok || !row) {
      const alerts = row && a.reserved.failures >= LOCK_AFTER ? [lockoutAlert(c, row.id, row.role)] : [];
      return refuse(c, a, alerts);
    }
    // M7.2 (Q3 A): the unfinished sign-in marker, keyed by this challenge's own id, written ONLY here (the password was right). One awaited statement, never
    // `waitUntil`, riding in the same D1 call as this request's access row (so the route keeps its 2 calls, NFR-2). A failed write is logged (no value in
    // the line), the access row is left to the middleware, and the sign-in still goes on: the marker drives a courtesy email, never a gate.
    // The start-up dry run draws no random value (global scope refuses one, and the access row's id is random): a fixed made-up id and no write at all.
    const jti = c.var.warm ? WARM_CHALLENGE_ID : newChallengeId();
    const issuedAt = now();
    if (!c.var.warm)
      try {
        await logBatch(c, 200, [db.prepare(SIGNIN_PENDING_INSERT_SQL).bind(jti, row.id, issuedAt)]);
      } catch (e) {
        c.set("accessDone", false);
        console.log(
          JSON.stringify({
            ev: "signin.pending_write_failed",
            error: e instanceof Error ? e.name : "unknown",
          }),
        );
      }
    const challenge = await signChallenge(c.env.SESSION_HMAC_KEY, {
      purpose: "login_totp",
      sub: row.id,
      exp: issuedAt + CHALLENGE_TTL_MS,
      // M7.5 (L4): single use. The code step's batch is guarded on `last_login_at < iat`, and a finished sign-in moves it past.
      iat: issuedAt,
      ak: key,
      jti,
    });
    return c.json({ next: "totp", challenge });
  })

  // 3. Authenticator code → session cookie. The code counter is reserved first; the check is the replay guard.
  .post("/totp", json(totpRequest), async (c) => {
    const { challenge, code } = c.req.valid("json");
    const claim = await verifyChallenge(c.env.SESSION_HMAC_KEY, challenge, "login_totp", now());
    // The password counter's key comes from the signed challenge (set at login), so no second read is needed.
    if (!claim || !isAttemptKey(claim.ak)) return err(c, INVALID, 401);
    const db = c.env.DB;
    const key = codeKey(claim.sub);
    const a = await attempt(c, key, [db.prepare(TOTP_READ).bind(claim.sub)]);
    if (a.ipLocked) return locked(c, a);
    if (!a.reserved) return locked(c, a);
    const user = a.reads[0] as UserRow | undefined;
    const alerts = user && a.reserved.failures >= LOCK_AFTER ? [lockoutAlert(c, user.id, user.role)] : [];
    if (!user?.totp_secret_enc) return refuse(c, a, alerts);
    // M7.5 (L23): the current key, then TOTP_ENC_KEY_PREVIOUS during a rotation; a secret no key opens is refused like a wrong code (fail-closed).
    const opened = await openTotpSecretRotating(totpKeysOf(c.env), user.id, user.totp_secret_enc);
    if (!opened) return refuse(c, a, alerts);
    const result = verifyTotp(opened.secret, code, a.t, user.totp_last_step);
    if (!result.ok) return refuse(c, a, alerts);
    const iat = issuedAtOf(claim, CHALLENGE_TTL_MS);
    // M7.5 (L34): a right code on a spent challenge (another tab signed in first) is not a failure: uncounted, 401 `challenge_used`.
    if (spent(user.last_login_at, iat))
      return challengeUsed(c, key, a.t, a.reserved, { jti: claim.jti, userId: user.id });
    const session = await startSession(c, {
      user,
      // M7.5 (L4): the challenge is single use: a sign-in finished since it was issued moved `last_login_at` past its `iat`.
      // L33: and this one moves it to at least its own `iat` (`MAX(now, iat)`), so a server clock behind the issuer's can't leave it usable.
      guard: db
        .prepare(
          "UPDATE staff_users SET totp_last_step = ?2, last_login_at = MAX(?3, ?4), updated_at = ?3 WHERE id = ?1 AND status = 'active' AND (totp_last_step IS NULL OR totp_last_step < ?2) AND (last_login_at IS NULL OR last_login_at < ?4)",
        )
        .bind(user.id, result.step, now(), iat),
      via: "totp",
      clear: [claim.ak, key],
      pendingId: isChallengeId(claim.jti) ? claim.jti : undefined,
      reseal: opened.reseal ? { sealed: opened.reseal, was: user.totp_secret_enc } : undefined,
    });
    if (!session) return refuse(c, a, alerts);
    return c.json({ ok: true, user: { name: user.name, email: user.email, role: user.role } });
  })

  // 3b. A recovery code instead of the authenticator code [ADM-AUTH-04]: same challenge, same counter, single use.
  .post("/recovery", json(recoveryRequest), async (c) => {
    const { challenge, code } = c.req.valid("json");
    const claim = await verifyChallenge(c.env.SESSION_HMAC_KEY, challenge, "login_totp", now());
    if (!claim || !isAttemptKey(claim.ak)) return err(c, INVALID, 401);
    const db = c.env.DB;
    const key = codeKey(claim.sub);
    const hash = await recoveryCodeHash(code);
    const a = await attempt(c, key, [
      db.prepare(RECOVERY_USER_READ).bind(claim.sub),
      db.prepare(RECOVERY_CODE_READ).bind(claim.sub, hash),
    ]);
    if (a.ipLocked) return locked(c, a);
    if (!a.reserved) return locked(c, a);
    const user = a.reads[0] as Pick<UserRow, "id" | "email" | "name" | "role" | "last_login_at"> | undefined;
    const alerts = user && a.reserved.failures >= LOCK_AFTER ? [lockoutAlert(c, user.id, user.role)] : [];
    const matches = !!a.reads[1] && isRecoveryCode(normaliseRecoveryCode(code));
    if (!user || !matches) return refuse(c, a, alerts);
    const iat = issuedAtOf(claim, CHALLENGE_TTL_MS);
    // M7.5 (L34): a right recovery code on a spent challenge: uncounted, 401 `challenge_used`, and the code is not spent.
    if (spent(user.last_login_at, iat))
      return challengeUsed(c, key, a.t, a.reserved, { jti: claim.jti, userId: user.id });
    const session = await startSession(c, {
      user,
      // The code's single use IS the guard: of two requests with the same code only one changes a row.
      // M7.5 (L4): and the challenge is single use (a sign-in finished since it was issued moved `last_login_at` past its `iat`).
      guard: db
        .prepare(
          "UPDATE staff_recovery_codes SET used_at = ?3 WHERE user_id = ?1 AND code_hash = ?2 AND used_at IS NULL AND EXISTS (SELECT 1 FROM staff_users WHERE id = ?1 AND (last_login_at IS NULL OR last_login_at < ?4))",
        )
        .bind(user.id, hash, now(), iat),
      via: "recovery",
      // L33: the session batch sets `last_login_at = MAX(now, iat)`.
      iat,
      clear: [claim.ak, key],
      pendingId: isChallengeId(claim.jti) ? claim.jti : undefined,
    });
    if (!session) return refuse(c, a, alerts);
    return c.json({ ok: true, user: { name: user.name, email: user.email, role: user.role } });
  })

  // Sign out (public: it works with whatever cookie it gets, and always clears it).
  .post("/logout", async (c) => {
    const token = readCookie(c.req.header("Cookie"));
    if (token) {
      const t = now();
      const id = await tokenHash(token);
      const db = c.env.DB;
      const info = requestInfo(c);
      await db.batch([
        db
          .prepare("UPDATE staff_sessions SET revoked_at = ?2 WHERE id = ?1 AND revoked_at IS NULL")
          .bind(id, t),
        db
          .prepare(
            "INSERT INTO audit_log (id, actor_type, actor_id, role, action, entity_type, entity_id, ip, user_agent, request_id) SELECT ?1, 'staff', s.user_id, u.role, 'auth.logout', 'staff_user', s.user_id, ?2, ?3, ?4 FROM staff_sessions s JOIN staff_users u ON u.id = s.user_id WHERE s.id = ?5 AND s.revoked_at = ?6",
          )
          .bind(uuidv7(), info.ip, info.ua, info.requestId, id, t),
      ]);
    }
    c.header("Set-Cookie", clearCookie(), { append: true });
    return c.json({ ok: true });
  })

  // Invite acceptance [ADM-AUTH-07]: start → name + password → enrol TOTP → active + session + recovery codes.
  .post("/invite/start", json(inviteStartRequest), async (c) => {
    const invite = await liveInvite(c.env.DB, c.req.valid("json").token);
    if (!invite) return err(c, INVITE_INVALID, 400);
    return c.json({
      email: invite.email,
      salt: await inviteSalt(c.env.SALT_PEPPER, invite.token_hash),
      params: DEFAULT_PARAMS,
    });
  })

  .post("/invite/finish", json(inviteFinishRequest), async (c) => {
    const { token, clientHash, name } = c.req.valid("json");
    const db = c.env.DB;
    const invite = await liveInvite(db, token);
    if (!invite) return err(c, INVITE_INVALID, 400);
    const existing = await db
      .prepare("SELECT id, status FROM staff_users WHERE email = ?1")
      .bind(invite.email)
      .first<{ id: string; status: string }>();
    if (existing && existing.status !== "invited") return err(c, INVITE_INVALID, 400);
    const userId = existing?.id ?? uuidv7();
    const salt = await inviteSalt(c.env.SALT_PEPPER, invite.token_hash);
    const secret = newTotpSecret();
    await db
      .prepare(
        `INSERT INTO staff_users (id, email, name, role, status, pw_salt, pw_hmac, pw_params, totp_secret_enc)
         VALUES (?1, ?2, ?9, ?3, 'invited', ?4, ?5, ?6, ?7)
         ON CONFLICT(email) DO UPDATE SET name = ?9, role = ?3, pw_salt = ?4, pw_hmac = ?5, pw_params = ?6, totp_secret_enc = ?7, updated_at = ?8
         WHERE status = 'invited'`,
      )
      .bind(
        userId,
        invite.email,
        invite.role,
        salt,
        await passwordHmac(c.env.PASSWORD_PEPPER, salt, clientHash),
        JSON.stringify(DEFAULT_PARAMS),
        await sealTotpSecret(c.env.TOTP_ENC_KEY, userId, secret),
        now(),
        name,
      )
      .run();
    const challenge = await signChallenge(c.env.SESSION_HMAC_KEY, {
      purpose: "enrol_totp",
      sub: `${userId}|${invite.token_hash}`,
      exp: now() + CHALLENGE_TTL_MS * 2,
    });
    return c.json({ totpUri: totpUri(invite.email, secret), secret: base32(secret), challenge });
  })

  .post("/invite/totp", json(totpRequest), async (c) => {
    const { challenge, code } = c.req.valid("json");
    const read = await readChallenge(c.env.SESSION_HMAC_KEY, challenge, "enrol_totp", now());
    // M7.5 (L9, M1.5 L3): a genuine challenge past its 10 minutes has its own answer, so the screen goes back to step 1.
    if (read === "expired") return err(c, ENROLMENT_EXPIRED, 401);
    const [userId, inviteHash] = read ? read.sub.split("|") : [];
    if (!userId || !inviteHash) return err(c, INVALID, 401);
    const db = c.env.DB;
    // M7.5 (A1 F5, L5): codes count on the member's `code:` counter, as /totp does: reserved FIRST, with the address's lock, in the read's batch.
    const key = codeKey(userId);
    // The member being enrolled, with the role of the invite that is still live for them (none live: refused).
    const a = await attempt(c, key, [db.prepare(INVITE_TOTP_READ).bind(userId, inviteHash, now())]);
    if (a.ipLocked || !a.reserved) return locked(c, a);
    const user = a.reads[0] as Omit<UserRow, "last_login_at"> | undefined;
    const alerts = user && a.reserved.failures >= LOCK_AFTER ? [lockoutAlert(c, user.id, user.role)] : [];
    if (!user?.totp_secret_enc) return refuse(c, a, alerts);
    const opened = await openTotpSecretRotating(totpKeysOf(c.env), user.id, user.totp_secret_enc);
    if (!opened) return refuse(c, a, alerts);
    const result = verifyTotp(opened.secret, code, a.t, user.totp_last_step);
    if (!result.ok) return refuse(c, a, alerts);
    const t = now();
    const codes = newRecoveryCodes();
    const active = enrolCodesGuard(user.id, t);
    // The invite is consumed FIRST, only if it is still live (not revoked, expired or replaced) and belongs to this
    // member; the member is activated, with the role of THAT invite, only if it was consumed (`changes()` right
    // after it); the recovery codes only if the member is active. A revoked invite therefore can't be completed.
    const [consumed, activated] = await db.batch([
      db
        .prepare(
          "UPDATE staff_invites SET used_at = ?1 WHERE token_hash = ?2 AND used_at IS NULL AND expires_at > ?1 AND email = (SELECT email FROM staff_users WHERE id = ?3 AND status = 'invited')",
        )
        .bind(t, inviteHash, user.id),
      db
        .prepare(
          "UPDATE staff_users SET status = 'active', role = (SELECT role FROM staff_invites WHERE token_hash = ?2), totp_enabled_at = ?1, updated_at = ?1 WHERE id = ?3 AND status = 'invited' AND changes() = 1",
        )
        .bind(t, inviteHash, user.id),
      insertRecoveryCodes(db, user.id, await Promise.all(codes.map((x) => recoveryCodeHash(x))), active),
    ]);
    if (consumed?.meta.changes !== 1 || activated?.meta.changes !== 1) return err(c, INVALID, 401);
    const session = await startSession(c, {
      user,
      guard: db
        .prepare(
          "UPDATE staff_users SET totp_last_step = ?2, last_login_at = ?3, updated_at = ?3 WHERE id = ?1 AND status = 'active' AND (totp_last_step IS NULL OR totp_last_step < ?2)",
        )
        .bind(user.id, result.step, now()),
      via: "invite",
      clear: [key],
      reseal: opened.reseal ? { sealed: opened.reseal, was: user.totp_secret_enc } : undefined,
    });
    if (!session) return err(c, INVALID, 401);
    return c.json({
      ok: true,
      user: { name: user.name, email: user.email, role: user.role },
      recoveryCodes: codes.map(formatRecoveryCode),
    });
  });
