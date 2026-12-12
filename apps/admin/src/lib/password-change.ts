// S-M2 (Your account › Password; Tier A staff auth): the browser's side of a password change, without React (the designer's screen calls these). The order of
// the checks, the three Argon2id runs that make the request's body (only client hashes leave the browser), and where each refusal is shown. Words: 07-ZW
// S19–S29; the new password's rules are the invite's (`lib/password-policy.ts`).
import { HASH_FAILED, HashFailure, NETWORK, type PasswordChangeBody, RequestError } from "../api.ts";
import { PASSWORD_COPY, SIGN_IN_EMPTY } from "./copy-zw.ts";
import { DOC_ERRORS } from "./doc-shared.ts";

export type PasswordForm = { current: string; next: string; confirm: string };
export type PasswordField = keyof PasswordForm;
export type PasswordErrors = Partial<Record<PasswordField, string>>;

/** The fields in the order the form shows them (the first invalid one takes the focus). */
export const PASSWORD_FIELDS: readonly PasswordField[] = ["current", "next", "confirm"];

/**
 * The browser's checks, in order: the current password typed, the new one's own rules (`nextProblem`: the first of `evaluatePassword`'s problems, worked out
 * by the screen: length, strength, the breach check; null when it passes), and the two new entries the same. "Not the current one" is the SERVER's
 * (`same_password`): the browser never compares the plain texts.
 */
export function passwordFormErrors(f: PasswordForm, nextProblem: string | null): PasswordErrors {
  const e: PasswordErrors = {};
  if (f.current === "") e.current = SIGN_IN_EMPTY.password;
  if (nextProblem) e.next = nextProblem;
  else if (f.confirm !== f.next) e.confirm = PASSWORD_COPY.mismatch;
  return e;
}

/** The first invalid field, in the form's order (null: none). */
export const firstInvalid = (e: PasswordErrors): PasswordField | null =>
  PASSWORD_FIELDS.find((k) => e[k]) ?? null;

type Params = { v: number; m: number; t: number; p: number };

/**
 * The request's body: the current password under the stored salt and parameters, the new one under the same (the server's same-password check) and the new
 * one under a new 16-byte salt with the parameters the server stores (`newParams`). `hash` is the Web Worker's Argon2id (`api.hashPassword`); `salt` makes
 * the new salt (`newPasswordSalt`). The plain texts go no further than `hash`.
 */
export async function passwordChangeBody(
  f: Pick<PasswordForm, "current" | "next">,
  stored: { salt: string; params: Params; newParams: Params },
  deps: { hash: (password: string, salt: string, params: Params) => Promise<string>; salt: () => string },
): Promise<PasswordChangeBody> {
  const newSalt = deps.salt();
  // admin-10 early check item 8: one Argon2id run (and one Web Worker, about 19 MiB) at a time, never three at once, so a low-memory phone isn't asked
  // for three Workers together. A hashing failure (`HashFailure`) reads as on the sign-in screen (`passwordRefusal`: 07-ZW S45).
  const currentHash = await deps.hash(f.current, stored.salt, stored.params);
  const newHashCurrentSalt = await deps.hash(f.next, stored.salt, stored.params);
  const newHash = await deps.hash(f.next, newSalt, stored.newParams);
  return { currentHash, newHashCurrentSalt, newSalt, newHash };
}

/** A new salt: 16 random bytes, base64url without padding (the server checks exactly that). */
export function newPasswordSalt(
  random: (b: Uint8Array<ArrayBuffer>) => Uint8Array = (b) => crypto.getRandomValues(b),
): string {
  const bytes = random(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

/** The lock's wait as the sign-in screen writes it ("15 minutes"), from the server's seconds. */
export const lockWait = (retryAfterS: number | undefined): string => {
  const minutes = Math.max(1, Math.ceil((retryAfterS ?? 15 * 60) / 60));
  return minutes === 1 ? "1 minute" : `${minutes} minutes`;
};

/**
 * Where a refusal is shown: on its field (a wrong current password, the same password), else as the form's line; null when nothing is to be said (the
 * step-up was cancelled: the form stays as it was). A wrong current password is 400 and never ends the session (no 401 path here).
 */
export function passwordRefusal(e: unknown): { field: PasswordField | null; text: string } | null {
  // A hashing failure: 07-ZW S45, as the sign-in and invite screens show it (`errorText`); anything else that isn't a request (the password dictionaries'
  // chunk didn't load): the network line.
  if (e instanceof HashFailure) return { field: null, text: HASH_FAILED };
  if (!(e instanceof RequestError)) return { field: null, text: NETWORK };
  switch (e.code) {
    case "step_up_cancelled":
      return null;
    case "current_password_wrong":
      return { field: "current", text: PASSWORD_COPY.wrongCurrent };
    case "same_password":
      return { field: "next", text: PASSWORD_COPY.same };
    case "locked": {
      const s = e.extra.details?.retryAfterS;
      return { field: null, text: PASSWORD_COPY.locked(lockWait(typeof s === "number" ? s : undefined)) };
    }
    case "password_not_set":
      return { field: null, text: PASSWORD_COPY.notSet };
    case "stale_version":
      // S29: the shared stale line, no new words
      return { field: null, text: DOC_ERRORS.stale_version };
    default:
      return { field: null, text: e.message };
  }
}
