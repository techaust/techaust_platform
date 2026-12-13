// Built-site tests read apps/web/dist. Locally they skip until the site is built; in CI, which builds before it tests
// (`pnpm build`, then `pnpm test`), a missing dist is an error, never a silent skip (code-10 finding 17).
import { existsSync } from "node:fs";

/** True when `file` (a path in apps/web/dist) exists; throws in CI when it doesn't. */
export function built(file: string): boolean {
  const ok = existsSync(file);
  if (!ok && process.env.CI)
    throw new Error(
      `${file} is missing: CI builds the website before its tests, so a built-site test may not skip`,
    );
  return ok;
}
