// S-M2 (Your account › Password; Tier A staff auth): the body of POST /api/v1/auth/password. The browser runs Argon2id three times (the Web Worker, as at
// sign-in): the current password under the stored salt and parameters (`currentHash`), the new one under the same stored salt (`newHashCurrentSalt`, so the
// Worker can refuse a password that is the current one, 07-ZW S24, without ever seeing it) and the new one under a new 16-byte salt (`newSalt`, `newHash`),
// stored with DEFAULT_PARAMS. Only client hashes leave the browser.
import { fromB64url, isClientHash, SALT_BYTES } from "@techaust/auth";
import * as z from "zod/mini";

const clientHash = z.string().check(z.regex(/^[A-Za-z0-9_-]{43}$/), z.refine(isClientHash));

/** A salt as the browser makes it: base64url of exactly `SALT_BYTES` (16) random bytes. */
export const isSalt = (s: string): boolean => {
  if (!/^[A-Za-z0-9_-]{22}$/.test(s)) return false;
  try {
    return fromB64url(s).length === SALT_BYTES;
  } catch {
    return false;
  }
};

export const passwordChangeRequest = z.object({
  currentHash: clientHash,
  newHashCurrentSalt: clientHash,
  newSalt: z.string().check(z.refine(isSalt)),
  newHash: clientHash,
});
